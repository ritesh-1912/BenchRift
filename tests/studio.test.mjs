import test from 'node:test'
import assert from 'node:assert/strict'
import { part, wire, connectionError, insert, problems, parseProject } from '../src/studio/graph.ts'
import { simulate, arrivals, saleEnd } from '../src/studio/engine.ts'
import { createProject } from '../src/studio/templates.ts'
import { replay, original } from '../src/canvas/replay.ts'

test('Flash Sale Replay reproduces the original Canvas results for every request', () => {
  const { graphs } = createProject('sale')
  for (const burst of [false, true]) {
    const { A, B } = replay({ ...original, burst })
    for (const [i, route] of [A, B].entries()) {
      const run = simulate(graphs[i], { pattern: burst ? 'burst' : 'steady', count: 100 })
      assert.deepEqual(
        run.requests.map((r) => r.finish),
        route.requests.map((r) => r.finish),
      )
      assert.deepEqual(
        run.frames.map((f) => f.waiting),
        route.frames.map((f) => f.waiting.length),
      )
    }
  }
})
test('the connections control the simulation independently of node order and coordinates', () => {
  const {
    graphs: [direct],
    load,
  } = createProject('sale')
  const cached = insert(direct, direct.wires[1], part('cache', 0, 0))
  assert.equal(simulate(direct, load).frames[saleEnd].complete, 80)
  const run = simulate(cached, load)
  assert.equal(run.frames[saleEnd].complete, 100)
  cached.parts.reverse().forEach((n) => (n.x += 300))
  assert.deepEqual(simulate(cached, load), run)
  cached.parts[0].hits = 0
  assert.equal(simulate(cached, load).frames[saleEnd].complete, 80)
  assert.equal(direct.wires.length, 3)
})
test('round robin splits an odd request count and an outage affects one branch', () => {
  const {
    graphs: [g],
  } = createProject('split')
  const load = { pattern: 'steady', count: 101 }
  const a = g.parts[2],
    b = g.parts[3]
  a.outage = true
  const run = simulate(g, load)
  const frame = run.frames[saleEnd]
  assert.equal(frame.stats[a.id].received, 51)
  assert.equal(frame.stats[b.id].received, 50)
  assert.equal(run.frames[5].stats[a.id].offline, true)
  assert.equal(run.frames[5].stats[b.id].offline, false)
  assert.ok(frame.waiting > 0)
  assert.equal(run.frames.at(-1).complete, 101)
})
test('queue overflow counts lost jobs once and excludes them from latency', () => {
  const {
    graphs: [g],
  } = createProject('jobs')
  const run = simulate(g, { pattern: 'burst', count: 100 })
  assert.equal(run.frames[10].dropped, 50)
  assert.equal(run.requests[50].dropped, 10)
  assert.equal(run.requests[50].finish, undefined)
  assert.equal(run.frames.at(-1).complete, 50)
  assert.equal(run.p95, 800)
})
test('conserves requests across patterns, capacities, templates and drain steps', () => {
  for (const type of ['sale', 'split', 'jobs'])
    for (const g of createProject(type).graphs) {
      for (const pattern of ['steady', 'burst', 'spike', 'ramp'])
        for (const count of [10, 77, 500]) {
          const load = { pattern, count }
          assert.equal(
            arrivals(load).reduce((a, b) => a + b),
            count,
          )
          const run = simulate(g, load)
          for (const f of run.frames) {
            assert.equal(f.arrived, f.complete + f.dropped + f.waiting)
            assert.equal(
              f.waiting,
              Object.values(f.stats).reduce((total, s) => total + s.waiting.length, 0),
            )
          }
          assert.equal(run.frames.at(-1).waiting, 0)
        }
    }
})
test('rejects loops, repeated destinations, incomplete paths and invalid cache routing', () => {
  const {
    graphs: [g, cached],
    load,
  } = createProject('sale')
  const [, api, db] = g.parts
  g.wires.pop()
  assert.match(connectionError(g, wire(db, api)), /loop/)
  assert.match(connectionError(g, wire(api, db)), /already/)
  assert.ok(problems(g).length)
  assert.throws(() => simulate(g, load))
  assert.throws(() => insert(cached, cached.wires[2], part('worker', 0, 0)), /cache hit/)
})
test('JSON round trips include drafts and reject unsafe values and broken links', () => {
  for (const type of ['sale', 'split', 'jobs', 'blank']) {
    const project = createProject(type)
    assert.deepEqual(parseProject(JSON.stringify(project)), project)
  }
  for (const mutate of [
    (p) => (p.load.count = 501),
    (p) => (p.load.pattern = ['steady']),
    (p) => (p.version = 2),
    (p) => (p.graphs[0].parts[1].rate = 0),
    (p) => (p.graphs[0].parts[1].id = 'constructor'),
    (p) => (p.graphs[0].parts[1].kind = 'unknown'),
    (p) => (p.graphs[0].wires[0].to = 'unknown'),
    (p) => p.graphs[0].wires.push(p.graphs[0].wires[0]),
    (p) => p.graphs[0].parts.push(part('client', 0, 0)),
  ]) {
    const p = createProject('sale')
    mutate(p)
    assert.throws(() => parseProject(JSON.stringify(p)))
  }
})
