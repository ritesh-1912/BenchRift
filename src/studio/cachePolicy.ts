export const cases = [
  [
    'The Vanishing Cache',
    'Serve 99% within 500 ms. Cut duplicate reads to 5% or less and keep peak database starts within 1,000/s.',
    'Pause at midnight. How many database reads are for the very same shoe? Try sharing a refresh, then spread expirations.',
  ],
  [
    'The Wrong Price',
    'Keep old prices out of checkout. Prevent old fills and serve the current price 200 ms after the sale update.',
    'Watch 2,000–2,100 ms. A database read started before the price changed. Can it put the old price back?',
  ],
  [
    'The Memory Puzzle',
    'Reach 80% fresh hits after the shift with 1 MB or less.',
    'At 3 s attention moves to new products. Compare LRU and LFU with the same memory budget.',
  ],
  [
    'The Forgotten Update',
    'Restore all three local copies by 2.5 s. No outdated responses after that point.',
    'Server C missed a message. Replay invalidations and check all three versions.',
  ],
  [
    'Black Friday: The Perfect Storm',
    '99% on time · 95% fresh hits · P95 ≤200 ms · ≤1% duplicates · safe purchases · recovery ≤5 s',
    'Spread expirations, warm the hot keys, coordinate refreshes and guard checkout. One refresh will fail.',
  ],
] as const
export const choices = {
  read: ['Cache-aside', 'Read-through'],
  write: ['Write-around', 'Write-through', 'Write-behind'],
  eviction: ['FIFO', 'LRU', 'LFU', 'Random', 'No eviction'],
  invalidate: ['TTL only', 'Explicit', 'Event channel'],
  topology: ['Shared', 'Local', 'Local + shared'],
} as const
export const bounds = {
  ttl: [250, 15000, 250],
  jitter: [0, 80, 5],
  memory: [1, 100, 1],
  seed: [1, 999, 1],
  stale: [0, 3000, 50],
  early: [0, 1500, 50],
  warm: [0, 200, 5],
  lead: [100, 1800, 100],
  pace: [10, 500, 10],
  lease: [50, 2000, 50],
  lag: [0, 1000, 10],
  delay: [50, 1500, 50],
}
export type Timings = {
  engine: string
  index: number
  cache: number
  scan: number
  setup: number
  prefill: number
}
export type CachePolicy = { [K in keyof typeof choices]: (typeof choices)[K][number] } & Record<
  keyof typeof bounds,
  number
> & {
    share: boolean
    coordinate: boolean
    guard: boolean
    replay: boolean
    verify: boolean
    retry: boolean
    timing?: Timings
  }
export const baseCache: CachePolicy = {
  read: 'Cache-aside',
  write: 'Write-around',
  eviction: 'FIFO',
  invalidate: 'TTL only',
  topology: 'Shared',
  ttl: 2000,
  jitter: 0,
  memory: 32,
  seed: 42,
  stale: 0,
  early: 0,
  warm: 0,
  lead: 1000,
  pace: 100,
  lease: 300,
  lag: 50,
  delay: 500,
  share: false,
  coordinate: false,
  guard: false,
  replay: false,
  verify: false,
  retry: false,
}
export function cachePreset(c: number, level = 0): CachePolicy {
  const p: CachePolicy = {
    ...baseCache,
    verify: c === 0 || c === 2,
    ...(c === 2 ? { memory: 1, ttl: 10000 } : {}),
    ...(c >= 3 ? { topology: 'Local + shared', invalidate: 'Event channel', memory: 100 } : {}),
    ...(c === 3 ? { ttl: 10000 } : {}),
    ...(c === 1 ? { invalidate: 'Explicit' } : {}),
  }
  if (!level) return p
  if (level === 1) return { ...p, share: true, eviction: c === 2 ? 'LFU' : p.eviction }
  return {
    ...p,
    share: true,
    coordinate: true,
    guard: true,
    write: c === 4 ? 'Write-through' : p.write,
    replay: true,
    verify: true,
    retry: true,
    eviction: 'LRU',
    invalidate: c >= 3 ? 'Event channel' : 'Explicit',
    lag: 10,
    ...([0, 4].includes(c) ? { ttl: 7000, jitter: 20, warm: 80, lead: 1300, pace: 100 } : {}),
  }
}
export function validCache(p: CachePolicy) {
  if (!p || typeof p !== 'object') return false
  for (const k of Object.keys(baseCache) as (keyof typeof baseCache)[]) {
    if (k in choices) {
      const values: readonly unknown[] = choices[k as keyof typeof choices]
      if (!values.includes(p[k])) return false
    } else if (k in bounds) {
      const [lo, hi, step] = bounds[k as keyof typeof bounds],
        v = p[k]
      if (typeof v !== 'number' || !Number.isInteger(v) || v < lo || v > hi || (v - lo) % step)
        return false
    } else if (typeof p[k] !== 'boolean') return false
  }
  const t = p.timing
  return (
    t === undefined ||
    (!!t &&
      typeof t.engine === 'string' &&
      t.engine.length <= 80 &&
      [t.index, t.cache, t.scan, t.setup, t.prefill].every(
        (v) => Number.isFinite(v) && v >= 0 && v <= 120000,
      ))
  )
}
