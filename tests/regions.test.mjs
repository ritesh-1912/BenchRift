import test from 'node:test'
import assert from 'node:assert/strict'
import { simulateRegions } from '../src/studio/regions.ts'
import { regionalPlan, validRegional, architectures, routes } from '../src/studio/regionPlan.ts'
import { part, wire, parseProject } from '../src/studio/graph.ts'

const action = (kind, at, site = 0) => ({ kind, at, site })
function run(lesson = 0, level = 0, patch = {}, overrides = {}) {
  const x = regionalPlan(lesson, level)
  return simulateRegions({ ...x, p: { ...x.p, ...patch }, ...overrides })
}

test('regional histories distinguish a paused replica from records stranded during the blackout', () => {
  const r = run(),
    f = r.frames[300],
    k = r.batches.findIndex((b) => b.first === r.asha)
  assert.equal(r.frames.length, 901)
  assert.equal(r.batches[k].at, 240)
  assert.equal(r.frames[239].masks[k], undefined)
  assert.equal(f.masks[k], 0b1101)
  assert.deepEqual([f.confirmed, f.sites[1].records, f.stranded, f.lost], [277, 195, 1, 0])
  assert.equal(f.sites[1].lag, 74)
  assert.deepEqual(r.windows, [{ from: 250, to: 600, recovered: true }])
  assert.deepEqual([r.stats.confirmed, r.stats.dropped, r.stats.peakCredits], [611, 389, 216])
})
test('a fast switch exposes a history gap while a verified switch waits for evidence', () => {
  const b = run(0, 1).stats,
    c = run(0, 2)
  assert.deepEqual(
    [b.longest, b.maxMissing, b.maxGap, b.lost, b.confirmed, b.peakCredits],
    [53, 82, 74, 0, 923, 252],
  )
  assert.deepEqual(
    [c.stats.longest, c.stats.maxMissing, c.stats.maxGap, c.stats.confirmed, c.stats.peakCredits],
    [80, 0, 0, 911, 228],
  )
  assert.equal(c.frames[329].writer, 0)
  assert.equal(c.frames[330].writer, 1)
  assert.equal(c.frames[330].sites[0].fenced, true)
  assert.equal(c.frames[600].writer, 1)
  assert.equal(c.frames[615].writer, 0)
  for (const f of c.frames) if (!f.unavailable) assert.equal(f.sites[f.writer].records, f.confirmed)
})
test('a fork preserves the past and cannot invent the last asynchronous copy', () => {
  const a = run(),
    fork = run(0, 0, {}, { guard: 300 })
  assert.deepEqual(a.frames.slice(0, 301), fork.frames.slice(0, 301))
  assert.equal(fork.frames[500].transfer.target, 1)
  assert.equal(fork.frames[500].stranded, 1)
  assert.equal(fork.frames[500].unavailable, true)
  assert.equal(fork.stats.maxMissing, 0)
  assert.equal(fork.stats.won, false)
})
test('fencing prevents a conflicting sale, and late repairs leave an audit trail', () => {
  const a = run(2),
    c = run(2, 2)
  assert.equal(a.stats.conflicts, 1)
  assert.equal(c.stats.conflicts, 0)
  assert.equal(c.frames[270].sites[0].fenced, true)
  const repaired = run(2, 0, {}, { actions: [...a.input.actions, action('Resolve conflict', 500)] })
  assert.equal(repaired.stats.unresolved, 0)
  assert.equal(repaired.stats.conflicts, 1)
})
test('premature failback blocks new writes after returning to a stale copy', () => {
  const a = run(3),
    fork = run(3, 0, {}, { guard: 590 })
  assert.equal(a.frames[601].maxMissing, 243)
  assert.equal(a.windows.at(-1).recovered, false)
  assert.equal(fork.stats.recovered, true)
  assert.equal(fork.stats.maxMissing, 0)
  assert.equal(fork.stats.failbacks, 1)
})
test('each guided incident rejects the original and accepts protected recovery', () => {
  for (let i = 0; i < 5; i++) {
    assert.equal(run(i).stats.won, false)
    assert.equal(run(i, 2).stats.won, true)
  }
  assert.equal(run(0, 2, { budget: 200 }).stats.won, false)
  assert.equal(run(0, 2, { rto: 5 }).stats.won, false)
  assert.equal(run(0, 2, {}, { free: true }).stats.won, false)
})
test('six regions survive both outages and deduplicate retries for 25,000 purchases', () => {
  const c = run(4, 2),
    s = c.stats
  assert.deepEqual(c.windows, [
    { from: 250, to: 304, recovered: true },
    { from: 480, to: 511, recovered: true },
  ])
  assert.deepEqual(
    [s.people, s.confirmed, s.replayed, s.availability, s.peakCredits, s.failovers, s.failbacks],
    [100000, 25000, 2361, 100, 606, 2, 1],
  )
  assert.equal(s.duplicates + s.conflicts + s.lost + s.stranded + s.maxMissing + s.dropped, 0)
  const a = run(4)
  assert.equal(a.stats.duplicates, 250)
  const repaired = run(
    4,
    0,
    {},
    { actions: [...a.input.actions, action('Reconcile payments', 900)] },
  )
  assert.equal(repaired.stats.refunds, 250)
  assert.equal(repaired.stats.duplicates, 250)
})
test('only surviving records are recoverable after corruption', () => {
  const actions = [action('Corrupt database', 250), action('Restore backup', 260)]
  const single = run(0, 0, { architecture: 'Single region' }, { actions })
  assert.equal(single.stats.lost, 277)
  const snapshot = run(0, 0, { architecture: 'Backup and restore' }, { actions })
  assert.equal(
    snapshot.frames[260].sites[0].records,
    snapshot.frames[250].backup + (snapshot.frames[260].confirmed - snapshot.frames[259].confirmed),
  )
  assert.equal(snapshot.stats.lost, 277 - snapshot.frames[250].backup)
  const full = run(0, 2, {}, { actions: [...actions, action('Sync missing records', 261)] })
  assert.equal(full.stats.lost, 0)
  assert.equal(full.stats.recovered, true)
})
test('zone and server failures reduce capacity until recovery, scaling costs credits', () => {
  const actions = [
    action('Zone outage', 10),
    action('Server crash', 20),
    action('Scale up', 30),
    action('Restore region', 40),
  ]
  const r = run(0, 0, {}, { actions })
  assert.deepEqual(
    [0, 10, 20, 30, 40].map((t) => r.frames[t].sites[0].cap),
    [90, 60, 45, 67, 135],
  )
  assert.ok(r.frames[30].credits > r.frames[20].credits)
})
test('architecture and routing presets conserve demand and never oversell capacity', () => {
  for (const patch of [
    ...architectures.map((architecture) => ({ architecture })),
    ...routes.map((route) => ({ route })),
  ]) {
    const { stats: s, frames } = run(0, 1, patch)
    assert.equal(s.people, s.wanted + s.browsed)
    assert.equal(s.wanted, s.confirmed + s.dropped)
    for (const f of frames)
      for (const v of f.sites) assert.ok(v.load <= v.cap && v.records <= f.confirmed)
  }
})
test('Studio repeats one second of arrivals, validates policies and isolates guided scores', () => {
  const custom = { name: 'API', counts: Array(10).fill(10) }
  const r = run(0, 2, {}, { custom })
  assert.equal(r.stats.people, 9000)
  assert.equal(r.stats.won, false)
  for (const invalid of [
    { guard: -1 },
    { actions: [action('Unknown', 5)] },
    { actions: [action('Scale up', 500, 6)] },
    { actions: Array(33).fill(action('Server crash', 50)) },
    { custom: { counts: Array(10).fill(51) } },
  ])
    assert.throws(() => run(0, 0, {}, invalid))
  const a = part('client', 0, 0),
    b = part('api', 200, 0),
    c = part('reply', 400, 0)
  b.regional = regionalPlan(0, 2).p
  const g = { name: 'Regions', parts: [a, b, c], wires: [wire(a, b), wire(b, c)] }
  const parse = () =>
    parseProject(
      JSON.stringify({
        name: 'Event',
        version: 1,
        load: { pattern: 'steady', count: 100 },
        graphs: [g],
      }),
    )
  assert.ok(parse())
  a.regional = b.regional
  assert.throws(parse)
  delete a.regional
  b.regional = regionalPlan(4, 2).p
  assert.throws(parse)
  b.regional.sites[0].zones = 0
  assert.equal(validRegional(b.regional), false)
})
