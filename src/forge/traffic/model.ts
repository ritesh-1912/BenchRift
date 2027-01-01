export const classes = [
  'Payments',
  'Seats',
  'Sign-in',
  'Browse A',
  'Browse B',
  'Browse C',
  'Suggestions',
  'Partners',
  'Automation',
]
export const totals = [50000, 100000, 100000, 100000, 100000, 200000, 100000, 50000, 200000]
export const events = [
  'Doors open',
  'Fans surge',
  'Automation spike',
  'Database slows',
  'API 3 offline',
  'Retries build',
  'Quota store offline',
  'Payment peak',
  'Database recovers',
  'Quota store returns',
  'Drain waiting room',
]
export const choices = {
  route: ['Independent', 'Shared atomic', 'Sticky', 'Leases', 'Hybrid'],
  outage: ['Fail open', 'Fail closed', 'Emergency cap', 'Reserved only'],
  schedule: [
    'Arrival order',
    'Round robin',
    'Weighted round robin',
    'Priority',
    'Weighted fair',
    'Aging',
  ],
  retry: ['Immediate', 'Fixed delay', 'Exponential', 'With jitter', 'Retry-After'],
  pressure: ['Unbounded intake', 'Bounded queue', 'Adaptive'],
}
export const initial = {
  route: 0,
  outage: 0,
  schedule: 0,
  retry: 0,
  pressure: 0,
  limit: 100,
  burst: 20,
  queue: 5000,
  budget: 2,
  shield: false,
  reserve: false,
}
export type Policy = typeof initial
export const maya = {
  ...initial,
  route: 4,
  outage: 3,
  schedule: 4,
  retry: 4,
  pressure: 2,
  budget: 1,
  shield: true,
  reserve: true,
}
export const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)
export function fairness(a: number[]) {
  const squares = sum(a.map((x) => x * x))
  return squares ? sum(a) ** 2 / (a.length * squares) : 0
}
export function quota(p: Policy, down = false, third = 11) {
  const demand = 200 + third
  const leased = 34 + 33 + Math.min(33, third)
  const normal = [demand, 100, 200, leased, 100][p.route]
  return down
    ? [demand, 0, 20 + Math.min(10, third), p.route === 3 || p.route === 4 ? leased : 0][p.outage]
    : normal
}
export function slots(policy: number) {
  const demand = [2, 3, 1, 1000, 50, 5],
    weights = [2, 2, 2, 1, 1, 4],
    cost = [1, 1, 1, 3, 2, 2],
    served = demand.map(() => 0)
  const order: number[] = []
  for (let i = 0; i < 10; i++) {
    const score = (k: number) =>
      [
        k,
        served[k],
        Math.floor(served[k] / weights[k]),
        k === 5 ? -1 : k,
        ((served[k] + 1) * cost[k]) / weights[k],
        served[k] * 2 + (k === 5 ? -3 : k / 6),
      ][policy]
    const k = demand
      .map((_, j) => j)
      .filter((j) => served[j] < demand[j])
      .sort((a, b) => score(a) - score(b))[0]
    order.push(k)
    served[k]++
  }
  return { order, served, jain: fairness(served.slice(0, 3).map((v, i) => v / demand[i])) }
}
export function scenario(p: Policy) {
  return (
    'MR1-' +
    Object.values({ ...initial, ...p })
      .map(Number)
      .join('-')
  )
}
export function decode(code: string): Policy | null {
  if (!/^MR1-(\d+-){10}\d+$/.test(code.trim())) return null
  const a = code.trim().slice(4).split('-').map(Number)
  const max = [4, 3, 5, 4, 2, 200, 100, 20000, 3, 1, 1]
  if (
    a.length !== max.length ||
    a.some((n, i) => n > max[i]) ||
    a[5] < 1 ||
    a[6] < 1 ||
    a[7] < 1000 ||
    a[7] % 500 !== 0
  )
    return null
  return Object.assign(
    {},
    initial,
    ...Object.keys(initial).map((k, i) => ({ [k]: i >= 9 ? !!a[i] : a[i] })),
  )
}
type Batch = { k: number; n: number; start: number; attempt: number; ready: number; first: boolean }
const blank = () => totals.map(() => 0)
export function replay(p: Policy, variant = 0) {
  const done = blank(),
    dropped = blank(),
    waiting: Batch[][] = classes.map(() => []),
    queue: Batch[] = []
  const trail: string[][] = classes.map(() => [])
  let jain = 0,
    originals = 0,
    retries = 0,
    depth = 0,
    peak = 0,
    onTime = 0,
    finish = 0,
    window = 2500,
    throttled = 0
  const latency = Array(601).fill(0)
  // Distribute each class over 100 ticks with a double-sized peak second.
  const wave = totals.map((n, k) => {
    const peak = ([7, 1, 1, 0, 1, 1, 1, 1, 2][k] + variant * 3) % 10
    const prefix = (t: number) =>
      Math.floor((n * (t + Math.min(10, Math.max(0, t - peak * 10)))) / 110)
    return Array.from({ length: 100 }, (_, t) => prefix(t + 1) - prefix(t))
  })
  const mark = (b: Batch, t: number, msg: string) => {
    if (b.first && trail[b.k].length < 12) trail[b.k].push((t / 10).toFixed(1) + 's · ' + msg)
  }
  return Array.from({ length: 600 }, (_, t) => {
    const sec = Math.floor(t / 10),
      offline = sec >= 6 && sec < 9
    const database = sec < 3 || sec >= 8 ? 2500 : 1400
    const servers = sec >= 4 && sec < 8 ? 1000 : 2500
    const capacity = Math.min(database, servers)
    window = Math.min(capacity, window + 100)
    let intake = p.pressure === 0 ? Infinity : Math.max(0, p.queue - depth)
    if (p.pressure === 2) intake = Math.min(intake, window)
    const incoming = wave.map((w) => w[t] ?? 0)
    originals += sum(incoming)
    incoming.forEach((n, k) => {
      if (!n) return
      const b = { k, n, start: t, attempt: 0, ready: t, first: t === 0 }
      mark(b, t, 'Gateway')
      if (p.shield && k === 8) {
        const allowed = Math.min(
          n,
          Math.ceil((p.limit * quota(p, offline)) / 200) + (t === 0 ? p.burst : 0),
        )
        dropped[k] += n - allowed
        b.n = allowed
      }
      if (b.n) waiting[k].push(b)
      else mark(b, t, '429 · blocked')
    })
    const priority = (k: number) => {
      const first = waiting[k][0]
      const share = done[k] / totals[k]
      return p.reserve && k === 0
        ? -10000
        : [
            first.start,
            done[k],
            done[k] / (k < 3 ? 4 : 1),
            k,
            share * (k > 5 ? 3 : 1),
            first.start + (k < 3 ? -5 : 0),
          ][p.schedule]
    }
    const order = waiting
      .map((_, i) => i)
      .filter((k) => waiting[k].length)
      .sort((a, b) => priority(a) - priority(b))
    for (const k of order) {
      const list = waiting[k]
      while (list.length && list[0].ready <= t) {
        const b = list[0]
        if (b.ready > b.start && b.attempt) {
          retries += b.n
          mark(b, t, 'Retry')
          b.ready = b.start
        }
        const take = Math.min(b.n, intake)
        if (take) {
          queue.push({ ...b, n: take })
          depth += take
          intake -= take
          b.n -= take
          mark(b, t, 'Admitted')
          b.first = false
        }
        if (!b.n) {
          list.shift()
          continue
        }
        // One retry owner per batch. Once the budget runs out it waits outside.
        if (b.attempt < p.budget) {
          const delay = [
            1,
            5,
            2 ** (b.attempt + 1),
            2 ** (b.attempt + 1) + ((k + t) % 5),
            Math.max(1, Math.ceil(depth / capacity)),
          ][p.retry]
          b.attempt++
          b.ready = t + delay
          throttled += b.n
          mark(b, t, '429 · retry in ' + delay * 100 + ' ms')
        } else if (take || b.start === t) mark(b, t, 'Waiting room')
        break
      }
    }
    peak = Math.max(peak, depth)
    let left = capacity
    while (left && queue.length) {
      const b = queue[0],
        take = Math.min(left, b.n)
      left -= take
      b.n -= take
      depth -= take
      done[b.k] += take
      finish = t + 1
      if (b.k === 0) {
        latency[t + 1 - b.start] += take
        if (t + 1 - b.start <= 5) onTime += take
      }
      mark(b, t + 1, 'Completed')
      b.first = false
      if (!b.n) queue.shift()
    }
    const completed = sum(done),
      rejected = sum(dropped),
      pending = originals - completed - rejected - depth
    const ratios = done.slice(3, 6).map((n, i) => n / totals[i + 3])
    let rank = Math.ceil(done[0] * 0.95),
      p95 = 0
    while (rank > 0) {
      p95++
      rank -= latency[p95]
    }
    if (t < 200) jain = fairness(ratios)
    const safe =
      onTime >= 49950 &&
      rejected >= 190000 &&
      jain >= 0.95 &&
      completed - done[8] >= 800000 &&
      peak <= p.queue &&
      !pending &&
      !depth &&
      originals === 1000000 &&
      finish < 600
    return {
      t: t + 1,
      originals,
      incoming: sum(incoming),
      capacity,
      processed: capacity - left,
      completed,
      rejected,
      pending,
      depth,
      peak,
      retries,
      throttled,
      onTime,
      p95: p95 * 100,
      finish: finish / 10,
      jain,
      safe,
      done: [...done],
      trail: trail.map((a) => a.slice()),
      offline,
    }
  })
}
export type Frame = ReturnType<typeof replay>[number]
