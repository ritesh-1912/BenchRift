import { guards, type Protection, type Decision } from './breaker.ts'
import { storm, type Scenario, type Policy } from './retry.ts'
import type { Graph, Load } from './graph.ts'

export function recover(g: Graph, load: Load, setup: Scenario, retries: Policy, plan: Protection) {
  const run = storm(g, load, setup, retries, undefined, false, plan)
  const last = run.frames.at(-1)!,
    gate = last.guard!
  const name = g.parts.find((n) => n.id === setup.source)!.name
  const events: Decision[] = [
    {
      tick: setup.start,
      title: 'Outage',
      detail: name + (plan.flash ? ' refuses incoming calls.' : ' is offline.'),
    },
    ...(plan.flash
      ? [
          { tick: 9, title: 'Brief return', detail: name + ' responds for just 100 ms.' },
          { tick: 10, title: 'Relapse', detail: name + ' is unavailable again.' },
        ]
      : []),
    {
      tick: setup.end,
      title: 'Service back',
      detail: name + ' is back online. The breaker only sees the results of admitted calls.',
    },
    ...run.decisions,
  ]
  events.sort((a, b) => a.tick - b.tick)
  const early = run.decisions.filter((d) => d.title === 'Closed' && d.tick < setup.end).length
  // Last transition to normal traffic after the final repair.
  const closed = run.decisions.filter((d) => d.title === 'Closed' && d.tick >= setup.end).at(-1)
  const restored = gate.state === 'Closed' ? closed?.tick : undefined
  const peak = Math.max(...run.frames.map((f) => f.waiting))
  return {
    run,
    events,
    results: {
      served: last.complete,
      cached: last.cached,
      errors: last.dropped,
      fastErrors: last.fastErrors,
      calls: gate.calls,
      failed: gate.failed,
      rejected: gate.rejected,
      retries: last.retries,
      peak,
      tests: gate.tests,
      passed: gate.good,
      failedTests: gate.bad,
      early,
      restored: restored ?? null,
      unfinished: last.inFlight,
    },
  }
}
export type Recovery = ReturnType<typeof recover>
export const monitor = (edge: string, flash: boolean): Protection => ({
  edge,
  flash,
  rule: guards.Unprotected,
  changes: [],
})
