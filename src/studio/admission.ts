export const algorithms = {
  token: 'Token bucket',
  fixed: 'Fixed window',
  log: 'Sliding window log',
  sliding: 'Sliding window counter',
  leaky: 'Leaky bucket',
}
export type Method = keyof typeof algorithms
export const limits = {
  global: [10, 50000, 10],
  client: [1, 100, 1],
  burst: [1, 100, 1],
  initial: [0, 100, 1],
  cost: [1, 5, 1],
  browse: [10, 50000, 10],
  checkout: [10, 50000, 10],
  reserve: [0, 100, 5],
  queue: [0, 50000, 10],
  wait: [100, 5000, 100],
  concurrency: [10, 5000, 10],
  high: [10, 100, 5],
  low: [0, 90, 5],
  delay: [100, 2000, 100],
  retries: [0, 4, 1],
  budget: [0, 5000, 10],
} as const
export type Policy = Record<keyof typeof limits, number> & {
  method: Method
  enabled: boolean
  fair: boolean
  adaptive: boolean
  shed: boolean
  backoff: boolean
  jitter: boolean
  respect: boolean
  borrow: boolean
}
export const open: Policy = {
  method: 'token',
  enabled: false,
  fair: false,
  adaptive: false,
  shed: false,
  global: 5000,
  client: 10,
  burst: 10,
  initial: 10,
  cost: 1,
  browse: 5000,
  checkout: 5000,
  reserve: 0,
  borrow: true,
  queue: 50000,
  wait: 3000,
  concurrency: 5000,
  high: 70,
  low: 20,
  delay: 100,
  retries: 2,
  budget: 5000,
  backoff: false,
  jitter: false,
  respect: false,
}
export const cap: Policy = { ...open, enabled: true }
export const balanced: Policy = {
  ...cap,
  fair: true,
  adaptive: true,
  shed: true,
  reserve: 40,
  queue: 500,
  wait: 500,
  concurrency: 500,
  burst: 2,
  initial: 2,
  retries: 3,
  backoff: true,
  jitter: true,
  respect: true,
  delay: 300,
  budget: 500,
}
export const validPolicy = (p: Policy) =>
  !!p &&
  typeof p.method === 'string' &&
  Object.hasOwn(algorithms, p.method) &&
  Object.keys(open).every((k) => {
    const key = k as keyof typeof limits,
      v = p[key]
    if (k === 'method') return true
    if (!Object.hasOwn(limits, key)) return typeof v === 'boolean'
    const [min, max, step] = limits[key]
    return Number.isInteger(v) && v >= min && v <= max && v % step === 0
  }) &&
  p.low < p.high &&
  p.initial <= p.burst

// Each clock tick lasts 100 ms. A leaky bucket assigns a future departure
// rather than letting the whole burst through at once.
export type Meter = {
  last: number
  count: number
  previous: number
  log: number[]
  tokens: number
  next: number
}
export function meter(p: Policy): Meter {
  return { last: 0, count: 0, previous: 0, log: [], tokens: p.initial, next: 0 }
}
export function admit(m: Meter, p: Policy, t: number): number {
  const rate = p.client
  const shift = Math.floor(t / 10) - Math.floor(m.last / 10)
  const dt = t - m.last
  m.last = t
  if (shift) {
    m.previous = shift === 1 ? m.count : 0
    m.count = 0
  }
  switch (p.method) {
    case 'token':
      m.tokens = Math.min(p.burst, m.tokens + (dt * rate) / 10)
      if (m.tokens + 1e-9 < p.cost) return -1
      m.tokens = Math.max(0, m.tokens - p.cost)
      return t
    case 'leaky': {
      const due = Math.max(t, m.next)
      if (((due - t) * rate) / 10 > p.burst - 1 + 1e-9) return -1
      m.next = due + 10 / rate
      return Math.max(t, Math.ceil(due - 1e-9))
    }
    case 'log':
      while (m.log.length && m.log[0] <= t - 10) m.log.shift()
      if (m.log.length >= rate) return -1
      m.log.push(t)
      return t
    default:
      if (m.count + 1 + (p.method === 'fixed' ? 0 : (m.previous * (10 - (t % 10))) / 10) > rate)
        return -1
      m.count++
      return t
  }
}
export function fill(m: Meter, p: Policy, t: number) {
  switch (p.method) {
    case 'token':
      return Math.min(p.burst, m.tokens + ((t - m.last) * p.client) / 10)
    case 'leaky':
      return Math.max(0, ((m.next - t) * p.client) / 10)
    case 'log':
      return m.log.filter((s) => s > t - 10).length
    default: {
      const d = Math.floor(t / 10) - Math.floor(m.last / 10)
      return (
        (d ? 0 : m.count) +
        (p.method === 'sliding'
          ? ((d > 1 ? 0 : d ? m.count : m.previous) * (10 - (t % 10))) / 10
          : 0)
      )
    }
  }
}

// The Studio replay uses 4 checkout requests per 10 and one frequently
// refreshing product client. A gateway routes by endpoint even without limits.
export const isOrder = (id: number) => id % 10 < 4
export class StudioGate {
  policy: Policy
  meters = new Map<number, Meter>()
  due = new Map<number, number>()
  constructor(policy: Policy = open) {
    this.policy = policy
  }
  decide(ids: number[], tick: number, pressure: number) {
    const p = this.policy
    let slots = p.enabled ? p.global / 10 : Infinity
    if (p.adaptive && pressure >= (p.queue * p.high) / 100)
      slots = Math.min(slots, Math.floor(p.concurrency / 20))
    let orders = p.checkout / 10,
      reads = p.browse / 10
    const drop: number[] = [],
      wait: number[] = [],
      send: number[] = []
    const sorted = p.reserve
      ? [...ids].sort((a, b) => Number(isOrder(b)) - Number(isOrder(a)))
      : ids
    const reserved = Math.ceil((slots * p.reserve) / 100)
    let held =
      p.reserve && p.enabled
        ? Math.min(reserved, p.borrow ? ids.filter(isOrder).length : Infinity)
        : 0
    for (const id of sorted) {
      const order = isOrder(id),
        key = order ? id : 0
      let at = this.due.get(id) ?? tick
      if (p.enabled && p.fair && !this.due.has(id)) {
        const m = this.meters.get(key) ?? meter(p)
        this.meters.set(key, m)
        at = admit(m, p, tick)
      }
      if (at < 0) drop.push(id)
      else if (at > tick) {
        this.due.set(id, at)
        wait.push(id)
      } else if (slots < 1 || (p.enabled && (order ? orders < 1 : reads < 1 || slots <= held)))
        drop.push(id)
      else {
        send.push(id)
        slots--
        if (order) {
          orders--
          held = Math.max(0, held - 1)
        } else reads--
      }
    }
    return { send, wait, drop }
  }
}
