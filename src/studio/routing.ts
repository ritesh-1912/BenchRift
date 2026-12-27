import { Breaker, guards, type Decision } from './breaker.ts'
import { wireId, type Wire, type Load, type Graph } from './graph.ts'
import { presets, storm, type Attempt } from './retry.ts'

export const strategies = {
  fixed: 'Round robin',
  healthy: 'Healthy round robin',
  weighted: 'Weighted',
  least: 'Least outstanding',
  capacity: 'Capacity-aware',
}
export type Strategy = keyof typeof strategies
export type Restoration = 'Immediate' | 'Verified' | 'Gradual'
export type Routing = {
  strategy: Strategy
  restore: Restoration
  weights: number[]
  buffer: number
}
export type Action = { at: number; rule: Routing; manual?: { id: string; hold: boolean } }
export type Incident = {
  group: string
  failed: string
  start: number
  end: number
  interval: number
  misses: number
  passes: number
  breakers: boolean
  retry: keyof typeof presets
}
export function destinations(g: Graph, group: string) {
  return g.wires.filter((w) => w.from === group).map((w) => g.parts.find((n) => n.id === w.to)!)
}
export function incidentFor(g: Graph, group: string): Incident {
  return {
    group,
    failed: destinations(g, group)[0].id,
    start: 8,
    end: 26,
    interval: 2,
    misses: 2,
    passes: 2,
    breakers: false,
    retry: 'Off',
  }
}
export function defaults(g: Graph, group: string): Routing {
  return {
    strategy: 'healthy',
    restore: 'Gradual',
    buffer: 24,
    weights: destinations(g, group).map((p) => p.rate / 10),
  }
}
export const ramp = [10, 25, 50, 75, 100]
const integer = (n: number, low: number, high: number) =>
  Number.isInteger(n) && n >= low && n <= high
type Check = {
  id: string
  pending: number
  room: number
  reason: string
  weight: number
  rate: number
}
export type Route = {
  tick: number
  request: number
  attempt: number
  to: string
  strategy: Strategy
  choices: Check[]
  redirected: boolean
}
function member(g: Graph, wire: Wire, enabled: boolean) {
  const node = g.parts.find((p) => p.id === wire.to)!
  return {
    wire,
    node,
    link: wireId(wire),
    gate: enabled
      ? new Breaker(
          g,
          { edge: wireId(wire), rule: guards.Balanced, flash: false, changes: [] },
          node.id,
        )
      : undefined,
    down: false,
    missed: 0,
    passed: 0,
    rampStart: -1,
    manual: false,
    credit: 0,
    assigned: 0,
    limit: 0,
    fraction: 0,
    priorSent: 0,
    pressure: false,
  }
}
type Member = ReturnType<typeof member>
function share(m: Member, t: number) {
  return m.rampStart < 0 ? 100 : ramp[Math.min(4, Math.floor((t - m.rampStart) / 2))]
}
export type RouteFrame = {
  members: {
    id: string
    health: string
    calls: number
    served: number
    waiting: number
    share: number
    excluded: boolean
    checks: number
    breaker: string
    actual: boolean
  }[]
  redirected: number
  refused: number
  overflow: number
  held: number
}
export class Router {
  readonly pool: Member[]
  readonly plan: Incident
  readonly actions: Action[]
  rule: Routing
  frames: RouteFrame[] = []
  events: Decision[] = []
  traces: Route[] = []
  detected?: number
  diverted?: number
  restored?: number
  private cursor = 0
  private ordinal = 0
  private redirected = 0
  private refused = 0
  private overflow = 0
  private waiting = 0
  private held = new WeakSet<Attempt>()
  private index = new Map<string, Member>()
  constructor(g: Graph, plan: Incident, rule: Routing, actions: Action[]) {
    const links = g.wires.filter((w) => w.from === plan.group)
    if (
      !g.parts.some((n) => n.kind === 'balance' && n.id === plan.group) ||
      links.length < 2 ||
      !links.some((w) => w.to === plan.failed) ||
      !integer(plan.interval, 1, 5) ||
      !integer(plan.misses, 1, 5) ||
      !integer(plan.passes, 1, 5) ||
      !integer(plan.start, 0, 19) ||
      !integer(plan.end, plan.start + 1, 30) ||
      typeof plan.breakers !== 'boolean' ||
      !Object.hasOwn(presets, plan.retry) ||
      ![rule, ...actions.map((a) => a.rule)].every(
        (r) =>
          Object.hasOwn(strategies, r.strategy) &&
          ['Immediate', 'Verified', 'Gradual'].includes(r.restore) &&
          integer(r.buffer, 0, 100) &&
          r.weights.length === links.length &&
          r.weights.every((w) => integer(w, 1, 100)),
      ) ||
      actions.some(
        (a, i) =>
          !integer(a.at, 0, 99) ||
          (i && actions[i - 1].at >= a.at) ||
          (a.manual && !links.some((w) => w.to === a.manual!.id)),
      )
    )
      throw Error('Check the replica group, weights, routing policy and event times.')
    this.pool = links.map((w) => member(g, w, plan.breakers))
    for (const m of this.pool) this.index.set(m.link, m)
    this.plan = plan
    this.rule = rule
    this.actions = actions
  }
  get awaitingChecks() {
    return this.pool.some((m) => m.down || m.rampStart >= 0 || m.missed > 0)
  }
  private log(tick: number, title: string, detail: string, shopper?: number) {
    this.events.push({ tick, title, detail, shopper })
  }
  begin(t: number) {
    const change = this.actions.find((a) => a.at === t)
    if (change) {
      this.rule = change.rule

      this.log(
        t,
        'Intervention',
        strategies[this.rule.strategy] +
          ' applies to new routing decisions. Work already sent stays in its queue.',
      )
      if (change.manual) {
        const m = this.pool.find((m) => m.node.id === change.manual!.id)!
        m.manual = change.manual.hold
        this.log(
          t,
          m.manual ? 'Isolated' : 'Released',
          m.node.name + (m.manual ? ' is excluded by hand.' : ' follows the health rules again.'),
        )
      }
      for (const m of this.pool) m.credit = 0
    }
    for (const m of this.pool) {
      m.gate?.begin(t)
      m.assigned = 0
      const allowance = ((m.node.rate / 10) * share(m, t)) / 100
      m.limit = Math.floor(allowance + m.fraction + 1e-8)
      m.fraction = share(m, t) === 100 ? 0 : Math.max(0, allowance + m.fraction - m.limit)
    }
  }
  private excluded(m: Member) {
    if (m.manual) return 'Manually isolated'
    if (m.gate && !m.gate.available)
      return m.gate.state === 'Open' ? 'Breaker open' : 'Probe in flight'
    if (this.rule.strategy !== 'fixed') {
      if (m.down) return 'Failed health checks'
      if (m.rampStart >= 0 && m.assigned >= m.limit) return 'Recovery limit'
    }
    return ''
  }
  // Only observed health, queue lengths and configured rates reach this choice.
  // The actual outage is applied separately by the service in the event engine.
  choose(a: Attempt, t: number, queues: Record<string, Attempt[]>): Wire | 'wait' | 'reject' {
    const { strategy, weights } = this.rule
    const choices = this.pool.map((m, i) => {
      const pending = queues[m.node.id].length,
        room = Math.min(m.limit - m.assigned, m.node.rate / 10 - pending)
      const reason =
        this.excluded(m) || (strategy === 'capacity' && room <= 0 ? 'No spare slots' : '')
      return {
        id: m.node.id,
        reason,
        room: Math.max(0, room),
        weight: weights[i],
        rate: m.node.rate,
        pending,
      }
    })
    const eligible = choices
      .map((_, i) => (this.cursor + i) % choices.length)
      .filter((i) => !choices[i].reason)
    if (!eligible.length) {
      if (this.waiting < this.rule.buffer) {
        this.waiting++
        if (!this.held.has(a)) {
          this.held.add(a)
          this.traces.push({
            tick: t + 1,
            request: a.id,
            attempt: a.number,
            to: '',
            strategy,
            choices,
            redirected: false,
          })
        }
        return 'wait'
      }
      this.overflow++
      this.traces.push({
        tick: t + 1,
        request: a.id,
        attempt: a.number,
        to: '',
        strategy,
        choices,
        redirected: false,
      })
      return 'reject'
    }
    const ideal = this.ordinal++ % this.pool.length
    const score = (i: number) => {
      const c = choices[i]
      if (strategy === 'least') return c.pending
      if (strategy === 'capacity') return (c.pending + 1) / c.rate
      if (strategy === 'weighted') return -this.pool[i].credit
      return 0
    }
    if (strategy === 'weighted') for (const i of eligible) this.pool[i].credit += weights[i]
    const pick = eligible.reduce((best, i) => (score(i) < score(best) ? i : best))
    if (strategy === 'weighted')
      this.pool[pick].credit -= eligible.reduce((s, i) => s + weights[i], 0)
    this.cursor = (pick + 1) % this.pool.length
    const m = this.pool[pick]
    const redirected =
      !!choices[ideal].reason && choices[ideal].reason !== 'No spare slots' && ideal !== pick
    if (redirected) {
      this.redirected++
      if (
        this.pool[ideal].node.id === this.plan.failed &&
        t >= this.plan.start &&
        this.diverted === undefined
      ) {
        this.diverted = t + 1
        this.log(
          t + 1,
          'Traffic shifted',
          'The original round-robin destination was excluded. ' +
            m.node.name +
            ' received this lookup.',
          a.id,
        )
      }
    }
    m.assigned++
    m.gate?.admit(a, t)
    this.traces.push({
      tick: t + 1,
      request: a.id,
      attempt: a.number,
      to: m.node.id,
      strategy,
      choices,
      redirected,
    })
    return m.wire
  }
  answer(a: Attempt, ok: boolean) {
    const link = a.visits.at(-2)?.via
    if (link) this.index.get(link)?.gate?.answer(a, ok)
    if (!ok) this.refused++
  }
  finish(t: number, queues: Record<string, Attempt[]>, stats: Record<string, { sent: number }>) {
    const { failed, start, end, interval, passes, misses } = this.plan
    const check = t > 0 && t % interval === 0
    this.waiting = 0
    const members = this.pool.map((m) => {
      const { node } = m
      const failedNode = node.id === failed
      const actual = failedNode && t >= start && t < end
      if (failedNode && t === start)
        this.log(t, 'Outage', node.name + ' stops responding. The router still needs evidence.')
      if (failedNode && t === end)
        this.log(
          t,
          'Service back',
          node.name + ' can respond again. The next checks will verify recovery.',
        )
      if (m.gate) {
        m.gate.finish(t)
        if (
          failedNode &&
          t > start &&
          t <= end &&
          m.gate.events.some((e) => e.title === 'Opened' && e.tick === t)
        )
          this.detected ??= t
        for (const e of m.gate.events.filter((e) => e.tick === t))
          this.log(t, 'Breaker · ' + e.title, node.name + ' · ' + e.detail, e.shopper)
      }
      if (check) {
        // The result at t reflects the interval that just ended.
        const failedCheck = failedNode && t > start && t <= end
        if (failedCheck) {
          m.passed = 0
          m.missed++
          if (!m.down && (m.missed >= misses || m.rampStart >= 0)) {
            m.down = true
            m.rampStart = -1
            m.fraction = 0
            this.detected ??= t
            this.log(
              t,
              'Failure detected',
              node.name +
                ' failed ' +
                m.missed +
                (m.missed === 1 ? ' check. ' : ' checks. ') +
                (this.rule.strategy === 'fixed'
                  ? 'Fixed routing keeps sending traffic.'
                  : 'Healthy routing now skips this replica.'),
            )
          } else if (m.missed === 1)
            this.log(
              t,
              'Check missed',
              node.name + ' missed one check. The threshold has not been reached.',
            )
        } else {
          m.missed = 0
          if (m.down) {
            m.passed++
            const required = this.rule.restore === 'Immediate' ? 1 : passes
            if (m.passed >= required) {
              m.down = false
              if (this.rule.restore === 'Gradual' && this.rule.strategy !== 'fixed') m.rampStart = t
              else this.restored = t
              this.log(
                t,
                'Verified',
                node.name +
                  ' passed ' +
                  m.passed +
                  ' checks. ' +
                  (m.rampStart === t ? 'Start at 10% capacity.' : 'Normal traffic is allowed.'),
              )
            } else if (m.passed === 1)
              this.log(
                t,
                'Testing',
                node.name + ' answered again. Wait for ' + required + ' successful checks.',
              )
          }
        }
      }
      if (m.rampStart >= 0 && share(m, t) === 100) {
        m.rampStart = -1
        this.restored = t
        this.log(t, 'Full capacity', node.name + ' completed the gradual return.')
      }
      const waiting = queues[node.id].length,
        served = stats[node.id].sent - m.priorSent
      m.priorSent = stats[node.id].sent
      if (waiting && !m.pressure) {
        this.log(
          t,
          'Queue grows',
          node.name +
            ' has ' +
            waiting +
            ' waiting. Check available capacity on the other replicas.',
          queues[node.id][0].id,
        )
        m.pressure = true
      }
      const health = m.manual
        ? 'Isolated'
        : m.down
          ? m.passed
            ? 'Testing'
            : this.rule.strategy === 'fixed'
              ? 'Unhealthy'
              : 'Excluded'
          : m.missed
            ? 'Suspect'
            : m.rampStart >= 0
              ? 'Recovering'
              : waiting
                ? 'Under pressure'
                : 'Healthy'
      return {
        id: node.id,
        health,
        actual,
        served,
        waiting,
        calls: m.assigned,
        checks: m.down ? m.passed : m.missed,
        share: share(m, t),
        breaker: m.gate?.state ?? 'Off',
        excluded:
          m.manual || !!(m.gate && !m.gate.available) || (m.down && this.rule.strategy !== 'fixed'),
      }
    })
    this.frames.push({
      members,
      redirected: this.redirected,
      refused: this.refused,
      overflow: this.overflow,
      held: queues[this.plan.group].length,
    })
  }
}
export function simulateRouting(
  g: Graph,
  load: Load,
  plan: Incident,
  rule: Routing,
  actions: Action[] = [],
) {
  const router = new Router(g, plan, rule, actions)
  const run = storm(
    g,
    load,
    { target: plan.group, source: plan.failed, start: plan.start, end: plan.end, deadline: 5 },
    presets[plan.retry],
    undefined,
    false,
    undefined,
    router,
  )
  const final = run.frames.at(-1)!,
    r = router.frames.at(-1)!
  const metrics = {
    served: final.complete,
    missed: final.dropped,
    peak: Math.max(...run.frames.map((f) => f.waiting)),
    redirected: r.redirected,
    refused: r.refused,
    overflow: r.overflow,
    retries: final.retries,
    detectionDelay: router.detected === undefined ? null : router.detected - plan.start,
    failoverDelay: router.diverted === undefined ? null : router.diverted - plan.start,
    detected: router.detected ?? null,
    diverted: router.diverted ?? null,
    restored: router.restored ?? null,
    pending: final.inFlight,
    utilization: router.pool.map((m) => ({
      replica: m.node.name,
      percent: Math.round(
        (100 * final.stats[m.node.id].sent) / (((run.frames.length - 1) * m.node.rate) / 10),
      ),
    })),
  }
  return { run, router, metrics }
}
export type RoutingRun = ReturnType<typeof simulateRouting>
