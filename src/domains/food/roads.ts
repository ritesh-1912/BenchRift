// A schematic street grid. One block is 450 m. Distances are planar and times are in minutes.
export const cols = 13,
  rows = 9,
  block = 0.45
export const x = (n: number) => n % cols,
  y = (n: number) => Math.floor(n / cols)
export const nodes = Array.from({ length: cols * rows }, (_, i) => i)
export const dist = (a: number, b: number) => Math.hypot(x(a) - x(b), y(a) - y(b)) * block
export const regions = [
  'Central',
  'Indiranagar',
  'Whitefield',
  'Koramangala',
  'HSR Layout',
  'Electronic City',
]
export const zones = [28, 32, 36, 80, 84, 88]
export const zone = (a: number) => Math.min(2, Math.floor(x(a) / 4.34)) + (y(a) >= 5 ? 3 : 0)
export const shops = [
  'Ember Pizza',
  'Mango Dosa',
  'Bowl Club',
  'Saffron Rice',
  'Nori House',
  'Chai Lane',
]
export const names = [
  'Aarav',
  'Kabir',
  'Meera',
  'Rohan',
  'Zara',
  'Isha',
  'Ravi',
  'Noor',
  'Ved',
  'Dev',
  'Nila',
  'Riya',
]
export const starts = [27, 30, 54, 16, 35, 67, 70, 85, 87, 20, 8, 102]
export const modes = ['BFS', 'Dijkstra', 'A*'] as const
export type Mode = (typeof modes)[number]
export const indexes = ['Linear', 'Grid', 'Geohash', 'Hex'] as const
export const dispatch = ['Nearest', 'Fastest', 'Prep-aware', 'Balanced', 'Smart'] as const
export type Road = { closed: number[]; oneWay: number[]; traffic: number; rain: boolean }
export const clear: Road = { closed: [], oneWay: [], traffic: 100, rain: false }
export const neighbors = (a: number) =>
  [a - 1, a + 1, a - cols, a + cols].filter(
    (b) => b >= 0 && b < nodes.length && dist(a, b) <= block,
  )
export const streets = nodes.flatMap((a) =>
  neighbors(a)
    .filter((b) => b > a)
    .map((b) => [a, b]),
)
export const key = (a: number, b: number) => Math.min(a, b) * 128 + Math.max(a, b)
export const bridge = key(27, 28)
export function minutes(a: number, b: number, r: Road) {
  const id = key(a, b)
  if (r.closed.includes(id) || (r.oneWay.includes(id) && a > b)) return Infinity
  const factor = id === bridge ? 9 : (a + b) % 7 === 0 ? 1.9 : 1
  return (factor * (r.rain ? 1.35 : 1) * r.traffic) / 100
}
export function route(start: number, end: number, mode: Mode, r: Road) {
  const queue = [start],
    visited: number[] = [],
    prev = new Map<number, number>(),
    cost = nodes.map(() => Infinity)
  cost[start] = 0
  const score = (n: number) =>
    cost[n] + (mode === 'A*' ? ((dist(n, end) / block) * r.traffic) / 100 : 0)
  while (queue.length) {
    if (mode !== 'BFS') queue.sort((a, b) => score(a) - score(b))
    const a = queue.shift()!
    visited.push(a)
    if (a === end) break
    for (const b of neighbors(a)) {
      const time = minutes(a, b, r)
      if (!Number.isFinite(time)) continue
      const next = cost[a] + (mode === 'BFS' ? 1 : time)
      if (next >= cost[b]) continue
      prev.set(b, a)
      cost[b] = next
      if (!queue.includes(b)) queue.push(b)
    }
  }
  const path: number[] = []
  if (isFinite(cost[end])) {
    for (let a = end; ; a = prev.get(a)!) {
      path.unshift(a)
      if (a === start) break
    }
  }
  const time = path.length
    ? path.slice(1).reduce((sum, b, i) => sum + minutes(path[i], b, r), 0)
    : Infinity
  return { path, time, visited, km: Math.max(0, path.length - 1) * block }
}
export type Trip = ReturnType<typeof route>
export function point(path: number[], elapsed: number, r: Road) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i],
      dt = minutes(a, b, r)
    if (elapsed < dt) {
      const t = Math.max(0, elapsed / dt)
      return [x(a) + (x(b) - x(a)) * t, y(a) + (y(b) - y(a)) * t]
    }
    elapsed -= dt
  }
  const n = path.at(-1) ?? 0
  return [x(n), y(n)]
}
// Interleave local longitude and latitude bits into a five-character geohash.
function geo(u: number, v: number) {
  let word = '',
    digit = 0
  const lo = [-180, -90],
    hi = [180, 90],
    pos = [77.58 + u * 0.0042, 12.98 - v * 0.0041]
  for (let i = 0; i < 25; i++) {
    const axis = i % 2,
      mid = (lo[axis] + hi[axis]) / 2,
      bit = Number(pos[axis] >= mid)
    if (bit) lo[axis] = mid
    else hi[axis] = mid
    digit = digit * 2 + bit
    if (i % 5 === 4) {
      word += '0123456789bcdefghjkmnpqrstuvwxyz'[digit]
      digit = 0
    }
  }
  return word
}
export function cell(mode: (typeof indexes)[number], u: number, v: number) {
  if (mode === 'Linear') return 'all'
  if (mode === 'Grid') return Math.floor(u / 2) + ',' + Math.floor(v / 2)
  if (mode === 'Geohash') return geo(u, v)
  // Round axial coordinates in cube space for a flat hexagonal grid.
  const a = (2 * u) / 3,
    c = v / Math.sqrt(3) - u / 3,
    b = -a - c
  let q = Math.round(a),
    s = Math.round(c)
  const w = Math.round(b),
    da = Math.abs(q - a),
    db = Math.abs(w - b),
    dc = Math.abs(s - c)
  if (da > db && da > dc) q = -w - s
  else if (dc > db) s = -q - w
  return q + ',' + s
}
export const sample = Array.from({ length: 2400 }, (_, id) => ({
  id,
  u: ((id * 719 + 23) % 2401) / 200,
  v: ((id * 137 + 71) % 1601) / 200,
  available: id % 4 !== 0,
}))
function buildIndex(mode: (typeof indexes)[number]) {
  const groups = new Map<
    string,
    { minX: number; minY: number; maxX: number; maxY: number; rows: typeof sample }
  >()
  for (const row of sample) {
    if (!row.available) continue
    const { u, v } = row,
      id = cell(mode, u, v)
    const box = groups.get(id) ?? { minX: u, minY: v, maxX: u, maxY: v, rows: [] as typeof sample }
    box.minX = Math.min(box.minX, u)
    box.maxX = Math.max(box.maxX, u)
    box.minY = Math.min(box.minY, v)
    box.maxY = Math.max(box.maxY, v)
    box.rows.push(row)
    groups.set(id, box)
  }
  return [...groups.entries()]
}
const db = new Map(indexes.map((m) => [m, buildIndex(m)]))
export function search(n: number, mode: (typeof indexes)[number]) {
  const u = x(n),
    v = y(n)
  const cells = db
    .get(mode)!
    .map(([id, g]) => ({
      id,
      g,
      min: Math.hypot(Math.max(g.minX - u, 0, u - g.maxX), Math.max(g.minY - v, 0, v - g.maxY)),
    }))
    .sort((a, b) => a.min - b.min)
  let best = Infinity,
    rider = -1,
    count = 0
  const seen: string[] = []
  for (const { id, g, min } of cells) {
    if (min > best + 1e-10) break
    seen.push(id)
    for (const row of g.rows) {
      count++
      const d = Math.hypot(u - row.u, v - row.v)
      if (d < best || (d === best && row.id < rider)) {
        best = d
        rider = row.id
      }
    }
  }
  return { rider, km: best * block, count, seen }
}
export function candidates(
  shop: number,
  r: Road,
  mode: Mode,
  strategy: (typeof dispatch)[number],
  prep: number,
  weight: number,
  positions = starts,
) {
  return positions
    .map((pos, id) => {
      const trip = route(pos, shop, mode, r),
        direct = dist(pos, shop),
        load = (id * 7 + 4) % 9
      const wait = Math.abs(prep - trip.time)
      const scores = [
        direct,
        trip.time,
        wait + trip.time * 0.25,
        trip.time + load * 1.5,
        ((Math.max(trip.time - prep, 0) * 2 + trip.time) * weight) / 100 +
          (load + wait + trip.km) * (1 - weight / 100),
      ]
      return {
        name: names[id],
        id,
        trip,
        direct,
        wait,
        load,
        score: scores[dispatch.indexOf(strategy)],
      }
    })
    .filter((c) => isFinite(c.trip.time))
    .sort((a, b) => a.score - b.score || a.id - b.id)
}
function permutations(a: number[]): number[][] {
  return a.length
    ? a.flatMap((n, j) => permutations(a.filter((_, i) => i !== j)).map((p) => [n, ...p]))
    : [[]]
}
export function batches(
  shop: number,
  drops: number[],
  r: Road,
  mode: Mode,
  prep: number,
  deadline: number,
  extra: number,
  detour: number,
  fresh: number,
) {
  const direct = drops.map((n) => route(shop, n, mode, r))
  return permutations(drops.map((_, i) => i))
    .map((order) => {
      let total = 0,
        km = 0,
        prev = shop
      const legs = order.map((i) => {
        const leg = route(prev, drops[i], mode, r)
        total += leg.time
        km += leg.km
        prev = drops[i]
        const delay = total - direct[i].time
        return {
          i,
          eta: prep + total,
          delay,
          km,
          leg,
          ok:
            isFinite(total) &&
            prep + total <= deadline &&
            total <= fresh &&
            delay <= extra &&
            km - direct[i].km <= detour + 1e-8,
        }
      })
      const saved = direct.reduce((a, t) => a + t.km, 0) - km
      return { order, legs, km, saved, total, ok: legs.every((l) => l.ok) && saved > 0 }
    })
    .sort((a, b) => Number(b.ok) - Number(a.ok) || a.total - b.total)
}
