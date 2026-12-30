export const official = {
  visitors: 5000000,
  concurrent: 500000,
  reads: 150000,
  checkouts: 20000,
  units: 10000,
  budget: 1500,
  page: 200,
  pay: 2000,
}
export type Brief = typeof official
export const fields = {
  visitors: ['Visitors', 1000, 1e9],
  concurrent: ['Peak users', 100, 1e8],
  reads: ['Browse requests/s', 100, 1e7],
  checkouts: ['Checkouts/s', 10, 1e6],
  units: ['Stock', 150, 1e7],
  budget: ['Credits', 1, 100000],
  page: ['Page P95 (ms)', 1, 10000],
  pay: ['Checkout P95 (ms)', 1, 60000],
} as const
export const keys = Object.keys(fields) as (keyof Brief)[]
export const price = 29999
export const fmt = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 1 })
export const money = (v: number) => '₹' + v.toLocaleString('en-IN')
export const compact = (v: number) => (v >= 1e7 ? '₹' + (v / 1e7).toFixed(2) + ' Cr' : money(v))
export const clock = (t: number) =>
  String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0')
export const guided = (b: Brief) => keys.every((k) => b[k] === official[k])
export function invalid(b: Brief) {
  if (!b) return 'Missing workload.'
  for (const k of keys) {
    const [name, min, max] = fields[k]
    if (!Number.isSafeInteger(b[k]) || b[k] < min || b[k] > max)
      return name + ' needs a whole number from ' + fmt(min) + ' to ' + fmt(max) + '.'
  }
  if (b.concurrent > b.visitors) return 'Peak users cannot exceed total visitors.'
  if (b.units > Math.min(b.visitors, b.checkouts * 30))
    return 'The sale needs enough visitors and checkout attempts for all stock invitations.'
  return ''
}
export function parse(text: string) {
  const q = text
    .toLowerCase()
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/\bone\b/g, '1')
    .replace(/\btwo\b/g, '2')
  const found: Partial<Brief> = {}
  let issue = ''
  function add(k: keyof Brief, v: number) {
    if (found[k] !== undefined && found[k] !== v)
      issue = 'Conflicting values for ' + fields[k][0] + '. Choose one.'
    found[k] = v
  }
  const labels = {
    visitors: '(?:daily )?visitors?',
    concurrent: '(?:peak |concurrent )+users?',
    reads: '(?:browsing|browse|reads?|product views?|rps)(?: requests?)?',
    checkouts: 'checkout(?: requests?|s)?',
    units: 'units?|items?|phones?|in stock',
    budget: 'credits?',
  }
  for (const k of Object.keys(labels) as (keyof typeof labels)[]) {
    for (const [, v, u] of q.matchAll(
      new RegExp(
        '(?:^|[^\\w.])(-?\\d+(?:\\.\\d+)?)\\s*(million|thousand|k|m)?\\s*' + labels[k] + '\\b',
        'g',
      ),
    ))
      add(k, +v * (!u ? 1 : u.startsWith('m') ? 1e6 : 1000))
  }
  for (const [, kind, v, u] of q.matchAll(
    /\b(page|checkout)(?: latency| p95)?\s*(?:below|under|within|<|of|target)?\s*(\d+(?:\.\d+)?)\s*(ms|s|seconds?)\b/g,
  ))
    add(kind === 'page' ? 'page' : 'pay', +v * (u === 'ms' ? 1 : 1000))
  return { found, issue }
}
export const knobs = {
  api: ['API copies', 1, 500],
  readers: ['Catalog stores', 1, 500],
  lanes: ['Checkout copies', 1, 500],
  workers: ['Workers', 1, 500],
  buffer: ['Queue slots', 1, 1e7],
  retry: ['Retry limit', 0, 5],
} as const
export const policies = {
  cdn: ['CDN', 60, 'Edge copies answer 60% of browsing requests before the gateway.'],
  cache: [
    'Read cache',
    50,
    'Fast product copies absorb 95% of remaining reads. Stock always goes through the writer.',
  ],
  shield: [
    'Fallback catalog',
    60,
    'Keep a read-only product snapshot when the cache fails. Hide recommendations.',
  ],
  scale: ['Auto scale', 80, 'Add up to 50% more API capacity after a 5 second warm-up.'],
  waiting: ['Waiting room', 40, 'Admit only invited checkouts to the payment lanes.'],
  atomic: ['Atomic stock', 45, 'Check and subtract the last unit in one database statement.'],
  reserve: ['Reserve stock', 40, 'Hold a unit until payment settles. Release it on failure.'],
  key: ['Payment key', 45, 'Use one receipt number for every retry of a purchase.'],
  recover: [
    'Reconcile payments',
    55,
    'Look up an uncertain charge before confirming or refunding it.',
  ],
  breaker: ['Circuit breaker', 40, 'When the bank slows, switch to the healthy payment route.'],
  queue: [
    'Async queue',
    55,
    'Return the receipt first. Workers send email, invoices and shipping instructions later.',
  ],
  outbox: [
    'Transactional outbox',
    40,
    'Store the event with the order. Republish safely after the broker recovers.',
  ],
  backpressure: [
    'Backpressure',
    35,
    'Pause admission when the broker fills. Protect orders already accepted.',
  ],
  dlq: [
    'Dead-letter queue',
    25,
    'Park failed jobs after retries. Redrive them once delivery recovers.',
  ],
  standby: ['Database failover', 140, 'Promote a synchronized copy during the primary outage.'],
} as const
export type Design = Record<keyof typeof knobs, number> & Record<keyof typeof policies, boolean>
export const switches = Object.keys(policies) as (keyof typeof policies)[]
export const counters = Object.keys(knobs) as (keyof typeof knobs)[]
export const starter: Design = {
  api: 4,
  readers: 1,
  lanes: 10,
  workers: 1,
  buffer: 2000,
  retry: 0,
  cdn: false,
  cache: false,
  shield: false,
  scale: false,
  waiting: false,
  atomic: false,
  reserve: false,
  key: false,
  recover: false,
  breaker: false,
  queue: false,
  outbox: false,
  backpressure: false,
  dlq: false,
  standby: false,
}
export const valid = (d: Design) =>
  !!d &&
  switches.every((k) => typeof d[k] === 'boolean') &&
  counters.every((k) => Number.isInteger(d[k]) && d[k] >= knobs[k][1] && d[k] <= knobs[k][2])
export const cost = (d: Design) =>
  100 +
  18 * d.api +
  35 * d.readers +
  18 * d.lanes +
  15 * d.workers +
  switches.reduce((n, k) => n + (d[k] ? policies[k][1] : 0), 0) +
  (d.queue ? Math.ceil(d.buffer / 500) * 5 + d.retry * 5 : 0)
export const names = ['Budget', 'Performance', 'Resilient']
export function generate(b: Brief, i: number): Design {
  const high = i > 0,
    safe = i === 2,
    read = b.reads * (high ? 0.4 : 1)
  const copies = (n: number) => Math.min(500, Math.max(1, Math.ceil(n)))
  return {
    ...starter,
    api: copies((read + 1) / 10000),
    readers: copies((read * 0.05) / 10000),
    lanes: copies((safe ? b.units / 150 : b.checkouts) / 2000),
    workers: copies(b.units / 150 / (safe ? 16 : 24)),
    buffer: Math.min(1e7, Math.max(500, Math.ceil(b.units * 0.2))),
    retry: safe ? 2 : 1,
    cdn: high,
    cache: true,
    atomic: true,
    reserve: true,
    key: high,
    recover: high,
    queue: high,
    outbox: safe,
    waiting: safe,
    standby: safe,
    shield: safe,
    breaker: safe,
    backpressure: safe,
    dlq: safe,
  }
}
export const missions = [
  [
    'Midnight Rush',
    'What cuts repeat reads before they reach storage?',
    'A product cache',
    'A payment key',
    'Each catalog store reads 10,000 times/s. Try a CDN, cache and enough API copies for every miss.',
  ],
  [
    'Impossible Inventory',
    'Two buyers see one phone. What gives just one of them the claim?',
    'Reading twice',
    'An atomic update',
    'Use atomic stock and reserve it until payment completes. Run the SQL race below to see why.',
  ],
  [
    'Double Payment',
    'The bank lost a reply. What should the retry reuse?',
    'A payment key',
    'A new order number',
    'Reuse the same key, reconcile uncertain charges and switch routes during a slowdown.',
  ],
  [
    'Checkout Collapse',
    'What lets a receipt return before email finishes?',
    'Synchronous email',
    'A queue',
    'Queue the work. An outbox keeps unpublished jobs. Add workers and retry or park failures.',
  ],
  [
    'Black Friday Meltdown',
    'What keeps the writer online during a primary outage?',
    'A synchronized standby',
    'More API copies',
    'Protect the catalog during cache loss, promote a standby and replay every earlier check.',
  ],
] as const
export const times = [32, 78, 63, 111, 95]
export const faults = [
  'Scheduled',
  'Cache down',
  'Slow bank',
  'Writer down',
  'Delivery paused',
] as const
export type Fault = (typeof faults)[number]
export function conditions(m: number, t: number, fault: Fault) {
  const between = (a: number, b: number) => t >= a && t < b
  const extra = (f: Fault) => fault === f && between(35, 135)
  return {
    cold: extra('Cache down') || (m === 4 && between(45, 65)),
    slow: extra('Slow bank') || ((m === 2 || m === 4) && between(60, 85)),
    race: (m === 1 || m === 4) && between(75, 90),
    down: extra('Writer down') || (m === 4 && between(90, 105)),
    paused: extra('Delivery paused') || ((m === 3 || m === 4) && between(105, 125)),
  }
}
export const levels = (t: number) =>
  t < 15 ? 0.25 : t < 30 ? 0.65 : t < 135 ? 1 : t < 150 ? 0.5 : 0
// Each second has one cohort of invitations. A lost invitation is never issued twice.
// All units have a turn by 150 s. The last 30 s allow the delivery pipeline to drain.
export function replay(b: Brief, d: Design, m = 4, growth = 100, fault: Fault = 'Scheduled') {
  let eligible = 0,
    orders = 0,
    extra = 0,
    duplicate = 0,
    unknown = 0,
    refunds = 0,
    lost = 0,
    done = 0,
    pending = 0,
    parked = 0,
    held = 0,
    attempts = 0,
    views = 0,
    dropped = 0,
    peakPage = 0,
    peakPay = 0,
    peakQueue = 0
  const frames = []
  const credits = cost(d)
  for (let t = 0; t <= 180; t++) {
    const e = conditions(m, t, fault),
      factor = (levels(t) * growth) / 100
    const reads = Math.round(b.reads * factor),
      checkouts = Math.round(b.checkouts * factor)
    const invite = Math.min(
      checkouts,
      Math.max(0, Math.floor((b.units * Math.min(150, t + 1)) / 150) - eligible),
    )
    eligible += invite
    const origin = d.cdn ? Math.ceil(reads * 0.4) : reads
    const cached = (d.cache && !e.cold) || (e.cold && d.shield)
    const cap = d.api * 10000 * (d.scale && t >= 35 ? 1.5 : 1)
    const misses = cached ? Math.ceil(origin * 0.05) : origin
    const dbCap = d.readers * 10000
    const fraction = Math.min(1, cap / Math.max(1, origin), dbCap / Math.max(1, misses))
    const rejected = Math.ceil(reads * (1 - fraction))
    const page = reads
      ? rejected
        ? 620
        : Math.round((cached ? 40 : 85) + (40 * origin) / cap + (45 * misses) / dbCap)
      : 0
    const offline = e.down && !d.standby
    const slow = e.slow && !d.breaker
    const laneDemand = d.waiting ? invite : checkouts
    const laneCap = (d.lanes * 2000) / (slow ? 2 : 1)
    const pay =
      invite && !offline
        ? Math.round(
            850 +
              (d.queue ? 0 : 2000) +
              (slow ? 2200 : 0) +
              (e.paused && !d.queue ? 3500 : 0) +
              (laneDemand > laneCap ? 1800 : 0) +
              (e.down ? 130 : 0),
          )
        : 0
    const allowed = offline
      ? 0
      : Math.floor(invite * fraction * Math.min(1, laneCap / Math.max(1, laneDemand)))
    const rooms = d.queue && d.backpressure && !d.outbox ? Math.max(0, d.buffer - pending) : allowed
    const admitted = Math.min(allowed, rooms)
    const timeout = e.slow ? Math.ceil(admitted * 0.12) : 0
    // A subset of bank replies disappears even on the alternate route.
    const orphan = timeout && !d.recover ? Math.ceil(timeout / 2) : 0
    const refunded = timeout && d.recover && !d.reserve ? Math.ceil(timeout / 2) : 0
    const confirmed = admitted - orphan - refunded
    const oversold = e.race && !d.atomic ? Math.ceil(confirmed * 0.06) : 0
    const doubles = d.key ? 0 : timeout
    const incoming = confirmed + oversold
    if (!d.queue) done += incoming
    else {
      // During a delivery pause, publishing fails completely on the first second.
      // Further seconds need one retry, with a second retry at five-second intervals.
      const outageStart = fault === 'Delivery paused' ? 35 : 105
      const required = t === outageStart ? Infinity : (t - outageStart) % 5 === 0 ? 2 : 1
      const disconnected = e.paused && d.retry < required
      const submitted = disconnected ? 0 : Math.min(d.buffer - pending, incoming)
      const overflow = incoming - submitted
      if (d.outbox) held += overflow
      else if (d.dlq && disconnected) parked += overflow
      else lost += overflow
      pending += submitted
      if (!e.paused) {
        const flush = Math.min(held, d.buffer - pending)
        pending += flush
        held -= flush
        const redrive = Math.min(parked, d.buffer - pending)
        pending += redrive
        parked -= redrive
        const processed = Math.min(pending, d.workers * 25)
        pending -= processed
        done += processed
      }
    }
    orders += confirmed
    extra += oversold
    duplicate += doubles
    unknown += orphan
    refunds += refunded
    attempts += checkouts
    views += reads
    dropped += rejected
    peakPage = Math.max(peakPage, page)
    peakPay = Math.max(peakPay, pay)
    const backlog = pending + held + parked
    peakQueue = Math.max(peakQueue, backlog)
    const gross = (orders + refunds) * price,
      net = orders * price
    const risks: string[] = []
    if (rejected) risks.push('Catalog capacity exceeded')
    if (page >= b.page) risks.push('Slow product page')
    if (offline) risks.push('Writer offline')
    if (pay >= b.pay) risks.push('Slow checkout')
    if (oversold) risks.push('Conflicting claims')
    if (doubles) risks.push('Duplicate payment')
    if (orphan) risks.push('Payment unresolved')
    if (lost) risks.push('Missing delivery jobs')
    if (backlog) risks.push('Delivery backlog')
    frames.push({
      ...e,
      t,
      reads,
      checkouts,
      invite,
      eligible,
      orders,
      confirmed,
      extra,
      duplicate,
      unknown,
      refunds,
      lost,
      done,
      pending,
      parked,
      held,
      attempts,
      views,
      dropped,
      peakPage,
      peakPay,
      peakQueue,
      credits,
      origin,
      cap,
      misses,
      dbCap,
      rejected,
      page,
      pay,
      offline,
      laneDemand,
      laneCap,
      cached,
      backlog,
      gross,
      net,
      remaining: b.units - orders,
      missed: eligible - orders,
      success: eligible ? (100 * orders) / eligible : 0,
      risks,
      users: Math.min(
        Math.round(b.concurrent * factor),
        Math.round((b.visitors * Math.min(150, t + 1)) / 150),
      ),
      visitors: Math.round((b.visitors * Math.min(150, t + 1)) / 150),
    })
  }
  return frames
}
export type Frame = ReturnType<typeof replay>[number]
// Compare hard requirements directly. A score is only a summary of the outcome.
export function failure(b: Brief, d: Design, r: Frame, i: number) {
  if (r.credits > b.budget) return 'Over budget'
  if (r.dropped || r.peakPage >= b.page) return 'Protect product reads'
  if (i > 0 && (!d.reserve || r.extra || !d.atomic)) return 'Reserve stock with atomic updates'
  if (i > 1 && (r.duplicate || r.unknown || !d.key || !d.recover)) return 'Protect payment retries'
  if (i >= 3 && (!r.peakPay || r.peakPay >= b.pay)) return 'Reduce checkout time'
  if (i >= 3 && (r.backlog || r.lost || !d.queue)) return 'Drain all delivery jobs'
  if (i === 4 && !d.standby) return 'Protect the database during failover'
  if (i === 4 && r.success < 95) return 'Recover at least 95% of invited checkouts'
  return ''
}
export function verify(b: Brief, d: Design) {
  return missions.map((_, i) => {
    const reason = failure(b, d, replay(b, d, i)[180], i)
    return { ok: !reason, reason: reason || 'Passed' }
  })
}
export function plans(b: Brief) {
  return names.map((name, i) => {
    const d = generate(b, i),
      checks = verify(b, d)
    return {
      name,
      d,
      credits: cost(d),
      pass: checks.filter((c) => c.ok).length,
      fail: checks.find((c) => !c.ok)?.reason,
    }
  })
}
export function assess(list: ReturnType<typeof plans>, choice: string) {
  const v = list.find((v) => v.name.toUpperCase() === choice.trim().toUpperCase())
  const best = list.filter((v) => !v.fail).sort((a, b) => a.credits - b.credits)[0]
  if (v && !v.fail)
    return 'On-device choice verified · ' + v.name + ' · 5/5 checks · ' + v.credits + ' credits.'
  const result = v
    ? 'On-device choice rejected · ' + v.name + ' · ' + v.pass + '/5 checks. ' + v.fail + '. '
    : 'No recognized plan. '
  return (
    result +
    (best
      ? 'Verified alternative · ' + best.name + ' · 5/5 checks · ' + best.credits + ' credits.'
      : 'No generated plan meets all five requirements.')
  )
}
export function score(b: Brief, r: Frame) {
  const grades = [
    r.dropped || r.peakPage >= b.page ? 0 : 20,
    r.peakPay && r.peakPay < b.pay ? 20 : 0,
    r.extra || r.duplicate || r.unknown ? 0 : 20,
    r.lost || r.backlog ? 0 : 20,
    r.credits > b.budget ? 0 : Math.floor(r.success / 5),
  ]
  return grades.reduce((a, v) => a + v, 0)
}
export function battle(b: Brief, designs: Design[], growth = 100, fault: Fault = 'Scheduled') {
  const rows = designs.map((d) => {
    const r = replay(b, d, 4, growth, fault)[180]
    return {
      r,
      points: score(b, r),
      ok: !failure(b, d, r, 4),
    }
  })
  const rank = rows
    .map((v, i) => i)
    .sort(
      (i, j) =>
        Number(rows[j].ok) - Number(rows[i].ok) ||
        rows[j].r.net - rows[i].r.net ||
        rows[i].r.credits - rows[j].r.credits ||
        rows[i].r.peakPay - rows[j].r.peakPay,
    )
  return { rows, winner: rows[rank[0]].ok ? rank[0] : -1 }
}
