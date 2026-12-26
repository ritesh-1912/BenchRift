import { problems, processing, wireId, type Load, type Graph, type Part } from './graph.ts'

export const saleEnd = 10
export type Stats = {
  received: number
  sent: number
  hits: number
  dropped: number
  waiting: number[]
  offline: boolean
}
type Frame = {
  stats: Record<string, Stats>
  flow: Record<string, number>
  arrived: number
  complete: number
  waiting: number
  dropped: number
}
export type Visit = { part: string; entry: number; exit?: number; via?: string }
export type Trace = {
  id: number
  arrival: number
  visits: Visit[]
  finish?: number
  dropped?: number
}
export type Run = { frames: Frame[]; requests: Trace[]; mean: number; p95: number }

export function arrivals(load: Load) {
  const weights = {
    steady: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    burst: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    spike: [1, 1, 1, 1, 6, 6, 1, 1, 1, 1],
    ramp: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  }[load.pattern]
  const total = weights.reduce((a, b) => a + b)
  let cumulative = 0
  return weights.map((w) => {
    const before = Math.floor((load.count * cumulative) / total)
    cumulative += w
    return Math.floor((load.count * cumulative) / total) - before
  })
}

// Processing every upstream node before its destinations lets a request cross
// multiple stages in the same 100 ms interval without depending on screen order.
function ordered(g: Graph) {
  const pending = new Set(g.parts)
  const result: Part[] = []
  while (pending.size) {
    const ready = [...pending].find(
      (n) => !g.wires.some((w) => w.to === n.id && [...pending].some((p) => p.id === w.from)),
    )
    if (!ready) throw Error('Remove the loop before replaying.')
    result.push(ready)
    pending.delete(ready)
  }
  return result
}

export function simulate(g: Graph, load: Load): Run {
  const issue = problems(g)[0]
  if (issue) throw Error(issue)
  const nodes = ordered(g)
  const outputs = new Map(nodes.map((n) => [n.id, g.wires.filter((w) => w.from === n.id)]))
  const timeline = arrivals(load)
  const frames: Frame[] = [],
    requests: Trace[] = []
  const stats: Record<string, Stats> = Object.fromEntries(
    nodes.map((n) => [
      n.id,
      { received: 0, sent: 0, hits: 0, dropped: 0, offline: false, waiting: [] },
    ]),
  )
  let complete = 0,
    dropped = 0
  function snapshot(flow: Record<string, number>) {
    frames.push({
      flow,
      arrived: requests.length,
      complete,
      dropped,
      waiting: requests.length - complete - dropped,
      stats: Object.fromEntries(
        nodes.map((n) => {
          const s = stats[n.id]
          return [n.id, { ...s, waiting: s.waiting.slice() }]
        }),
      ),
    })
  }
  snapshot({})
  for (let tick = 1; tick <= saleEnd || complete + dropped < load.count; tick++) {
    const flow: Record<string, number> = {}
    function enter(target: string, req: Trace) {
      stats[target].received++
      stats[target].waiting.push(req.id)
      req.visits.push({ part: target, entry: tick })
    }
    for (let i = 0; i < (timeline[tick - 1] ?? 0); i++) {
      const req = { id: requests.length + 1, arrival: tick - 1, visits: [] }
      requests.push(req)
      enter(nodes[0].id, req)
    }
    for (const n of nodes) {
      const s = stats[n.id],
        outs = outputs.get(n.id)!
      s.offline = n.outage && processing(n.kind) && tick >= 5 && tick <= 7
      // A finite message queue admits its oldest jobs first, before service.
      if (n.kind === 'queue' && s.waiting.length > n.buffer) {
        for (const id of s.waiting.splice(n.buffer)) {
          requests[id - 1].dropped = tick
          dropped++
          s.dropped++
        }
      }
      const slots = s.offline ? 0 : processing(n.kind) ? n.rate / 10 : s.waiting.length
      for (const id of s.waiting.splice(0, slots)) {
        const req = requests[id - 1],
          visit = req.visits.at(-1)!
        visit.exit = tick
        s.sent++
        if (n.kind === 'reply') {
          complete++
          req.finish = tick
          continue
        }
        let out = outs[0]
        if (n.kind === 'balance') out = outs[(s.sent - 1) % outs.length]
        if (n.kind === 'cache') {
          const hit = Math.floor((s.sent * n.hits) / 100) > s.hits
          if (hit) s.hits++
          out = outs.find((w) => w.port === (hit ? 'hit' : 'miss'))!
        }
        visit.via = wireId(out)
        flow[visit.via] = (flow[visit.via] ?? 0) + 1
        enter(out.to, req)
      }
    }
    snapshot(flow)
  }
  const delays = requests
    .flatMap((r) => (r.finish ? [(r.finish - r.arrival) * 100] : []))
    .sort((a, b) => a - b)
  return {
    frames,
    requests,
    mean: delays.length ? delays.reduce((a, b) => a + b) / delays.length : 0,
    p95: delays[Math.ceil(delays.length * 0.95) - 1] ?? 0,
  }
}
export function frameAt(run: Run, tick: number) {
  return run.frames[Math.min(tick, run.frames.length - 1)]
}
