import {
  cycle,
  ids,
  labels,
  layout,
  mix,
  moved,
  size,
  stable,
  validPlan,
  type Layout,
  type Plan,
} from './placement.ts'

export type Action = { at: number; n: number; type: 'Join' | 'Crash' | 'Drain' }
export type Design = { name: string; rates: number[]; arrivals: number[]; names: string[] }
export type Input = {
  lesson: number
  p: Plan
  actions: Action[]
  design?: Design
  sandbox?: boolean
}
export type Request = {
  id: number
  k: number
  at: number
  router: number
  mask: number
  primary: number
  n: number
  start: number
  db: number
  end: number
  failed: boolean
  reason: string
}
export function script(lesson: number): Action[] {
  const join: Action = { at: 4000, n: 3, type: 'Join' }
  const crash: Action = { at: 4000, n: 1, type: 'Crash' }
  return [[join], [crash], [], [], [join, { ...join, n: 4, at: 5200 }, { ...crash, at: 6100 }]][
    lesson
  ]
}
const blanks = () => Array<number>(6).fill(0)
const spread = (a: number[], nodes: number[]) =>
  Math.max(0, ...nodes.map((n) => Math.abs((a[n] * nodes.length) / size - 1) * 100))
export function runReshuffle(input: Input) {
  const { lesson, p, actions, design, sandbox } = input
  if (
    !validPlan(p) ||
    actions.length > 12 ||
    actions.some(
      (a) => !Number.isInteger(a.n) || a.n < 0 || a.n >= 6 || a.at < 0 || a.at > 9000 || a.at % 100,
    )
  )
    throw Error('Check routing settings and events.')
  const count = design?.rates.length ?? 3
  const rates = blanks().map((_, n) => design?.rates[n] ?? 600)
  const startMask = (1 << count) - 1
  const tables = new Map<number, Layout>()
  const table = (mask: number) => {
    let v = tables.get(mask)
    if (!v) {
      v = layout(p, mask)
      tables.set(mask, v)
    }
    return v
  }
  const base = table(startMask)
  const keyed = stable(p)
  const mem = rates.map(() => new Set<number>())
  // Start from a steady state for each policy. Dynamic routers have one
  // initial warm copy per product, distributed in round-robin order.
  for (let k = 0; k < size; k++) mem[keyed ? base.owners[k] : k % count].add(k)
  const visits: Request[] = [],
    db: Request[] = [],
    queues = rates.map(() => [] as Request[])
  const pending = rates.map(() => [] as Request[])
  const events: { at: number; text: string }[] = []
  const frames: {
    at: number
    state: string[]
    registry: number
    routes: number[]
    heartbeat: number[]
    real: number
    load: number[]
    waiting: number[]
    cached: number[]
    active: number[]
    hits: number
    reads: number
    demand: number
    queue: number
    incoming: number
    failed: number
    stale: number
    delta: number
  }[] = []
  const state: string[] = rates.map((_, n) => (n < count ? 'Ready' : 'Offline'))
  const joined = blanks(),
    heart = blanks(),
    rr = [0, 0]
  let registry = startMask,
    real = startMask,
    version = 0,
    dirty = -1,
    converge = 0,
    largestQueue = 0,
    peak = 0,
    hits = 0,
    failed = 0,
    stale = 0
  let full = 0,
    lastPressure = 0,
    changes = 0,
    firstSplit = -1
  const routers = [0, 1].map(() => ({
    mask: startMask,
    v: 0,
    excluded: 0,
    mail: [] as { due: number; mask: number; v: number }[],
  }))
  const routed = (r: (typeof routers)[number]) => r.mask & ~r.excluded
  const totalBySecond: number[] = []
  const phase = !design && !sandbox
  const message = (at: number, text: string) => events.push({ at, text })
  function fail(r: Request, t: number) {
    r.failed = true
    r.end = t + 5
    failed++
  }
  const timeline = [...actions].sort((a, b) => a.at - b.at)
  for (
    let t = 0;
    t <= Math.max(10000, (design?.arrivals.length ?? 0) * 100) ||
    db.length ||
    queues.some((q) => q.length) ||
    pending.some((q) => q.length) ||
    t <= full;
    t += 100
  ) {
    const before = registry,
      previous = real
    for (let n = 0; n < 6; n++) {
      for (const r of pending[n].splice(0)) mem[n].add(r.k)
      const flag = 1 << n
      if (state[n] === 'Starting' && t === joined[n] - 100) {
        state[n] = 'Ready'
        message(t, labels[n] + ' ready · awaiting registration')
      }
      if (joined[n] && t === joined[n] && state[n] === 'Ready') {
        real |= flag
        registry |= flag
        heart[n] = t
        message(t, labels[n] + ' registered')
      }
    }
    for (const a of timeline.filter((a) => a.at === t)) {
      const n = a.n,
        flag = 1 << n
      if (a.type === 'Join') {
        if (!['Offline', 'Crashed'].includes(state[n])) continue
        state[n] = 'Starting'
        joined[n] = t + 500
        mem[n].clear()
        message(t, labels[n] + ' starting · 400 ms to ready')
      } else if (state[n] === 'Ready') {
        real &= ~flag
        if (a.type === 'Drain') {
          registry &= ~flag
          state[n] = 'Draining'
          message(t, labels[n] + ' draining · finishing accepted work')
        } else {
          state[n] = 'Crashed'
          mem[n].clear()
          for (const r of queues[n].splice(0)) fail(r, t)
          for (let j = db.length - 1; j >= 0; j--) if (db[j].n === n) fail(db.splice(j, 1)[0], t)
          message(t, labels[n] + ' crashed · heartbeat stopped')
        }
      }
    }
    for (let n = 0; n < 6; n++) {
      const flag = 1 << n
      if (real & flag && t % p.heartbeat === 0) heart[n] = t
      if (registry & flag && !(real & flag) && t - heart[n] >= p.heartbeat * 2) {
        registry &= ~flag
        message(t, labels[n] + ' removed after two missed heartbeats')
      }
      if (state[n] === 'Draining' && !queues[n].length && !db.some((r) => r.n === n)) {
        state[n] = 'Offline'
        mem[n].clear()
        message(t, labels[n] + ' drained')
      }
    }
    if (phase && lesson === 4 && t === 6600) {
      for (const cache of mem) for (const k of cache) if (k % 5 === 0) cache.delete(k)
      message(t, 'Every fifth key expires across all caches')
    }
    if (real !== previous) {
      if (dirty < 0) dirty = t
      full = Math.max(full, t + 8000)
      changes += keyed ? moved(table(previous), table(real)) : 0
    }
    if (before !== registry) version++
    for (const [i, r] of routers.entries()) {
      const old = routed(r)
      if (p.push ? before !== registry : t % p.poll === 0) {
        const extra = i ? p.skew + (phase && lesson === 4 && t >= 5200 && t < 6000 ? 600 : 0) : 0
        r.mail.push({ due: t + p.delay + extra, mask: registry, v: version })
      }
      r.mail = r.mail.filter((m) => {
        if (m.due > t) return true
        if (m.v >= r.v) {
          r.mask = m.mask
          r.v = m.v
          r.excluded &= r.mask
        }
        return false
      })
      if (p.probe && t % p.probe === 0) r.excluded = r.mask & ~real
      const next = routed(r)
      if (old !== next)
        message(
          t,
          (i ? 'West' : 'East') +
            ' routes to ' +
            (ids(next)
              .map((n) => labels[n])
              .join(' · ') || 'nobody'),
        )
    }
    const routes = routers.map(routed)
    if (firstSplit < 0 && routes[0] !== routes[1]) firstSplit = t
    if (dirty >= 0 && routes.every((m) => m === real) && registry === real) {
      converge = Math.max(converge, t - dirty)
      dirty = -1
    }
    const load = blanks()
    const rush = phase && (lesson === 0 || lesson === 4) && t >= 5000 ? 1.3 : 1
    const incoming = design
      ? (design.arrivals[t / 100] ?? 0)
      : t < 10000
        ? Math.round((p.rate * rush) / 10)
        : 0
    const pools = routes.map(ids),
      cycles = pools.map((ns) => cycle(p, ns))
    const busy = (n: number) => queues[n].length + dbLoad[n]
    const dbLoad = blanks()
    for (const job of db) dbLoad[job.n]++
    const least = (ns: number[]) =>
      ns.reduce((a, b) => (busy(b) * rates[a] < busy(a) * rates[b] ? b : a))
    for (let j = 0; j < incoming; j++) {
      const id = visits.length + 1,
        i = (id - 1) % 2,
        mask = routes[i],
        pool = pools[i]
      const hot = phase && lesson >= 3 && t >= 4000 && id % 5 < 2
      const k =
        hot || j === 0 || (design && id % 8 === 1) ? 0 : 1 + ((id * 7919 + 313) % (size - 1))
      const primary = table(mask).owners[k]
      const r: Request = {
        id,
        k,
        at: t,
        router: i,
        mask,
        primary,
        n: primary,
        start: -1,
        db: -1,
        end: 0,
        failed: false,
        reason: p.method,
      }
      visits.push(r)
      if (!pool.length) {
        fail(r, t)
        r.reason = 'No route'
        continue
      }
      if (!keyed) {
        const list = cycles[i],
          a = mix(id) % pool.length
        r.n =
          p.method === 'Least connections'
            ? least(pool)
            : p.method === 'Power of two'
              ? least([
                  pool[a],
                  pool[(a + 1 + (mix(id + 103) % Math.max(1, pool.length - 1))) % pool.length],
                ])
              : list[rr[i]++ % list.length]
      } else {
        if (
          p.ramp &&
          joined[primary] &&
          t - joined[primary] < p.ramp &&
          pool.length > 1 &&
          mix(id + 1) % p.ramp >= t - joined[primary]
        ) {
          r.n = table(mask & ~(1 << primary)).owners[k]
          r.reason = 'Gradual admission'
        }
        if (k === 0 && p.copies > 1) {
          const at = pool.indexOf(r.n),
            copies = pool.concat(pool).slice(at, at + Math.min(p.copies, pool.length))
          r.n = p.adaptive ? least(copies) : copies[mix(id) % copies.length]
          r.reason = p.adaptive ? 'Least busy copy' : 'Hot product copy'
        }
      }
      if (!(real & (1 << r.n))) {
        stale++
        const alternatives = pool.filter((n) => n !== r.n)
        if (!p.retry || !alternatives.length) {
          fail(r, t)
          r.reason = 'Stale route to ' + labels[r.n]
          continue
        }
        r.reason = 'Retry after ' + labels[r.n] + ' refused'
        r.n = least(alternatives)
        if (!(real & (1 << r.n))) {
          fail(r, t)
          continue
        }
      }
      load[r.n]++
      queues[r.n].push(r)
    }
    const active = blanks()
    let demand = 0
    for (let n = 0; n < 6; n++) {
      const batch = queues[n].splice(0, rates[n] / 10)
      active[n] = batch.length
      for (const r of batch) {
        r.start = t
        if (mem[n].has(r.k)) {
          hits++
          r.end = t + 5
        } else {
          demand++
          db.push(r)
        }
      }
    }
    const reads = db.splice(0, p.db / 10)
    for (const r of reads) {
      r.db = t
      r.end = t + 100
      pending[r.n].push(r)
    }
    // Even a memory hit replies 5 ms after service begins. Leave a final
    // empty frame after the last active batch so the clock covers that reply.
    if (active.some(Boolean)) full = Math.max(full, t + 100)
    const waiting = queues.map((q) => q.length)
    largestQueue = Math.max(largestQueue, ...waiting)
    if (
      t >= 4000 &&
      (db.length || waiting.some((x, n) => x > rates[n] / 10) || routes.some((m) => m !== real))
    )
      lastPressure = t + 100
    totalBySecond.push(demand)
    peak = Math.max(
      peak,
      totalBySecond.slice(-10).reduce((a, b) => a + b, 0),
    )
    frames.push({
      at: t,
      state: [...state],
      registry,
      routes,
      real,
      heartbeat: [...heart],
      load,
      waiting,
      cached: mem.map((s) => s.size),
      active,
      hits,
      reads: reads.length,
      demand,
      queue: db.length,
      incoming,
      failed,
      stale,
      delta: keyed && routes[0] !== routes[1] ? moved(table(routes[0]), table(routes[1])) : 0,
    })
  }
  // Keep settlement ticks only as long as the work or discovery requires.
  const end = Math.max(
    10000,
    events.at(-1)?.at ?? 0,
    visits.reduce((m, v) => Math.max(m, v.end), 0),
  )
  frames.length = Math.min(frames.length, Math.ceil(end / 100) + 1)
  const times = visits
    .filter((r) => !r.failed)
    .map((r) => r.end - r.at)
    .sort((a, b) => a - b)
  const total = visits.length,
    onTime = (100 * times.filter((t) => t <= 500).length) / Math.max(total, 1)
  const p95 = times[Math.ceil(0.95 * times.length) - 1] ?? 0
  const imbalance = spread(table(real).counts, ids(real))
  const recovery = Math.max(0, lastPressure - 4000)
  const ok = !failed && onTime >= 99
  const won =
    phase &&
    [
      keyed && ok && changes < 3500 && peak <= 1000 && imbalance <= 20,
      !failed && onTime === 100 && converge <= 400,
      keyed && imbalance <= 15 && ok,
      ok && largestQueue < 100,
      ok && peak <= 1000 && converge <= 1000,
    ][lesson]
  return {
    input,
    frames,
    visits,
    events,
    startMask,
    rates,
    firstSplit,
    stats: {
      changes: keyed ? changes : null,
      imbalance: keyed ? imbalance : null,
      total,
      hits,
      peak,
      queries: totalBySecond.reduce((a, b) => a + b, 0),
      failed,
      stale,
      converge,
      recovery,
      largestQueue,
      p95,
      onTime,
      won,
    },
  }
}
export type Run = ReturnType<typeof runReshuffle>
export type Frame = Run['frames'][number]
