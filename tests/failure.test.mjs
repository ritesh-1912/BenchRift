import test from 'node:test'
import assert from 'node:assert/strict'
import { createProject } from '../src/studio/templates.ts'
import { simulate } from '../src/studio/engine.ts'
import { events, modes, normal, phase, recover, summarize } from '../src/studio/incidents.ts'

function sale() {
  const {
    graphs: [direct, g],
    load,
  } = createProject('sale')
  const db = g.parts.find((n) => n.kind === 'db')
  const plan = { target: db.id, mode: 'outage', start: 4, end: 7 }
  return { g, direct, load, db, plan }
}

test('Database Down reproduces the guided incident, including the two shoppers', () => {
  const { g, db, load, plan } = sale()
  const base = normal(g, load)
  const run = simulate(g, load, plan)
  assert.deepEqual(
    run.frames.map((f) => f.waiting),
    [0, 0, 0, 0, 0, 4, 7, 11, 6, 2, 0],
  )
  assert.equal(run.frames[6].complete, 53)
  assert.equal(run.requests[40].finish, 8)
  assert.equal(run.requests[41].finish, 5)
  assert.equal(
    run.requests[41].visits.some((v) => v.part === db.id),
    false,
  )
  assert.equal(phase(plan, run, 4), 'Active')
  assert.equal(phase(plan, run, 7), 'Catching up')
  assert.equal(phase(plan, run, 10), 'Restored')
  assert.deepEqual(summarize(run, base, plan), {
    completed: 100,
    waiting: 0,
    dropped: 0,
    peak: 11,
    delayed: 16,
    p95: 300,
    clear: 10,
  })
  assert.deepEqual(
    events(plan, run, base).map((e) => e.tick),
    [0, 4, 5, 7, 10],
  )
})
test('forking at 600 ms preserves history and independently changes service after repair', () => {
  const { g, load, plan } = sale()
  const original = simulate(g, load, plan)
  const base = normal(g, load)
  for (const boost of [false, true]) {
    const fork = recover(plan, 6, boost),
      run = simulate(g, load, fork)
    assert.deepEqual(run.frames.slice(0, 7), original.frames.slice(0, 7))
    assert.equal(run.frames[7].waiting, boost ? 0 : 3)
    assert.equal(summarize(run, base, fork).clear, boost ? 7 : 8)
    assert.equal(summarize(run, base, fork).peak, 7)
  }
  assert.equal(plan.end, 7)
  assert.throws(() => recover(plan, 4))
})
test('manual failures pause safely and resume after the last arrival', () => {
  const { g, load, plan } = sale()
  plan.end = null
  const original = simulate(g, load, plan)
  assert.equal(original.frames.length, 11)
  assert.ok(original.frames.at(-1).waiting > 0)
  assert.equal(summarize(original, normal(g, load), plan).p95, null)
  const run = simulate(g, load, recover(plan, 10))
  assert.deepEqual(run.frames.slice(0, 11), original.frames)
  assert.equal(run.frames.at(-1).complete, 100)
})
test('bypassing cache sends all misses downstream and never fabricates catch-up hits', () => {
  const { g, load, plan } = sale()
  const cache = g.parts.find((n) => n.kind === 'cache')
  const baseline = normal(g, load)
  const run = simulate(g, load, { ...plan, target: cache.id, mode: 'bypass' })
  const hits = (r) => r.frames.map((f) => f.stats[cache.id].hits)
  assert.deepEqual(hits(run).slice(4, 8), [26, 26, 26, 26])
  assert.equal(hits(run)[10] - 26, hits(baseline)[10] - hits(baseline)[7])
  assert.equal(run.frames[7].waiting, 6)
})
test('half capacity handles odd rates fairly and never changes an existing Studio pause', () => {
  const { direct, load } = sale()
  const db = direct.parts.find((n) => n.kind === 'db')
  db.rate = 30
  db.outage = true
  const initial = structuredClone(direct)
  const run = simulate(direct, load, { target: db.id, start: 0, end: 4, mode: 'slow' })
  assert.deepEqual(
    run.frames.slice(0, 6).map((f) => f.complete),
    [0, 1, 3, 4, 6, 9],
  )
  assert.equal(normal(direct, load).frames[5].complete, 15)
  assert.equal(simulate(direct, load).frames[5].complete, 12)
  assert.deepEqual(direct, initial)
})
test('shrinking a queue protects previously admitted jobs and counts each drop once', () => {
  const {
    graphs: [g],
    load,
  } = createProject('jobs')
  const queue = g.parts.find((n) => n.kind === 'queue')
  const plan = { target: queue.id, mode: 'overflow', start: 5, end: 7 }
  const run = simulate(g, load, plan)
  const admitted = run.frames[5].stats[queue.id].waiting
  assert.ok(admitted.length > 1)
  assert.ok(admitted.every((id) => run.requests[id - 1].finish))
  assert.ok(events(plan, run, normal(g, load)).some((e) => e.label === 'Extra drops'))
  assert.equal(run.requests.filter((r) => r.dropped).length, run.frames.at(-1).dropped)
})
test('all eligible faults conserve work, including a repair after arrivals stop', () => {
  for (const key of ['sale', 'split', 'jobs'])
    for (const g of createProject(key).graphs)
      for (const n of g.parts)
        for (const mode of modes(n)) {
          const run = simulate(
            g,
            { count: 500, pattern: 'burst' },
            { target: n.id, mode, start: 9, end: 19 },
          )
          for (const f of run.frames) assert.equal(f.arrived, f.complete + f.waiting + f.dropped)
          assert.equal(run.frames.at(-1).waiting, 0)
          assert.ok(run.frames.length >= 20)
        }
})
test('rejects impossible time ranges and invalid targets', () => {
  const { g, load, plan } = sale()
  for (const patch of [
    { start: -1 },
    { start: 7 },
    { end: 100 },
    { mode: 'bypass' },
    { target: 'missing' },
  ]) {
    assert.throws(() => simulate(g, load, { ...plan, ...patch }))
  }
})
