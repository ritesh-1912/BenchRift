import type { CareerRun } from '../viral/model.ts'
export const modules = [
  'Users',
  'Events',
  'Bookings',
  'Payments',
  'Offers',
  'Notifications',
  'Analytics',
]
export const tasks = [
  'Refactor pricing',
  'Publish contracts',
  'Backfill tables',
  'Test both versions',
  'Rehearse launch',
]
export const staff = ['You', 'Kabir', 'Ananya', 'Arjun', 'Meera']
export const specialties = ['Architecture', 'Backend', 'Database', 'Frontend', 'Reliability']
export const titles = [
  'The Spaghetti Code',
  'The Great Separation',
  'The Database Divorce',
  'The Impossible Deployment',
  'The Million Customer Test',
]
export const goals = [200000, 350000, 500000, 750000, 1000000]
export const tabs = [
  'Overview',
  'Repository',
  'Architecture',
  'Database',
  'Deployments',
  'Team',
  'Finance',
  'Time Machine',
  'Pull request',
  'Portfolio',
]
export const strategies = ['All at once', 'Rolling', 'Blue-green', 'Canary', 'Shadow']
export const stores = ['Shared tables', 'Private schemas', 'Database per service']
export const scenarios = ['Funded startup', 'Bootstrapped', 'Enterprise']
export const limits = [25000, 16500, 25000]
export const names = [
  'Normal traffic',
  'Campaign begins',
  'Movie rush',
  'Analytics scan',
  'Slow payments',
  'Hot partition',
  'Mixed API versions',
  'Queue backlog',
  'Customer retries',
  'Sports final',
  'Traffic falls',
  'Recovery',
  'Stable',
]
export const modes = ['Learn', 'Guided', 'Independent']
export const solutions = [
  'price - discount',
  'charge(amount, idempotencyKey)',
  "SELECT p.id FROM payments p LEFT JOIN bookings b ON p.booking_id = b.id WHERE p.status = 'SUCCESS' AND (b.id IS NULL OR b.status <> 'CONFIRMED') ORDER BY p.id",
]
export const guides = [
  'price - ____',
  'charge(amount, ____) ',
  solutions[2].replace('LEFT JOIN', '____').replace('IS NULL', '____'),
]
export function codeCheck(i: number, text: string) {
  const q = text.trim().replace(/;$/, '').replace(/\s+/g, ' ')
  if (i === 2)
    return (
      q.toLowerCase() === solutions[2].toLowerCase() &&
      q.includes("'SUCCESS'") &&
      q.includes("'CONFIRMED'")
    )
  return example(i, q).ok
}
// Interpret two small exercise grammars. No evaluation of arbitrary JavaScript.
export function example(i: number, text: string) {
  const q = text.trim().replace(/;$/, '')
  if (i === 0) {
    const expression = /^(price|discount)\s*([+-])\s*(price|discount)$/.exec(q)
    if (!expression)
      return { ok: false, message: 'Use price and discount with one + or - operator.' }
    for (const [price, discount, expected] of [
      [1500, 100, 1400],
      [999, 0, 999],
      [84, 84, 0],
    ]) {
      const read = (key: string) => (key === 'price' ? price : discount)
      const actual = read(expression[1]) + (expression[2] === '+' ? 1 : -1) * read(expression[3])
      if (actual !== expected)
        return {
          ok: false,
          message:
            '₹' +
            price +
            ' with ₹' +
            discount +
            ' off returned ₹' +
            actual +
            '. Expected ₹' +
            expected +
            '.',
        }
    }
    return {
      ok: true,
      message: '3 tests passed · ₹1,400 with discount · ₹999 unchanged · ₹0 full discount.',
    }
  }
  const call = /^charge\(\s*(amount|idempotencyKey)(?:\s*,\s*(amount|idempotencyKey))?\s*\)$/.exec(
    q,
  )
  if (!call) return { ok: false, message: 'Use charge with amount and idempotencyKey.' }
  const payments = new Map<string, number>()
  for (const id of ['A', 'A', 'B']) {
    if (call[1] !== 'amount') return { ok: false, message: 'The first argument must be a price.' }
    const key =
      call[2] === 'idempotencyKey' ? id : call[2] === 'amount' ? '1500' : 'attempt-' + payments.size
    if (!payments.has(key)) payments.set(key, 1500)
  }
  return {
    ok: payments.size === 2,
    message:
      '3 calls · ' +
      payments.size +
      ' purchases. ' +
      (payments.size === 2
        ? 'The repeated key reused the first charge.'
        : 'Expected two purchases. Reuse the same key only for a retry.'),
  }
}
export const freshDesign = {
  boundary: false,
  formula: false,
  contract: false,
  extract: 0,
  async: false,
  storage: 0,
  owners: [0, 1, 2, 2],
  replica: false,
  shards: 1,
  tests: false,
  deploy: 3,
  phase: 0,
  percent: 0,
  paused: false,
  fee: false,
  incident: false,
  rollback: 0,
  capacity: 4,
  workers: 3,
  breaker: false,
  compatible: false,
}
export type Design = typeof freshDesign
export type Source = {
  active: number
  base: number
  risks: string[]
  fleet: number
  workers: number
  quick: boolean
  plan: string
}
export type Proof = {
  rows: number
  found: number
  ms: number
  engine: string
  sql: string
  ids: number[]
  mismatches: number
}
export type Plan = { d: Design; day: number; team: number[]; scenario: number; sql?: Proof }
export type HQ = {
  source: Source
  work: Plan
  main: Plan
  history: Plan[]
  branches: { name: string; plan: Plan; stage: number }[]
  name: string
  tab: number
  pr: number
  answers: number[]
  reflection: string
  promoted: boolean
}
export function start(run?: CareerRun): HQ {
  const rec = run?.records[4],
    d = rec?.edits.at(-1)?.d
  const source = {
    active: rec?.retained ?? 97000,
    base: rec?.spend ?? 4145,
    risks: rec?.debt ?? ['Manual capacity'],
    fleet: d?.servers ?? 5,
    workers: d?.workers ?? 9,
    quick: !rec,
    plan: run?.origin.plan ?? 'Practice',
  }
  const work = {
    d: {
      ...freshDesign,
      capacity: Math.max(4, source.fleet),
      workers: Math.max(3, source.workers),
    },
    day: 0,
    team: [-1, -1, -1, -1, -1],
    scenario: 0,
  }
  return {
    source,
    work,
    main: work,
    history: [],
    branches: [],
    name: 'modernize',
    tab: 0,
    pr: 0,
    answers: [],
    reflection: '',
    promoted: false,
  }
}
export const split = (d: Design, i: number) => !!(d.extract & (1 << i))
export function graph(d: Design) {
  const edges = [
    [2, 0],
    [2, 1],
    [2, 3],
    [2, 4],
    [2, 5],
    [6, 2],
    [6, 3],
    [5, 0],
  ]
  if (!d.boundary) edges.push([4, 3], [3, 2], [4, 2])
  return edges
}
export function impact(d: Design, index: number) {
  const edges = graph(d),
    affected = new Set([index])
  for (let i = 0; i < modules.length; i++)
    for (const [a, b] of edges) if (affected.has(b)) affected.add(a)
  return [...affected]
}
export function schedule(p: Plan, s: Source) {
  const lanes = staff.map(() => 0),
    ends: number[] = []
  const jobs = tasks.map((name, i) => {
    const person = p.team[i],
      deps = [[], [0], [1], [1], [2, 3]][i]
    const begin = Math.max(0, lanes[person] || 0, ...deps.map((k) => ends[k]))
    const days = Math.ceil(
      ([7, 6 + count(p.d) * 3, 6 + p.d.storage * 2, p.d.tests ? 7 : 2, 5][i] +
        (i === 0 ? s.risks.length : 0)) *
        (person === i ? 1 : 1.6),
    )
    const end = begin + days
    ends.push(person < 0 ? Infinity : end)
    if (person >= 0) lanes[person] = end
    return { name, person, begin, days, end: ends[i], done: ends[i] <= p.day }
  })
  return jobs
}
export const count = (d: Design) => modules.filter((_, i) => split(d, i)).length
export const style = (d: Design) =>
  count(d)
    ? count(d) + (count(d) === 1 ? ' extracted service' : ' extracted services')
    : d.boundary
      ? 'Modular monolith'
      : 'Monolith'
export function risks(p: Plan, s: Source) {
  const d = p.d
  return [
    ['Code coupling', d.boundary ? 4 : 24],
    ['Shared writes', d.storage ? 2 : 20],
    ['Missing tests', d.tests ? 0 : 18],
    ['API compatibility', d.contract && d.compatible ? 0 : 15],
    ['Operations', Math.min(23, 3 * s.risks.length + count(d) * 3 + (d.breaker ? 0 : 6))],
  ] as const
}
export function simulate(p: Plan, s: Source) {
  const d = p.d,
    k = count(d),
    debt = risks(p, s).reduce((a, x) => a + x[1], 0)
  const cost =
    s.base +
    3250 +
    Math.max(0, d.capacity - s.fleet) * 740 +
    Math.max(0, d.workers - s.workers) * 190 +
    k * 1420 +
    d.storage * 720 +
    (d.shards - 1) * 660 +
    Number(d.replica) * 1150 +
    Number(d.tests) * 380 +
    Number(d.breaker) * 420 +
    Number(d.async) * 290 +
    [0, 150, 1900, 350, 950][d.deploy]
  let backlog = 0,
    requests = 0,
    failed = 0
  const frames = [
    4000, 16000, 26000, 32000, 35000, 38000, 40000, 41000, 43000, 50000, 23000, 8000, 4000,
  ].map((load, i) => {
    const db =
      22000 * d.shards * (i === 5 && d.shards < 4 ? 0.55 : 1) * (i === 3 && !d.replica ? 0.3 : 1)
    const cpu = d.capacity * 5000 * (i === 4 && !d.breaker && !split(d, 3) ? 0.46 : 1)
    const cap = Math.round(Math.min(db, cpu))
    const errors =
      Math.max(0, load - cap) +
      (i === 6 && !d.compatible ? Math.floor(Math.min(load, cap) * 0.25) : 0)
    const admitted = load - errors,
      dt = i === 12 ? 0 : 30
    backlog = Math.max(
      0,
      backlog + dt * (Math.floor(admitted * (i === 7 ? 0.08 : 0.025)) - d.workers * 280),
    )
    requests += load * dt
    failed += errors * dt
    const ms = Math.round(
      57 +
        debt * 0.65 +
        k * 12 +
        (load / Math.max(cap, 1)) * 95 +
        (i === 4 ? (d.breaker ? 24 : 650) : 0) +
        (i === 7 && !d.async ? 360 : 0) +
        Math.min(350, backlog / 80) +
        (errors * 1200) / load,
    )
    return {
      i,
      load,
      errors,
      ms,
      backlog,
      duplicates: i === 8 && !d.contract ? 120 : 0,
      lost: i === 7 && !d.async ? 32 : 0,
    }
  })
  const p95 = Math.max(...frames.map((f) => f.ms)),
    error = (100 * failed) / requests
  const score = Math.max(0, 100 - Math.ceil(error * 3 + p95 / 60 + debt / 10 + (backlog ? 10 : 0)))
  return { cost, debt, frames, p95, error, score, failed, requests, backlog }
}
export const steps = [
  'Expand schema',
  'Backfill prices',
  'Verify migration',
  'Shift traffic',
  'Retire legacy fields',
]
export function rollout(d: Design): Partial<Design> {
  if (d.paused || d.phase >= 5) return {}
  if (d.phase !== 3) return { phase: d.phase + 1 }
  const stages = [[100], [25, 50, 75, 100], [100], [5, 25, 50, 100], [10, 25, 100]][d.deploy]
  const percent = stages.find((x) => x > d.percent) ?? 100
  const incident = !d.fee && percent >= 25
  return { percent, incident, paused: incident, phase: percent === 100 && !incident ? 4 : 3 }
}
export function checks(h: HQ) {
  const p = h.work,
    s = h.source,
    d = p.d,
    i = h.history.length,
    r = simulate(p, s)
  const list: [string, boolean, number][] = [
    ['Remove the Offers cycle', d.boundary, 1],
    ['Pass discount tests', d.formula, 1],
    ['Assign and finish ' + tasks[Math.min(4, i)], schedule(p, s)[Math.min(i, 4)].done, 5],
    ['Finish within 90 days', p.day <= 90, 5],
    ['Stay within ' + limits[p.scenario] + ' credits', r.cost <= limits[p.scenario], 6],
  ]
  if (i >= 1)
    list.push(
      ['Publish retry-safe contract', d.contract, 2],
      ['Keep old clients compatible', d.compatible, 2],
    )
  if (i >= 2)
    list.push(
      ['Give each table its own writer', d.storage > 0 && d.owners.every((x, j) => x === j), 3],
      ['Reconcile records in DuckDB', !!p.sql && p.sql.mismatches === 0, 3],
    )
  if (i >= 3)
    list.push(
      ['Run integration tests', d.tests, 4],
      [
        'Finish migration and close the fee incident',
        d.phase === 5 && d.fee && !d.incident && d.percent === 100,
        4,
      ],
    )
  if (i >= 4)
    list.push(
      ['Peak P95 below 300 ms', r.p95 < 300, 7],
      ['Errors below 0.5%', r.error < 0.5, 7],
      [
        'Drain jobs and protect every booking',
        !r.backlog && r.frames.every((f) => !f.lost && !f.duplicates),
        7,
      ],
      ['Satisfaction above 90%', r.score > 90, 7],
      ['Enterprise requires isolated payments', p.scenario !== 2 || split(d, 3), 2],
    )
  return list
}
export function merge(h: HQ): HQ {
  if (h.pr !== 2 || h.history.length >= 5 || !checks(h).every((x) => x[1])) return h
  return {
    ...h,
    main: h.work,
    history: [...h.history, h.work],
    pr: 0,
    tab: [2, 3, 4, 7, 9][h.history.length],
    branches: [],
  }
}
export function validHQ(h: HQ) {
  const int = (x: number, max: number) => Number.isInteger(x) && x >= 0 && x <= max
  const str = (x: unknown) => typeof x === 'string'
  function plan(p: Plan) {
    const d = p?.d,
      q = p?.sql
    return (
      !!d &&
      Object.entries(freshDesign).every(
        ([k, val]) => Array.isArray(val) || typeof d[k as keyof Design] === typeof val,
      ) &&
      Array.isArray(d.owners) &&
      d.owners.length === 4 &&
      d.owners.every((x) => int(x, 3)) &&
      int(d.extract, 127) &&
      int(d.deploy, 4) &&
      int(d.phase, 5) &&
      int(d.percent, 100) &&
      int(d.capacity, 16) &&
      d.capacity > 0 &&
      int(d.shards, 6) &&
      d.shards > 0 &&
      int(d.workers, 16) &&
      int(d.storage, 2) &&
      int(p.scenario, 2) &&
      int(p.day, 90) &&
      Array.isArray(p.team) &&
      p.team.length === 5 &&
      p.team.every((x) => int(x + 1, 5)) &&
      (!q ||
        (int(q.rows, 1000000) &&
          int(q.found, q.rows) &&
          int(q.mismatches, q.rows) &&
          Array.isArray(q.ids) &&
          q.ids.every((x) => int(x, q.rows)) &&
          str(q.sql) &&
          str(q.engine) &&
          Number.isFinite(q.ms)))
    )
  }
  return (
    !!h?.source &&
    str(h.source.plan) &&
    Array.isArray(h.source.risks) &&
    h.source.risks.every(str) &&
    [h.source.fleet, h.source.active, h.source.base, h.source.workers].every(Number.isFinite) &&
    plan(h.work) &&
    plan(h.main) &&
    int(h.tab, 9) &&
    int(h.pr, 2) &&
    str(h.name) &&
    Array.isArray(h.history) &&
    h.history.length <= 5 &&
    h.history.every(plan) &&
    Array.isArray(h.branches) &&
    h.branches.every((b) => b && str(b.name) && plan(b.plan) && int(b.stage, 4)) &&
    Array.isArray(h.answers) &&
    h.answers.every((a) => int(a + 1, 3)) &&
    str(h.reflection) &&
    typeof h.promoted === 'boolean' &&
    (!h.promoted || h.history.length === 5)
  )
}
