import { admit, fill, meter, open, cap, balanced, type Meter, type Policy } from './admission.ts'
import type { Trace, Span } from './tracing.ts'
export const lessons = [
  [
    'The Uninvited Traffic',
    'Serve 99% of checkouts in 500 ms and 95% of shoppers browsing. Keep the line at 500 or fewer.',
    'A global cap can still give the first client every slot. Try a separate bucket for each client.',
  ],
  [
    'The Boundary Burst',
    'Keep client 1 at ≤10 admissions in every rolling second while serving ≥95% of shoppers.',
    'Compare the two sides of 6 s. A fixed counter resets there. A sliding log remembers the previous second.',
  ],
  [
    'The Never-Ending Queue',
    'Use backpressure. Keep ≤500 waiting and serve 99% of checkouts on time.',
    'At 13 s the database slows down. Try reserving some slots for checkout and pausing recommendations.',
  ],
  [
    'The Rejection Storm',
    'Cut retries below 5% of arrivals while serving 99% of checkouts and 95% of browsers.',
    'Some clients immediately retry a refusal. Spread retries out and limit the total per tick.',
  ],
  [
    'Black Friday: Hold the Line',
    '99% on-time checkout · 95% browsing · P95 ≤500 ms · ≤500 waiting · <2% lost shoppers · recovery ≤5 s',
    'Combine client limits with priority, a bounded queue, backpressure and delayed retries. Inspect the second wave at 13 s.',
  ],
] as const
export function preset(caseId: number, level: number): Policy {
  if (level === 1) return { ...cap }
  if (level === 2)
    return {
      ...balanced,
      client: caseId === 1 ? 10 : 4,
      method: caseId === 1 ? 'log' : 'token',
      budget: caseId === 3 ? 40 : 500,
    }
  return caseId === 1
    ? { ...cap, fair: true, method: 'fixed' }
    : caseId === 3
      ? { ...cap, global: 4500 }
      : open
}
export type Route = 'Checkout' | 'Browse' | 'Recommendations'
type Source = 'Shopper' | 'Monitor' | 'Refresh' | 'Store'
export type Attempt = {
  at: number
  due: number
  start?: number
  end: number
  reason: string
  code: number
  retry?: number
  meter?: number
  left?: number
}
export type Journey = {
  id: number
  client: number
  route: Route
  source: Source
  arrival: number
  steps: Attempt[]
}
export type Sample = { id: number; client: number; route: Route }
export type CustomLoad = {
  name: string
  capacity: number
  arrivals: { count: number; orders: number }[]
}
export type Frame = {
  incoming: number
  capacity: number
  admitted: number
  completed: number
  rejected: number
  retried: number
  waiting: number
  checkout: number
  browsing: number
  automated: number
  optional: number
  pressure: boolean
  degraded: boolean
  limit: number
  level: number
  held: number
  sentOrders: number
  serving: number
  codes: Record<number, number>
  one: number
  first: number
  last: number
  samples: Record<string, number>
  clients: [number, number][]
}
export type Result = ReturnType<typeof runTraffic>['summary']
const percent = (n: number, all: number) => (all ? (n * 100) / all : 0)
export const pct = (v: number) => +v.toFixed(2) + '%'
export function runTraffic(lesson: number, p: Policy, custom?: CustomLoad) {
  // Ten independent identical lanes preserve per-client decisions and reduce
  // simulation memory. Studio work uses one lane and the actual component load.
  const scale = custom ? 1 : 10,
    unit = scale * 10
  const requests: Journey[] = [],
    frames: Frame[] = []
  const buckets = new Map<number, Meter>()
  const later = new Map<number, Journey[]>(),
    shaped = new Map<number, Journey[]>()
  const queue: Journey[] = [],
    priority: Journey[] = []
  let feedback = false,
    allowance = p.global / unit,
    held = 0,
    peak = 0,
    retries = 0,
    rejected = 0,
    rolling = 0,
    slowTicks = 0,
    shedTicks = 0,
    anchor = 0,
    firstMiss = 0,
    firstRetry = 0,
    firstBlocked = 0,
    firstRead = 0
  const rollingLog: number[] = []
  const end = custom ? custom.arrivals.length : 300
  const slowdown = !custom && [0, 2, 4].includes(lesson)
  const step = (r: Journey) => r.steps[r.steps.length - 1]
  function schedule(book: Map<number, Journey[]>, t: number, r: Journey) {
    if (!book.has(t)) book.set(t, [])
    book.get(t)!.push(r)
  }
  for (let t = 0; t < end || queue.length || priority.length || later.size || held; t++) {
    const wave = !custom && t >= 50 && t < 200 && t < end
    const slow = slowdown && t >= 130 && t < 140
    const capacity = custom ? custom.capacity / 10 : slow ? 20 : 50
    // Service takes one tick. A concurrency cap bounds how many may run together.
    const service = Math.min(capacity, p.concurrency / scale)
    const before = queue.length + priority.length
    const occupancy = (before / Math.max(1, p.queue / scale)) * 100
    if (p.adaptive) {
      if (occupancy >= p.high || slow) feedback = true
      else if (occupancy <= p.low) feedback = false
      const ceiling = p.enabled ? p.global / unit : service
      allowance = feedback
        ? Math.min(ceiling, Math.max(0, service - Math.min(before, Math.ceil(service / 4))))
        : Math.min(ceiling, allowance + Math.max(1, service / 10))
    }
    const degraded = p.shed && (feedback || before > 0 || wave || slow)
    if (degraded) shedTicks++
    if (feedback) slowTicks++
    const allot = (rate: number) =>
      Math.floor(((t + 1) * rate) / unit) - Math.floor((t * rate) / unit)
    const limit = p.adaptive
      ? p.enabled && allowance === p.global / unit
        ? allot(p.global)
        : Math.floor(allowance)
      : p.enabled
        ? allot(p.global)
        : Infinity
    const due = later.get(t) ?? []
    later.delete(t)
    const inputs: Journey[] = []
    const first = requests.length + 1
    function add(n: number, route: Route, source: Source, clients = 0) {
      for (let j = 0; j < n; j++) {
        const id = requests.length + 1
        const r: Journey = {
          id,
          client: clients ? (source === 'Refresh' ? 101 : 1) + (j % clients) : id + 1000,
          route,
          source,
          arrival: t,
          steps: [],
        }
        requests.push(r)
        inputs.push(r)
        if (
          !anchor &&
          route === 'Checkout' &&
          (custom || t >= (lesson === 1 ? 60 : lesson === 2 ? 136 : 51))
        )
          anchor = id
        if (!firstRead && route === 'Browse' && source === 'Shopper' && (custom || t >= 50))
          firstRead = id
      }
    }
    if (t < end) {
      if (custom) {
        const a = custom.arrivals[t]
        add(a.orders, 'Checkout', 'Shopper')
        add(a.count - a.orders, 'Browse', 'Shopper', 1)
      } else {
        const noisy = wave && ![1, 2].includes(lesson)
        const n = noisy ? (lesson === 3 ? 80 : 420) : 0
        if (lesson === 1 && (t === 59 || t === 60)) add(10, 'Browse', 'Monitor', 1)
        if (noisy) add(41, 'Browse', 'Monitor', 4)
        add(wave ? 15 : 6, 'Checkout', 'Shopper')
        if (noisy) {
          add(n === 420 ? 259 : 19, 'Browse', 'Monitor', 4)
          add(n === 420 ? 120 : 20, 'Browse', 'Refresh', 2)
        }
        add(wave ? 25 : 14, 'Browse', 'Shopper')
        if (wave && lesson !== 1) add(lesson === 4 ? 10 : 5, 'Recommendations', 'Store')
      }
    }
    const active = shaped.get(t) ?? []
    held -= active.length
    shaped.delete(t)
    const f: Frame = {
      one: 0,
      first,
      last: requests.length,
      samples: {},
      incoming: (inputs.length + due.length) * unit,
      capacity: capacity * unit,
      completed: 0,
      admitted: 0,
      waiting: 0,
      rejected: 0,
      retried: due.length * unit,
      checkout: 0,
      browsing: 0,
      automated: 0,
      optional: 0,
      pressure: feedback,
      degraded,
      limit: Number.isFinite(limit) ? limit * unit : -1,
      level: 0,
      held: 0,
      sentOrders: 0,
      serving: 0,
      codes: {},
      clients: [],
    }
    const activeClients = new Map<number, number>()
    retries += due.length
    const scheduled = new Set<number>()
    let retrySlots = p.budget / scale
    function reject(r: Journey, code: number, reason: string) {
      const a = step(r)
      a.reason = reason
      a.code = code
      a.end = t + 1
      f.codes[code] = (f.codes[code] ?? 0) + unit
      f.samples.refused ??= r.id
      f.rejected += unit
      rejected++
      if (!firstBlocked && r.source === 'Shopper') firstBlocked = r.id
      // Client behavior is independent of the gateway. Monitors never retry.
      if (
        (r.source === 'Shopper' || r.source === 'Refresh') &&
        r.steps.length <= p.retries &&
        retrySlots >= 1 &&
        (!p.fair || !p.enabled || !scheduled.has(r.client)) &&
        t - r.arrival < 20
      ) {
        const jitter = p.jitter ? (r.id * 17 + r.steps.length * 7) % 5 : 0
        const delay =
          Math.max(
            p.respect && code === 429 ? 10 : 1,
            (p.delay / 100) * (p.backoff ? 2 ** (r.steps.length - 1) : 1),
          ) + jitter
        scheduled.add(r.client)
        a.retry = t + delay
        retrySlots--
        schedule(later, a.retry, r)
        if (!firstRetry) firstRetry = r.id
      }
    }
    for (const r of [...inputs, ...due]) {
      const a: Attempt = { at: t, due: t, end: t + 1, code: 0, reason: 'In line' }
      r.steps.push(a)
      if (r.steps.length > 1) f.samples.Retries ??= r.id
      if (r.route === 'Checkout') f.samples.Checkout ??= r.id
      else if (r.source === 'Shopper') f.samples.Browsing ??= r.id
      else if (r.route === 'Browse') f.samples.Automation ??= r.id
      if (r.route === 'Checkout') f.checkout += unit
      else if (r.route === 'Recommendations') f.optional += unit
      else if (r.source === 'Shopper') f.browsing += unit
      else f.automated += unit
      activeClients.set(r.client, (activeClients.get(r.client) ?? 0) + 1)
      if (degraded && r.route === 'Recommendations') {
        reject(r, 503, 'Optional work paused')
        continue
      }
      if (p.enabled && p.fair) {
        const m = buckets.get(r.client) ?? meter(p)
        buckets.set(r.client, m)
        const at = admit(m, p, t)
        a.meter = fill(m, p, t)
        if (at < 0) {
          reject(r, 429, 'Client allowance exhausted')
          continue
        }
        if (at > t) {
          a.due = at
          held++
          schedule(shaped, at, r)
          continue
        }
      }
      active.push(r)
    }
    // Reserve slots for checkout, then let browsing borrow unused capacity.
    const maxQ = Math.floor(p.queue / scale)
    const room = Math.max(0, maxQ + service - before)
    let slots = Math.min(limit, room)
    let orders = p.enabled ? allot(p.checkout) : Infinity,
      reads = p.enabled ? allot(p.browse) : Infinity
    let reserved = p.reserve ? Math.ceil((Math.min(service, slots) * p.reserve) / 100) : 0
    if (reserved) {
      const front: Journey[] = [],
        rest: Journey[] = []
      for (const r of active)
        (r.route === 'Checkout' && front.length < reserved ? front : rest).push(r)
      active.length = 0
      active.push(...front, ...rest)
      if (p.borrow)
        reserved = Math.min(reserved, orders, active.filter((r) => r.route === 'Checkout').length)
    }
    let clientOne = 0
    for (const r of active) {
      const order = r.route === 'Checkout',
        a = step(r)
      a.left = Number.isFinite(slots) ? slots * scale : undefined
      if ((order ? orders : reads) < 1) reject(r, 429, 'Endpoint limit')
      else if (slots < 1)
        reject(r, limit <= room ? 429 : 503, limit <= room ? 'Gateway limit' : 'Queue full')
      else if (!order && slots <= reserved) reject(r, 429, 'Reserved for checkout')
      else {
        if (order) {
          orders--
          reserved = Math.max(0, reserved - 1)
        } else reads--
        slots--
        f.admitted += unit
        if (r.client === 1) clientOne++
        ;(order && p.reserve ? priority : queue).push(r)
      }
    }
    rollingLog.push(clientOne)
    if (rollingLog.length > 10) rollingLog.shift()
    rolling = Math.max(
      rolling,
      rollingLog.reduce((a, b) => a + b, 0),
    )
    let freed = service
    for (const q of [priority, queue]) {
      let i = 0
      while (i < q.length) {
        const r = q[i],
          a = step(r)
        if (t - a.due >= p.wait / 100) {
          reject(r, 504, 'Queue deadline')
          i++
          continue
        }
        if (freed < 1) break
        a.start = t
        a.end = t + 1
        a.code = 200
        a.reason = 'Served'
        if (r.route === 'Checkout') f.sentOrders += unit
        i++
        freed--
        f.completed += unit
      }
      q.splice(0, i)
    }
    f.serving = f.completed / 10
    f.waiting = (priority.length + queue.length) * scale
    f.held = held * scale
    peak = Math.max(peak, f.waiting)
    const monitor = buckets.get(1)
    if (monitor) {
      f.level = fill(monitor, p, t)
    }
    f.one = activeClients.get(1) ?? 0
    f.clients = [...activeClients].sort((a, b) => b[1] - a[1]).slice(0, 3)
    frames.push(f)
  }
  const latencies: number[] = []
  let completed = 0,
    orders = 0,
    onTime = 0,
    reads = 0,
    browsed = 0,
    lost = 0,
    blocked = 0,
    pressureMiss = 0
  for (const r of requests) {
    const a = step(r),
      ok = a.code === 200
    const latency = (a.end - r.arrival) * 100
    if (ok) completed++
    if (r.source !== 'Shopper') continue
    if (!ok) lost++
    if (r.steps.some((s) => s.code === 429)) blocked++
    if (r.route === 'Checkout') {
      orders++
      if (ok) latencies.push(latency)
      if (ok && latency <= 500) onTime++
      else {
        if (!firstMiss) firstMiss = r.id
        if (r.arrival >= 130) pressureMiss++
      }
    } else {
      reads++
      if (ok) browsed++
    }
  }
  latencies.sort((a, b) => a - b)
  const p95 = latencies[Math.ceil(latencies.length * 0.95) - 1] ?? 0
  const checkout = percent(onTime, orders),
    browse = percent(browsed, reads),
    loss = percent(lost, orders + reads)
  const retryRate = percent(retries, requests.length)
  const recovery = frames.reduce(
    (v, f, i) =>
      i >= 200 && (f.waiting || f.held || f.pressure || f.retried || f.rejected)
        ? (i - 199) * 100
        : v,
    0,
  )
  const safe = checkout >= 99 && browse >= 95
  const won =
    !custom &&
    [
      safe && peak <= 500,
      rolling <= 10 && safe && rolling > 0,
      slowTicks > 0 && checkout >= 99 && peak <= 500,
      safe && retryRate < 5,
      safe && p95 <= 500 && peak <= 500 && loss < 2 && recovery <= 5000,
    ][lesson]
  const stats = {
    requests: requests.length * scale,
    completed: completed * scale,
    orders: orders * scale,
    onTime: onTime * scale,
    checkout,
    browse,
    p95,
    loss,
    retries: retries * scale,
    retryRate,
    rejected: rejected * scale,
    peak,
    rolling,
    slowTicks,
    shedTicks,
    recovery,
    blocked: blocked * scale,
    pressureMiss: pressureMiss * scale,
    won,
  }
  return {
    requests,
    summary: {
      lesson,
      policy: p,
      frames,
      stats,
      scale,
      anchor: anchor || 1,
      firstMiss,
      firstRead,
      firstRetry,
      firstBlocked,
      count: requests.length,
    },
  }
}

export function journeyTrace(r: Journey): Trace {
  const spans: Span[] = []
  let cursor = r.arrival
  const push = (name: string, to: number, detail: string, kind: Span['kind']) => {
    spans.push({
      key: 's' + spans.length,
      parent: 'root',
      start: cursor * 100,
      end: to * 100,
      name,
      detail,
      kind,
      critical: true,
    })
    cursor = to
  }
  for (const a of r.steps) {
    if (a.at > cursor) push('Retry delay', a.at, 'Client waits before sending again.', 'retry')
    if (a.due > a.at) push('Leaky bucket', a.due, 'Release at a steady pace.', 'wait')
    if ((a.start ?? a.end - 1) > cursor)
      push('Waiting', a.start ?? a.end - 1, 'Earlier work occupies the service.', 'wait')
    push(
      a.code + ' · ' + (a.code === 200 ? 'Service' : 'Gateway'),
      a.end,
      a.reason,
      a.code === 200 ? 'service' : 'retry',
    )
  }
  const start = r.arrival * 100,
    end = cursor * 100
  spans.unshift({
    name: r.route,
    key: 'root',
    start,
    end,
    critical: true,
    kind: 'service',
    detail: 'Includes all attempts and client delays.',
  })
  return { spans, start, end, id: r.id, broken: false, error: r.steps.at(-1)!.code !== 200 }
}
