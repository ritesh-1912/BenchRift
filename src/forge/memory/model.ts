export const missions = [
  'The Leaking Sessions',
  'The Expensive Array',
  'The Cache That Ate Everything',
  'The Invisible References',
  'The 24-Hour Survival Test',
]
export const structures = ['Array', 'Map', 'Set', 'Sorted array', 'Typed array']
export const policies = ['Unlimited', 'FIFO', 'LRU', 'LFU', 'TTL', 'Hybrid']
export const events = [
  [0, 'Fresh deployment', 1],
  [3, 'Background jobs', 1.2],
  [7, 'Morning logins', 1.6],
  [9, 'Dashboards open', 1.8],
  [12, 'Lunch rush', 2],
  [15, 'Catalog refresh', 1.5],
  [18, 'Evening traffic', 2.4],
  [20, 'Flash sale', 3],
  [22, 'Mass logout', 0.6],
  [24, 'Day complete', 0],
] as const
export const clock = (tick: number) =>
  [Math.floor(tick / 12), (tick % 12) * 5].map((x) => String(x).padStart(2, '0')).join(':')
export const districts = [
  'Live sessions',
  'Expired sessions',
  'Product cache',
  'Old dashboards',
  'Temporary',
  'Application',
]
export const colors = ['#a489ff', '#ff975c', '#5bb9ff', '#fa7898', '#59d9ba', '#8793b7']
export const paths = [
  ['Service', 'Session map', 'Active ID', 'User profile'],
  ['Service', 'Session map', 'Logged-out ID', 'User profile'],
  ['Store', 'Cache index', 'Product key', 'Product data'],
  ['Window', 'Resize listener', 'Closure', 'Dashboard data'],
  ['Request', 'Finished', 'Unreachable', 'Scratch buffer'],
  ['Service', 'Runtime', 'Lookup index', 'Customer IDs'],
]
export const fixes = ['sessions.delete(user.id);', 'window.removeEventListener("resize", render);']
export const bugs = ['sessions.get(user.id);', 'window.addEventListener("resize", render);']
export function parse(code: string, i: number) {
  const norm = (s: string) =>
    s
      .trim()
      .replace(/;$/, '')
      .replace(/\s*([().,])\s*/g, '$1')
      .replace(/'resize'/g, '"resize"')
  if (norm(code) === norm(fixes[i])) return true
  if (norm(code) === norm(bugs[i])) return false
  return null
}
export type Config = {
  code: string[]
  structure: number
  policy: number
  limit: number
  ttl: number
  traffic: number
  repeat: number
  logout: number
  gc: number[]
  restart: number[]
}
export const original: Config = {
  code: bugs,
  structure: 0,
  policy: 0,
  limit: 256,
  ttl: 60,
  traffic: 100,
  repeat: 90,
  logout: 100,
  gc: [],
  restart: [],
}
export const maya: Config = {
  ...original,
  code: fixes,
  structure: 2,
  policy: 5,
  limit: 192,
  ttl: 120,
}
export const reference = (d: Config) =>
  d.traffic === 100 && d.repeat === 90 && d.logout === 100 && !d.gc.length && !d.restart.length
export const indexMB = [48, 160, 96, 48, 16]
export const day = 288
// One representative cache access per group of requests. Each entry models a 2 MB bundle.
export function simulate(d: Config) {
  const cache = new Map<number, { born: number; uses: number }>()
  // Most LFU evictions are one-hit entries. Keep insertion order for ties and
  // fall back to scanning only when every cached key has been reused.
  const singletons = new Set<number>()
  const bounded = [1, 2, 3, 5].includes(d.policy),
    expires = d.policy >= 4
  const cleanup = parse(d.code[0], 0) === true,
    detach = parse(d.code[1], 1) === true
  let live = 50000,
    expired = 0,
    views = 0,
    temp = 0,
    hits = 0,
    reads = 0,
    evictions = 0,
    peak = 0,
    worst = 0,
    crashes = 0,
    failed = 0,
    total = 0,
    restarts = 0
  let crashed = false
  const reset = () => {
    cache.clear()
    singletons.clear()
    expired = views = temp = 0
  }
  return Array.from({ length: day + 1 }, (_, t) => {
    const event = events.filter((e) => e[0] * 12 <= Math.max(0, t - 1)).at(-1)!
    const load = (event[2] * d.traffic) / 100
    if (t && (d.restart.includes(t) || crashed)) {
      reset()
      if (d.restart.includes(t)) restarts++
    }
    if (t) {
      const entered = Math.round(1600 * load)
      const leaving = Math.min(
        live + entered,
        Math.round((entered * d.logout) / 100) + (t === 265 ? 40000 : 0),
      )
      live += entered - leaving
      if (!cleanup) expired += leaving
      if (!detach) views += Math.ceil(load * (t > 108 ? 5 : 1))
      temp += Math.round(load * 18)
      if (t === 181) {
        evictions += cache.size
        cache.clear()
        singletons.clear()
      }
      if (expires)
        for (const [key, v] of cache)
          if ((t - v.born) * 5 >= d.ttl) {
            cache.delete(key)
            evictions++
          }
      const count = Math.round(100 * load)
      for (let j = 0; j < count; j++) {
        const key =
          (reads * 37) % 100 < d.repeat
            ? (reads * 13 + Math.floor(reads / 100) * 7) % 80
            : 1000 + reads
        reads++
        const v = cache.get(key)
        if (v) {
          hits++
          if (d.policy === 3 && v.uses === 1) singletons.delete(key)
          v.uses++
          if (d.policy === 2 || d.policy === 5) {
            cache.delete(key)
            cache.set(key, v)
          }
        } else {
          if (bounded && cache.size >= d.limit / 2) {
            let victim: number
            if (d.policy === 3 && singletons.size) {
              victim = singletons.values().next().value!
              singletons.delete(victim)
            } else {
              victim = cache.keys().next().value!
              if (d.policy === 3) {
                let min = cache.get(victim)!.uses
                for (const [k, x] of cache)
                  if (x.uses < min) {
                    min = x.uses
                    victim = k
                  }
              }
            }
            cache.delete(victim)
            evictions++
          }
          if (d.policy === 3) singletons.add(key)
          cache.set(key, { born: t, uses: 1 })
        }
      }
    }
    const freed = t && (t % 4 === 0 || d.gc.includes(t)) ? temp : 0
    temp -= freed
    const mb = [
      Math.ceil(live / 250),
      Math.ceil(expired / 250),
      cache.size * 2,
      views * 4,
      temp,
      256 + indexMB[d.structure],
    ]
    const used = mb.reduce((a, b) => a + b, 0)
    crashed = used >= 4096
    if (crashed) crashes++
    const gcMs = freed ? Math.round(4 + used / 80 + freed / 8) : 0
    const p95 = Math.round(
      32 +
        load * (12 + [68, 5, 4, 11, 3][d.structure]) +
        used / 45 +
        gcMs +
        Math.max(0, used - 3100) * 0.8,
    )
    if (t) {
      const requests = Math.round(2000 * load * 300)
      total += requests
      failed += crashed || d.restart.includes(t) ? Math.ceil(requests / 10) : 0
      worst = Math.max(worst, p95)
    }
    peak = Math.max(peak, used)
    return {
      t,
      live,
      expired,
      views,
      temp,
      mb,
      used,
      freed,
      gcMs,
      p95,
      crashed,
      crashes,
      restarts,
      peak,
      worst,
      entries: cache.size,
      reads,
      hits,
      evictions,
      hit: reads ? (100 * hits) / reads : 0,
      failed,
      total,
      success: total ? 100 * (1 - failed / total) : 100,
    }
  })
}
export type Frame = ReturnType<typeof simulate>[number]
export function checks(d: Config, f: Frame) {
  return [
    ['Reference day, no manual actions', reference(d) && f.t === day],
    ['Peak below 4,096 MB', f.peak < 4096],
    ['No crashes or restarts', !f.crashes && !f.restarts],
    ['Success ≥ 99.99%', f.success >= 99.99],
    [
      'No retained sessions or dashboards',
      !f.expired && !f.views && d.code.every((c, i) => parse(c, i) === true),
    ],
    ['Worst interval P95 below 200 ms', f.worst < 200],
    ['Cache hits ≥ 80%', f.hit >= 80],
  ] as const
}
export const sizes = [1000, 10000, 100000]
export type Measurement = {
  size: number
  structure: number
  build: number
  lookup: number
  found: number
}
export function validProof(rows: Measurement[]) {
  return (
    Array.isArray(rows) &&
    rows.length === 15 &&
    rows.every(
      (r, i) =>
        r &&
        r.size === sizes[Math.floor(i / 5)] &&
        r.structure === i % 5 &&
        [r.build, r.lookup].every((x) => Number.isFinite(x) && x >= 0) &&
        r.found === 96,
    )
  )
}
