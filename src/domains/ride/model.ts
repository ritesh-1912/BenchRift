import { pool } from './dispatch.ts'
export const official = { rides: 100000, drivers: 15000, budget: 5000 }
export type Brief = typeof official
export const fields = {
  rides: ['Ride requests', 500, 300000],
  drivers: ['Drivers', 50, 50000],
  budget: ['Credits', 100, 50000],
} as const
export const keys = Object.keys(fields) as (keyof Brief)[]
export const fmt = (n: number) =>
  isFinite(n) ? n.toLocaleString('en-US', { maximumFractionDigits: 2 }) : 'No route'
export const money = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN')
export const clock = (t: number) =>
  String(18 + Math.floor(t / 60)).padStart(2, '0') +
  ':' +
  String(Math.floor(t) % 60).padStart(2, '0')
export function invalid(b: Brief) {
  if (!b) return 'Missing workload'
  for (const k of keys) {
    const [label, min, max] = fields[k]
    if (!Number.isSafeInteger(b[k]) || b[k] < min || b[k] > max)
      return label + ' must be a whole number between ' + min + ' and ' + max + '.'
  }
  return ''
}
export function parse(s: string) {
  const found: Partial<Brief> = {}
  const q = s.toLowerCase().replace(/(\d),(?=\d{3}\b)/g, '$1')
  let issue = ''
  for (const k of keys)
    for (const [, n, u] of q.matchAll(
      new RegExp(
        '(?:^|[^\\w.])(-?\\d+(?:\\.\\d+)?)\\s*(k|thousand)?\\s*' +
          {
            rides: '(?:ride requests?|rides?|requests?|trips?)',
            drivers: '(?:active )?(?:drivers?|cars?|cabs?)',
            budget: 'credits?',
          }[k] +
          '\\b',
        'g',
      ),
    )) {
      const v = +n * (u ? 1000 : 1)
      if (found[k] !== undefined && found[k] !== v)
        issue = 'Specify one number for ' + fields[k][0] + '.'
      found[k] = v
    }
  return { found, issue }
}
export const districts = [
  'Stadium',
  'Indiranagar',
  'Airport',
  'Koramangala',
  'HSR Layout',
  'Whitefield',
]
export const events = [
  [0, 'Offices close'],
  [30, 'Rain'],
  [60, 'Final whistle'],
  [80, 'Road closed'],
  [100, 'Migration'],
  [120, 'GPS lag'],
  [140, 'Rival claims'],
  [160, 'Lost replies'],
  [195, 'Recovery'],
  [240, 'Close'],
] as const
export const incidents = [
  'Rain',
  'Road closure',
  'GPS lag',
  'Rival claims',
  'Lost replies',
  'Overtime',
  'Writer down',
  'Gateway outage',
  'Driver shortage',
  'Queue delay',
] as const
export type Fault = (typeof incidents)[number]
export const workloads = [
  'Surge hour',
  'Dry evening',
  'Overtime',
  'Double demand',
  'Driver shortage',
  'Weak signal',
] as const
export type Load = (typeof workloads)[number]
export const matches = ['Nearest', 'Fastest', 'Acceptance-aware', 'Batch', 'Smart'] as const
export const policies = ['Fixed', 'Demand-based', 'Capped', 'Smoothed', 'Incentive-first'] as const
export const plans = ['Economy', 'Speed First', 'Balanced']
export const settings = {
  window: ['Batch window (s)', 0, 30, 1],
  preference: ['Driver distance penalty', 0, 20, 1],
  timeout: ['Offer timeout (s)', 5, 45, 5],
  cap: ['Surge ceiling', 1, 4, 0.1],
  cool: ['Price cooldown (min)', 1, 10, 1],
  bonus: ['Bonus (₹)', 0, 150, 5],
  sensitivity: ['Price sensitivity (%)', 5, 80, 5],
  move: ['Move idle fleet (%)', 0, 90, 5],
  reserve: ['Local reserve (%)', 0, 90, 5],
  response: ['Driver response (%)', 10, 100, 5],
  seats: ['Seats', 2, 3, 1],
  extra: ['Extra minutes', 0, 20, 1],
  detour: ['Detour (km)', 0, 5, 0.5],
  saving: ['Minimum saving (%)', 5, 80, 5],
  discount: ['Pool discount (%)', 5, 50, 5],
  commission: ['Commission (%)', 5, 40, 1],
  base: ['Base fare (₹)', 100, 500, 10],
  api: ['API workers', 1, 12, 1],
  gps: ['Location workers', 1, 12, 1],
  dispatch: ['Match workers', 1, 12, 1],
  queue: ['Queue partitions', 1, 12, 1],
  interval: ['GPS interval (s)', 1, 15, 1],
} as const
export const switches = {
  predict: 'Predict demand',
  pooling: 'Offer pooling',
  lock: 'Atomic reservation',
  lease: 'Expire abandoned holds',
  retry: 'Auto reassign',
  safe: 'Stable payment ID',
  backup: 'Backup writer',
  heartbeat: 'Reject stale GPS',
  reroute: 'Dynamic routing',
}
export type Num = keyof typeof settings
export type Flag = keyof typeof switches
export type Design = Record<Num, number> &
  Record<Flag, boolean> & { match: (typeof matches)[number]; policy: (typeof policies)[number] }
export const nums = Object.keys(settings) as Num[],
  flags = Object.keys(switches) as Flag[]
export const valid = (d: Design) =>
  !!d &&
  matches.includes(d.match) &&
  policies.includes(d.policy) &&
  flags.every((k) => typeof d[k] === 'boolean') &&
  nums.every((k) => {
    const [, lo, hi, step] = settings[k],
      q = (d[k] - lo) / step
    return Number.isFinite(d[k]) && d[k] >= lo && d[k] <= hi && Math.abs(q - Math.round(q)) < 1e-6
  })
export const starter: Design = {
  match: 'Nearest',
  policy: 'Demand-based',
  window: 0,
  preference: 4,
  timeout: 15,
  cap: 3,
  cool: 1,
  bonus: 0,
  sensitivity: 25,
  move: 55,
  reserve: 0,
  response: 80,
  seats: 2,
  extra: 8,
  detour: 2,
  saving: 15,
  discount: 25,
  commission: 25,
  base: 300,
  api: 3,
  gps: 2,
  dispatch: 3,
  queue: 3,
  interval: 2,
  predict: false,
  pooling: false,
  lock: false,
  lease: false,
  retry: false,
  safe: false,
  backup: false,
  heartbeat: false,
  reroute: false,
}
export function plan(b: Brief, i: number): Design {
  const api = Math.max(2, Math.min(10, Math.ceil(b.rides / 19000))),
    gps = Math.min(12, Math.ceil(b.drivers / 3400))
  if (i === 0) return { ...starter, policy: 'Fixed', move: 0, lock: true, safe: true }
  const shared = {
    ...starter,
    api,
    gps,
    dispatch: api,
    queue: api,
    interval: 4,
    lock: true,
    lease: true,
    retry: true,
    safe: true,
    backup: true,
    heartbeat: true,
    reroute: true,
  }
  if (i === 1) return { ...shared, match: 'Fastest', bonus: 70, api: api + 2, dispatch: api + 2 }
  return {
    ...shared,
    match: 'Smart',
    policy: 'Smoothed',
    window: 6,
    predict: true,
    reserve: 25,
    move: 50,
    cap: 1.5,
    cool: 3,
    bonus: 20,
    pooling: true,
  }
}
export const cost = (d: Design) =>
  320 +
  d.api * 110 +
  d.gps * 135 +
  d.dispatch * 160 +
  d.queue * 85 +
  flags.filter((k) => d[k]).length * 85
export const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
const sum = (a: number[]) => a.reduce((n, x) => n + x, 0)
function split(total: number, weights: number[]) {
  const s = sum(weights)
  if (!s) return weights.map(() => 0)
  let acc = 0,
    prior = 0
  return weights.map((w) => {
    acc += w
    const next = Math.round((total * acc) / s),
      part = next - prior
    prior = next
    return part
  })
}
export function price(d: Design, pressure: number, last: number, t: number) {
  if (d.policy === 'Fixed') return 1
  const raw = clamp(1 + (pressure - 0.74) * 1.18, 1, 4)
  if (d.policy === 'Demand-based') return raw
  const target = Math.min(raw, d.cap)
  if (d.policy === 'Capped') return target
  if (d.policy === 'Incentive-first') return Math.max(1, target - d.bonus / 100)
  return t % d.cool ? last : last + 0.32 * (target - last)
}
export const peak = (t: number, exit: number) => t >= exit && t < exit + 25
function profile(t: number, exit: number) {
  const surge = peak(t, exit)
  return [surge ? 4.6 : 0.88, 1.12, t > 145 ? 1.55 : 0.78, t < 55 ? 1.45 : 1.05, 0.95, 1.13]
}
export function arrivals(n: number, exit: number) {
  const weights = Array.from(
    { length: 210 },
    (_, t) =>
      (t < 30 ? 0.85 : t < 115 ? 1.18 : t < 170 ? 1 : 0.69) *
      (peak(t, exit) ? 1.55 : 1) *
      (1 + 0.09 * Math.sin(t * 0.53)),
  )
  return split(n, weights).map((k, t) => split(k, profile(t, exit)))
}
export function conditions(t: number, faults: Fault[], load: Load) {
  const has = (x: Fault) => faults.includes(x)
  return {
    rain: has('Rain') || (load !== 'Dry evening' && t >= 30 && t < 195),
    closed: has('Road closure') || (t >= 80 && t < 125),
    lag: has('GPS lag') || load === 'Weak signal' || (t >= 120 && t < 145),
    race: has('Rival claims') || (t >= 140 && t < 160),
    lost: has('Lost replies') || (t >= 160 && t < 195),
    down: has('Writer down'),
    gateway: has('Gateway outage'),
    delay: has('Queue delay'),
  }
}
function totals() {
  return {
    requested: 0,
    completed: 0,
    assigned: 0,
    cancel: 0,
    priced: 0,
    fare: 0,
    earnings: 0,
    empty: 0,
    minutes: 0,
    busy: 0,
    pooled: 0,
    relocated: 0,
  }
}
export function simulate(b: Brief, d: Design, load: Load = 'Surge hour', faults: Fault[] = []) {
  const exit = faults.includes('Overtime') || load === 'Overtime' ? 90 : 60
  const drivers = Math.round(
    b.drivers * (load === 'Driver shortage' || faults.includes('Driver shortage') ? 0.7 : 1),
  )
  const traffic = arrivals(b.rides * (load === 'Double demand' ? 2 : 1), exit)
  const initial = split(drivers, profile(1, 60)),
    idle = initial.slice(),
    prices = districts.map(() => 1)
  const regions = districts.map(() => totals()),
    a = totals()
  const calendar = Array.from({ length: 241 }, () =>
    districts.map(() => ({ cars: 0, trips: 0, arriving: 0 })),
  )
  const histogram = Array(24).fill(0),
    credits = cost(d)
  const poolOK = d.pooling && pool(d)[0].reason === 'Eligible'
  const share = poolOK ? (d.discount / 100) * 0.95 : 0
  const zero = districts.map(() => 0)
  let duplicates = 0,
    charges = 0,
    maxPrice = 1,
    transit = 0,
    staleMinutes = 0
  function tick(t: number) {
    const f = conditions(t, faults, load)
    const incoming = traffic[t] ?? zero,
      n = sum(incoming)
    const gps = Math.ceil(drivers / d.interval),
      gpsCap = d.gps * 1700 * (f.lag ? 0.6 : 1)
    const stale = f.gateway || gps > gpsCap || d.interval > 9
    if (stale && n) staleMinutes++
    const capacity =
      f.down && !d.backup
        ? 0
        : Math.min(d.api * 240, d.dispatch * 205, d.queue * (f.delay ? 80 : 255))
    const factor = Math.min(1, capacity / Math.max(1, n))
    const batch = ['Batch', 'Smart'].includes(d.match) ? Math.min(1, d.window / 6) : 0
    const forecast = profile(t + 15, 60)
    const expected = split(Math.round((b.rides / 210) * (peak(t + 15, 60) ? 1.7 : 1)), forecast)
    for (const [i, q] of calendar[t].entries()) {
      idle[i] += q.cars + q.arriving
      transit -= q.arriving
      regions[i].completed += q.trips
      a.completed += q.trips
    }
    // District estimates round independently. Never allocate a slot twice.
    let remaining = capacity
    const moving = zero.slice()
    const parts = districts.map((name, i) => {
      const count = incoming[i],
        free = idle[i]
      const pressure = (count * 6) / Math.max(1, free)
      const surge = (prices[i] = price(d, pressure, prices[i], t))
      maxPrice = Math.max(maxPrice, surge)
      const priced = Math.round(count * clamp(((surge - 1) * d.sensitivity) / 100, 0, 0.95))
      const benefit = d.bonus / 100 + (surge - 1) * 0.35
      const decline = clamp(
        0.086 +
          d.preference * 0.004 +
          (d.commission - 25) * 0.003 -
          benefit * 0.07 -
          (d.match === 'Acceptance-aware' || d.match === 'Smart' ? 0.05 : 0),
        0.005,
        0.7,
      )
      const rejected =
        decline * (d.retry ? decline : 1) + (!d.lease ? 0.03 : 0) + Math.abs(d.timeout - 15) * 0.001
      const wait = clamp(
        Math.ceil(
          1.25 +
            Math.min(9, pressure * 1.15) +
            (f.rain ? 0.65 : 0) +
            (f.closed && (i === 0 || i === 3) ? (d.reroute ? 0.6 : 4) : 0) +
            (stale ? (d.heartbeat ? 1 : 5) : 0) +
            (d.match === 'Nearest' ? 2 : 0) +
            decline * 3 -
            batch * 0.75 +
            (batch ? d.window / 60 : 0),
        ),
        1,
        20,
      )
      const eligible = Math.min(
        remaining,
        Math.round(
          (count - priced) *
            factor *
            clamp(1 - rejected - Math.max(0, wait - 7) * 0.025 - (f.gateway ? 0.6 : 0)),
        ),
      )
      const shared = Math.floor((eligible * share) / d.seats)
      const cars = Math.min(free, eligible - shared * (d.seats - 1))
      const pooled = Math.min(cars, shared) * d.seats
      const assigned = cars + Math.min(cars, shared) * (d.seats - 1)
      remaining -= assigned
      const cancel = count - assigned
      const duration = Math.min(
        30,
        11 + wait + (f.rain ? 2 : 0) + (d.pooling && pooled ? 2 : 0) + (i === 2 ? 3 : 0),
      )
      if (assigned) {
        idle[i] -= cars
        const q = calendar[t + duration][i]
        q.trips += assigned
        // Most trips remain local. A fifth finish in another district.
        const away = Math.floor(cars * 0.2)
        q.cars += cars - away
        calendar[t + duration][(i + 1) % 6].cars += away
        histogram[wait] += assigned
        if (f.race && !d.lock) duplicates += Math.ceil(assigned * 0.025)
        if (f.lost && !d.safe) charges += Math.ceil(assigned * 0.04)
      }
      const fare = Math.round(d.base * surge * (assigned - (pooled * d.discount) / 100))
      const earnings = Math.round((fare * (100 - d.commission)) / 100) + cars * d.bonus
      for (const u of [regions[i], a]) {
        u.requested += count
        u.assigned += assigned
        u.cancel += cancel
        u.priced += priced
        u.fare += fare
        u.earnings += earnings
        u.empty += cars * wait * 0.32
        u.minutes += assigned * wait
        u.busy += cars * duration
        u.pooled += pooled
      }
      return {
        name,
        count,
        free,
        assigned,
        cancel,
        wait,
        surge,
        priced,
        expected: t + 15 >= 210 ? 0 : expected[i],
        pressure,
      }
    })
    // Departures cannot serve anyone while in transit. Keep the reserve in the origin.
    if (t % 5 === 0 && t < 205 && d.move) {
      const weights = parts.map((p, i) =>
        d.predict ? expected[i] : p.count * (1 + (prices[i] - 1) * 0.5),
      )
      const target = split(sum(idle), weights)
      const gap = target.map((x, i) => Math.max(0, x - idle[i]))
      const willingness = clamp(
        (d.response / 100) * (1 + d.bonus / 120) * (t >= 100 && t < 120 ? 1.4 : 1),
        0,
        1.8,
      )
      for (let i = 0; i < 6; i++) {
        let spare = Math.min(
          idle[i] - Math.round((initial[i] * d.reserve) / 100),
          Math.floor((((idle[i] - target[i]) * d.move) / 100) * willingness),
        )
        for (let j = 0; j < 6 && spare > 0; j++) {
          const k = Math.min(spare, gap[j])
          if (!k) continue
          spare -= k
          gap[j] -= k
          idle[i] -= k
          transit += k
          moving[j] += k
          calendar[t + 8][j].arriving += k
          a.empty += k * 3
          regions[i].empty += k * 3
          regions[i].relocated += k
          a.relocated += k
        }
      }
    }
    let left = Math.ceil(a.assigned * 0.95),
      p95 = 0
    while (left > 0 && p95 < histogram.length - 1) {
      p95++
      left -= histogram[p95]
    }
    return {
      ...a,
      parts: parts.map((p, i) => ({ ...p, available: idle[i], sent: moving[i] })),
      t,
      f,
      n,
      gps,
      gpsCap,
      capacity,
      stale,
      staleMinutes,
      duplicates,
      charges,
      maxPrice,
      credits,
      drivers,
      transit,
      available: sum(idle),
      active: a.assigned - a.completed,
      success: (a.completed * 100) / Math.max(1, a.requested),
      average: a.minutes / Math.max(1, a.assigned),
      p95,
      profit: a.fare - a.earnings - a.assigned * 15 - credits,
    }
  }
  const frames = Array.from({ length: 241 }, (_, t) => tick(t)),
    end = frames[240]
  const byZone = regions.map((u, i) => ({
    ...u,
    name: districts[i],
    rate: u.requested ? (100 * u.completed) / u.requested : 100,
    wait: u.minutes / Math.max(1, u.assigned),
    hourly: u.earnings / (4 * Math.max(1, initial[i])),
  }))
  const worst = Math.min(...byZone.map((z) => z.rate))
  const reasons = [
    !['Smart', 'Batch', 'Fastest', 'Acceptance-aware'].includes(d.match) || !d.reroute
      ? 'Match on time or acceptance and enable dynamic routing.'
      : '',
    !['Fixed', 'Capped', 'Smoothed', 'Incentive-first'].includes(d.policy) || end.maxPrice > 2.5
      ? 'Keep peak fares within 2.5× even in a shortage.'
      : '',
    !d.lock || !d.lease || !d.retry || duplicates
      ? 'Guard driver claims, expire old holds and reassign rejected offers.'
      : '',
    !d.predict || !d.move || !d.reserve
      ? 'Forecast demand, move idle cars and keep a local reserve.'
      : '',
    charges || !d.safe
      ? 'Retry with the original payment ID.'
      : credits > b.budget
        ? 'Reduce worker cost.'
        : end.success < 95 || worst < 85
          ? 'Check cancellations and neighborhood coverage.'
          : end.average > 6 || end.p95 > 12
            ? 'Reduce pickup delays.'
            : '',
  ]
  const targets = [
    end.success >= 95,
    end.average <= 6 && !!a.completed,
    end.p95 <= 12 && !!a.completed,
    a.cancel <= a.requested * 0.05,
    maxPrice <= 2.5,
    !duplicates,
    !charges,
    credits <= b.budget,
    worst >= 85,
  ]
  return {
    d,
    frames,
    end,
    byZone,
    worst,
    targets,
    why: reasons,
    pass: reasons.filter((x) => !x).length,
  }
}
export type Result = ReturnType<typeof simulate>
export function optimize(b: Brief, d: Design) {
  let best: Design | undefined
  for (const api of [4, 5, 6])
    for (const gps of [3, 5])
      for (const dispatch of [4, 5, 6])
        for (const queue of [4, 6]) {
          const x = { ...d, api, gps, dispatch, queue }
          if (cost(x) >= cost(best ?? d)) continue
          if (simulate(b, x).pass === 5) best = x
        }
  return best
}
