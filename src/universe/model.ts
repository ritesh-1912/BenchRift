// One minute per sample, in Bengaluru local time. A task is a request for one shared service.
export const names = [
  'Short Links',
  'Tickets',
  'NovaCart',
  'Orbit',
  'Pulse',
  'Dash',
  'Drift',
  'Ripple',
]
export const resources = ['Identity', 'Payments', 'Event broker', 'Cache', 'CDN', 'Gateway']
export const uses = [
  [3, 5],
  [0, 3, 5],
  [0, 1, 2, 5],
  [0, 2, 5],
  [3, 4, 5],
  [0, 1, 2, 5],
  [0, 1, 2, 5],
  [2, 3, 4, 5],
]
export const events = [
  [0, 'Gates open'],
  [60, 'Kickoff'],
  [90, 'Dinner'],
  [135, 'Viral catch'],
  [140, 'Highlights'],
  [150, 'Flash sale'],
  [225, 'Victory'],
  [240, 'Exit rush'],
  [245, 'Outage'],
  [270, 'Review'],
] as const
export const routes = [
  [1, 4, 40],
  [4, 5, 2],
  [7, 3, 10],
  [7, 4, 6],
  [7, 0, 2],
  [3, 0, 12],
  [0, 2, 10],
  [2, 3, 100],
  [5, 3, 100],
  [6, 3, 100],
  [1, 6, 4],
] // routes run once per minute in the listed order. Confirmations never generate another purchase.
export const initial = {
  rates: routes.map((r) => r[2]),
  units: [4, 1, 3, 5, 4, 6],
  reserve: false,
  priority: false,
  retry: 3,
  key: false,
}
export type Design = typeof initial
export type Experiment = {
  design: Design
  before?: Design
  at: number
  faults: number[]
  hidden: number
}
export const start: Experiment = { design: initial, at: 0, faults: [], hidden: -1 }
export const recommended = {
  ...initial,
  units: [6, 2, 6, 7, 6, 8],
  reserve: true,
  priority: true,
  retry: 0,
  key: true,
}
export const cost = (d: Design) =>
  1500 +
  d.units.reduce((a, n) => a + n * 180, 0) +
  (d.reserve ? 600 : 0) +
  (d.priority ? 150 : 0) +
  (d.key ? 80 : 0)
export const clock = (t: number) =>
  [18 + Math.floor(t / 60), t % 60].map((x) => String(x).padStart(2, '0')).join(':')
export const fmt = (n: number) => Math.round(n).toLocaleString('en-US')
export const compact = (n: number) =>
  n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(n)
export const price = [0, 0, 900, 0, 0, 350, 220, 0]
export function valid(x: Experiment) {
  const ints = (v: number[], n: number, min: number, max: number) =>
    Array.isArray(v) &&
    v.length === n &&
    v.every((i) => Number.isInteger(i) && i >= min && i <= max)
  const good = (d: Design) =>
    d &&
    ints(d.units, 6, 1, 12) &&
    ints(d.rates, routes.length, 0, 100) &&
    ints([d.retry], 1, 0, 4) &&
    [d.reserve, d.priority, d.key].every((i) => typeof i === 'boolean')
  return (
    !!x &&
    good(x.design) &&
    (!x.before || good(x.before)) &&
    ints([x.at], 1, 0, 270) &&
    ints([x.hidden], 1, -1, 5) &&
    Array.isArray(x.faults) &&
    x.faults.length <= 6 &&
    ints(x.faults, x.faults.length, 0, 5)
  )
}
export function simulate(x: Experiment) {
  let total = 0,
    missed = 0,
    lost = 0,
    retries = 0,
    duplicates = 0,
    peak = 0
  const queue = resources.map(() => names.map(() => 0))
  const frames = Array.from({ length: 271 }, (_, t) => {
    const d = x.before && t < x.at ? x.before : x.design
    const wave = (a: number, b: number, n: number) => (t >= a && t < b ? n : 0)
    const input = [
      2000,
      500 + wave(0, 60, 42000),
      1400 + wave(150, 180, 8500),
      8500 + wave(225, 245, 76000),
      3500 + wave(60, 240, 70000) + wave(225, 235, 80000),
      1500 + wave(90, 118, 8000),
      1100 + wave(240, 262, 18000),
      6500 + wave(135, 155, 330000) + wave(225, 242, 150000),
    ]
    const demand = [...input]
    const flow = routes.map(([a, b], i) => {
      const n = Math.round((demand[a] * d.rates[i]) / 100)
      demand[b] += n
      return n
    })
    const attempt = demand.map((n, i) => n + (i === 3 ? retries : 0))
    const ratio = names.map(() => 1)
    const cause = names.map(() => -1)
    const stats = resources.map((_, j) => {
      const fault = !!(
        wave(245, 254, j === 2 ? 1 : 0) ||
        wave(135, 259, x.hidden === j || x.faults.includes(j) ? 1 : 0)
      )
      const cap = Math.floor(
        [65000, 20000, 100000, 100000, 100000, 125000][j] *
          d.units[j] *
          (fault ? (j === 2 && t >= 245 && t < 254 ? 0.1 : 0.4) : 1),
      )
      const tasks = attempt.map((n, i) => (uses[i].includes(j) ? n : 0))
      const waiting = queue[j]
      let pool = cap
      // A dedicated queue keeps payment confirmations away from notification retries.
      const isolated = d.reserve && j === 2
      let lane = isolated ? 60000 : 0
      const order = d.priority ? [2, 5, 6, 1, 0, 4, 3, 7] : [7, 3, 4, 0, 1, 2, 5, 6]
      const served = names.map(() => 0)
      for (const i of order) {
        const own = isolated && !!price[i]
        const need = waiting[i] + tasks[i],
          done = Math.min(own ? lane : pool, need)
        if (own) lane -= done
        else pool -= done
        served[i] = Math.max(0, done - waiting[i])
        waiting[i] = Math.min(tasks[i], need - done)
        const fraction = tasks[i] ? served[i] / tasks[i] : 1
        if (fraction < ratio[i]) {
          ratio[i] = fraction
          cause[i] = j
        }
      }
      const backlog = waiting.reduce((a, b) => a + b, 0)
      return {
        fault,
        cap: cap + (isolated ? 60000 : 0),
        tasks,
        served,
        backlog,
        load: tasks.reduce((a, b) => a + b, 0),
      }
    })
    // Requests missing this minute's deadline count once. Late work consumes at most one more minute.
    const late = demand.map((n, i) => Math.round(n * (1 - ratio[i])))
    retries = Math.min(150000, late[3] * d.retry)
    const count = demand.reduce((a, n) => a + n, 0)
    const bad = late.reduce((a, n) => a + n, 0)
    total += count
    missed += bad
    lost += late.reduce((a, n, i) => a + n * price[i], 0)
    const pending = stats[2].backlog
    peak = Math.max(peak, pending)
    const lostReply = t === 150
    if (lostReply && !d.key) duplicates++
    return {
      t,
      input,
      demand,
      flow,
      attempt,
      late,
      cause,
      stats,
      pending,
      retries,
      total,
      missed,
      lost,
      duplicates,
      lostReply,
      count,
      bad,
      key: d.key,
    }
  })
  const end = frames[270],
    credits = Math.max(cost(x.design), x.before ? cost(x.before) : 0)
  const ontime = 100 * (1 - missed / total)
  const checks = [
    frames[140].flow.slice(2, 5).every((n) => n > 0) && frames[140].flow[6] > 0,
    frames.slice(150, 180).every((f) => !f.late[2] && !f.late[5]),
    frames.slice(245, 255).every((f) => !f.late[6]) && frames[260].pending === 0,
    duplicates === 0,
    ontime >= 99 &&
      credits <= 10000 &&
      end.stats.every((s) => !s.backlog) &&
      [x.design, ...(x.before && x.at ? [x.before] : [])].every((d) =>
        d.rates.every((r, i) => r >= initial.rates[i]),
      ),
  ]
  return { frames, end, credits, ontime, peak, checks, pass: checks.every(Boolean) }
}
export type Run = ReturnType<typeof simulate>
export type Frame = Run['end']
