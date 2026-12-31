import {
  defaults,
  last,
  plan,
  standard,
  type Forecast,
  type Command,
  type Scenario,
  type Origin,
  type Design,
  type Plan,
} from './state.ts'
export const n = (x: number) => Math.round(x).toLocaleString('en-US')
export const stamp = (x: number) =>
  String(Math.floor(x / 12)).padStart(2, '0') + ':' + String((x % 12) * 5).padStart(2, '0')
export function forecast(f: Forecast, customers = 100) {
  const daily = ((customers * 1e6 * f.active) / 100) * f.sessions * f.calls
  const avg = daily / 86400,
    peak = avg * f.multiplier
  return {
    daily,
    avg,
    peak,
    servers: Math.ceil(peak / ((5000 * f.target) / 100)),
    gb: (daily * 12) / 1e6,
    storage: ((customers * 365 * f.active) / 100) * f.sessions * 2,
    connections: Math.ceil(peak * 0.02 * 0.2),
    memory: (customers * 2 * f.active) / 100,
  }
}
export const change = (p: Plan, at: number, d: Design) => [...p.filter((e) => e.at < at), { at, d }]
export const people = (d: Design) => d.team.reduce((s, v) => s + v, 0)
export function delivery(d: Design, o: Origin) {
  const gaps = d.team.reduce(
    (s, v, j) => s + Math.max(0, [12, 20, 18, 12, 16, 14, 10, 12][j] - v),
    0,
  )
  const debt = Math.max(
    0,
    Math.round(
      27 + o.debt / 2 + gaps - d.cleanup * 3 - Number(d.owners) * 5 - Number(d.pipeline) * 4,
    ),
  )
  const lead = Math.round(8 + gaps * 4 + (!d.owners ? 60 : 0) + (!d.pipeline ? 48 : 0) + debt * 0.6)
  const risk = Math.min(
    100,
    Math.round(2 + debt / 4 + (!d.contracts ? 15 : 0) + (!d.pipeline ? 6 : 0)),
  )
  const recovery = d.oncall && d.team[5] >= 14 && d.observe ? 30 : 95 + gaps * 5
  return { debt, lead, risk, recovery, deployments: Math.max(1, Math.floor(168 / lead)), gaps }
}
export const days = (d: Design, i: number) =>
  Math.min(i + 1, 5) * 36 +
  d.cleanup * 7 +
  Number(d.pipeline) * 18 +
  Number(d.owners) * 21 +
  Number(d.contracts) * 10 +
  Number(d.salt) * 12 +
  Number(d.reserved) * 7 +
  Math.ceil(d.shards / 4) * 2
export function bill(o: Origin, d: Design, s: Scenario = standard) {
  const scale = s.customers / 100
  const items = {
    'Regional foundation': Math.round((o.cost * 0.38 * s.regions) / 6),
    Compute: Math.round(d.servers * (d.reserved ? 580 : 820) + (d.elastic ? d.burst * 165 : 0)),
    'Storage tiers': Math.round(scale * (315000 - 2500 * d.archive)),
    'Database copies': d.shards * d.replicas * 3800,
    'Network transfer': Math.round((100 - d.cache) * 7200 * scale),
    'Edge memory': d.cache * 1250,
    'Workers and queues': d.workers * 2100 + (d.queue ? 24000 : 0),
    'Logs and monitoring': d.logs * 1250 + (d.observe ? 30000 : 0),
    'Backups and failover': (d.backup ? 44000 : 0) + (d.standby ? 85000 : 0),
  }
  const cost = Object.values(items).reduce((x, y) => x + y, 0)
  return { items, cost, unit: cost / s.customers }
}
export const tables = ['Customers', 'Bookings', 'Payments', 'Search history', 'Audit records']
export const records = [100, 480, 420, 2800, 1200]
export function scenario(a: Command): Scenario {
  if (a.mode) return a.scenario
  const i = a.history.length
  return i < 4
    ? {
        ...standard,
        customers: 60 + i * 10,
        peak: [Math.max(834, Math.ceil(forecast(a.forecast).peak / 1000)), 3500, 5000, 6000][i],
      }
    : standard
}
export const reference: Design = {
  ...defaults,
  team: [16, 24, 20, 16, 18, 14, 14, 18],
  servers: 300,
  burst: 1400,
  elastic: true,
  cache: 94,
  shards: 24,
  replicas: 2,
  archive: 70,
  salt: true,
  reserved: true,
  logs: 30,
  workers: 40,
  queue: true,
  breaker: true,
  keys: true,
  quota: true,
  guard: true,
  standby: true,
  fence: true,
  observe: true,
  rollback: true,
  waiting: true,
  reconcile: true,
  owners: true,
  contracts: true,
  pipeline: true,
  oncall: true,
  cleanup: 6,
}
// Demand and capacity are in thousands of requests per second. Backlogs are counts.
export function simulate(o: Origin, p: Plan, s = standard, stage = 4) {
  let idx = 0,
    failed = 0,
    total = 0,
    blocked = 0,
    waiting = 0,
    queued = 0,
    peakWait = 0,
    maxPending = 0,
    maxQueue = 0,
    p95 = 0,
    p99 = 0,
    duplicates = 0,
    charges = 0,
    lost = 0,
    violations = 0,
    rto = 0,
    age = 0,
    cost = 0,
    slowTicks = 0,
    over = 0
  const meta = p.map(({ d }) => ({ team: delivery(d, o), cost: bill(o, d, s).cost }))
  const phase = s.seed % 11,
    scale = s.severity / 2
  const frames = Array.from({ length: 241 }, (_, i) => {
    if (p[idx + 1]?.at === i) idx++
    const d = p[idx].d,
      { team, cost: spend } = meta[idx],
      m = Math.floor(i / 12)
    const on = (start: number, end: number) =>
      stage === 4 && s.severity > 0 && m >= start && m < end
    const rate = [
      0.08, 0.14, 0.28, 0.32, 0.35, 0.42, 0.46, 0.55, 0.6, 0.58, 0.66, 0.63, 0.65, 0.61, 0.7, 1,
      0.96, 0.78, 0.44, 0.22, 0.08,
    ][m]
    const input = Math.max(
      1,
      Math.round(s.peak * (rate === 1 ? 1 : rate * (0.94 + 0.06 * Math.sin((i + phase) * 0.7)))),
    )
    const pay = on(6, 11) && !d.breaker
    const retry = pay ? Math.ceil(input * scale * (on(7, 11) ? 0.72 : 0.18)) : 0
    const partner =
      on(8, 11) && s.partners && !d.quota
        ? Math.ceil(input * 0.27 * scale * (s.partners / 8) * Math.max(1, 150 / o.allowance))
        : 0
    const demand = input + partner
    const rejected =
      on(8, 11) && d.quota
        ? Math.ceil(input * 0.27 * scale * (s.partners / 8) * Math.max(1, 150 / o.allowance))
        : 0
    const hit = Math.max(0, d.cache - (on(3, 6) && !d.queue ? 50 : 0))
    const ratio = 1 - hit * 0.006
    const outage = on(10, 17),
      hot = stage >= 1 && m >= 4 && m < 18 && !d.salt
    const recovering = outage && (!d.standby || s.regions === 1 || age < team.recovery)
    if (outage) age += 5
    else age = 0
    if (recovering) rto = Math.max(rto, age)
    const autoscale = d.elastic && (i >= 12 || d.waiting)
    const servers = d.servers + (autoscale ? d.burst : 0)
    const compute =
      servers * 5 * (recovering ? Math.max(0, 1 - Math.max(1, Math.floor(scale)) / s.regions) : 1)
    const db = d.shards * 200 * (hot ? 0.18 : 1) * (d.replicas >= 2 ? 1 : 0.75)
    const capacity = Math.max(0, Math.floor((Math.min(compute, db) - retry) / ratio))
    const incoming = demand * 5000,
      slots = capacity * 5000,
      dt = i === 240 ? 0 : 1
    const arrived = incoming + waiting,
      served = Math.min(slots, arrived),
      spill = arrived - served
    const hold = d.waiting ? Math.min(spill, s.peak * 1000 * 30) : 0
    const incompatible =
      ((stage === 3 && m >= 9 && m < 12) || on(9, 12)) && !(d.contracts && d.rollback)
    const stale = on(17, 19) && !d.reconcile
    const dropped =
      spill -
      hold +
      Math.round(
        served * Math.min(1, (pay ? 0.06 : 0) + (incompatible ? 0.18 : 0) + (stale ? 0.04 : 0)),
      )
    const utilization = Math.min(3, (demand + retry) / Math.max(1, capacity))
    const latency = Math.round(
      65 +
        utilization * 88 +
        team.debt +
        Number(pay) * 430 +
        Number(hot) * 340 +
        Number(on(11, 14) && !d.fence) * 320,
    )
    const tail = Math.round(
      latency * 1.75 + (incompatible ? 550 : 0) + (on(13, 16) && !d.observe ? 350 : 0),
    )
    if (dt) {
      waiting = hold
      const receipts = Math.round(served * 0.025 * (on(5, 8) && !d.queue ? 3 : 1))
      queued = Math.max(0, queued + receipts - d.workers * 7500 * 5)
      if (queued && !d.queue) {
        lost += queued
        queued = 0
      }
      if (on(12, 13) && !d.guard) duplicates += Math.ceil(demand / 200)
      if (on(6, 11) && !d.keys) charges += Math.ceil(demand / 500)
      if (outage && !d.backup) lost += 50
      if (stale && !d.fence) lost += 100
      if (on(11, 14) && s.policy && !d.fence) violations++
      total += incoming
      blocked += rejected * 5000
      failed += dropped
      maxPending = Math.max(maxPending, waiting)
      maxQueue = Math.max(maxQueue, queued)
      peakWait = Math.max(peakWait, Math.ceil(waiting / Math.max(1, capacity * 1000)))
      p95 = Math.max(p95, latency)
      p99 = Math.max(p99, tail)
      cost = Math.max(cost, spend)
      if (spend > s.budget) over++
      if (latency > 200) slowTicks++
    }
    return {
      i,
      d,
      input,
      demand,
      capacity,
      servers,
      retry,
      rejected,
      waiting,
      queued,
      latency,
      tail,
      dropped,
      failed,
      duplicates,
      charges,
      lost,
      violations,
      spend,
      utilization,
      hot,
      pay,
      recovering,
      incompatible,
      stale,
    }
  })
  const success = 100 * (1 - (failed + waiting) / total)
  const satisfaction = Math.max(
    0,
    100 -
      Math.ceil(
        (100 - success) * 3 +
          peakWait +
          slowTicks / 12 +
          p95 / 120 +
          (lost || charges || duplicates || queued ? 20 : 0),
      ),
  )
  const team = delivery(last(p), o)
  return {
    frames,
    staff: people(last(p)),
    total,
    failed,
    blocked,
    waiting,
    queued,
    maxPending,
    maxQueue,
    peakWait,
    success,
    satisfaction,
    duplicates,
    charges,
    lost,
    violations,
    p95,
    p99,
    rto,
    cost,
    over,
    team,
  }
}
export type Result = ReturnType<typeof simulate>
export function trace(r: Result) {
  const f = r.frames[228],
    d = f.d
  return [
    f.capacity >= f.demand,
    d.observe,
    d.cache >= 85,
    !f.waiting && d.waiting,
    d.guard && !f.duplicates,
    d.breaker && d.keys && !f.charges,
    d.fence && !f.lost && !f.violations,
    d.queue && !f.queued,
    d.quota && d.contracts && d.reconcile,
    !f.dropped && r.success >= 99.99,
  ]
}
export const integrity = (r: Result) =>
  !(r.duplicates + r.charges + r.lost + r.violations + r.queued + r.waiting)
export function checks(a: Command, r: Result): [string, boolean, number][] {
  const i = a.history.length,
    d = last(a.live),
    s = scenario(a)
  const out: [string, boolean, number][] = [
    [
      'Forecast 100M and provide headroom',
      +a.estimate === forecast(a.forecast).servers &&
        d.elastic &&
        d.servers >= forecast(a.forecast).servers,
      1,
    ],
    ['Finish in 365 days with 140 engineers', days(d, i) <= 365 && people(d) === 140, 4],
  ]
  if (i >= 1)
    out.push(
      ['Benchmark equivalent queries', !!a.proof, 2],
      [
        'Spread hot inventory and protect receipts',
        d.shards >= 12 && d.salt && d.queue && !r.queued && !r.lost,
        2,
      ],
    )
  if (i >= 2)
    out.push([
      'Archive ≥50% and lower unit cost',
      d.archive >= 50 && d.backup && r.cost <= s.budget && r.cost / s.customers < oUnit(a),
      3,
    ])
  if (i >= 3)
    out.push(
      [
        'Recover Friday and assign owners',
        a.rollbackTest && d.owners && d.pipeline && d.contracts && d.rollback,
        4,
      ],
      ['On-call coverage and debt ≤20%', d.oncall && d.team[5] >= 14 && r.team.debt <= 20, 4],
    )
  if (i === 4)
    out.push(
      ['No duplicates, gaps or pending work', integrity(r), 5],
      ['Recovery <60 s · P95 <200 · P99 <500 ms', r.rto < 60 && r.p95 < 200 && r.p99 < 500, 5],
      ['Deliver Anaya’s ticket', a.step === 10 && trace(r).every(Boolean), 6],
    )
  out.push(['99.99% success and 95% satisfaction', r.success >= 99.99 && r.satisfaction >= 95, 5])
  return out
}
export const oUnit = (a: Command) => a.origin.cost / 50
export function launch(a: Command) {
  if (a.mode || a.history.length >= 5) return a
  const r = simulate(a.origin, a.live, scenario(a), a.history.length)
  if (!checks(a, r).every((x) => x[1])) return a
  const history = [...a.history, a.live]
  return { ...a, history, live: history.length === 5 ? a.live : plan(last(a.live)), pins: [] }
}
export const battles = ['Balanced', 'Speed', 'Efficiency', 'Reliability', 'Recovery', 'Blind']
export function rank(r: Result, s: Scenario, mode: number) {
  if (
    r.staff > s.staff ||
    !integrity(r) ||
    r.cost > s.budget ||
    r.success < 99.99 ||
    r.rto >= 60 ||
    r.team.debt > 20 ||
    r.satisfaction < 95 ||
    r.p95 >= 200 ||
    r.p99 >= 500
  )
    return -1
  return (
    10000000 -
    Math.round(
      [
        r.cost / 100 + r.p95 * 80 + r.rto * 50,
        r.p95 * 1000 + r.p99,
        r.cost,
        (100 - r.success) * 100000 + r.p99,
        r.rto * 1000 + r.p95,
        r.cost / 200 + r.p99 * 40,
      ][mode],
    )
  )
}
export function optimize(o: Origin, s: Scenario, mode: number) {
  let score = -Infinity,
    best = reference
  for (const servers of [250, 400])
    for (const burst of [1000, 1500, 2000])
      for (const shards of [12, 20, 32])
        for (const cache of [88, 96]) {
          const d = {
            ...reference,
            servers,
            burst,
            shards,
            cache,
            team:
              s.staff >= 140
                ? reference.team
                : reference.team.map((x, j) => Math.floor(s.staff / 8) + Number(j < s.staff % 8)),
          }
          const value = rank(simulate(o, plan(d), s), s, mode)
          if (value > score) {
            score = value
            best = d
          }
        }
  return best
}
