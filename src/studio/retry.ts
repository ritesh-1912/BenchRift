import { staticRoutes } from './graph.ts'
import { cacheKind } from './graph.ts'
import type { Router } from './routing.ts'
import { isOrder } from './admission.ts'
import { Breaker, type Protection, type Decision } from './breaker.ts'
import { arrivals, ordered, type Run, type Stats, type Trace } from './engine.ts'
import { problems, processing, wireId, type Graph, type Load } from './graph.ts'

// All event times are 100 ms boundaries. The customer deadline is independent
// of the shorter timer that can start another attempt.
export type Policy = {
  timeout: number
  max: number
  delay: number
  exponential: boolean
  jitter: boolean
  budget: number
}
export const presets = {
  Fast: { timeout: 2, max: 2, delay: 0, exponential: false, jitter: false, budget: 0 },
  Limited: { timeout: 3, max: 1, delay: 0, exponential: false, jitter: false, budget: 1 },
  Backoff: { timeout: 1, max: 3, delay: 1, exponential: true, jitter: true, budget: 0 },
  Off: { timeout: 2, max: 0, delay: 0, exponential: false, jitter: false, budget: 0 },
} satisfies Record<string, Policy>
export type Scenario = {
  source: string
  target: string
  start: number
  end: number
  deadline: number
}
export type Intervention = { at: number; policy: Policy }
export const arrivalEnd = 20,
  maxTicks = 100
export type Attempt = Trace & {
  number: number
  enqueued?: number
  timeoutAt?: number
  winner?: boolean
  line?: string
}
type Shopper = {
  id: number
  arrival: number
  attempts: Attempt[]
  finish?: number
  expired?: number
  fallback?: number
}
export type StormFrame = Run['frames'][number] & {
  guard?: ReturnType<Breaker['snapshot']>
  cached: number
  fastErrors: number
  retries: number
  retryQueue: number
  queuedAttempts: { id: number; number: number }[]
  timeOuts: number
  blocked: number
  wasted: number
  inFlight: number
}
export type StormRun = {
  decisions: Decision[]
  frames: StormFrame[]
  shoppers: Shopper[]
  truncated: boolean
}
type Event =
  | { type: 'arrival'; count: number }
  | { type: 'deadline'; shopper: Shopper }
  | { type: 'timeout' | 'retry'; attempt: Attempt }
class Schedule {
  private buckets = new Map<number, Event[]>()
  add(time: number, event: Event) {
    const list = this.buckets.get(time) ?? []
    list.push(event)
    this.buckets.set(time, list)
  }
  take(time: number) {
    const list = this.buckets.get(time) ?? []
    this.buckets.delete(time)
    return list
  }
}
const within = (n: number, low: number, high: number) =>
  Number.isInteger(n) && n >= low && n <= high
function valid(p: Policy) {
  return (
    typeof p.exponential === 'boolean' &&
    typeof p.jitter === 'boolean' &&
    within(p.timeout, 1, 5) &&
    within(p.max, 0, 3) &&
    within(p.delay, 0, 3) &&
    within(p.budget, 0, 10)
  )
}
export function scenarioFor(g: Graph): Scenario {
  const nodes = g.parts.filter((n) => processing(n.kind))
  const target = nodes.find((n) => n.kind === 'db') ?? nodes.at(-1)
  if (!target) throw Error('Add a processing component before running Retry Storm.')
  const source = g.parts.find((n) => cacheKind(n.kind)) ?? target
  return { source: source.id, target: target.id, start: 4, end: 14, deadline: 5 }
}
export function policyName(p: Policy) {
  return (
    Object.entries(presets).find(([, v]) =>
      (Object.keys(v) as (keyof Policy)[]).every((k) => v[k] === p[k]),
    )?.[0] ?? 'Custom'
  )
}
function retryDelay(p: Policy, a: Attempt) {
  // Stable per shopper and attempt so forks and replays get identical jitter.
  const jitter = p.jitter ? (a.id * 17 + a.number * 7) % 3 : 0
  return p.delay * (p.exponential ? 2 ** (a.number - 1) : 1) + jitter
}

export function storm(
  g: Graph,
  load: Load,
  scenario: Scenario,
  policy: Policy,
  branch?: Intervention,
  healthy = false,
  protection?: Protection,
  router?: Router,
): StormRun {
  const { target, source, start, end, deadline } = scenario
  const issue = problems(g)[0]
  if (issue) throw Error(issue)
  if (
    !within(load.count, 10, 500) ||
    !within(start, 0, 19) ||
    !within(end, start + 1, 30) ||
    !within(deadline, 2, 10) ||
    !g.parts.some((n) => n.id === target && (router ? n.kind === 'balance' : processing(n.kind))) ||
    !g.parts.some((n) => n.id === source && (processing(n.kind) || cacheKind(n.kind))) ||
    !valid(policy) ||
    (branch && (!within(branch.at, 0, maxTicks - 1) || !valid(branch.policy)))
  )
    throw Error('Invalid incident timing, component or retry policy.')
  const gate = protection && new Breaker(g, protection, target)
  const flash = protection?.flash
  const duration = flash || router ? 40 : arrivalEnd
  let cached = 0,
    fastErrors = 0
  const nodes = ordered(g)
  const shard = staticRoutes(g)
  const outputs = new Map(nodes.map((n) => [n.id, g.wires.filter((w) => w.from === n.id)]))
  const queues: Record<string, Attempt[]> = Object.fromEntries(nodes.map((n) => [n.id, []]))
  const stats: Record<string, Stats> = Object.fromEntries(
    nodes.map((n) => [
      n.id,
      { received: 0, sent: 0, dropped: 0, hits: 0, waiting: [], offline: false },
    ]),
  )
  const frames: StormFrame[] = [],
    shoppers: Shopper[] = []
  const calendar = new Schedule()
  const pattern = arrivals(load)
  for (let t = 0; t < duration; t++) calendar.add(t, { type: 'arrival', count: pattern[t % 10] })
  let retries = 0,
    timeOuts = 0,
    complete = 0,
    dropped = 0,
    blocked = 0,
    wasted = 0,
    inFlight = 0
  let flow: Record<string, number> = {}
  function snapshot() {
    router?.finish(frames.length, queues, stats)
    const queuedAttempts: StormFrame['queuedAttempts'] = []
    const snapshotStats: Record<string, Stats> = {}
    let waiting = 0,
      retryQueue = 0
    for (const n of nodes) {
      const q = queues[n.id]
      waiting += q.length
      for (const a of q) {
        if (queuedAttempts.length >= 64) break
        queuedAttempts.push({ id: a.id, number: a.number })
      }
      retryQueue += q.filter((a) => a.number > 1).length
      snapshotStats[n.id] = { ...stats[n.id], waiting: q.map((a) => a.id) }
    }
    frames.push({
      stats: snapshotStats,
      guard: gate?.snapshot(frames.length),
      cached,
      fastErrors,
      flow,
      arrived: shoppers.length,
      complete,
      dropped,
      waiting,
      retries,
      queuedAttempts,
      retryQueue,
      timeOuts,
      blocked,
      wasted,
      inFlight,
    })
  }
  gate?.begin(0)
  snapshot()
  for (let t = 0; t < maxTicks; t++) {
    router?.begin(t)
    const rule = branch && t >= branch.at ? branch.policy : policy
    const outage = !healthy && t >= start && t < end && !(flash && t === 9)
    const denied = new Map<Shopper, boolean>()
    let used = 0
    flow = {}
    function enter(id: string, a: Attempt, line?: string) {
      if (id === target) {
        a.line = line
        if (gate && gate.plan.edge === line && !gate.admit(a, t)) {
          a.dropped = t + 1
          inFlight--
          const shopper = shoppers[a.id - 1]
          // Synthetic stale price exists for three out of four product IDs.
          denied.set(shopper, gate.rule.cached && a.id % 4 !== 0)
          return
        }
      }
      if (line && (gate || a.number === 1)) flow[line] = (flow[line] ?? 0) + 1
      queues[id].push(a)
      stats[id].received++
      a.visits.push({ part: id, entry: t + 1 })
      if (id === target) {
        a.enqueued = t
        calendar.add(t + rule.timeout, { type: 'timeout', attempt: a })
      }
    }
    function send(s: Shopper) {
      const a: Attempt = { id: s.id, number: s.attempts.length + 1, arrival: t, visits: [] }
      s.attempts.push(a)
      inFlight++
      enter(
        a.number === 1 ? nodes[0].id : target,
        a,
        a.number === 1 ? undefined : s.attempts[0].line,
      )
    }
    // Each bucket handles timers at the start and deadlines at the end
    // of one interval. Existing timers survive a fork.
    const due = calendar.take(t)
    for (const event of due) {
      if (event.type === 'arrival') {
        for (let i = 0; i < event.count; i++) {
          const s: Shopper = { id: shoppers.length + 1, arrival: t, attempts: [] }
          shoppers.push(s)
          calendar.add(t + deadline - 1, { type: 'deadline', shopper: s })
          send(s)
        }
      }
    }
    const retryNow: Shopper[] = []
    for (const event of due) {
      if (event.type !== 'timeout' && event.type !== 'retry') continue
      const a = event.attempt,
        s = shoppers[a.id - 1]
      if (s.finish || s.expired || s.fallback) continue
      if (event.type === 'timeout') {
        a.timeoutAt = t
        timeOuts++
        const delay = retryDelay(rule, a)
        if (a.number > rule.max) {
          blocked++
          continue
        }
        if (delay) {
          calendar.add(t + delay, { type: 'retry', attempt: a })
          continue
        }
      }
      if (a.number > rule.max || (rule.budget > 0 && used >= rule.budget)) {
        blocked++
        continue
      }
      used++
      retryNow.push(s)
    }
    for (const n of nodes) {
      // Fresh arrivals at this service have priority over new retries.
      if (n.id === target)
        for (const s of retryNow) {
          retries++
          send(s)
        }
      const q = queues[n.id],
        s = stats[n.id],
        out = outputs.get(n.id)!
      s.offline = outage && n.id === source
      // In False Recovery the service refuses new calls during the outage.
      // Retry Storm retains its original queued outage behavior.
      if ((flash || router) && s.offline) {
        for (const a of q.splice(0)) {
          router?.answer(a, false)
          gate?.answer(a, false)
          a.dropped = t + 1
          s.dropped++
          inFlight--
          if (!rule.max || a.number > rule.max) denied.set(shoppers[a.id - 1], false)
        }
      }
      if (n.kind === 'queue' && q.length > n.buffer) {
        for (const a of q.splice(n.buffer)) {
          if (n.id === target) gate?.answer(a, false)
          a.dropped = t + 1
          s.dropped++
          inFlight--
        }
      }
      const slots =
        s.offline && processing(n.kind) ? 0 : processing(n.kind) ? n.rate / 10 : q.length
      for (const a of q.splice(0, slots)) {
        let routed: ReturnType<Router['choose']> | undefined
        if (router && n.id === target) {
          const owner = shoppers[a.id - 1]
          if (owner.finish || owner.expired) {
            a.dropped = t + 1
            inFlight--
            s.dropped++
            continue
          }
          routed = router.choose(a, t, queues)
          if (routed === 'wait') {
            q.push(a)
            continue
          }
          if (routed === 'reject') {
            a.dropped = t + 1
            inFlight--
            s.dropped++
            denied.set(owner, false)
            continue
          }
        } else if (router) router.answer(a, true)
        if (n.id === target) gate?.answer(a, true)
        const v = a.visits.at(-1)!
        v.exit = t + 1
        s.sent++
        if (n.kind === 'reply') {
          const shopper = shoppers[a.id - 1]
          a.finish = t + 1
          inFlight--
          if (!shopper.finish && !shopper.expired && !shopper.fallback) {
            shopper.finish = t + 1
            complete++
            a.winner = true
          } else wasted++
          continue
        }
        let next =
          n.kind === 'gateway'
            ? out.find((w) => w.port === (isOrder(a.id) ? 'checkout' : 'catalog'))!
            : out[0]
        if (n.kind === 'hash') next = out[shard(n.id, a.id)]
        if (n.kind === 'balance' || n.kind === 'pool')
          next = (typeof routed === 'object' ? routed : undefined) ?? out[(s.sent - 1) % out.length]
        if (cacheKind(n.kind)) {
          const hit =
            !s.offline &&
            Math.floor((s.sent * n.hits) / 100) > Math.floor(((s.sent - 1) * n.hits) / 100)
          if (hit) s.hits++
          next = out.find((w) => w.port === (hit ? 'hit' : 'miss'))!
        }
        v.via = wireId(next)
        enter(next.to, a, v.via)
      }
    }
    gate?.finish(t + 1)
    for (const [s, stale] of denied) {
      if (s.finish || s.expired || s.fallback) continue
      if (stale) {
        s.fallback = t + 1
        cached++
      } else if (s.attempts.every((a) => a.dropped)) {
        s.expired = t + 1
        dropped++
        fastErrors++
      }
    }
    for (const event of due) {
      if (
        event.type === 'deadline' &&
        !event.shopper.finish &&
        !event.shopper.expired &&
        !event.shopper.fallback
      ) {
        event.shopper.expired = t + 1
        dropped++
      }
    }
    gate?.begin(t + 1)
    snapshot()
    if (
      t + 1 >= Math.max(duration, end) &&
      !router?.awaitingChecks &&
      inFlight === 0 &&
      complete + cached + dropped === shoppers.length
    )
      break
  }
  return {
    frames,
    shoppers,
    decisions: gate?.events ?? [],
    truncated: inFlight > 0 || complete + cached + dropped < shoppers.length,
  }
}
export const milliseconds = (t: number) => t * 100 + ' ms'
export function summary(run: StormRun) {
  const final = run.frames.at(-1)!
  const peak = Math.max(...run.frames.map((f) => f.waiting))
  const attempts = final.arrived + final.retries
  const durations = run.shoppers
    .flatMap((s) => (s.finish ? [s.finish - s.arrival] : []))
    .sort((a, b) => a - b)
  return {
    served: final.complete,
    missed: final.dropped,
    retries: final.retries,
    peak,
    wasted: final.wasted,
    blocked: final.blocked,
    amplification: attempts / final.arrived,
    p95: durations[Math.ceil(durations.length * 0.95) - 1] ?? null,
    drained: run.truncated ? null : run.frames.length - 1,
    pending: final.inFlight,
  }
}
export function chain(
  g: Graph,
  setup: Scenario,
  run: StormRun,
  base: StormRun,
  branch?: Intervention,
) {
  const source = g.parts.find((n) => n.id === setup.source)!
  const target = g.parts.find((n) => n.id === setup.target)!
  const list: { tick: number; title: string; detail: string; shopper?: number }[] = []
  const { frames } = run
  function add(tick: number, title: string, detail: string, shopper?: number) {
    if (tick >= 0) list.push({ tick, title, detail, shopper })
  }
  add(
    setup.start,
    cacheKind(source.kind) ? 'Cache offline' : 'Service down',
    cacheKind(source.kind)
      ? source.name + ' sends all lookups through its miss path.'
      : source.name + ' stops processing. Incoming work waits.',
  )
  const at = frames.findIndex(
    (f, t) => t > setup.start && f.waiting > (base.frames[t] ?? base.frames.at(-1)!).waiting,
  )
  if (at >= 0) {
    const n = g.parts.find(
      (n) =>
        frames[at].stats[n.id].waiting.length >
        (base.frames[at] ?? base.frames.at(-1)!).stats[n.id].waiting.length,
    )!
    add(
      at,
      'Queue grows',
      n.name + ' has more work waiting than at the same moment without the failure.',
    )
  }
  const retry = frames.findIndex((f) => f.retries > 0)
  if (retry >= 0) {
    const first = run.shoppers.find((s) => s.attempts[1]?.arrival === retry - 1)!
    add(
      retry,
      'First retry',
      'Request #' +
        first.id +
        ' ran past the retry timer. A second attempt entered ' +
        target.name +
        '.',
      first.id,
    )
  }
  const missed = frames.findIndex((f) => f.dropped > 0)
  if (missed >= 0) {
    const shopper = run.shoppers.find((s) => s.expired === missed)!
    add(
      missed,
      'Deadline missed',
      'Request #' +
        shopper.id +
        ' waited ' +
        milliseconds(setup.deadline) +
        '. Remaining work still consumes capacity.',
      shopper.id,
    )
  }
  add(
    setup.end,
    'Service back',
    source.name +
      ' resumes normal operation. ' +
      frames[setup.end].waiting +
      ' attempts are still queued across the system.',
  )
  if (branch)
    add(
      branch.at,
      'Policy changed',
      'New attempts use the updated retry rules. Work already queued stays in line.',
    )
  const peak = Math.max(...frames.map((f) => f.waiting))
  if (peak > 0)
    add(
      frames.findIndex((f) => f.waiting === peak),
      'Peak queue',
      peak +
        ' attempts are waiting, including ' +
        frames.find((f) => f.waiting === peak)!.retryQueue +
        ' retries.',
    )
  add(
    frames.length - 1,
    run.truncated ? 'Safety limit' : 'Run complete',
    run.truncated
      ? 'Processing paused at 10 seconds. Some attempts remain in the queue.'
      : 'All work has finished. ' +
          frames.at(-1)!.wasted +
          ' replies arrived late or duplicated an earlier answer.',
  )
  return list.sort((a, b) => a.tick - b.tick)
}
