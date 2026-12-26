// Version 1 is a teaching model. All times are illustrative averages in ms.
export const limits = {
  traffic: [0, 1200, 1],       // requests per second
  catalog: [100, 5000, 100],  // thousands of products
  hits: [0, 100, 1],          // % of requests served from cache
  target: [25, 400, 5],       // milliseconds
} as const
export type Field = keyof typeof limits
export type Inputs = Record<Field, number>
export const fields = Object.keys(limits) as Field[]
export const defaults: Inputs = { traffic: 700, catalog: 1000, hits: 65, target: 150 }
export const strategies = ['scan', 'index', 'cache'] as const
export type Strategy = typeof strategies[number]
export const names = { scan: 'Full table scan', index: 'Indexed search', cache: 'Cached search' }

export function valid(field: Field, value: unknown) {
  const [min, max, step] = limits[field]
  return typeof value === 'number' && value >= min && value <= max && (value - min) % step === 0
}

export function latency(input: Inputs, traffic = input.traffic) {
  const size = input.catalog / 1000
  const pressure = (rate: number) => (rate / 600) ** 2.6
  // A scan touches every row. An index is less sensitive to catalog size.
  const scan = 8 + size * (28 + 146 * pressure(traffic))
  const indexed = (rate: number) => 8 + Math.log2(1 + size) * (12 + 53 * pressure(rate))
  // Every request pays for the lookup. Only misses reach the index.
  const misses = 1 - input.hits / 100
  const cache = 9 + 24 * pressure(traffic * 0.6) + misses * indexed(traffic * misses)
  return { scan, index: indexed(traffic), cache }
}

// Times increase with traffic. Find the first whole request rate above target.
// The extra upper value represents "not found in the modeled range".
export function firstMiss(input: Inputs, key: Strategy): number | null {
  const max = limits.traffic[1]
  let lo = 0, hi = max + 1
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2)
    if (latency(input, mid)[key] > input.target) hi = mid
    else lo = mid + 1
  }
  return lo > max ? null : lo
}

export function decide(input: Inputs) {
  const times = latency(input)
  const pick = strategies.find(key => times[key] <= input.target)
  return { times, pick, threshold: pick ? firstMiss(input, pick) : null }
}
