import test from 'node:test'
import assert from 'node:assert/strict'
import { migrate, asha } from '../src/studio/migration.ts'
import {
  initial,
  forecast,
  validShard,
  keys,
  schemes,
  units,
  place,
} from '../src/studio/shardPlan.ts'
import { simulate } from '../src/studio/engine.ts'
import { part, wire, parseProject, problems, connectionError } from '../src/studio/graph.ts'
function run(lesson, level = 0, opts = {}, faults) {
  const x = initial(lesson, level)
  return migrate({ ...x, p: { ...x.p, ...opts }, faults: faults ?? x.faults })
}
test('All keys and partition policies assign every half to one valid owner', () => {
  for (const key of keys)
    for (const scheme of schemes)
      for (let shards = 2; shards <= 6; shards++) {
        const p = { ...initial(0).p, key, scheme, shards }
        assert.ok(validShard(p))
        assert.ok(
          units.every(
            (h) => Number.isInteger(place(h, p)) && place(h, p) >= 0 && place(h, p) < shards,
          ),
        )
      }
  const m = initial(0)
  const { before, after } = forecast(m)
  assert.deepEqual(before, { load: [1200, 200, 400], rows: [400000, 300000, 300000] })
  assert.deepEqual(after, { load: [700, 700, 400], rows: [390000, 310000, 300000] })
  const half = migrate({ ...initial(0, 2), parts: [82] })
  assert.deepEqual(half.plan.after.load, [950, 450, 400])
  assert.equal(half.stats.won, false)
  for (const parts of [[82, 82], [82, 140], [-1], [200]])
    assert.throws(() => migrate({ ...m, parts }))
  assert.throws(() => migrate({ ...m, dest: 0 }))
})
test('A quick switch leaves the confirmed order on A. Verification blocks that switch.', () => {
  const a = run(0)
  const c = a.changes.find((c) => c.id === asha)
  assert.deepEqual([c.at, c.ack, c.written, c.copied, c.value], [1600, 2400, 0, -1, '₹4,999'])
  assert.deepEqual(
    [a.stats.requests, a.stats.cut, a.stats.overall, a.stats.lost, a.stats.invalid, a.stats.clean],
    [54000, 2900, 810, 183, 1, -1],
  )
  assert.equal(a.frames[28].switched, false)
  assert.equal(a.frames[29].switched, true)
  assert.equal(a.frames[29].lag, 183)
  assert.equal(a.stats.won, false)
  const guard = run(0, 0, { verify: true })
  assert.equal(guard.stats.cut, -1)
  assert.equal(guard.frames.at(-1).phase, 'Verification failed')
  assert.equal(guard.stats.lost, 0)
})
test('Same requests, different pauses. CDC copies the receipt before switching.', () => {
  const b = run(0, 1),
    c = run(0, 2)
  for (const x of [b, c]) {
    assert.equal(x.stats.won, true)
    assert.equal(x.stats.lost, 0)
    assert.equal(x.stats.requests, 54000)
    assert.equal(x.stats.transferred, 48)
    assert.equal(x.stats.onTime, 100)
  }
  assert.deepEqual([b.stats.cut, b.stats.paused, b.stats.overall], [3100, 2200, 710])
  assert.deepEqual(
    [c.stats.verified, c.stats.cut, c.stats.paused, c.stats.overall, c.stats.clean],
    [4700, 4800, 200, 1510, 7800],
  )
  assert.ok(
    c.changes
      .filter((x) => x.written === 0)
      .every((x) => x.copied >= x.ack && x.copied < c.stats.cut),
  )
  assert.ok(c.changes.some((x) => x.kind === 'Delete' && x.copied >= 0))
  assert.deepEqual(c.stats, run(0, 2).stats)
  const dual = run(0, 2, { mode: 'Dual writes' })
  assert.equal(dual.stats.lost, 0)
  assert.equal(dual.stats.log, 0)
  assert.ok(
    dual.changes.filter((c) => c.ack >= 1000 && c.written === 0).every((c) => c.ack === c.copied),
  )
})
test('Regional promotions, busy writers, expensive reports and scripted failures have reproducible solutions', () => {
  const results = [1, 2, 3, 4].map((i) => [run(i), run(i, 2)])
  for (const [a, c] of results) {
    assert.equal(a.stats.won, false)
    assert.equal(c.stats.won, true)
  }
  const [[city, hybrid], [lost, live], [scan, target], [broken, fixed]] = results
  assert.deepEqual(city.plan.before.load, [1560, 160, 80])
  assert.deepEqual(hybrid.plan.after.load, [605, 609, 586])
  assert.deepEqual([lost.stats.lost, live.stats.cut], [364, 5400])
  assert.deepEqual(
    [scan.stats.fanout, target.stats.fanout, scan.stats.p95, target.stats.p95],
    [3, 1, 4210, 10],
  )
  assert.deepEqual([broken.stats.lost, fixed.stats.cut, fixed.stats.restarts], [520, 7800, 1])
  assert.ok(fixed.events.some((e) => e.label === 'Switch interrupted'))
})
test('Slow replay, storage, duplicate changes, stale writers and checkpoints affect safety', () => {
  const blocked = run(0, 2, { storage: 500 })
  assert.equal(blocked.stats.cut, -1)
  assert.equal(blocked.stats.transferred, 0)
  assert.equal(run(0, 2, { replay: 50 }).stats.cut, -1)
  const fault = (kind) => [{ kind, at: 1800 }]
  assert.equal(run(0, 2, {}, fault('Worker crash')).stats.transferred, 48)
  assert.ok(run(0, 2, { checkpoint: false }, fault('Worker crash')).stats.transferred > 48)
  assert.ok(run(0, 2, {}, fault('Duplicate event')).stats.won)
  const repeat = run(0, 2, { dedupe: false }, fault('Duplicate event'))
  assert.deepEqual([repeat.stats.duplicates, repeat.stats.cut], [1, -1])
  const stale = run(0, 2, { fence: false }, fault('Stale router'))
  assert.ok(stale.stats.conflicts > 0)
  assert.equal(stale.stats.clean, -1)
  assert.equal(run(0, 2, {}, fault('Stale router')).stats.conflicts, 0)
})
test('Rollback reconciles confirmed writes until the retained copy has been retired', () => {
  const revert = (at) => run(0, 2, {}, [{ kind: 'Roll back', at }])
  const x = revert(5500)
  assert.equal(x.stats.rollback, 5500)
  assert.equal(x.frames[55].switched, false)
  assert.ok(x.changes.some((c) => c.written === 1 && c.copied === 5500))
  assert.equal(x.stats.clean, -1)
  assert.equal(x.stats.won, false)
  assert.equal(revert(9000).stats.rollback, -1)
})
test('Studio control wires are separate from shopper traffic and saved policies are checked', () => {
  const parts = ['client', 'shardRouter', 'sharded', 'reply', 'cdc', 'mover'].map((k, i) =>
    part(k, i * 100, 100),
  )
  const [a, b, c, d, e, f] = parts
  c.partitioning = initial(0, 2).p
  const g = {
    name: 'Shard test',
    parts,
    wires: [wire(a, b), wire(b, c), wire(c, d), wire(e, c, 'control'), wire(f, c, 'control')],
  }
  assert.deepEqual(problems(g), [])
  assert.ok(connectionError(g, wire(e, d, 'control')))
  const load = { pattern: 'steady', count: 100 }
  const project = () =>
    parseProject(JSON.stringify({ version: 1, name: 'Test', load, graphs: [g] }))
  assert.deepEqual(project().graphs[0].parts[2].partitioning, c.partitioning)
  const replay = simulate(g, load)
  assert.ok(
    replay.requests.every((r) => r.finish && r.visits.every((v) => ![e.id, f.id].includes(v.part))),
  )
  const r = migrate({ ...initial(0, 2), custom: { name: c.name, load: Array(10).fill(10) } })
  assert.equal(r.stats.requests, 3000)
  assert.equal(r.stats.won, false)
  assert.ok(r.changes.length && !r.changes.some((c) => c.id === asha))
  c.partitioning.shards = 7
  assert.throws(project)
})

test('A delayed switch cannot invalidate an already verified snapshot', () => {
  const m = initial(0)
  const r = migrate({
    ...m,
    parts: [1],
    p: { ...m.p, verify: true, writes: 5, speed: 100, workers: 4, batch: 2500, bandwidth: 150 },
    faults: [{ kind: 'Interrupt switch', at: 1000 }],
  })
  assert.deepEqual([r.stats.verified, r.stats.cut, r.stats.lost], [1100, 1700, 0])
  // The request was already queued before the snapshot. It must commit on B.
  const pending = r.changes.find((c) => c.id === 3415)
  assert.deepEqual([pending.at, pending.ack, pending.written], [700, 1700, 1])
  assert.equal(run(0, 2, { storage: 500 }).stats.maxDemand, 150)
})
