import { dispatch, indexes, modes, regions } from './roads.ts'
export const official = { orders: 50000, riders: 8000, shops: 500, target: 35, budget: 4000 }
export type Brief = typeof official
export const fields = {
  orders: ['Orders', 500, 200000],
  riders: ['Riders', 50, 50000],
  shops: ['Restaurants', 10, 3000],
  target: ['Promise (min)', 15, 90],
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
            orders: '(?:evening )?orders?',
            riders: '(?:active )?(?:riders?|drivers?|delivery partners?)',
            shops: 'restaurants?',
            target: '(?:min|minutes?)',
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
export const workloads = [
  'Dinner rush',
  'Weekday',
  'Monsoon',
  'Festival',
  'Stadium exit',
  'Rider shortage',
  'Kitchen outage',
  'Weak signal',
] as const
export type Load = (typeof workloads)[number]
export const incidents = [
  'Rain',
  'Closed road',
  'Rider shortage',
  'GPS backlog',
  'Restaurant down',
  'Payment retries',
  'Broker delay',
  'Database down',
  'Tracking outage',
] as const
export type Fault = (typeof incidents)[number]
export const events = [
  'Normal',
  'Offices close',
  'Rain',
  'Promotion',
  'Dinner rush',
  'Road closure',
  'Rider shortage',
  'GPS backlog',
  'Kitchen down',
  'Payment retries',
  'Recovery',
  'Rain clears',
  'Reconcile',
]
export const moment = (t: number) => events[Math.min(12, Math.floor(t / 15))]
export const settings = {
  api: ['API workers', 1, 16],
  gps: ['GPS workers', 1, 16],
  broker: ['Broker partitions', 1, 16],
  dispatchers: ['Dispatch workers', 1, 16],
  interval: ['GPS seconds', 1, 30],
  batch: ['Orders per rider', 1, 3],
  weight: ['Speed weight (%)', 0, 100],
  fee: ['Customer fee (₹)', 0, 120],
  pay: ['Rider pay (₹)', 30, 120],
  promo: ['Discount (₹)', 0, 80],
  commission: ['Commission (%)', 5, 30],
  bonus: ['Rush bonus (₹)', 0, 40],
  capacity: ['Meals / hour', 20, 120],
  shift: ['Move to hotspots (%)', 0, 30],
  extra: ['Extra minutes', 0, 15],
  detour: ['Detour (km)', 0, 5],
  fresh: ['Freshness (min)', 5, 40],
} as const
export const switches = {
  adaptive: 'Adaptive GPS',
  lock: 'Atomic claim',
  safe: 'Stable payment ID',
  refund: 'Refund recovery',
  heartbeat: 'Heartbeat',
  reserve: 'Standby database',
  reroute: 'Dynamic routing',
  balance: 'Rebalance riders',
} as const
export const nums = Object.keys(settings) as (keyof typeof settings)[]
export const flags = Object.keys(switches) as (keyof typeof switches)[]
export const starter = {
  api: 3,
  gps: 2,
  broker: 4,
  dispatchers: 2,
  interval: 2,
  batch: 1,
  weight: 60,
  fee: 40,
  pay: 65,
  promo: 20,
  commission: 18,
  bonus: 0,
  capacity: 60,
  shift: 12,
  extra: 6,
  detour: 2,
  fresh: 22,
  adaptive: false,
  lock: false,
  safe: false,
  refund: false,
  heartbeat: false,
  reserve: false,
  reroute: false,
  balance: false,
  index: 'Linear' as (typeof indexes)[number],
  match: 'Nearest' as (typeof dispatch)[number],
  route: 'BFS' as (typeof modes)[number],
}
export type Design = typeof starter
export const valid = (d: Design) =>
  !!d &&
  indexes.includes(d.index) &&
  dispatch.includes(d.match) &&
  modes.includes(d.route) &&
  nums.every((k) => Number.isInteger(d[k]) && d[k] >= settings[k][1] && d[k] <= settings[k][2]) &&
  flags.every((k) => typeof d[k] === 'boolean')
export const cost = (d: Design) =>
  d.api * 64 +
  d.gps * 76 +
  d.broker * 95 +
  d.dispatchers * 88 +
  flags.reduce((a, k) => a + Number(d[k]) * 94, 0) +
  [0, 60, 110, 150][indexes.indexOf(d.index)] +
  [0, 80, 115][modes.indexOf(d.route)] +
  dispatch.indexOf(d.match) * 42 +
  d.capacity * 3
export const plans = ['Economy', 'Speed First', 'Balanced']
export function plan(b: Brief, i: number): Design {
  const scale = (v: number) => Math.max(2, Math.min(16, Math.ceil((v * b.orders) / 50000)))
  return {
    ...starter,
    index: i === 0 ? 'Grid' : 'Hex',
    match: dispatch[[0, 1, 4][i]],
    route: i === 0 ? 'BFS' : 'A*',
    batch: [3, 1, 2][i],
    interval: [15, 2, 4][i],
    api: scale([3, 8, 6][i]),
    gps: Math.min(16, Math.ceil(([2, 9, 5][i] * b.riders) / 8000)),
    broker: scale([3, 9, 6][i]),
    dispatchers: scale([3, 8, 6][i]),
    capacity: [55, 90, 80][i],
    adaptive: i === 2,
    lock: true,
    safe: true,
    refund: i !== 0,
    heartbeat: i !== 0,
    reserve: i !== 0,
    reroute: i !== 0,
    balance: i === 2,
    bonus: i === 0 ? 0 : 8,
  }
}
export const scheduled = (t: number, load: Load, manual: Fault[] = []) => {
  const has = (k: Fault) => manual.includes(k),
    rush = load !== 'Weekday'
  return {
    rain: has('Rain') || load === 'Monsoon' || (rush && t >= 30 && t < 165),
    closed: has('Closed road') || (rush && t >= 75 && t < 150),
    short: has('Rider shortage') || load === 'Rider shortage' || (rush && t >= 90 && t < 150),
    stale: has('GPS backlog') || load === 'Weak signal' || (rush && t >= 105 && t < 150),
    down: has('Restaurant down') || load === 'Kitchen outage' || (rush && t >= 120 && t < 150),
    retry: has('Payment retries') || (rush && t >= 135 && t < 150),
    broker: has('Broker delay'),
    db: has('Database down'),
    socket: has('Tracking outage'),
  }
}
// Integrate the arrival curve before rounding, preserving the exact brief total.
const waves = [100, 130, 150, 300, 325, 350, 400, 420, 440, 365, 220, 106]
export function arrivals(b: Brief, load: Load) {
  const raw = Array.from({ length: 180 }, (_, t) =>
    load === 'Weekday'
      ? 1
      : load === 'Stadium exit'
        ? t >= 80 && t < 100
          ? 6
          : 1
        : load === 'Festival'
          ? t >= 60 && t < 120
            ? 4
            : 1
          : t === 90
            ? 800
            : waves[Math.floor(t / 15)],
  )
  const total = raw.reduce((a, v) => a + v, 0)
  let cumulative = 0,
    last = 0
  return raw.map((v) => {
    const n = Math.round(((cumulative += v) * b.orders) / total),
      delta = n - last
    last = n
    return delta
  })
}
export function price(d: Design, t: number, batch: number) {
  const bonus = t >= 90 && t < 150 ? d.bonus : 0
  const income = 5 * d.commission + d.fee
  const rider = d.pay + bonus
  const spend = rider * (1 - (batch - 1) * 0.13) + 10 + 5 + d.promo
  return { income, spend, rider, margin: income - spend }
}
export function flow(b: Brief, d: Design, t: number, load: Load, manual: Fault[] = []) {
  const f = scheduled(t, load, manual)
  const workers = Math.floor(b.riders * (f.short ? Math.min(1, 0.76 + d.bonus * 0.009) : 1))
  const gps = Math.ceil((workers / d.interval) * (d.adaptive ? 0.72 : 1)),
    gpsCap = d.gps * 1200 * (f.stale ? 0.45 : 1)
  const stale = gps > gpsCap || d.interval > 10 || f.socket
  const broker = Math.max(0, (d.broker * 1100 * (f.broker ? 0.1 : 1) - gps) / 4)
  const matching = d.dispatchers * (d.index === 'Linear' ? 45 : 150)
  const limit = f.db && !d.reserve ? 0 : Math.floor(Math.min(d.api * 150, broker, matching))
  return { f, workers, gps, gpsCap, stale, limit, matching, broker }
}
export function simulate(b: Brief, d: Design, load: Load = 'Dinner rush', manual: Fault[] = []) {
  const demand = arrivals(b, load),
    credits = cost(d)
  const byZone = regions.map(() => ({ served: 0, minutes: 0, late: 0, offered: 0 }))
  const releases = Array(300).fill(0) as number[]
  const due = Array.from(
    { length: 300 },
    () => [] as { z: number; n: number; eta: number; margin: number; km: number; payout: number }[],
  )
  let offered = 0,
    rejected = 0,
    cancel = 0,
    delivered = 0,
    late = 0,
    duplicate = 0,
    double = 0,
    refunds = 0,
    active = 0,
    km = 0,
    profit = -credits,
    payout = 0,
    occupied = 0,
    peak = 0,
    staleMinutes = 0,
    overload = 0,
    etaTotal = 0
  const queues = regions.map(() => 0)
  const frames = []
  for (let t = 0; t <= 240; t++) {
    const infra = flow(b, d, t, load, manual),
      { workers, limit, f, stale } = infra
    occupied -= releases[t]
    for (const job of due[t]) {
      const { n, z, eta } = job
      delivered += n
      active -= n
      etaTotal += n * eta
      km += job.km * n
      profit += job.margin * n
      payout += job.payout * n
      byZone[z].served += n
      byZone[z].minutes += n * eta
      if (eta > b.target) {
        late += n
        byZone[z].late += n
      }
    }
    const incoming = demand[t] ?? 0
    const admitted = Math.min(limit, incoming)
    offered += incoming
    rejected += incoming - admitted
    if (stale && incoming) staleMinutes++
    if (incoming > limit) overload++
    const weights = t < 15 ? [21, 17, 16, 19, 14, 13] : [14, 17, 14, 24, 19, 12]
    let soFar = 0,
      used = 0
    const parts = weights.map((w, z) => {
      const end = Math.round((admitted * (soFar += w)) / 100),
        orders = end - used
      used = end
      byZone[z].offered += orders
      const failures = f.down && z === 3 ? Math.ceil(orders * 0.09) : 0
      const kitchen = ((b.shops / 6) * d.capacity) / 60
      const wait = Math.ceil(queues[z] / kitchen)
      const refused = wait >= 10 ? orders - failures : 0
      let n = orders - failures - refused
      queues[z] = Math.max(0, queues[z] + n - kitchen)
      const travel = Math.ceil(
        (8 + (z % 3)) * (f.rain ? 1.26 : 1) + (f.closed && z % 2 ? (d.reroute ? 2 : 8) : 0),
      )
      const batch =
        d.batch > 1 && d.extra >= 4 && d.detour >= 1 && d.fresh >= travel + 4
          ? Math.min(
              d.batch,
              1 + Math.floor(d.extra / 4),
              1 + d.detour,
              1 + Math.floor((d.fresh - travel) / 4),
            )
          : 1
      const factor = 1 + 0.5 * (batch - 1)
      const duration =
        travel +
        [10, 6, 5, 6, 4][dispatch.indexOf(d.match)] +
        (stale ? (d.heartbeat ? 1 : 8) : 0) +
        (d.route === 'BFS' ? 3 : 0) +
        2 * (batch - 1)
      const fleet = Math.floor(workers * (d.balance ? Math.min(1, 0.88 + d.shift / 100) : 0.88))
      const slots = Math.max(0, fleet - occupied)
      const assigned = Math.min(n, Math.floor(slots * factor))
      const count = Math.ceil(assigned / factor)
      const abandoned = n - assigned
      const lost = failures + refused + abandoned
      cancel += lost
      profit -= lost * 20
      if (!d.refund) refunds += lost
      if (!d.lock || (stale && !d.heartbeat)) duplicate += Math.ceil(assigned * 0.025)
      if (f.retry && !d.safe) double += Math.ceil(assigned * 0.03)
      const eta = duration + 8 + wait + (d.balance ? 0 : 2)
      const unit = price(d, t, factor)
      if (assigned) {
        occupied += count
        active += assigned
        releases[t + duration] += count
        due[t + eta].push({
          z,
          n: assigned,
          eta,
          margin: unit.margin,
          payout: unit.spend - 15 - d.promo,
          km: (travel * 0.32 + 1.5) / factor,
        })
      }
      return { orders, assigned, eta, wait, lost, travel, batch }
    })
    const utilization = occupied / workers
    peak = Math.max(peak, utilization)
    frames.push({
      t,
      incoming,
      offered,
      active,
      occupied,
      delivered,
      late,
      cancel,
      rejected,
      duplicate,
      double,
      refunds,
      peak,
      utilization,
      profit,
      payout,
      km,
      staleMinutes,
      overload,
      parts,
      infra,
      average: etaTotal / (delivered || 1),
      onTime: (100 * (delivered - late)) / Math.max(1, delivered),
      success: (100 * (delivered - late)) / Math.max(1, offered),
      credits,
    })
  }
  const end = frames[240]
  const why = [
    d.index === 'Linear' ? 'Use a spatial index to narrow the rider search.' : '',
    d.match === 'Nearest' || d.route === 'BFS' || !d.reroute
      ? 'Route by minutes and account for road closures.'
      : '',
    d.batch < 2 || d.extra < 4 || !d.detour || d.fresh < 18
      ? 'Allow a feasible second stop and protect freshness.'
      : '',
    !d.lock ||
    !d.heartbeat ||
    !d.safe ||
    !d.refund ||
    end.duplicate ||
    end.double ||
    end.refunds ||
    end.staleMinutes
      ? 'Guard claims, reconcile refunds and keep locations fresh.'
      : '',
    end.success < 95 ||
    end.active ||
    end.cancel >= b.orders * 0.05 ||
    end.profit <= 0 ||
    end.peak > 1 ||
    d.pay < 60 ||
    d.fee > 60
      ? 'Reach 95% of all requests on time. Protect pay, prices, spare riders and contribution.'
      : '',
  ]
  if (credits > b.budget) why.fill('Over budget. Reduce excess capacity.')
  return { frames, end, why, pass: why.filter((x) => !x).length, byZone, d }
}
export type Result = ReturnType<typeof simulate>
export function optimize(b: Brief) {
  const base = plan(b, 2),
    results: Result[] = []
  for (const api of [4, base.api])
    for (const gps of [3, base.gps])
      for (const broker of [4, base.broker])
        for (const dispatchers of [4, base.dispatchers]) {
          const r = simulate(b, { ...base, api, gps, broker, dispatchers })
          if (r.pass === 5) results.push(r)
        }
  return results.sort((a, b) => a.end.credits - b.end.credits || b.end.success - a.end.success)[0]
    ?.d
}
