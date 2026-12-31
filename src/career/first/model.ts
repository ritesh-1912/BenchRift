import type { State } from '../model.ts'
export const names = [
  'The Growing Crowd',
  'The Slowest Query',
  'The Endless Scroll',
  'The Connection Crisis',
  'The Ten Thousand Test',
]
export const goals = [500, 2000, 5000, 8000, 10000]
export const paths = ['GET /events/search', 'GET /events', 'POST /bookings', 'GET /profile']
export const methods = ['Everything', 'Offset', 'Cursor']
export const networks = ['Slow mobile', '4G', 'Wi-Fi', 'Broadband']
export const releases = ['Canary', 'Rolling', 'All at once']
export const guards = ['TTL only', 'Invalidate', 'Versioned', 'Bypass cache']
export const fmt = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 })
export const defaults = {
  servers: 2,
  per: 12,
  limit: 100,
  duration: 150,
  queue: 120,
  timeout: 500,
  traffic: 180,
  page: 20,
  network: 1,
  method: 0,
  guard: 0,
  strategy: 0,
  percent: 0,
  endpoint: 1,
  indexed: false,
  cache: false,
  monitor: false,
  dedup: false,
  leak: true,
  inspect: false,
  checked: false,
  paused: false,
}
export type Design = typeof defaults
export type Evidence = {
  query: string
  engine: string
  plan: string
  scan: number
  index: number
  rows: number
  mode: string
}
export type Run = {
  mission: number
  users: number
  active: number
  joined: number
  churn: number
  visitors: number
  abandoned: number
  score: number
  cost: number
  p95: number
  errors: number
  rollbacks: number
  config: Design
}
export type Progress = {
  quick: boolean
  d: Design
  runs: Run[]
  evidence?: Evidence
  exam: number[]
  reflection: string
  promoted: boolean
  rollbacks: number
}
export function init(s: State, quick = false): Progress {
  return {
    quick,
    d: {
      ...defaults,
      servers: quick ? 2 : s.servers,
      per: quick || s.plan === 0 ? 12 : 18,
      indexed: !quick && s.search > 0,
      cache: !quick && s.search === 2,
      monitor: !quick && s.done.includes(0),
      dedup: !quick && s.done.includes(1),
      traffic: quick ? 180 : 180 + s.level * 20 + (s.deal ? 0 : 20),
    },
    runs: [],
    exam: [],
    reflection: '',
    promoted: false,
    rollbacks: 0,
  }
}
export const ranges = {
  servers: [1, 10, 1],
  per: [1, 40, 1],
  limit: [20, 160, 10],
  duration: [50, 500, 50],
  queue: [0, 400, 20],
  timeout: [50, 1500, 50],
  traffic: [20, 600, 20],
  page: [5, 50, 5],
  network: [0, 3, 1],
  method: [0, 2, 1],
  guard: [0, 3, 1],
  strategy: [0, 2, 1],
  percent: [0, 100, 5],
  endpoint: [0, 3, 1],
} as const
export type Num = keyof typeof ranges
function validDesign(d: Design) {
  return (
    !!d &&
    Object.keys(defaults).every((k) => {
      const key = k as Num
      if (!(key in ranges)) return typeof d[key] === 'boolean'
      const [lo, hi, step] = ranges[key]
      return Number.isInteger(d[key]) && d[key] >= lo && d[key] <= hi && (d[key] - lo) % step === 0
    })
  )
}
export function validProgress(p: Progress) {
  const str = (a: unknown) => typeof a === 'string'
  const nums = (a: number[]) => a.every((v) => Number.isFinite(v) && v >= 0)
  const e = p?.evidence
  return (
    !!p &&
    validDesign(p.d) &&
    typeof p.quick === 'boolean' &&
    typeof p.promoted === 'boolean' &&
    str(p.reflection) &&
    nums([p.rollbacks]) &&
    Array.isArray(p.exam) &&
    p.exam.length <= 5 &&
    p.exam.every((x) => [-1, 0, 1, 2].includes(x)) &&
    (!e || ([e.query, e.plan, e.engine, e.mode].every(str) && nums([e.scan, e.index, e.rows]))) &&
    Array.isArray(p.runs) &&
    p.runs.every(
      (r) =>
        r &&
        goals[r.mission] &&
        validDesign(r.config) &&
        nums([
          r.rollbacks,
          r.users,
          r.active,
          r.joined,
          r.churn,
          r.visitors,
          r.abandoned,
          r.score,
          r.cost,
          r.p95,
          r.errors,
        ]) &&
        r.users <= 10000 &&
        r.active <= r.users,
    )
  )
}
export function mission(p: Progress) {
  const users = p.runs.at(-1)?.users ?? 100
  return goals.filter((n) => n <= users).length
}
// Simulate one arrival batch every 50 ms. Connections remain occupied until their queries finish.
export function pool(d: Design) {
  const slots = Math.min(d.limit, d.per * d.servers)
  const busy = Array<number>(slots).fill(0)
  let lost = 0,
    rejected = 0,
    completed = 0,
    arrivals = 0,
    held = 0
  const waiting: number[] = [],
    waits: number[] = []
  const frames = Array.from({ length: 200 }, (_, tick) => {
    for (let i = 0; i < slots; i++)
      if (busy[i] === tick && tick > 0) {
        completed++
        if (d.leak && tick >= 40 && completed % 5 === 0) {
          busy[i] = Infinity
          lost++
        }
      }
    const add = d.traffic / 20
    arrivals += add
    while (waiting.length && (tick - waiting[0]) * 50 >= d.timeout) {
      waiting.shift()
      rejected++
    }
    for (let i = 0; i < add; i++) waiting.push(tick)
    for (let i = 0; i < slots && waiting.length; i++)
      if (busy[i] <= tick) {
        waits.push((tick - waiting.shift()!) * 50)
        busy[i] = tick + d.duration / 50
      }
    if (waiting.length > d.queue) {
      rejected += waiting.length - d.queue
      waiting.length = d.queue
    }
    const used = busy.filter((t) => t > tick).length
    held += used
    return { lost, used, waiting: waiting.length, rejected, completed }
  })
  waits.sort((a, b) => a - b)
  return {
    frames,
    slots,
    arrivals,
    util: held / (slots * 2),
    wait: waits[Math.ceil(waits.length * 0.95) - 1] || 0,
    errors: (100 * rejected) / arrivals,
    end: frames[199],
  }
}
export function stats(d: Design, s: State, quick: boolean) {
  const q = pool(d)
  const lookup = d.indexed ? 64 : 510
  const kb = d.method === 0 ? 12000 : d.page * 1.2
  const payload = Math.ceil(kb / [0.4, 1.5, 6, 12][d.network])
  const trace = [
    8,
    5,
    12,
    q.wait,
    d.cache && d.guard !== 3 ? 22 : lookup,
    15,
    Math.ceil(12 + payload * 0.4),
  ]
  const latencies = [
    trace.reduce((a, b) => a + b),
    Math.round(46 + payload + (d.method === 1 ? 80 : 0)),
    90 + q.wait,
    62,
  ]
  const cost =
    120 +
    d.servers * 80 +
    d.limit * 2 +
    (d.indexed ? 45 : 0) +
    (d.cache ? 70 : 0) +
    (d.monitor ? 40 : 0) +
    (d.dedup ? 25 : 0) +
    (quick ? 0 : [0, 85, 100][s.hire]) +
    (quick ? 0 : s.plan * 30)
  const stale = d.cache && d.guard === 0 && d.percent > 0
  const risk = stale ? Math.ceil(d.percent * 2) : 0
  const p95 = Math.max(...latencies)
  return {
    q,
    kb,
    trace,
    latencies,
    cost,
    p95,
    risk,
    duplicates: d.dedup ? 0 : 6,
    errors: q.errors,
    price: stale ? 799 : 999,
  }
}
export type Stats = ReturnType<typeof stats>
export function gate(p: Progress, r: Stats) {
  const d = p.d,
    i = mission(p)
  if (i === 0)
    return !d.monitor
      ? 'Enable tracing to capture the complaint.'
      : d.endpoint !== 0
        ? 'Find the search request in Isha’s complaint.'
        : !d.inspect
          ? 'Open the trace and select the database delay.'
          : ''
  if (i === 1)
    return !p.evidence
      ? 'Verify the 20 cheapest upcoming events on both catalogs.'
      : !d.indexed
        ? 'Deploy the verified index.'
        : ''
  if (i === 2)
    return d.method !== 2 || !d.checked
      ? 'Use Cursor and run the catalog change test.'
      : r.kb > 36
        ? 'Reduce each page to 30 events or fewer.'
        : ''
  if (i >= 5) return 'All campaigns complete.'
  if (d.leak) return 'Release connections on the error path.'
  if (d.servers * d.per > d.limit) return 'Potential connections exceed the database limit.'
  if (r.q.util > 85 || r.errors > 1 || r.q.end.waiting || d.traffic < 180)
    return 'Test at least 180 requests/s. Keep utilization at most 85%, rejections at most 1% and drain the wait queue.'
  if (i === 3) return ''
  if (!d.indexed || !d.monitor || d.method !== 2 || !d.checked || r.kb > 36)
    return 'Keep tracing, verified indexed search and small tested cursor pages.'
  if (d.percent !== 100 || d.paused) return 'Finish a 100% rollout.'
  if (r.risk || r.duplicates) return 'Protect price freshness and booking retries.'
  if (r.p95 > 200 || r.cost > 1200) return 'Meet 200 ms P95 and the 1,200 credit budget.'
  return ''
}
export function forecast(p: Progress, r: Stats): Run {
  const last = p.runs.at(-1),
    users = last?.users ?? 100,
    active = last?.active ?? 100,
    i = mission(p)
  const need = (goals[i] ?? users) - users
  // Reuse the stage audience for retries so the last few places never need dozens of waves.
  const places = (goals[i] ?? users) - (goals[i - 1] ?? 100)
  const visitors = Math.ceil(places / 0.54)
  const score = Math.max(
    20,
    Math.round(
      100 -
        Math.min(32, r.p95 / 140) -
        Math.min(30, r.errors) -
        Math.min(10, r.duplicates) -
        Math.min(20, r.risk),
    ),
  )
  const abandoned = Math.floor((visitors * (100 - score)) / 100),
    joined = Math.min(need, Math.round((visitors - abandoned) * 0.6))
  const churn = Math.floor((active * (100 - score)) / 500)
  return {
    mission: i,
    users: users + joined,
    active: active - churn + joined,
    joined,
    churn,
    visitors,
    abandoned,
    score,
    cost: r.cost,
    p95: r.p95,
    errors: r.errors,
    rollbacks: p.rollbacks,
    config: { ...p.d },
  }
}
export function campaign(p: Progress, r: Stats) {
  if (gate(p, r)) return p
  return { ...p, runs: [...p.runs, forecast(p, r)] }
}
export const orderSQL =
  "SELECT event_id, title, price FROM events WHERE city = 'Bengaluru' AND event_date >= DATE '2027-01-01' ORDER BY price, event_id LIMIT 20"
export const fields = {
  events: ['event_id', 'title', 'city', 'event_date', 'price', 'venue_id', 'organizer_id'],
  venues: ['venue_id', 'city'],
  organizers: ['organizer_id', 'name'],
  customers: ['customer_id', 'name'],
  bookings: ['booking_id', 'event_id', 'customer_id'],
  payments: ['payment_id', 'booking_id', 'amount'],
}
export function readSQL(input: string) {
  if (input.length > 1500) throw Error('Keep the query under 1,500 characters.')
  const q = input.trim().replace(/;$/, '')
  // A narrow SELECT language. Accept only known columns and simple literal predicates.
  const col = '[a-z_]+',
    list = col + '(?: *, *' + col + ')*'
  const term = col + " *(?:=|<>|<=|>=|<|>) *(?:[0-9]+|(?:date +)?'[a-z0-9 -]+')"
  const match = new RegExp(
    '^select +(\\*|' +
      list +
      ') +from +([a-z_]+)(?: +where +' +
      term +
      '(?: +and +' +
      term +
      ')*)?(?: +order +by +' +
      col +
      '(?: +(?:asc|desc))?(?: *, *' +
      col +
      '(?: +(?:asc|desc))?)*)? +limit +([0-9]{1,3})$',
    'i',
  ).exec(q.replace(/\s+/g, ' '))
  if (
    !match ||
    !Object.hasOwn(fields, match[2].toLowerCase()) ||
    +match[3] < 1 ||
    +match[3] > 100 ||
    q.length > 1500
  )
    throw Error(
      'Use one SELECT from a listed table. Try simple filters joined by AND, ORDER BY and LIMIT 1–100.',
    )
  return q
}
export function mutation(method: number, n: number) {
  if (!method) return 'Everything transfers 10,000 rows for every refresh.'
  const ids = Array.from({ length: 3 * n }, (_, i) => i + 1)
  const next = (list: number[]) =>
    method === 1 ? list.slice(n, n * 2) : list.filter((i) => i > n).slice(0, n)
  const added = next([0, ...ids]),
    removed = next(ids.slice(1))
  return (
    'After inserting #0, page two starts at #' +
    added[0] +
    (added[0] === n ? ' (duplicate).' : ' (correct).') +
    ' After removing #1 it starts at #' +
    removed[0] +
    (removed[0] > n + 1 ? ' (skipped #' + (n + 1) + ').' : ' (correct).')
  )
}
