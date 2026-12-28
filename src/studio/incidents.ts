import { cacheKind } from './graph.ts'
import { simulate, frameAt, saleEnd, type Run, type Incident } from './engine.ts'
import { processing, type Part, type Graph, type Load } from './graph.ts'

export const faults = {
  outage: ['Take offline', 'Processing stops. New requests wait until service returns.'],
  slow: ['Halve capacity', 'Only half as much work can finish in each step.'],
  bypass: ['Bypass cache', 'Every request takes the miss path, adding load downstream.'],
  overflow: [
    'Shrink queue',
    'Only one job can be buffered. Jobs already in line keep their place.',
  ],
} as const
export function modes(n: Part): Incident['mode'][] {
  if (cacheKind(n.kind)) return ['bypass']
  if (n.kind === 'queue') return ['outage', 'slow', 'overflow']
  return processing(n.kind) ? ['outage', 'slow'] : []
}
export function normal(g: Graph, load: Load) {
  return simulate({ ...g, parts: g.parts.map((n) => ({ ...n, outage: false })) }, load)
}
export const time = (t: number) => t * 100 + ' ms'
export function recover(plan: Incident, tick: number, boost = false): Incident {
  if (tick <= plan.start || tick > (plan.end ?? saleEnd))
    throw Error('Choose a moment during the incident.')
  return { ...plan, end: tick, boost }
}
export function phase(plan: Incident, run: Run, t: number) {
  if (t < plan.start) return 'Scheduled'
  if (plan.end === null || t < plan.end) return 'Active'
  return frameAt(run, t).waiting ? 'Catching up' : 'Restored'
}
export function summarize(run: Run, base: Run, plan?: Incident) {
  const atSale = frameAt(run, saleEnd)
  const peak = Math.max(...run.frames.map((f) => f.waiting))
  const last = run.frames.at(-1)!
  const delayed = run.requests.filter(
    (r, i) => r.finish && r.finish > (base.requests[i].finish ?? Infinity),
  ).length
  const end = plan?.end
  // The first empty line after repair, independent of a later wave of traffic.
  const clear = end == null ? null : run.frames.findIndex((f, i) => i >= end && f.waiting === 0)
  return {
    completed: atSale.complete,
    waiting: atSale.waiting,
    dropped: last.dropped,
    peak,
    delayed: plan?.end === null ? null : delayed,
    p95: plan?.end === null ? null : run.p95 || null,
    clear,
  }
}

export function events(plan: Incident, run: Run, base: Run) {
  const items: { tick: number; label: string }[] = []
  const add = (tick: number, label: string) => items.push({ tick, label })
  add(0, 'Traffic starts')
  add(plan.start, 'Failure starts')
  const delay = run.frames.findIndex((f, t) => f.waiting > frameAt(base, t).waiting)
  if (delay >= 0) add(delay, 'Extra waiting')
  const lost = run.frames.findIndex((f, t) => f.dropped > frameAt(base, t).dropped)
  if (lost >= 0) add(lost, 'Extra drops')
  if (plan.end !== null) {
    add(plan.end, plan.boost ? 'Restored at 2×' : 'Service restored')
    const clear = summarize(run, base, plan).clear
    if (clear !== null && clear > plan.end) add(clear, 'Queue clear')
  }
  return items.sort((a, b) => a.tick - b.tick)
}
