import test from 'node:test'
import assert from 'node:assert/strict'
import { domino, createProject } from '../src/studio/templates.ts'
import { addReplica, parseProject, problems } from '../src/studio/graph.ts'
import { incidentFor, defaults, simulateRouting, strategies } from '../src/studio/routing.ts'
const { g, load } = domino(),
  group = g.parts[1].id,
  plan = incidentFor(g, group),
  rule = defaults(g, group)
const capacity = { ...rule, strategy: 'capacity' }
const run = (strategy, options = {}, at = 12, base = rule) =>
  simulateRouting(g, load, { ...plan, ...options }, base, [{ at, rule: { ...base, strategy } }])
const counts = (r, t) => r.router.frames[t].members.map((m) => m.calls)
test('Domino Effect forks at detection and preserves every earlier queue and routing choice', () => {
  const a = simulateRouting(g, load, plan, rule),
    b = run('capacity')
  assert.deepEqual(a.run.frames.slice(0, 13), b.run.frames.slice(0, 13))
  assert.deepEqual(a.router.frames.slice(0, 13), b.router.frames.slice(0, 13))
  assert.equal(a.router.frames[8].members[0].actual, true)
  assert.equal(a.router.frames[8].members[0].excluded, false)
  assert.equal(a.router.frames[10].members[0].health, 'Suspect')
  assert.equal(a.router.frames[12].members[0].excluded, true)
  assert.deepEqual([a.metrics.detected, a.metrics.diverted, a.metrics.refused], [12, 13, 16])
  assert.deepEqual(counts(a, 13), [0, 6, 6])
  assert.deepEqual(counts(b, 13), [0, 8, 4])
  assert.deepEqual([a.metrics.served, a.metrics.peak, a.metrics.missed], [363, 43, 117])
  assert.deepEqual([b.metrics.served, b.metrics.peak, b.metrics.missed], [464, 0, 16])
  const first = b.router.traces.find((v, i) => a.router.traces[i].to !== v.to)
  assert.deepEqual([first.request, first.to], [148, g.parts[3].id])
  assert.deepEqual(
    first.choices.map((c) => c.pending),
    [0, 2, 1],
  )
  assert.equal(first.choices[0].reason, 'Failed health checks')
})
test('all five policies respond to capacity, health and custom weights', () => {
  const expected = {
    fixed: [408, 0],
    healthy: [363, 43],
    weighted: [464, 0],
    least: [464, 4],
    capacity: [464, 0],
  }
  for (const strategy of Object.keys(strategies)) {
    const r = run(strategy)
    assert.deepEqual([r.metrics.served, r.metrics.peak], expected[strategy])
  }
  assert.deepEqual(counts(run('weighted', {}, 12, { ...rule, weights: [1, 1, 1] }), 13), [0, 6, 6])
  const larger = structuredClone(g)
  larger.parts[4].rate = 80
  assert.equal(simulateRouting(larger, load, plan, rule).metrics.peak, 0)
})
test('probes only learn from completed intervals and gradual return limits new work', () => {
  for (const [restore, time] of [
    ['Immediate', 28],
    ['Verified', 30],
    ['Gradual', 38],
  ]) {
    const r = run('capacity', {}, 12, { ...rule, restore })
    assert.equal(r.metrics.restored, time)
    assert.equal(r.router.frames[26].members[0].excluded, true)
  }
  const r = run('capacity')
  assert.deepEqual(
    [30, 32, 34, 36, 38].map((t) => r.router.frames[t].members[0].share),
    [10, 25, 50, 75, 100],
  )
  assert.equal(run('capacity', { interval: 5, passes: 5, end: 30 }).metrics.restored, 63)
  assert.equal(run('capacity', { start: 4, end: 5, interval: 2 }).metrics.detected, null)
})
test('balanced breakers can isolate earlier and retries return to the router', () => {
  const r = run('capacity', { breakers: true, retry: 'Fast' })
  assert.equal(r.metrics.detected, 9)
  assert.equal(r.metrics.diverted, 10)
  assert.equal(r.metrics.refused, 4)
  assert.ok(r.metrics.retries > 0)
  assert.ok(
    r.run.shoppers.some(
      (s) =>
        new Set(r.router.traces.filter((c) => c.request === s.id && c.to).map((c) => c.to)).size >
        1,
    ),
  )
})
test('manual isolation can exclude all replicas and bounded waiting never leaks past the limit', () => {
  const changes = g.parts
    .slice(2, 5)
    .map((p, i) => ({ at: i, rule: capacity, manual: { id: p.id, hold: true } }))
  changes.push({ at: 18, rule: capacity, manual: { id: g.parts[3].id, hold: false } })
  const r = simulateRouting(g, load, plan, capacity, changes)
  assert.deepEqual(counts(r, 7), [0, 0, 0])
  assert.deepEqual(counts(r, 19), [0, 8, 0])
  assert.equal(Math.max(...r.router.frames.map((f) => f.held)), 24)
  assert.ok(r.metrics.overflow > 0)
  const reject = simulateRouting(g, { ...load, count: 500 }, plan, { ...capacity, buffer: 0 })
  assert.equal(reject.metrics.peak, 0)
  assert.ok(reject.metrics.overflow > 0)
})
test('every shopper has one terminal outcome and queues conserve attempts across workloads', () => {
  for (const pattern of ['steady', 'burst', 'ramp', 'spike'])
    for (const strategy of Object.keys(strategies)) {
      const r = simulateRouting(
        g,
        { count: 160, pattern },
        { ...plan, retry: 'Limited', breakers: true },
        { ...rule, strategy },
      )
      assert.equal(r.metrics.served + r.metrics.missed, 640)
      for (const s of r.run.shoppers) assert.equal([s.finish, s.expired].filter(Boolean).length, 1)
      for (const f of r.run.frames) {
        assert.equal(
          f.arrived + f.retries,
          f.complete +
            f.wasted +
            f.inFlight +
            Object.values(f.stats).reduce((n, row) => n + row.dropped, 0),
        )
        assert.equal(f.waiting, f.inFlight)
      }
    }
})
test('replica copy keeps projects valid, independent and exportable', () => {
  const project = createProject('split'),
    orig = project.graphs[0],
    hub = orig.parts[1],
    first = orig.parts[2]
  const graph = addReplica(orig, hub.id, first.id)
  assert.equal(orig.parts.length, 5)
  assert.equal(graph.parts.length, 6)
  assert.equal(graph.wires.length, orig.wires.length + 2)
  assert.deepEqual(problems(graph), [])
  assert.deepEqual(parseProject(JSON.stringify({ ...project, graphs: [graph] })).graphs[0], graph)
  const r = simulateRouting(
    graph,
    project.load,
    incidentFor(graph, hub.id),
    defaults(graph, hub.id),
  )
  assert.equal(r.router.frames[1].members.length, 3)
  assert.throws(() => addReplica(graph, hub.id, hub.id))
  assert.throws(() => run('fixed', { interval: 0 }))
  assert.throws(() => run('weighted', {}, 1, { ...rule, weights: [-1, 2, 3] }))
})
