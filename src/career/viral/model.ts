import type { Progress } from '../first/model.ts'
export const missions = [
  'The Viral Spike',
  'The Same Question',
  'The Uneven Load',
  'The Waiting Game',
  'The Biggest Night',
]
export const targets = [20000, 35000, 50000, 75000, 100000]
export const awards = [
  'Scale Master',
  'Cache Architect',
  'Traffic Controller',
  'Queue Commander',
  'Incident Commander',
]
export const policies = [
  'Round robin',
  'Weighted',
  'Least connections',
  'Consistent hashing',
  'Adaptive',
]
export const jobs = ['Email', 'Invoice', 'Analytics', 'Notification']
export const defaults = {
  servers: 2,
  size: 1,
  auto: false,
  threshold: 75,
  cache: 0,
  ttl: 60,
  invalidate: false,
  shield: false,
  lru: true,
  route: 0,
  health: false,
  weak: false,
  fault: false,
  lag: 0,
  traffic: 100,
  paused: false,
  workers: 0,
  retry: false,
  dedup: false,
  timeout: false,
  outbox: false,
  asyncMask: 0,
}
export type Design = typeof defaults
export type Edit = { at: number; d: Design }
export type Origin = { active: number; cost: number; plan: string; initial: Design; quick: boolean }
export type Evidence = { query: string; ms: number; top: number[]; engine: string }
export type CareerRun = {
  origin: Origin
  edits: Edit[]
  pin?: Edit[]
  records: { edits: Edit[]; retained: number; debt: string[]; spend: number; score: number }[]
  sql?: Evidence
  answers: number[]
  reflection: string
  promoted: boolean
}
export function start(first?: Progress, plan = 'Practice release'): CareerRun {
  const r = first?.runs.at(-1),
    d = r?.config
  const initial = {
    ...defaults,
    servers: d?.servers ?? 2,
    cache: d?.cache ? 20 : 0,
    invalidate: !!d?.guard,
    dedup: d?.dedup ?? false,
  }
  return {
    origin: { active: r?.active ?? 9500, cost: r?.cost ?? 660, plan, initial, quick: !r },
    edits: [{ at: 0, d: initial }],
    records: [],
    answers: [],
    reflection: '',
    promoted: false,
  }
}
export const bounds = {
  servers: [1, 12],
  size: [1, 3],
  threshold: [50, 95],
  cache: [0, 100],
  ttl: [10, 120],
  route: [0, 4],
  lag: [0, 400],
  traffic: [50, 150],
  workers: [0, 12],
  asyncMask: [0, 15],
}
function design(d: Design) {
  return (
    !!d &&
    Object.keys(defaults).every((k) => {
      if (!Object.hasOwn(bounds, k)) return typeof d[k as keyof Design] === 'boolean'
      const key = k as keyof typeof bounds,
        n = d[key],
        [lo, hi] = bounds[key]
      return Number.isInteger(n) && n >= lo && n <= hi
    })
  )
}
function timeline(items: Edit[]) {
  return (
    Array.isArray(items) &&
    items.length > 0 &&
    items.length <= 61 &&
    items.every(
      (v, i) =>
        v &&
        design(v.d) &&
        Number.isInteger(v.at) &&
        v.at <= 60 &&
        (i ? v.at > items[i - 1].at : v.at === 0),
    )
  )
}
export function validViral(v: CareerRun) {
  const num = (x: number) => Number.isFinite(x) && x >= 0
  return (
    !!v?.origin &&
    design(v.origin.initial) &&
    num(v.origin.cost) &&
    num(v.origin.active) &&
    v.origin.active <= 10000 &&
    typeof v.origin.plan === 'string' &&
    typeof v.origin.quick === 'boolean' &&
    timeline(v.edits) &&
    (!v.pin || timeline(v.pin)) &&
    Array.isArray(v.records) &&
    v.records.length <= 5 &&
    v.records.every(
      (r) =>
        r &&
        timeline(r.edits) &&
        [r.retained, r.spend, r.score].every(num) &&
        Array.isArray(r.debt) &&
        r.debt.every((x) => typeof x === 'string'),
    ) &&
    typeof v.reflection === 'string' &&
    typeof v.promoted === 'boolean' &&
    (!v.promoted || v.records.length === 5) &&
    Array.isArray(v.answers) &&
    v.answers.every((a) => Number.isInteger(a) && a >= -1 && a <= 2) &&
    (!v.sql ||
      (num(v.sql.ms) &&
        typeof v.sql.query === 'string' &&
        typeof v.sql.engine === 'string' &&
        Array.isArray(v.sql.top) &&
        v.sql.top.length === 10 &&
        v.sql.top.every(num)))
  )
}
export const stamp = (i: number) =>
  String(Math.floor(i / 12)).padStart(2, '0') + ':' + String((i * 5) % 60).padStart(2, '0')
export const revise = (edits: Edit[], at: number, d: Design) => [
  ...edits.filter((e) => e.at < at),
  { at, d },
]
// Run an access trace in a bounded local cache. Re-insertion moves a key
// to the newest position for LRU. FIFO keeps its original insertion order.
export function cacheTrace(capacity: number, lru: boolean) {
  const keys = new Set<number>()
  return [1842, 24, 1842, 71, 1842, 24].map((key) => {
    const found = keys.has(key)
    if (lru) keys.delete(key)
    keys.add(key)
    if (keys.size > capacity) keys.delete(keys.values().next().value!)
    return { key, found, keys: [...keys] }
  })
}
// Rendezvous hashing assigns each partition to its highest scoring live node.
// Removing a node only reassigns its own partitions.
export function owner(key: number, live: boolean[]) {
  let best = -1,
    selected = -1
  live.forEach((up, j) => {
    if (!up) return
    let x = Math.imul(key + 31, 2654435761) ^ Math.imul(j + 1, 1597334677)
    x = Math.imul(x ^ (x >>> 16), 2246822507)
    const score = (x ^ (x >>> 13)) >>> 0
    if (score > best) {
      best = score
      selected = j
    }
  })
  return selected
}
// Deterministic 5-second buckets. Capacity is requests per second. A slow node
// holds connections longer, so least-connections routing gives it less traffic.
export function simulate(stage: number, edits: Edit[], origin: Origin) {
  let pending = 0,
    dead = 0,
    sent = 0,
    created = 0,
    duplicates = 0,
    lost = 0,
    gross = 0,
    orders = 0,
    total = 0,
    failed = 0,
    stale = 0,
    extra = 0,
    prev = 0,
    autoAt = -1,
    edit = 0
  const frames = Array.from({ length: 61 }, (_, i) => {
    if (edits[edit + 1]?.at === i) edit++
    const d = edits[edit].d
    const peak = [4800, 5200, 5800, 5800, 7200][stage]
    const base =
      i < 6
        ? 480
        : i < 42
          ? peak
          : i < 48
            ? 2200
            : i < 54
              ? Math.round(peak * 1.15)
              : i < 60
                ? 1200
                : 480
    const demand = Math.round((base * d.traffic) / 100)
    if (!d.auto) {
      extra = 0
      autoAt = -1
    } else if (i === autoAt) {
      extra++
      autoAt = -1
    } else if (prev > d.threshold && autoAt < 0) autoAt = i + 2
    else if (prev < 30 && extra > 0) extra--
    const count = Math.min(12, d.servers + extra)
    const crash = d.fault || (stage >= 2 && i >= 18 && i < 42)
    const cap = Array.from({ length: count }, (_, j) =>
      j === 0 && crash
        ? 0
        : Math.round(
            (1100 * d.size * ((stage >= 2 || d.weak) && j === 1 ? 0.45 : 1)) /
              (j === 2 ? 1 + d.lag / 100 : 1),
          ),
    )
    const shards = cap.map(() => 0)
    if (d.route === 3) {
      const live = cap.map((c) => !!c || !d.health)
      for (let k = 0; k < 128; k++) {
        const node = owner(k, live)
        if (node >= 0) shards[node] += k === 0 ? 32 : 1
      }
    }
    const weights = cap.map((c, j) => {
      if (!c && d.health) return 0
      const capacity = c || 1100 * d.size
      return [
        1,
        j === 1 && (stage >= 2 || d.weak) ? 0.45 : 1,
        Math.sqrt(capacity),
        shards[j],
        capacity,
      ][d.route]
    })
    const sum = weights.reduce((a, b) => a + b, 0)
    let assigned = 0,
      cumulative = 0
    const loads = weights.map((w) => {
      cumulative += w
      const next = Math.round((demand * cumulative) / (sum || 1)),
        v = next - assigned
      assigned = next
      return v
    })
    const served = cap.reduce((n, c, j) => n + Math.min(c, loads[j]), 0)
    const cpu =
      (100 * demand) /
      Math.max(
        1,
        cap.reduce((a, b) => a + b, 0),
      )
    prev = cpu
    const expiry = i === 12 || (i * 5) % d.ttl === 0
    const hit = d.cache
      ? Math.min(0.94, 0.42 + 0.007 * d.cache) *
        (d.lru ? 1 : 0.88) *
        (expiry && !d.shield ? 0.12 : 1)
      : 0
    const old =
      !!hit && !d.invalidate && i >= 14 && Math.floor((i * 5) / d.ttl) === Math.floor(69 / d.ttl)
    const reads = Math.round(served * (1 - hit)),
      db = stage ? 1750 : 8000
    const ok = served - Math.max(0, reads - db)
    const slow = stage === 4 && i >= 24 && i < 42,
      offline = stage >= 3 && i >= 30 && i < 36
    const sync = jobs.filter((_, j) => !(d.asyncMask & (1 << j))).length
    const latency = Math.round(
      48 +
        Math.min(cpu, 200) * 0.46 +
        (1 - hit) * 65 +
        (stage >= 3 ? sync * 180 : 0) +
        (slow ? (d.timeout ? 35 : 850) : 0) +
        (offline && !(d.asyncMask & 1) ? 1200 : 0) +
        (d.lag && loads[2] ? d.lag : 0) +
        8000 * (1 - ok / demand),
    )
    const dt = i === 60 ? 0 : 5
    const bookings = Math.floor(ok * 0.025) * dt
    total += demand * dt
    failed += (demand - ok) * dt
    orders += bookings
    gross += bookings * (i < 14 || old ? 999 : 1499)
    if (old) stale += Math.round(ok * hit) * dt
    if (slow && !d.dedup) duplicates += Math.ceil(bookings * 0.03)
    const dropped = i === 18 && stage >= 3 && !d.outbox ? Math.ceil(bookings * 0.2) : 0
    lost += dropped
    const added = bookings * (4 - sync)
    created += added
    pending += added - (d.asyncMask & 1 ? dropped : 0)
    if (offline && d.asyncMask & 1) {
      const blocked = bookings
      pending -= blocked
      if (d.retry) dead += blocked
      else lost += blocked
    }
    if (!offline && d.retry) {
      pending += dead
      dead = 0
    }
    const done = d.paused ? 0 : Math.min(pending, d.workers * 110 * dt)
    sent += done
    pending -= done
    const spend =
      origin.cost +
      Math.max(0, count - origin.initial.servers) * 210 +
      count * (d.size - 1) * 240 +
      d.cache * 4 +
      d.workers * 110 +
      Number(d.health) * 70 +
      Number(d.shield) * 85 +
      Number(d.outbox) * 90 +
      Number(d.timeout) * 100
    return {
      i,
      d,
      demand,
      loads,
      cap,
      cpu,
      reads,
      db,
      hit,
      old,
      offline,
      slow,
      latency,
      spend,
      pending,
      dead,
      sent,
      created,
      lost,
      gross,
      orders,
      duplicates,
      total,
      failed,
      stale,
      ok,
      served,
    }
  })
  const last = frames[60],
    peak = (key: 'latency' | 'spend' | 'reads' | 'demand') => Math.max(...frames.map((f) => f[key]))
  const errors = (100 * last.failed) / last.total,
    ms = peak('latency'),
    cost = peak('spend')
  const score = Math.max(
    0,
    100 -
      Math.ceil(
        errors * 2 +
          ms / 60 +
          (last.stale ? 20 : 0) +
          (last.lost || last.duplicates ? 25 : 0) +
          (last.pending + last.dead ? 15 : 0),
      ),
  )
  const debt = [
    !last.d.auto ? 'Manual capacity' : '',
    !last.d.shield ? 'Cold cache exposure' : '',
    !last.d.health ? 'No health checks' : '',
    !last.d.outbox ? 'Unprotected confirmations' : '',
    !last.d.retry ? 'No mail retries' : '',
  ].filter(Boolean)
  return { frames, last, ms, cost, errors, score, debt, peak: peak('demand') }
}
export type Result = ReturnType<typeof simulate>
export function checks(stage: number, r: Result, sql?: Evidence): [string, boolean][] {
  const l = r.last
  const rules: [string, boolean][] = [
    ['Keep the original traffic or higher', r.frames.every((f) => f.d.traffic >= 100)],
    ['Peak spend ≤ 5,000 credits', r.cost <= 5000],
    ['Serve every request at the app layer', r.frames.every((f) => f.served === f.demand)],
  ]
  if (stage >= 1)
    rules.push(
      ['Verify the top ten events in SQL', !!sql],
      ['Keep reads within database capacity', r.frames.every((f) => f.reads <= f.db)],
      ['No stale price views', !l.stale],
    )
  if (stage >= 2)
    rules.push([
      'Route around failed nodes',
      r.frames.every((f) => f.cap.every((c, i) => c || !f.loads[i])),
    ])
  if (stage >= 3)
    rules.push(
      ['Move all four background tasks off checkout', r.frames.every((f) => f.d.asyncMask === 15)],
      [
        'Drain mail and protect confirmed orders',
        !!l.created && !l.pending && !l.dead && !l.lost && l.sent === l.created,
      ],
    )
  if (stage >= 4)
    rules.push(
      ['No repeat charges', !l.duplicates],
      ['Peak P95 < 250 ms and errors < 1%', r.ms < 250 && r.errors < 1],
      ['Satisfaction above 85%', r.score > 85],
    )
  return rules
}
export function advance(v: CareerRun, r: Result) {
  const i = v.records.length
  if (i >= 5 || checks(i, r, v.sql).some((x) => !x[1])) return v
  const active = v.records.at(-1)?.retained ?? v.origin.active
  const retained =
    targets[i] - (targets[i - 1] ?? 10000) + Math.round(active * (0.9 + r.score / 1000))
  return {
    ...v,
    records: [
      ...v.records,
      { edits: v.edits, retained, debt: r.debt, spend: r.cost, score: r.score },
    ],
    pin: undefined,
    edits: [{ at: 0, d: r.last.d }],
  }
}
export const query =
  'SELECT event_id, COUNT(*) AS total_bookings FROM bookings GROUP BY event_id ORDER BY total_bookings DESC, event_id LIMIT 10'
export function safeSQL(sql: string) {
  if (
    sql.length > 600 ||
    !/^select event_id *, *count *\( *\* *\) as total_bookings from bookings group by event_id order by total_bookings desc *, *event_id(?: asc)? limit 10;?$/i.test(
      sql.trim().replace(/\s+/g, ' '),
    )
  )
    throw Error(
      'Use the top-ten template. Count bookings, group by event_id and sort ties by event_id.',
    )
  return sql
}
