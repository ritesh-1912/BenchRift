import { all, codeOk, trace, metrics, type Design } from './model.ts'
export const schedule = [
  [0, 'Gates prepare', 1],
  [30, 'Fans open tickets', 1.5],
  [60, 'Cancellation wave', 2],
  [75, 'Region disconnected', 2],
  [90, 'New promotional price', 2.5],
  [105, 'Events out of order', 2.5],
  [120, 'Gates open', 3],
  [135, 'Peak scanning', 4],
  [150, 'Publisher offline', 3],
  [165, 'Links restored', 2],
  [180, 'Final audit', 0],
] as const
export function clock(minutes: number) {
  return 17 + Math.floor(minutes / 60) + ':' + String(minutes % 60).padStart(2, '0')
}
// 1,000,000 ticket records represented as minute cohorts. Each minute represents a constant arrival rate.
// Critical operations pay for authoritative reads. A queued scan is rechecked at recovery.
export function festival(d: Design) {
  const race = metrics(trace({ ...d, late: 80, delivery: 50, faults: [] }))
  const reliable = [0, 1, 2, 3].every((i) => d.guards.includes(i))
  const recovery = reliable ? 10 : d.guards.includes(4) ? 25 : Math.max(60, d.banner)
  const saleSeconds = d.guards.includes(4) ? Math.min(15, d.banner) : d.banner
  const hist = [0, 0, 0, 0, 0],
    times = [6, 34, 85, 125, 600]
  let count = 0,
    db = 0,
    high = 0,
    hits = 0,
    publicReads = 0,
    stale = 0,
    invalid = 0,
    duplicates = 0,
    charges = 0,
    violations = 0,
    valid = 0,
    admitted = 0,
    waiting = 0,
    remaining = 1000000
  const rate = d.traffic / 100
  const frames = Array.from({ length: 181 }, (_, m) => {
    if (m) {
      const minute = m - 1
      const load = schedule.filter((e) => e[0] <= minute).at(-1)![2]
      const views = Math.round(400 * load * rate) * 60
      const scans =
        minute >= 120
          ? Math.min(
              remaining,
              minute < 135
                ? 10000
                : minute < 150
                  ? 30000
                  : minute < 165
                    ? 16000
                    : Math.round(remaining / (180 - minute)),
            )
          : 0
      remaining -= scans
      const offline = minute >= 120 && minute < 165
      const cancelled = Math.floor(scans * 0.03),
        legit = scans - cancelled
      valid += legit
      const review = offline && d.offline === 3
      const hold = offline && d.offline === 2
      const deny = offline && d.offline === 1
      if (hold) waiting += legit
      else if (!deny) admitted += legit
      const released = minute >= 165 && waiting ? Math.ceil(waiting / (180 - minute)) : 0
      waiting -= released
      admitted += released
      if (!deny && !review && !hold) {
        if (offline || (!d.verify && (race.invalid || !reliable))) invalid += cancelled
        if (!d.atomic || offline) duplicates += Math.floor(legit * 0.002)
      }
      if (review && !d.atomic) duplicates += Math.floor(legit * 0.002)
      const ownReads = minute >= 60 ? Math.floor(views * 0.01) : 0
      if (!d.own) violations += Math.floor(ownReads * 0.04)
      if (minute >= 90 && minute < 105 && !d.verify) charges += Math.ceil(views * 0.0005)
      const cacheHits = d.banner === 0 ? 0 : Math.floor(views * (1 - 1 / (d.banner + 1)))
      const oldSeconds = Math.max(0, Math.min(60, saleSeconds - (minute - 90) * 60))
      if (minute >= 90 && d.banner > 0) stale += Math.floor(((cacheHits * oldSeconds) / 60) * 0.15)
      publicReads += views
      hits += cacheHits
      const verified =
        (d.own ? ownReads : 0) +
        (d.verify ? Math.floor(views * 0.02) : 0) +
        (!offline && (d.verify || d.atomic) ? scans : 0) +
        released
      const reads = views - cacheHits + verified
      const rps = Math.ceil(reads / 60)
      db += reads
      high = Math.max(high, rps)
      const extra = ownReads + Math.floor(views * 0.02)
      const batch = views + extra + scans
      count += batch
      if (rps > 1200) hist[4] += batch
      else {
        hist[0] += cacheHits
        hist[1] += views - cacheHits
        hist[2] += extra
        hist[3] += scans
      }
    }
    let cumulative = 0
    const p95 = times[hist.findIndex((x) => (cumulative += x) >= count * 0.95)]
    return {
      m,
      requests: count,
      scans: 1000000 - remaining,
      db,
      high,
      hits,
      publicReads,
      stale,
      invalid,
      duplicates,
      charges,
      violations,
      valid,
      admitted,
      waiting,
      p95: count ? p95 : 0,
      hit: (100 * hits) / Math.max(1, publicReads),
      staleRate: (100 * stale) / Math.max(1, publicReads),
      recovery: m > 165 ? recovery : null,
    }
  })
  return frames
}
export type Result = ReturnType<typeof festival>[number]
export function gates(f: Result) {
  return [
    [
      'All 1M scans · valid fans served',
      f.scans === 1000000 && f.valid === f.admitted && !f.waiting,
    ],
    ['No invalid entries or duplicates', !f.invalid && !f.duplicates],
    ['No wrong charges or stale owner reads', !f.charges && !f.violations],
    ['Public stale rate below 0.1%', f.staleRate < 0.1],
    ['Public cache hits ≥ 85%', f.hit >= 85],
    ['API P95 below 150 ms', f.p95 < 150],
    ['Recovery within 30 s', f.recovery !== null && f.recovery <= 30],
    ['Database ≤ 1,200 reads/s', f.high <= 1200],
  ] as const
}
export function missions(d: Design) {
  const t = trace(d)
  const clean = all.every((i) =>
    trace({ ...d, faults: [i] })
      .at(-1)!
      .copies.every((c) => c?.version === 43),
  )
  return [
    codeOk(d, 0) && d.own,
    codeOk(d, 1) &&
      [25, 40, 80, 150].every(
        (late) => !trace({ ...d, late }).some((f) => f.id === 'fill' && f.error),
      ),
    clean && d.guards.length === 5 && d.faults.length > 0,
    d.verify && d.atomic && [2, 3].includes(d.offline) && !metrics(t).invalid,
    gates(festival(d)[180]).every((x) => x[1]) && d.traffic === 100,
  ]
}
