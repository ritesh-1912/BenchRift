import {
  fresh,
  type Case,
  type Fault,
  type Policy,
  type Edit,
  type Source,
  type Mission,
} from './state.ts'
export const stamp = (i: number) =>
  String(Math.floor(i / 12)).padStart(2, '0') + ':' + String((i % 12) * 5).padStart(2, '0')
export const n = (x: number) => x.toLocaleString('en-US', { maximumFractionDigits: 2 })
export const locks = [
  'No guard',
  'Pessimistic lock',
  'Optimistic version',
  'Atomic update',
  'Distributed lease',
]
export const regions = [
  'Single region',
  'Backup restore',
  'Warm standby',
  'Active-passive',
  'Active-active',
]
export const answers = [2, 3, 5, 6, 8]
export const routes = [1, 3, 4, 5, 6]
export function mystery(seed: string) {
  let x = 37
  for (const c of seed.trim().toUpperCase()) x = (Math.imul(x, 31) + c.charCodeAt(0)) >>> 0
  return { id: x % 12, at: 12 + ((x >>> 4) % 44), length: 24, power: 65 + ((x >>> 8) % 36) }
}
export function schedule(stage: number): Fault[] {
  const events = [
    [0, 6, 86],
    [1, 12, 9],
    [2, 18, 48],
    [3, 24, 41],
    [4, 30, 42],
    [5, 36, 6],
    [6, 48, 24],
    [7, 60, 22],
    [8, 66, 20],
    [3, 84, 6],
  ]
  const allowed = [[2], [0, 2, 3], [5, 7], [0, 4, 6], [0, 1, 2, 3, 4, 5, 6, 7, 8]][
    Math.min(4, stage)
  ]
  return events
    .filter(([id]) => allowed.includes(id))
    .map(([id, at, length]) => ({ id, at, length, power: 100 }))
}
export const revise = (list: Edit[], at: number, d: Policy) => [
  ...list.filter((e) => e.at < at),
  { at, d },
]
export function race(order: string, lock: number) {
  let owner = '',
    conflict = false
  const read = new Map<string, boolean>()
  const log = Array.from(order, (who) => {
    if (!read.has(who)) {
      read.set(who, !owner)
      return who + ' · Read ' + (owner ? 'taken' : 'available')
    }
    if (!read.get(who)) return who + ' · Seat unavailable'
    if (owner && lock) return who + ' · ' + locks[lock] + ' blocked second commit'
    if (owner) conflict = true
    owner = who
    return who + ' · Confirmed H12'
  })
  return { log, conflict, owner }
}
export function simulate(origin: Source, events: Fault[], edits: Edit[], seat = 'ABAB') {
  let buffered = 0,
    total = 0,
    failed = 0,
    duplicates = 0,
    missing = 0,
    unmatched = 0,
    queue = 0,
    lag = 0,
    split = 0,
    cost = 0,
    rto = 0,
    age = 0,
    idx = 0,
    healthyP95 = 0
  const frames = Array.from({ length: 97 }, (_, i) => {
    if (edits[idx + 1]?.at === i) idx++
    const d = edits[idx].d
    const active = events.filter((e) => i >= e.at && i < e.at + e.length)
    const fault = (id: number) =>
      Math.max(0, ...active.filter((e) => e.id === id).map((e) => e.power)) / 100
    const load = Math.round(16000 + fault(0) * (i < 12 ? 104000 : i < 24 ? 184000 : 234000))
    const slow = fault(2),
      storm = fault(3),
      network = fault(11)
    const tail = Math.round(160 + 8150 * slow + network * 2300),
      alert = tail > d.alert
    const open = d.breaker && tail > d.timeout
    const retry = Math.round(
      load *
        Math.max(storm * 0.38, tail > d.timeout ? 0.17 : 0) *
        d.retries *
        (d.backoff ? 0.26 : 1) *
        (d.jitter ? 0.65 : 1) *
        (open ? 0.05 : 1),
    )
    const pressure = load + retry + Math.round(load * fault(1) * (d.degrade ? 0.02 : 0.6))
    const outage = !!fault(6)
    age = outage ? age + 5 : 0
    const delay = [120, 95, 55, 30, 5][d.region]
    const redirect = outage && d.region !== 0 && age > delay
    const buffering = outage && !redirect && d.pressure && age <= 30
    if (outage && !redirect) rto = Math.max(rto, age)
    const site = outage
      ? redirect
        ? d.region === 1
          ? 'Singapore'
          : 'Hyderabad'
        : buffering
          ? 'Buffer'
          : 'Offline'
      : 'Mumbai'
    if (fault(4) && !d.sync) lag += Math.max(1, Math.round(12 * fault(4)))
    if (redirect && lag && !d.fence) split = lag
    if (!outage && d.reconcile && d.fence) {
      lag = 0
      split = 0
    }
    const base = 270000 + origin.servers * 2500 + origin.shards * 1200 - origin.debt * 400
    const capacity = Math.round(
      (outage ? (redirect ? d.capacity * 1000 : buffering ? base : 0) : base) *
        (1 - fault(9) * 0.43) *
        (1 - fault(10) * (origin.replica ? 0.38 : 0.8)),
    )
    const overflow = Math.max(0, pressure - capacity)
    const auth = overflow > 0 && !origin.isolated && d.reserve < 20 ? Math.ceil(load * 0.09) : 0
    const bad = d.freeze || d.rollback ? 0 : Math.ceil(load * fault(8) * 0.15)
    const timeoutErrors =
      (tail > d.timeout && !open ? Math.ceil(load * 0.02) : 0) +
      (d.timeout < 300 ? Math.ceil(load * 0.04) : 0)
    const shed = Math.max(0, load - d.limit * 1000)
    const errors = Math.min(
      load,
      Math.max(shed, Math.min(load, overflow)) + auth + bad + timeoutErrors,
    )
    const ok = load - errors,
      dt = i === 96 ? 0 : 5
    if (buffering) buffered += ok * dt
    else buffered = Math.max(0, buffered - dt * Math.max(0, capacity - pressure))
    const p95 = Math.round(
      94 +
        origin.debt +
        (pressure / Math.max(capacity, 1)) * 48 +
        (redirect ? 36 : 0) +
        (d.sync ? 32 : 0) +
        (errors / load) * 1500 +
        (open ? 38 : 0) +
        (buffering ? age * 1000 : 0),
    )
    if (!outage && !errors) healthyP95 = Math.max(healthyP95, p95)
    const clash = !!fault(5) && race(seat, d.lock).conflict
    if (clash) duplicates += Math.ceil(dt * fault(5))
    if ((fault(5) || (storm && events.some((e) => e.id === 5))) && !d.keys)
      duplicates += Math.ceil(dt * load * 0.0001)
    if (fault(5) && !d.expiry) unmatched += dt
    if (fault(7) && !d.outbox) missing += Math.ceil(dt * 4 * fault(7))
    if (fault(7) && d.outbox) queue += Math.ceil(dt * 18 * fault(7))
    else if (d.outbox) queue = Math.max(0, queue - dt * 42)
    if (d.outbox && d.reconcile && !fault(7)) {
      missing = Math.max(0, missing - dt * 20)
      unmatched = Math.max(0, unmatched - dt * 10)
    }
    const spend =
      origin.cost +
      9500 +
      [0, 4500, 9000, 16000, 28500][d.region] +
      (d.region ? d.capacity * 62 : 0) +
      Number(d.sync) * 5500 +
      Number(d.outbox) * 2300 +
      d.reserve * 75 +
      Number(d.breaker) * 1600 +
      Number(d.lock > 0) * 2800
    cost = Math.max(cost, spend)
    total += load * dt
    failed += errors * dt
    return {
      i,
      d,
      load,
      ok,
      errors,
      pressure,
      retry,
      auth,
      tail,
      alert,
      open,
      active,
      site,
      capacity,
      age,
      lag,
      split,
      queue,
      duplicates,
      missing,
      unmatched,
      p95,
      spend,
      clash,
      buffered,
      buffering,
      redirect,
      total,
      failed,
    }
  })
  const availability = 100 * (1 - (failed + buffered) / total),
    budget = Math.floor(total / 1000)
  const satisfaction = Math.max(
    0,
    100 -
      Math.ceil(
        (100 - availability) * 5 +
          healthyP95 / 100 +
          (duplicates || missing || unmatched || split || queue ? 25 : 0),
      ),
  )
  return {
    frames,
    buffered,
    failed,
    total,
    budget,
    availability,
    cost,
    healthyP95,
    rto,
    satisfaction,
    duplicates,
    missing,
    unmatched,
    queue,
    split,
    lag,
  }
}
export type Result = ReturnType<typeof simulate>
export function hasEvidence(c: Case, event: Fault) {
  for (let i = event.at; i < Math.min(96, event.at + event.length); i++) {
    if (
      ['Log', 'Trace'].every((kind) =>
        c.evidence.some((text) => text.startsWith(kind + ' ' + stamp(i) + ' ·')),
      )
    )
      return true
  }
  return false
}
export function gates(m: Mission, r: Result): [string, boolean, number][] {
  const c = m.live,
    i = m.stage,
    d = r.frames[96].d
  const relevant = schedule(i).some((e) => e.id === answers[i] && hasEvidence(c, e))
  const list: [string, boolean, number][] = [
    ['Pin a log and trace together during the trigger', relevant, 2],
    ['Diagnose the trigger', c.answer === answers[i], 2],
    ['Stay within 100,000 credits', r.cost <= 100000, 0],
  ]
  if (i === 0)
    list.push(
      ['Measure the tail with SQL', !!c.sql, 1],
      ['Detect the slow span', r.frames.some((x) => x.alert && x.tail > 5000), 1],
    )
  if (i === 1 || i === 4)
    list.push([
      'Limit retries, spread them and isolate login',
      d.retries <= 2 && d.jitter && d.backoff && d.breaker && d.reserve >= 20,
      3,
    ])
  if (i === 2 || i === 4)
    list.push([
      'Protect H12, expire holds and reconcile payments',
      !!d.lock &&
        d.keys &&
        d.expiry &&
        d.outbox &&
        !r.duplicates &&
        !r.unmatched &&
        !r.missing &&
        !r.queue,
      4,
    ])
  if (i >= 3)
    list.push([
      'Recover in under 60 s with one writer and no gaps',
      d.fence && d.reconcile && d.sync && !r.split && !r.lag && r.rto < 60,
      5,
    ])
  if (i === 1 || i >= 3)
    list.push(['Meet the 99.9% request SLO', r.failed <= r.budget && !r.buffered, 0])
  if (i === 4)
    list.push(
      [
        'Declare SEV-1, freeze changes and roll back',
        c.severity === 1 && d.freeze && d.rollback,
        6,
      ],
      [
        'Assign three distinct leads and draft an update',
        !c.team.includes(-1) && new Set(c.team).size === 3 && c.update.trim().length >= 30,
        6,
      ],
      ['Healthy P95 < 300 ms and satisfaction > 90%', r.healthyP95 < 300 && r.satisfaction > 90, 0],
    )
  return list
}
export function close(m: Mission): Mission {
  if (m.stage >= 5 || m.mode) return m
  const r = simulate(m.origin, schedule(m.stage), m.live.edits, m.live.seat)
  if (!gates(m, r).every((x) => x[1])) return m
  const stage = m.stage + 1
  return {
    ...m,
    stage,
    records: [...m.records, m.live],
    live: fresh(r.frames[96].d),
    tab: stage === 5 ? 9 : 0,
  }
}
