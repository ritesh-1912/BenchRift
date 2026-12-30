import { route, clear, zones, starts, names, dist, type Road } from '../food/roads.ts'
import type { Design } from './model.ts'

// Exact assignment on small windows. Mask records drivers already promised.
export function assign(cost: number[][], batch: boolean) {
  const memo = new Map<number, { sum: number; ids: number[] }>()
  function pick(i: number, mask: number): { sum: number; ids: number[] } {
    if (i === cost.length) return { sum: 0, ids: [] }
    const prior = memo.get(mask)
    if (prior) return prior
    const choices = cost[i]
      .map((_, j) => j)
      .filter((j) => !(mask & (1 << j)))
      .sort((a, b) => cost[i][a] - cost[i][b])
    let best = { sum: Infinity, ids: [] as number[] }
    for (const j of choices) {
      const rest = pick(i + 1, mask | (1 << j))
      const sum = cost[i][j] + rest.sum
      if (sum < best.sum) best = { sum, ids: [j, ...rest.ids] }
      if (!batch) break
    }
    memo.set(mask, best)
    return best
  }
  return pick(0, 0)
}
export const matrix = [
  [2, 3],
  [3, 12],
]
export const cars = starts.map((n, i) => ({
  n,
  name: names[i],
  id: 482 + i,
  accept: [60, 90, 98, 83, 81, 94][i % 6],
  jobs: (i * 7 + 5) % 11,
}))
export function rank(z: number, d: Design, r: Road, prefer = 0) {
  return cars
    .map((c) => {
      const leg = route(c.n, zones[z], 'A*', r)
      const km = dist(c.n, zones[z])
      const accept = Math.min(100, Math.max(10, c.accept + d.bonus / 5 - prefer * leg.km))
      const score =
        d.match === 'Nearest'
          ? km
          : d.match === 'Acceptance-aware'
            ? leg.time + (100 - accept) * 0.21
            : d.match === 'Smart'
              ? leg.time + (100 - accept) * 0.08 + c.jobs * 0.22
              : leg.time
      return { ...c, leg, score, accept, km }
    })
    .sort((a, b) => a.score - b.score || a.id - b.id)
}
// Paired pickup (+) then drop (-). Waiting for the car also counts toward extra time.
export const pairs = [
  [27, 35],
  [29, 36],
  [16, 37],
]
export function pool(d: Design, r: Road = clear) {
  const n = d.seats,
    legs = new Map<number, ReturnType<typeof route>>()
  const leg = (a: number, b: number) => {
    const key = a * 128 + b
    if (!legs.has(key)) legs.set(key, route(a, b, 'A*', r))
    return legs.get(key)!
  }
  const solo = pairs.slice(0, n).map(([a, b]) => leg(a, b))
  const sum = solo.reduce((a, l) => a + l.km, 0)
  const results: {
    order: number[]
    km: number
    time: number
    delay: number[]
    saved: number
    reason: string
    path: number[]
  }[] = []
  function walk(
    order: number[],
    pos: number,
    time: number,
    km: number,
    pick: number[],
    delay: number[],
    path: number[],
  ) {
    if (order.length === 2 * n) {
      const saved = 100 * (1 - km / sum)
      const reason = delay.some((x) => x > d.extra + 1e-6)
        ? 'Late passenger'
        : pick.some((x, i) => x > solo[i].km + d.detour + 1e-6)
          ? 'Detour limit'
          : saved + 1e-6 < d.saving
            ? 'Too little saved'
            : 'Eligible'
      results.push({ order, km, time, delay, saved, reason, path })
      return
    }
    for (let i = 0; i < n; i++) {
      if (order.includes(-i - 1)) continue
      const drop = order.includes(i + 1),
        next = pairs[i][Number(drop)],
        l = leg(pos, next)
      const p = pick.slice(),
        del = delay.slice()
      p[i] = drop ? km + l.km - p[i] : km + l.km
      if (drop) del[i] = time + l.time - solo[i].time
      walk([...order, drop ? -i - 1 : i + 1], next, time + l.time, km + l.km, p, del, [
        ...path,
        ...l.path.slice(1),
      ])
    }
  }
  walk([], 27, 0, 0, [], [], [27])
  return results.sort(
    (a, b) =>
      Number(a.reason !== 'Eligible') - Number(b.reason !== 'Eligible') ||
      a.time - b.time ||
      a.km - b.km,
  )
}
