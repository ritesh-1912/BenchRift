import { cost, evaluate, harden, hottest, util, type Goals, type Setup } from './model.ts'
export const depths = ['Quick', 'Balanced', 'Deep']
export const goals = ['Balance', 'Lowest cost', 'Fastest reads', 'Fewest changes']
export type Options = { depth: number; goal: number; lock: boolean }
export const standard: Options = { depth: 1, goal: 0, lock: false }
export type Point = {
  servers: number
  shards: number
  elastic: boolean
  price: number
  latency: number
  reserve: number
  distance: number
  ok: boolean
}
export type Results = {
  tested: number
  valid: number
  feasible: number
  points: Point[]
  frontier: Point[]
  best: Point[]
  floor?: number
}
export function apply(d: Setup, p: Point): Setup {
  const safe = harden(d)
  return {
    ...safe,
    fleet: { ...safe.fleet, servers: p.servers, shards: p.shards, elastic: p.elastic },
  }
}
export function enumerate(d: Setup, opt: Options) {
  const seq = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => i + a)
  const servers = opt.lock
    ? [d.fleet.servers]
    : opt.depth === 0
      ? [45, 50, 53, 55, 57, 60, 65, 70, 75, 100]
      : opt.depth === 2
        ? seq(40, 200)
        : seq(40, 100)
  const shards = opt.depth === 0 ? [3, 4, 5, 6] : opt.depth === 2 ? seq(1, 16) : seq(2, 8)
  return servers.flatMap((n) =>
    shards.flatMap((m) => [false, true].map((elastic) => ({ servers: n, shards: m, elastic }))),
  )
}
export function search(
  d: Setup,
  g: Goals,
  opt: Options,
  onProgress?: (at: number, total: number) => void,
): Results {
  const safe = harden(d),
    all = enumerate(d, opt)
  const points: Point[] = []
  for (const [i, v] of all.entries()) {
    if (i % 40 === 0) onProgress?.(i, all.length)
    const a = { ...safe, fleet: { ...safe.fleet, ...v } }
    const r = evaluate(a, g)
    const capacityOK = r.list.every((k, j) => j === 8 || k.ok)
    if (!capacityOK) continue
    const h = hottest(r.peak)
    points.push({
      ...v,
      price: r.peak.cost,
      latency: r.peak.p95,
      reserve: h ? Math.round((1 - util(h)) * 1000) / 10 : 0,
      distance:
        Number(v.elastic !== d.fleet.elastic) +
        Number(v.servers !== d.fleet.servers) +
        Number(v.shards !== d.fleet.shards),
      ok: r.pass,
    })
  }
  points.sort((a, b) => a.price - b.price || a.latency - b.latency || b.reserve - a.reserve)
  const fits = points.filter((p) => p.ok)
  let fastest = Infinity
  const frontier = points.filter((p) => {
    if (p.latency >= fastest) return false
    fastest = p.latency
    return true
  })
  const max = (v: Point[]) =>
    v.sort((a, b) => b.reserve - a.reserve || a.latency - b.latency || a.price - b.price)
  const ranked = [...fits]
  if (opt.goal === 0) max(ranked)
  if (opt.goal === 2) ranked.sort((a, b) => a.latency - b.latency || a.price - b.price)
  if (opt.goal === 3) ranked.sort((a, b) => a.distance - b.distance || a.price - b.price)
  const next = max(points.filter((p) => !p.ok && p.price <= g.budget * 1.25))[0]
  const best = [
    ...new Set(
      [ranked[0], fits[0], next, points[0], ranked[1], points[1], points[2]].filter(Boolean),
    ),
  ].slice(0, 3)
  onProgress?.(all.length, all.length)
  return {
    tested: all.length,
    valid: points.length,
    feasible: fits.length,
    points,
    frontier,
    best,
    floor: points[0]?.price,
  }
}
export function interpret(text: string, d: Setup, g: Goals, opt: Options) {
  const q = text.toLowerCase().replaceAll(',', '').trim()
  const percent = q.match(/(?:reduce|cut|lower|save).*?(\d+(?:\.\d+)?)\s*%/)
  const price = q.match(/(\d+)\s*credits?/)
  const rate = q.match(/(\d+)\s*(k)?\s*(?:reads|rps)/)
  const ms = q.match(/(\d+)\s*ms/)
  const lock = /without adding|same (?:number of )?servers|keep (?:my |the )?servers/.test(q)
  const goal = /cheapest|lowest cost|minimi[sz]e cost|reduce.*cost|cut.*cost|save/.test(q)
    ? 1
    : /latency|fastest|speed/.test(q)
      ? 2
      : /fewest|smallest change/.test(q)
        ? 3
        : /balance/.test(q)
          ? 0
          : undefined
  if (!price && !rate && !ms && !percent && goal === undefined && !lock) return
  const budget = percent
    ? Math.floor((cost(d) * (100 - Number(percent[1]))) / 100)
    : price
      ? Number(price[1])
      : g.budget
  const reads = rate ? Number(rate[1]) * (rate[2] ? 1000 : 1) : g.reads
  const target = ms ? Number(ms[1]) : g.ms
  if (budget < 1 || budget > 10000 || reads < 100 || reads > 1000000 || target < 1 || target > 5000)
    return
  return {
    g: { ...g, budget, reads, ms: target },
    opt: { ...opt, goal: goal ?? opt.goal, lock: lock || opt.lock },
  }
}
