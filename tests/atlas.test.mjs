import test from 'node:test'
import assert from 'node:assert/strict'
import { begin, valid } from '../src/career/model.ts'
import { start, plan, validAtlas, settings } from '../src/career/atlas/state.ts'
import {
  advance,
  duel,
  edge,
  edit,
  gates,
  last,
  mystery,
  schedule,
  simulate,
  sqlKey,
  timeline,
  violations,
} from '../src/career/atlas/engine.ts'
const o = start().origin
const safe = { ...last(mystery(5).run), monitor: true, partition: true }
const run = (d) => simulate(o, plan(d), schedule(4))
test('Atlas reference run accounts for all 144 five-second windows and recovers Mumbai', () => {
  const r = run(safe)
  assert.equal(r.frames.length, 145)
  assert.equal(
    r.total,
    r.frames.slice(0, 144).reduce((sum, x) => sum + x.load * 5000, 0),
  )
  assert.deepEqual(
    [r.total, r.peak, r.p95, r.cost, r.rto, r.success, r.errors, r.satisfaction],
    [645000000, 2500, 162, 1102695, 20, 100, 0, 98],
  )
  assert.equal(Math.max(...r.frames.map((x) => x.sites[0].pending)), 3200000)
  assert.equal(r.frames[88].sites[0].route, 1)
  assert.equal(r.pending, 0)
  assert.equal(r.lost + r.charges + r.duplicates + r.stale, 0)
  const weak = run({ ...safe, reroute: false })
  assert.deepEqual([weak.errors, weak.rto, weak.p95], [7380000, 240, 119])
  const small = run({ ...safe, fleet: Array(6).fill(1) })
  assert.deepEqual([small.cost, small.success], [916695, 100])
})
test('Late changes cannot repair prior failures, rewind replaces later edits', () => {
  const initial = plan({ ...safe, rollback: false })
  const repaired = edit(initial, 120, safe)
  const late = simulate(o, repaired, schedule(4))
  assert.ok(late.errors > 0)
  assert.equal(late.frames[119].d.rollback, false)
  assert.equal(late.frames[120].d.rollback, true)
  assert.deepEqual(edit(repaired, 0, safe), plan(safe))
})
test('Separate outage clocks and pending work survive the end of a chaos replay', () => {
  const events = [
    { at: 135, id: 15, length: 10, region: 2 },
    { at: 142, id: 7, length: 2, region: 0 },
  ]
  const r = simulate(o, plan(safe), events)
  assert.equal(r.frames[143].sites[2].redirect, true)
  assert.equal(r.frames[143].sites[0].redirect, false)
  assert.ok(r.pending > 0 && r.success < 100)
})
test('Independent writes conflict during lag, quorum confirms only one seat during a partition', () => {
  assert.ok(duel(settings).conflict)
  assert.ok(!duel({ ...settings, delay: 300 }).conflict)
  assert.ok(duel({ ...safe, writer: 2 }).wait)
  for (const writer of [1, 3, 4]) {
    const t = duel({ ...safe, writer })
    assert.ok(!t.wait && !t.conflict && t.first === 'Confirmed' && t.second !== 'Confirmed')
  }
})
test('Edge evidence changes with policy and restricted data is checked separately', () => {
  const stale = { ...safe, refresh: false }
  assert.ok(edge(stale, 2).stale)
  assert.ok(!edge({ ...stale, purge: 4 }, 2).stale)
  assert.notEqual(sqlKey(stale), sqlKey(safe))
  assert.equal(violations(safe), 0)
  assert.equal(violations({ ...safe, local: 63, retention: 90 }), 2)
})
test('All five mystery families are reproducible and repairable across regions', () => {
  for (let i = 1; i <= 30; i++) {
    const m = mystery(i)
    assert.deepEqual(m, mystery(i))
    const bad = simulate(o, m.run, m.events),
      good = simulate(o, plan(safe), m.events)
    assert.ok(bad.errors || bad.stale || bad.issues || bad.rto >= 60)
    assert.ok(!good.errors && !good.stale && !good.issues && good.worst < 300 && good.rto < 60)
  }
})
test('A complete career needs SQL, a split race and five independent launches', () => {
  let a = start()
  assert.equal(advance(a), a)
  a.live = plan(safe)
  a = advance(a)
  assert.equal(a.history.length, 1)
  assert.equal(advance(a), a)
  a.live.proof = { hash: sqlKey(safe), rows: 120000, hits: 114000, stale: 0, ms: 1 }
  a = advance(advance(a))
  assert.equal(a.history.length, 3)
  assert.equal(advance(a), a)
  a.live.duel = true
  a = advance(a)
  assert.ok(gates(a, run(safe)).every((x) => x[1]))
  a = advance(a)
  assert.equal(a.history.length, 5)
  assert.equal(timeline(a), 129)
  assert.equal(advance(a), a)
  const b = begin()
  assert.ok(valid(b))
  b.branches[0].atlas = a
  assert.ok(valid(JSON.parse(JSON.stringify(b))))
  for (const bad of [
    { mode: 3 },
    { history: [], promoted: true },
    { events: [{}] },
    { lab: plan({ ...settings, fleet: [] }) },
    { live: plan({ ...safe, writer: 8 }) },
  ])
    assert.ok(!validAtlas({ ...a, ...bad }))
})
