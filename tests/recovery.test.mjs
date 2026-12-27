import assert from 'node:assert/strict'
import test from 'node:test'
import { createProject } from '../src/studio/templates.ts'
import { wireId } from '../src/studio/graph.ts'
import { guards, Breaker, canCache, protectable } from '../src/studio/breaker.ts'
import { monitor, recover } from '../src/studio/recovery.ts'
import { scenarioFor, presets } from '../src/studio/retry.ts'
const {
  graphs: [, g],
  load,
} = createProject('sale')
const { target } = scenarioFor(g)
const edge = wireId(g.wires[3]),
  plan = monitor(edge, true)
const setup = { source: target, target, start: 4, end: 18, deadline: 5 }
const balanced = { at: 5, rule: guards.Balanced }
const replay = (...changes) => recover(g, load, setup, presets.Off, { ...plan, changes })
test('False Recovery separates outage truth, breaker evidence and a shopper response', () => {
  const a = replay(),
    b = replay(balanced)
  assert.deepEqual([a.results.served, a.results.failed, a.results.calls], [354, 46, 140])
  assert.deepEqual(a.run.frames.slice(0, 5), b.run.frames.slice(0, 5))
  assert.deepEqual(
    [b.results.served, b.results.failed, b.results.calls, b.results.rejected],
    [340, 6, 86, 54],
  )
  assert.deepEqual(
    b.run.decisions.map((e) => e.tick),
    [5, 5, 9, 10, 11, 15, 16, 20, 21, 22],
  )
  const f = b.run.frames
  assert.equal(f[5].guard.state, 'Open')
  assert.equal(f[10].guard.state, 'Half-open')
  assert.equal(f[10].guard.passed, 1)
  assert.equal(f[11].guard.state, 'Open')
  assert.equal(f[18].guard.state, 'Open')
  assert.equal(f[22].guard.state, 'Closed')
  assert.equal(b.results.early, 0)
  assert.equal(b.results.restored, 22)
})
test('trusting the first probe closes early, manual controls fork at the chosen boundary', () => {
  const manual = (at, action) => replay(balanced, { at, rule: guards.Balanced, action })
  const trust = manual(10, 'close')
  assert.equal(trust.results.early, 1)
  assert.equal(trust.run.frames[11].guard.state, 'Open')
  assert.equal(manual(6, 'test').run.frames[7].guard.bad, 1)
  assert.equal(manual(25, 'open').run.frames[25].guard.state, 'Open')
  assert.equal(replay({ at: 5, rule: guards.Aggressive }).results.early, 1)
  assert.equal(replay({ at: 5, rule: guards.Conservative }).results.restored, 26)
})
test('older prices are separate from successful normal lookups and only allowed on eligible lines', () => {
  const rule = { ...guards.Balanced, cached: true }
  const { results: r } = replay({ at: 5, rule })
  assert.deepEqual([r.served, r.cached, r.errors], [340, 48, 12])
  const link = g.wires[0]
  assert.equal(canCache(g, wireId(link)), false)
  assert.throws(() => new Breaker(g, { ...plan, edge: wireId(link), rule }, link.to))
  assert.throws(() => new Breaker(g, { ...plan, rule: { ...rule, wait: 0 } }, target))
})
test('old successes cannot close a new circuit, timeouts resolve once and parallel probe failures win', () => {
  const rule = { ...guards.Balanced, failures: 1, probes: 2, passes: 1 }
  const gate = new Breaker(g, { ...plan, rule }, target)
  const call = (id) => ({ id, number: 1, arrival: 0, visits: [] })
  const old = call(1),
    late = call(2)
  gate.admit(old, 0)
  gate.admit(late, 1)
  gate.finish(2)
  gate.answer(old, true)
  gate.answer(late, true)
  gate.finish(3)
  assert.equal(gate.state, 'Open')
  assert.equal(gate.snapshot(3).failed, 1)
  gate.begin(6)
  assert.equal(gate.admit(old, 6), true)
  assert.equal(gate.admit(late, 6), true)
  assert.equal(gate.admit(call(3), 6), false)
  gate.answer(old, true)
  gate.answer(late, false)
  gate.finish(7)
  assert.equal(gate.state, 'Open')
})
test('Retry Storm preserves the original replay and limits retries on the actual guarded connection', () => {
  const run = (rule) =>
    recover(g, load, scenarioFor(g), presets.Fast, { ...monitor(edge, false), rule })
  const a = run(guards.Unprotected),
    b = run(guards.Balanced)
  assert.deepEqual([a.results.served, a.results.retries, a.results.peak], [179, 92, 64])
  assert.deepEqual([b.results.retries, b.results.peak], [12, 16])
  assert.equal(b.results.calls, b.run.frames.at(-1).stats[target].received)
})
test('each shopper has one outcome across templates, traffic patterns and retry policies', () => {
  for (const template of ['sale', 'jobs', 'split'])
    for (const graph of createProject(template).graphs)
      for (const w of protectable(graph))
        for (const pattern of ['steady', 'ramp', 'burst', 'spike'])
          for (const retry of Object.values(presets)) {
            const edge = wireId(w)
            const { run, results: r } = recover(
              graph,
              { pattern, count: 120 },
              { ...setup, target: w.to, source: w.to },
              retry,
              {
                ...monitor(edge, true),
                rule: { ...guards.Balanced, cached: canCache(graph, edge) },
              },
            )
            assert.equal(r.served + r.errors + r.cached, 480)
            assert.equal(r.calls, run.frames.at(-1).stats[w.to].received)
            for (const s of run.shoppers)
              assert.equal([s.finish, s.expired, s.fallback].filter(Boolean).length, 1)
          }
})

test('protecting one incoming link leaves a second path to the same database open', () => {
  const graph = createProject('split').graphs[0]
  const db = structuredClone(g.parts.find((n) => n.id === target))
  db.rate = 500
  const response = graph.parts.find((n) => n.kind === 'reply')
  const links = graph.wires.filter((w) => w.to === response.id)
  for (const w of links) w.to = db.id
  graph.parts.push(db)
  graph.wires.push({ from: db.id, port: 'out', to: response.id })
  const { run, results } = recover(graph, load, setup, presets.Off, {
    ...monitor(wireId(links[0]), true),
    rule: guards.Balanced,
  })
  assert.equal(results.calls + results.rejected, 200)
  assert.equal(run.frames.at(-1).stats[db.id].received, 200 + results.calls)
  assert.equal(run.frames[6].flow[wireId(links[0])], undefined)
  assert.equal(run.frames[6].flow[wireId(links[1])], 5)
})
