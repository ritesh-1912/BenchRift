// Stable numeric positions for this synthetic catalogue. A server keeps its
// identity even if another server leaves the routing table.
export const size = 10000
export const labels = 'ABCDEF'
export const methods = [
  'Modulo',
  'Consistent hashing',
  'Rendezvous',
  'Round robin',
  'Weighted round robin',
  'Least connections',
  'Power of two',
] as const
export const bounds = {
  vnodes: [1, 256, 1],
  heartbeat: [100, 1000, 100],
  poll: [100, 2000, 100],
  delay: [0, 1000, 100],
  skew: [0, 2000, 100],
  probe: [0, 1000, 100],
  ramp: [0, 2000, 100],
  copies: [1, 5, 1],
  rate: [100, 3000, 100],
  db: [100, 2000, 100],
}
export type Plan = Record<keyof typeof bounds, number> & {
  method: (typeof methods)[number]
  push: boolean
  retry: boolean
  adaptive: boolean
  weights: number[]
  points: number[]
}
export const lessons = [
  [
    'The Great Reshuffle',
    'Add D. Move under 35% of keys, keep demand at or below 1,000 reads/s and serve 99% within 500 ms. No failures. Keep ownership within 20% of equal.',
    'Adding capacity changes the divisor. Follow SKU-1042, then try a ring with virtual nodes.',
  ],
  [
    'The Ghost Server',
    'B crashes. Get the registry and both routers in sync within 400 ms and deliver every reply within 500 ms.',
    'Compare the registry with both routers. Try local health checks and retry one failed route.',
  ],
  [
    'The Unfair Ring',
    'Keep every server within 15% of the average key count, serve 99% within 500 ms and lose no shoppers.',
    'One big arc means one busy server. Give each server several places on the ring.',
  ],
  [
    'The Celebrity Sneaker',
    'Serve 99% within 500 ms, lose no shoppers and keep the busiest server queue under 100.',
    'SKU-1042 gets 40% of traffic. Spread that product across copies, then choose the shortest queue.',
  ],
  [
    'Black Friday: The Moving Target',
    'Serve 99% within 500 ms, lose no shoppers, converge within 1 s and keep database demand within 1,000/s.',
    'D joins, then E. Server B fails, a registry update is late and some copies expire. Combine fast detection with stable ownership and hot copies.',
  ],
] as const
export function preset(lesson: number, level = 0): Plan {
  const best = level === 2
  return {
    method: level || lesson === 2 || lesson === 3 ? 'Consistent hashing' : 'Modulo',
    vnodes: best || lesson === 3 ? 64 : lesson === 2 && level ? 8 : 1,
    heartbeat: best ? 100 : 500,
    poll: 500,
    delay: best ? 0 : 100,
    skew: best ? 100 : 500,
    probe: best ? 100 : 0,
    push: best,
    retry: best,
    adaptive: best,
    ramp: best ? 500 : 0,
    copies: best && lesson >= 3 ? 3 : lesson === 3 && level ? 2 : 1,
    weights: [1, 1, 1, 1, 1, 1],
    points: lesson === 2 ? [4, 12, 90, 20, 40, 70] : [25, 58, 91, 6, 43, 75],
    rate: lesson === 1 ? 900 : 1500,
    db: 1000,
  }
}
export function validPlan(p: Plan) {
  if (
    !p ||
    !methods.includes(p.method) ||
    ![p.push, p.retry, p.adaptive].every((x) => typeof x === 'boolean')
  )
    return false
  for (const key of Object.keys(bounds) as (keyof typeof bounds)[]) {
    const [lo, hi, step] = bounds[key],
      n = p[key]
    if (!Number.isInteger(n) || n < lo || n > hi || n % step) return false
  }
  return [p.points, p.weights].every(
    (a, i) =>
      Array.isArray(a) &&
      a.length === 6 &&
      a.every((v) => Number.isInteger(v) && v >= i && v <= (i ? 4 : 99)),
  )
}
export const ids = (mask: number) => [0, 1, 2, 3, 4, 5].filter((n) => mask & (1 << n))
export const stable = (p: Plan) => methods.indexOf(p.method) < 3
export function mix(x: number) {
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d)
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b)
  return (x ^ (x >>> 16)) >>> 0
}
export const position = (k: number) => mix(k + 1042)
export const unit = 4294967296
export function layout(p: Plan, mask: number) {
  const nodes = ids(mask)
  const tokens = nodes
    .flatMap((n) =>
      Array.from({ length: p.vnodes * p.weights[n] }, (_, i) => ({
        n,
        x: i ? mix(1093 + n * 4096 + i) : Math.floor((p.points[n] * unit) / 100),
      })),
    )
    .sort((a, b) => a.x - b.x || a.n - b.n)
  const owners = new Int8Array(size).fill(-1),
    counts = Array(6).fill(0) as number[]
  if (nodes.length && stable(p))
    for (let k = 0; k < size; k++) {
      const x = position(k)
      let n = nodes[x % nodes.length]
      if (p.method === 'Consistent hashing') {
        let lo = 0,
          hi = tokens.length
        while (lo < hi) {
          const m = (lo + hi) >>> 1
          if (tokens[m].x < x) lo = m + 1
          else hi = m
        }
        n = (tokens[lo] ?? tokens[0]).n
      } else if (p.method === 'Rendezvous') {
        let high = -1
        for (const id of nodes) {
          // Each weight buys an independent candidate score.
          for (let j = 0; j < p.weights[id]; j++) {
            const score = mix(x ^ mix(100 + id * 8 + j))
            if (score > high) {
              high = score
              n = id
            }
          }
        }
      }
      owners[k] = n
      counts[n]++
    }
  return { owners, counts, tokens }
}
export type Layout = ReturnType<typeof layout>
export function moved(a: Layout, b: Layout) {
  let changed = 0
  for (let k = 0; k < size; k++) if (a.owners[k] !== b.owners[k]) changed++
  return changed
}
export function cycle(p: Plan, nodes: number[]) {
  return p.method === 'Weighted round robin'
    ? nodes.flatMap((n) => Array(p.weights[n]).fill(n) as number[])
    : nodes
}
