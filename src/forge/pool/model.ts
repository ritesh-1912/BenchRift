export const num = (x: number) => x.toLocaleString('en-US')
export const clock = (ms: number) =>
  Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0')
export const defaults = {
  strategy: 2,
  rate: 100,
  pool: 50,
  sql: 35,
  setup: 80,
  timeout: 3000,
  fault: 1,
  fix: 0,
  payment: true,
  notify: true,
  atomic: true,
  servers: 5,
  reserve: 10,
  proxy: false,
  queue: 500,
  pressure: false,
  retry: true,
  key: false,
}
export type Policy = typeof defaults
export const limits = {
  strategy: [0, 2],
  rate: [10, 500],
  pool: [1, 100],
  sql: [10, 150],
  setup: [0, 300],
  timeout: [100, 5000],
  fault: [0, 4],
  fix: [0, 2],
  servers: [1, 20],
  reserve: [5, 40],
  queue: [100, 2000],
}
export function valid(p: Policy) {
  return (
    !!p &&
    Object.entries(defaults).every(([k, v]) => {
      const x = p[k as keyof Policy]
      if (typeof v === 'boolean') return typeof x === 'boolean'
      const [min, max] = limits[k as keyof typeof limits]
      return typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max
    })
  )
}
export const fixes = ['Success path only', 'Always release', 'Rollback, release or discard']
export const faults = [
  'Success',
  'Payment declined',
  'SQL error',
  'Provider timeout',
  'Unexpected exception',
]
export const strategies = ['New per request', 'Single shared', 'Reusable pool']
export const states = ['Available', 'Query', 'Held idle', 'Leaked', 'Transaction', 'Closed']
export const hold = (p: Policy) => p.sql + (p.payment ? 2500 : 0) + (p.notify ? 465 : 0)
export const count = (p: Policy) => (p.strategy === 1 ? 1 : p.pool)
export function topology(p: Policy, n = p.servers) {
  const demand = n * count(p),
    cap = 200 - p.reserve
  return {
    demand,
    cap,
    slots: Math.min(demand, cap),
    denied: p.proxy ? 0 : Math.max(0, demand - cap),
    waiting: p.proxy ? Math.max(0, demand - cap) : 0,
  }
}
export function failure(p: Policy) {
  const inside = p.fault > 0 && ((p.fault !== 1 && p.fault !== 3) || p.payment)
  const active = inside && (p.fault !== 4 || !p.notify)
  return {
    inside,
    active,
    leak: inside && p.fix === 0,
    dirty: active && p.fix === 1,
    discard: active && p.fault === 2 && p.fix === 2,
  }
}
type Job = {
  id: number
  at: number
  start: number
  sqlEnd: number
  commit: number
  end: number
  free: number
  failed: boolean
  dirty: boolean
}
export function lab(p: Policy) {
  // Assign arrivals to the first free lane. Future reservations remain invisible until their start.
  const n = count(p),
    lanes = Array.from({ length: n }, () => [] as Job[]),
    free = lanes.map(() => 0)
  const err = failure(p),
    miss: number[] = [],
    starts: number[] = []
  let completed = 0
  for (let i = 0; i < 60 * p.rate; i++) {
    const at = Math.floor((i * 1000) / p.rate)
    let k = 0
    for (let j = 1; j < n; j++) if (free[j] < free[k]) k = j
    const start = Math.max(at, free[k])
    if (start - at >= p.timeout) {
      miss.push(at + p.timeout)
      continue
    }
    const failed = err.inside && at >= 5000 && (starts.length + 1) % 10 === 0
    const sqlEnd = start + (p.strategy === 0 ? p.setup : 0) + p.sql
    const commit =
      sqlEnd +
      (p.payment && !(failed && p.fault === 2) ? (failed && p.fault === 3 ? 5000 : 2500) : 0)
    const end = commit + (p.notify && (!failed || p.fault === 4) ? 465 : 0)
    free[k] = failed && err.leak ? Infinity : end + (failed && err.discard ? p.setup : 0)
    lanes[k].push({
      id: i + 1,
      at,
      start,
      sqlEnd,
      commit,
      end,
      free: free[k],
      failed,
      dirty: failed && err.dirty,
    })
    starts.push(start)
    if (end <= 60000 && !failed) completed++
  }
  return {
    lanes,
    laneTimes: lanes.map((list) => list.map((x) => x.start)),
    miss,
    starts,
    completed,
  }
}
function through(a: number[], t: number) {
  let lo = 0,
    hi = a.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (a[mid] <= t) lo = mid + 1
    else hi = mid
  }
  return lo
}
export function snapshot(p: Policy, r: ReturnType<typeof lab>, t: number) {
  const slots = r.lanes.map((list, i) => {
    const job = list[through(r.laneTimes[i], t) - 1]
    let state = 0
    if (job) {
      if (t < job.sqlEnd) state = p.strategy === 0 && t < job.start + p.setup ? 5 : 1
      else if (t < job.commit) state = 4
      else if (t < job.end) state = 2
      else if (!isFinite(job.free)) state = 3
      else if (t < job.free || p.strategy === 0) state = 5
    } else if (p.strategy === 0) state = 5
    return { job, state, i }
  })
  const lost = through(r.miss, t),
    started = through(r.starts, t)
  return {
    slots,
    lost,
    started,
    waiting: Math.min(60 * p.rate, Math.ceil(((t + 1) * p.rate) / 1000)) - lost - started,
    available: slots.filter((x) => x.state === 0).length,
    leaks: slots.filter((x) => x.state === 3).length,
  }
}
export const stages = [
  'Doors open',
  'Campaign launches',
  'Provider slows',
  'Exceptions rise',
  'Scale out ×2',
  'Connection pressure',
  'Retry surge',
  'One server offline',
  'Peak checkout',
  'Recovery',
]
export const reference: Policy = {
  ...defaults,
  fix: 2,
  payment: false,
  notify: false,
  pool: 36,
  proxy: true,
  pressure: true,
  retry: false,
  key: true,
}
export function sale(p: Policy, variant = 0) {
  // Queue entries represent 50 ms arrival cohorts. Count successful originals only once.
  const weights = [
    [1, 2, 2, 3, 4, 4, 4, 4, 4, 2],
    [1, 2, 3, 4, 4, 4, 4, 3, 3, 2],
    [1, 1, 2, 3, 4, 4, 4, 4, 6, 2],
  ][variant]
  const total = weights.reduce((a, b) => a + b) * 600
  let prefix = 0,
    arrivals = 0,
    done = 0,
    lost = 0,
    waiting = 0,
    leaks = 0,
    dirty = 0,
    duplicates = 0,
    retries = 0,
    peak = 0,
    denied = 0,
    credit = 0,
    last = 0,
    head = 0,
    failures = 0
  const queue: { t: number; n: number }[] = [],
    hist = new Map<number, number>(),
    frames = []
  const bad = failure({ ...p, fault: 2 })
  for (let t = 0; t < 6600; t++) {
    const stage = Math.floor(t / 600)
    prefix += weights[stage] ?? 0
    const added = Math.floor((prefix * 1e6) / total) - arrivals
    arrivals += added
    const servers = p.servers * (stage >= 4 && stage < 9 ? 2 : 1) - (stage === 7 ? 1 : 0)
    const topo = topology(p, servers)
    denied = Math.max(denied, topo.denied)
    const slow = stage >= 2 && stage < 9
    const duration =
      hold(p) +
      (p.payment && slow ? (variant === 1 ? 5000 : 2000) : 0) +
      (p.strategy === 0 ? p.setup : 0)
    const retry = p.retry && stage === 6 ? Math.ceil(waiting / 10) : 0
    retries += retry
    const capacity = (Math.max(0, topo.slots - leaks) * 50) / duration
    // Reconnect churn and retries consume capacity before original work.
    credit += Math.max(0, capacity * (topo.denied ? 0.65 : 1) - retry)
    let room = Math.floor(credit)
    credit -= room
    const admit = p.pressure ? added : Math.min(added, Math.max(0, p.queue + room - waiting))
    if (admit) queue.push({ t, n: admit })
    lost += added - admit
    waiting += admit
    while (head < queue.length) {
      const batch = queue[head],
        ms = (t - batch.t) * 50
      if (ms >= p.timeout) {
        lost += batch.n
        waiting -= batch.n
        head++
        continue
      }
      if (!room) break
      const take = Math.min(room, batch.n)
      hist.set(ms, (hist.get(ms) ?? 0) + take)
      done += take
      room -= take
      batch.n -= take
      waiting -= take
      last = t
      if (!batch.n) head++
      // One in 200 acquisitions hits a recoverable error during the deployment.
      if (stage >= 3 && stage < 9) {
        failures += take
        const hit = Math.floor(failures / 200)
        failures %= 200
        if (bad.leak) leaks = Math.min(topo.slots, leaks + hit)
        if (bad.dirty) dirty += hit
        if (!p.key) duplicates += hit
      }
    }
    peak = Math.max(peak, waiting)
    if (t % 20 === 19)
      frames.push({
        second: (t + 1) / 20,
        stage,
        servers,
        slots: topo.slots,
        leaks,
        waiting,
        queued: Math.min(waiting, p.queue),
        upstream: Math.max(0, waiting - p.queue),
        arrivals,
        done,
        lost,
        retries,
        duplicates,
        dirty,
      })
  }
  let cumulative = 0,
    p95 = 0
  for (const [ms, n] of [...hist].sort((a, b) => a[0] - b[0])) {
    cumulative += n
    p95 = ms
    if (cumulative >= done * 0.95) break
  }
  const cost = 2 * topology(p, p.servers * 2).slots + p.servers * 8 + (p.proxy ? 30 : 0)
  const recovery = Math.max(0, Math.ceil((last - 5999) / 20))
  const checks = [
    ['At least 999,000 completed', done >= 999000],
    ['Acquisition p95 below 100 ms', done > 0 && p95 < 100],
    ['No leaks or unresolved transactions', !leaks && !dirty && p.atomic],
    ['Respect reserved capacity', !denied],
    ['No duplicate payments', !duplicates && p.key],
    ['Recover in under 30 seconds', recovery < 30 && !waiting],
    ['At most 500 credits', cost <= 500],
  ] as const

  const safe = checks.every((x) => x[1])
  return {
    arrivals,
    done,
    lost,
    waiting,
    p95,
    leaks,
    dirty,
    duplicates,
    denied,
    cost,
    recovery,
    peak,
    retries,
    checks,
    safe,
    frames,
    score: safe ? Math.round(1000 - cost - p95 - lost / 10 - recovery * 3) : 0,
  }
}
export type Sale = ReturnType<typeof sale>
