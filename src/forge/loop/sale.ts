export const categories = [
  'Browse',
  'Recommendations',
  'Inventory',
  'Discounts',
  'Checkout',
  'Payments',
  'Notifications',
  'Analytics',
]
export const totals = [300000, 200000, 150000, 100000, 100000, 50000, 50000, 50000]
export const phases = [
  'Doors open',
  'Recommendations ship',
  'Traffic grows',
  'CPU spike',
  'Recursive callbacks',
  'Health checks delayed',
  'Double demand',
  'Queue pressure',
  'Worker offline',
  'Payment peak',
  'Retry surge',
  'Recovery',
  'Drain',
]
export const fields = {
  cpu: ['Synchronous', 'Async wrapper', 'Chunked', 'Worker pool'],
  concurrency: ['Sequential', 'Unbounded', 'Bounded'],
  yieldMode: ['Recursive', 'Microtask only', 'Timer yield', 'Adaptive yield'],
  priority: ['FIFO', 'Critical first', 'Priority + aging'],
  overflow: ['Drop excess', 'Retry immediately', 'Backpressure'],
}
export const battles = [
  'Speed',
  'Responsiveness',
  'Throughput',
  'Efficiency',
  'Resilience',
  'Blind',
]
export const initial = {
  cpu: 0,
  concurrency: 1,
  yieldMode: 0,
  workers: 1,
  limit: 4,
  budget: 16,
  chunk: 500,
  queue: 5000,
  priority: 0,
  overflow: 0,
  pay: false,
  health: false,
  defer: false,
  cancel: false,
}
export type Policy = typeof initial
export const maya: Policy = {
  cpu: 3,
  concurrency: 2,
  yieldMode: 3,
  workers: 4,
  limit: 8,
  budget: 8,
  chunk: 500,
  queue: 5000,
  priority: 2,
  overflow: 2,
  pay: true,
  health: true,
  defer: true,
  cancel: true,
}
export const num = (x: number) => x.toLocaleString('en-US')
export function valid(p: Policy) {
  const max = [3, 2, 3, 8, 16, 32, 2000, 20000, 2, 2]
  return (
    !!p &&
    Object.keys(initial).every((k, i) => {
      const x = p[k as keyof Policy]
      return i < 10
        ? typeof x === 'number' &&
            Number.isInteger(x) &&
            x >= [0, 0, 0, 1, 1, 1, 100, 1000, 0, 0][i] &&
            x <= max[i]
        : typeof x === 'boolean'
    })
  )
}
type Batch = { n: number; start: number; k: number }
export function sale(p: Policy, mode: number) {
  const weights = Array.from(
    { length: 120 },
    (_, i) =>
      [1, 1, 2, 2, 2, 3, 6, 5, 5, 6, 5, 2][Math.floor(i / 10)] +
      (mode === 5 && i >= 72 && i < 85 ? 2 : 0),
  )
  const prefix = [0]
  for (const n of weights) prefix.push(prefix.at(-1)! + n)
  const queues: Batch[][] = totals.map(() => []),
    done = totals.map(() => 0),
    dropped = totals.map(() => 0)
  let arrivals = 0,
    completed = 0,
    pending = 0,
    peak = 0,
    retries = 0,
    health = 0,
    onTime = 0,
    lost = 0,
    starved = 0,
    last = 0,
    cancelled = 0,
    duplicates = 0
  const frames = []
  // Each one-second cohort retains its original time even when intake is deferred.
  for (let t = 0; t <= 150; t++) {
    const stage = Math.floor(t / 10)
    const workers = Math.max(0, p.workers - (stage === 8 ? 1 : 0))
    const flood = stage >= 4 && stage < 11 && p.yieldMode < 2
    const active = t < 120
    const burst = active ? weights[t] : 0
    const batch = totals.map((n, k) => {
      if (!active) return 0
      const at = (x: number) => Math.floor((n * prefix[x]) / prefix[120])
      return at(t + 1) - at(t)
    })
    batch.forEach((n, k) => {
      arrivals += n
      if (!n) return
      const skip = p.cancel && k === 1 && burst >= 5 ? Math.floor(n * 0.08) : 0
      cancelled += skip
      queues[k].push({ n: n - skip, k, start: t })
      pending += n - skip
    })
    const extra =
      p.concurrency === 1 ? burst * 8 : p.concurrency === 0 ? 15 : Math.max(0, p.limit - 10) * 3
    const lag = flood
      ? 8420
      : Math.round(
          (stage >= 1 && active
            ? [burst * 480, burst * 480, p.chunk * 0.08, workers * 2 + p.chunk / 250][p.cpu]
            : 3) +
            extra +
            (p.yieldMode === 2 ? 18 : p.budget),
        )
    if (flood) starved++
    if (active && lag <= (p.health ? 250 : 22)) health++
    const outside = Math.max(0, pending - p.queue)
    if (p.overflow === 1) retries += outside
    if (p.overflow === 1 && stage === 10 && !p.pay && outside)
      duplicates += Math.min(batch[5], Math.ceil(outside * 0.01))
    const capacity =
      p.cpu === 3 ? workers * 5400 * Math.min(1, p.chunk / 400) : p.cpu === 2 ? 11000 : 5000
    let room = flood
      ? 0
      : Math.floor(
          Math.min(capacity, [4000, 24000, p.limit * 3000][p.concurrency], p.queue * 5) /
            (p.overflow === 1 ? 1 + outside / 20000 : 1),
        )
    if (!active && !pending) room = 0
    peak = Math.max(peak, Math.min(p.queue, pending))
    const score = (k: number) => {
      const age = t - (queues[k][0]?.start ?? t)
      if (k === 5 && p.pay) return -100
      if (k === 7 && p.defer && active) return 100
      return p.priority === 0
        ? -age
        : p.priority === 1
          ? k === 5 || k === 4
            ? -1
            : 0
          : -(age + (k === 4 || k === 5 ? 2 : 0))
    }
    const order = queues.map((_, k) => k).sort((a, b) => score(a) - score(b))
    for (const k of order) {
      const q = queues[k]
      while (room && q.length) {
        const b = q[0],
          take = Math.min(room, b.n)
        if (k === 5 && t === b.start && lag < 250) onTime += take
        room -= take
        b.n -= take
        pending -= take
        done[k] += take
        completed += take
        last = t
        if (!b.n) q.shift()
      }
    }
    if (p.overflow === 0 && pending > p.queue) {
      for (const k of order.reverse()) {
        const q = queues[k]
        while (pending > p.queue && q.length) {
          const b = q.at(-1)!,
            take = Math.min(b.n, pending - p.queue)
          b.n -= take
          pending -= take
          lost += take
          dropped[k] += take
          if (!b.n) q.pop()
        }
      }
    }
    frames.push({
      t,
      lag,
      arrivals,
      completed,
      pending,
      queued: Math.min(p.queue, pending),
      outside: Math.max(0, pending - p.queue),
      lost,
      retries,
      cancelled,
      workers,
      phase: phases[Math.min(stage, 12)],
    })
  }
  const p95 = frames
    .slice(0, 120)
    .map((x) => x.lag)
    .sort((a, b) => a - b)[113]
  const cost = p.workers * 12 + p.limit * 2 + p.queue / 1000
  const recovery = pending ? 31 : Math.max(0, last - 119)
  const safe =
    completed + cancelled === 1000000 &&
    !duplicates &&
    !pending &&
    !lost &&
    !starved &&
    onTime >= 49950 &&
    health === 120 &&
    p95 < 50 &&
    recovery < 30 &&
    cost <= 100
  const points = safe
    ? Math.max(
        1,
        Math.round(
          1000 -
            [
              p95 * 3 + recovery * 5,
              p95 * 6,
              100 * (1 - completed / 1e6) + recovery * 8,
              cost * 3 + retries / 1000,
              recovery * 10 + peak / 100,
              p95 * 3 + cost + recovery * 6,
            ][mode],
        ),
      )
    : 0
  return {
    safe,
    points,
    p95,
    cost,
    recovery,
    onTime,
    health,
    duplicates,
    starved,
    arrivals,
    completed,
    cancelled,
    pending,
    lost,
    retries,
    peak,
    done,
    dropped,
    frames,
  }
}
export type Sale = ReturnType<typeof sale>
