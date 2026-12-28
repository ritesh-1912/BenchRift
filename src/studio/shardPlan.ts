import { mix } from './placement.ts'
export const investigations = [
  [
    'The Overloaded Shard',
    'Move group 42. Keep all writes, finish within 8 s and serve 99% within 500 ms after recovery. Keep demand under 90% per shard.',
  ],
  [
    'The Wrong Key',
    'Spread the regional promotion across shards. Keep demand below 90% and preserve every receipt.',
  ],
  [
    'The Lost Writes',
    'Catch up with live changes, verify before switching and pause writes for at most 200 ms.',
  ],
  [
    'The Expensive Query',
    'Keep the customer report below 500 ms at P95 and average one shard per report.',
  ],
  [
    'Black Friday: The Broken Migration',
    'Recover from a stopped worker and a destination outage. Verify, fence stale writers and preserve every receipt within 12 s.',
  ],
] as const
export const modes = ['Copy and switch', 'Pause writes', 'Live CDC', 'Dual writes'] as const
export const schemes = ['Directory', 'Range', 'Hash', 'Consistent hash', 'Hybrid'] as const
export const keys = ['Customer ID', 'City', 'Signup month', 'Plan', 'City + ID'] as const
export const faults = [
  'Worker crash',
  'Source outage',
  'Destination outage',
  'Pause worker',
  'Delay log',
  'Duplicate event',
  'Stale router',
  'Interrupt switch',
  'Roll back',
] as const
export type Fault = { at: number; kind: (typeof faults)[number] }
export const limits = {
  shards: [2, 6, 1],
  capacity: [100, 2000, 100],
  storage: [500, 6000, 100],
  rows: [100000, 1000000, 100000],
  rate: [300, 2400, 100],
  writes: [0, 80, 5],
  hot: [0, 900, 100],
  speed: [5, 100, 5],
  bandwidth: [5, 150, 5],
  workers: [1, 4, 1],
  batch: [50, 2500, 50],
  replay: [50, 1000, 50],
  delay: [0, 1000, 100],
  hold: [0, 5000, 500],
  threshold: [0, 100, 5],
}
export type Config = Record<keyof typeof limits, number> & {
  scheme: (typeof schemes)[number]
  key: (typeof keys)[number]
  mode: (typeof modes)[number]
  verify: boolean
  fence: boolean
  adaptive: boolean
  checkpoint: boolean
  dedupe: boolean
  prune: boolean
}
export const half42 = [82, 83]
export type Mission = {
  lesson: number
  p: Config
  parts: number[]
  dest: number
  faults: Fault[]
  custom?: { name: string; load: number[] }
  free?: boolean
}
export const initial = (lesson: number, level = 0): Mission => {
  const safe = level === 2
  const p: Config = {
    shards: 3,
    capacity: 800,
    storage: 3000,
    rows: 1000000,
    rate: 1800,
    writes: lesson === 2 ? 60 : 30,
    hot: lesson === 1 || lesson === 3 ? 0 : 500,
    speed: 25,
    workers: 1,
    batch: 500,
    bandwidth: 50,
    replay: lesson === 2 ? 500 : 350,
    delay: 100,
    hold: 3000,
    threshold: 20,
    scheme: lesson === 1 ? (safe ? 'Hybrid' : 'Range') : 'Directory',
    key: lesson === 1 ? (safe ? 'City + ID' : level ? 'Customer ID' : 'City') : 'Customer ID',
    mode: safe ? 'Live CDC' : level ? 'Pause writes' : 'Copy and switch',
    verify: level !== 0,
    fence: level !== 0,
    adaptive: safe,
    checkpoint: safe,
    dedupe: safe,
    prune: safe,
  }
  return {
    p,
    lesson,
    parts: lesson === 1 || lesson === 3 ? [] : [...half42],
    dest: 1,
    faults:
      lesson === 4
        ? [
            { kind: 'Worker crash', at: 1800 },
            { kind: 'Destination outage', at: 3700 },
            { kind: 'Stale router', at: 2100 },
            { kind: 'Duplicate event', at: 2000 },
            { kind: 'Interrupt switch', at: 3000 },
          ]
        : [],
  }
}
export const shard = (n: number) => 'ABCDEF'[n] ?? '–'
export const group = (h: number) => 1 + Math.floor(h / 2)
export const segment = (h: number) => group(h) + (h % 2 ? 'b' : 'a')
export const units = Array.from({ length: 200 }, (_, i) => i)
export const city = (h: number) => (h < 80 ? 0 : h < 140 ? 1 : h < 180 ? 2 : 3)
export const cities = ['Mumbai', 'Delhi', 'Bengaluru', 'Other']
export function validShard(p: Config) {
  if (!p || !keys.includes(p.key) || !schemes.includes(p.scheme) || !modes.includes(p.mode))
    return false
  for (const [k, [min, max, step]] of Object.entries(limits)) {
    const v = p[k as keyof typeof limits]
    if (!Number.isInteger(v) || v < min || v > max || v % step) return false
  }
  return [p.verify, p.fence, p.adaptive, p.checkpoint, p.dedupe, p.prune].every(
    (v) => typeof v === 'boolean',
  )
}
export function place(h: number, p: Config) {
  const n = p.shards
  // The original directory contains a historical exception for group 42.
  if (p.scheme === 'Directory') {
    const index = h === 82 || h === 83 ? h - 4 : h === 78 || h === 79 ? h + 4 : h
    return n === 3 ? (index < 80 ? 0 : index < 140 ? 1 : 2) : Math.floor((index * n) / 200)
  }
  const [value, span] =
    p.key === 'City'
      ? [city(h), 4]
      : p.key === 'Signup month'
        ? [h % 12, 12]
        : p.key === 'Plan'
          ? [h % 3, 3]
          : p.key === 'City + ID'
            ? [city(h) * 200 + h, 800]
            : [h, 200]
  if (p.scheme === 'Range') return Math.floor((value * n) / span)
  if (p.scheme === 'Hash') return mix(1042 + value) % n
  if (p.scheme === 'Hybrid') return (city(h) + h + value * 3) % n
  // First token clockwise owns the group.
  const x = mix(value + 1042)
  let best = Infinity,
    who = 0
  for (let i = 0; i < n * 32; i++) {
    const gap = (mix(400 + i) - x) >>> 0
    if (gap < best) {
      best = gap
      who = i % n
    }
  }
  return who
}
export function destinations(p: Config) {
  return units.map((h) => place(h, p))
}
export const slots = (n: number) => Array<number>(n).fill(0)
export const rowMB = 0.0048
export const rowsPerHalf = (p: Config) => p.rows / 200
export const rounded = (v: number) => Math.round(v * 100) / 100
const directory = destinations(initial(0).p)
const banks = [0, 1, 2].map((n) => units.filter((h) => directory[h] === n && !half42.includes(h)))
// A fixed one-second schedule preserves identical requests across policies.
export function stream(m: Mission) {
  const { lesson, p } = m
  const counts = m.custom?.load ?? Array(10).fill(p.rate / 10)
  let id = 0
  return Array.from({ length: 10 }, (_, t) =>
    Array.from({ length: counts[t] ?? 0 }, (_, j) => {
      const a = id++
      if (lesson === 1)
        return a % 10 < 7
          ? (Math.floor(a / 10) * 7 + (a % 10)) % 80
          : 80 + ((Math.floor(a / 10) * 3 + (a % 10) - 7) % 120)
      if (lesson === 3) return a % 200
      if (m.custom && a % 4 === 0) return 82 + ((a / 4) % 2)
      if (!m.custom && j < Math.min(p.rate, p.hot) / 10) return 82 + (a % 2)
      const i = m.custom ? a : (t * Math.max(0, p.rate - p.hot)) / 10 + j - p.hot / 10
      const b = i % 13 < 7 ? 0 : i % 13 < 9 ? 1 : 2
      const row = Math.floor(i / 13) * [7, 2, 4][b] + (i % 13) - [0, 7, 9][b]
      return banks[b][row % banks[b].length]
    }),
  )
}
export function forecast(m: Mission) {
  const owners = destinations(m.p),
    counts = slots(200)
  for (const h of stream(m).flat()) counts[h]++
  const next = owners.map((n, h) => (m.parts.includes(h) ? m.dest : n))
  const totals = (a: number[]) => {
    const load = slots(m.p.shards),
      rows = slots(m.p.shards)
    a.forEach((n, h) => {
      load[n] += counts[h]
      rows[n] += rowsPerHalf(m.p)
    })
    return { load, rows }
  }
  return { owners, next, counts, before: totals(owners), after: totals(next) }
}
