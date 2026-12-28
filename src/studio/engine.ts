import { staticRoutes } from './graph.ts'
import { StudioGate, isOrder } from './admission.ts'
import {
  cacheKind,
  problems,
  processing,
  wireId,
  type Load,
  type Graph,
  type Part,
} from './graph.ts'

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
export function ordered(g: Graph) {
  const pending = new Set(
    [...g.parts].sort((a, b) => Number(b.kind === 'client') - Number(a.kind === 'client')),
  )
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

// A tick marks a boundary. A failure from 4 to 7 blocks service in
// intervals [400,500), [500,600), [600,700). Normal Studio keeps its own pauses.
export type Incident = {
  target: string
  mode: 'outage' | 'slow' | 'bypass' | 'overflow'
  start: number
  end: number | null
  boost?: boolean
}
export function simulate(g: Graph, load: Load, incident?: Incident): Run {
  const issue = problems(g)[0]
  if (issue) throw Error(issue)
  if (incident) {
    const { target, start, end, mode } = incident
    const n = g.parts.find((p) => p.id === target)
    const allowed =
      n &&
      ((processing(n.kind) && (mode === 'outage' || mode === 'slow')) ||
        (mode === 'bypass' && cacheKind(n.kind)) ||
        (mode === 'overflow' && n.kind === 'queue'))
    if (
      !allowed ||
      !Number.isInteger(start) ||
      start < 0 ||
      start >= saleEnd ||
      (end !== null && (!Number.isInteger(end) || end <= start || end > start + 10))
    )
      throw Error('Choose a valid incident and time range.')
  }
  const nodes = ordered(g)
  const gates = new Map(
    nodes
      .filter((n) => n.kind === 'gateway' || n.kind === 'limiter')
      .map((n) => [n.id, new StudioGate(n.protection)]),
  )
  const shard = staticRoutes(g)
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
  const stop = incident?.end ?? saleEnd
  // A manually held fault can last forever. Pause at the end of arrivals
  // and wait for a restore action instead of trying to drain a blocked queue.
  const horizon = Math.max(saleEnd, stop)
  snapshot({})
  for (
    let tick = 1;
    tick <= horizon || (incident?.end !== null && complete + dropped < load.count);
    tick++
  ) {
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
      const target = incident?.target === n.id
      const failed = target && tick > incident.start && tick <= stop
      s.offline = incident
        ? failed && incident.mode === 'outage'
        : n.outage && processing(n.kind) && tick >= 5 && tick <= 7
      // A finite message queue admits its oldest jobs first, before service.
      // Tightening the limit only rejects new arrivals. Keep jobs already admitted.
      const limit =
        failed && incident.mode === 'overflow'
          ? Math.max(1, frames[tick - 1].stats[n.id].waiting.length)
          : n.buffer
      if (n.kind === 'queue' && s.waiting.length > limit) {
        for (const id of s.waiting.splice(limit)) {
          requests[id - 1].dropped = tick
          dropped++
          s.dropped++
        }
      }
      let slots = s.offline ? 0 : processing(n.kind) ? n.rate / 10 : s.waiting.length
      if (failed && incident.mode === 'slow') {
        // Keep half a slot across ticks for odd capacities.
        const elapsed = tick - incident.start
        slots = Math.floor((elapsed * slots) / 2) - Math.floor(((elapsed - 1) * slots) / 2)
      }
      if (target && incident.boost && tick > stop && processing(n.kind)) slots *= 2
      const gate = gates.get(n.id)
      const batch = s.waiting.splice(0, slots)
      const decisions = gate?.decide(
        batch,
        tick - 1,
        outs.reduce((max, w) => Math.max(max, stats[w.to].waiting.length), 0),
      )
      if (decisions) {
        s.waiting.push(...decisions.wait)
        for (const id of decisions.drop) {
          requests[id - 1].dropped = tick
          dropped++
          s.dropped++
        }
      }
      for (const id of decisions?.send ?? batch) {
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
        if (n.kind === 'gateway')
          out = outs.find((w) => w.port === (isOrder(id) ? 'checkout' : 'catalog'))!
        if (n.kind === 'hash') out = outs[shard(n.id, id)]
        if (n.kind === 'balance' || n.kind === 'pool') out = outs[(s.sent - 1) % outs.length]
        if (cacheKind(n.kind)) {
          const hit =
            !(failed && incident.mode === 'bypass') &&
            Math.floor((s.sent * n.hits) / 100) > Math.floor(((s.sent - 1) * n.hits) / 100)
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
