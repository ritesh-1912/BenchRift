import test from 'node:test'
import assert from 'node:assert/strict'
import { simulate, trace } from '../src/liveops/config/engine.ts'
import { parse, bucket } from '../src/liveops/config/model.ts'
import { experiment } from '../src/liveops/config/sandbox.ts'
function run(t, steps = [], mode = 0) {
  const actions = steps.map(([op, v = 0, t = 0]) => ({ op, v, t }))
  return simulate(parse(JSON.stringify({ mode, t, actions })))
}
const diagnosis = [['inspect'], ['diagnose'], ['diagnose', 1], ['diagnose', 2], ['trace']]
const roll = [...diagnosis, ['expose', 1], ['rollback']]
function stable(mode = 0) {
  const ops = [...roll]
  for (const r of run(30, roll, mode).rows) {
    if (r.local) ops.push(['clear', r.i, 30])
    if (r.legacy || r.offline) ops.push(['repair', r.i, 30])
    if (r.old) ops.push(['refresh', r.i, 30])
  }
  return [...ops, ['verify', 0, 30]]
}
const safety = [...Array.from({ length: 10 }, (_, i) => ['guard', i, 450]), ['drill', 10, 450]]
const stages = [
  ['launch', 0, 30],
  ...Array.from({ length: 6 }, (_, i) => ['advance', 0, 90 + i * 60]),
]
test('opening checkout traces are stable across regions and server assignments', () => {
  const s = run(0)
  assert.equal(s.failed, 5880000)
  assert.equal(trace(s, 0).latency, 840)
  assert.equal(trace(s, 1).success, false)
  assert.equal(trace(s, 1).timeout, 300)
  assert.equal(run(0, [['expose', 1]]).failed, 58800)
  assert.equal(trace(run(0, [['expose', 1]]), 0).enabled, bucket(48291) < 100)
})
test('regional and emergency precedence can change the outcome', () => {
  const s = run(0, [['override', 0]])
  assert.equal(trace(s, 0).success, true)
  assert.equal(trace(s, 1).success, false)
  assert.equal(run(0, [['kill']]).failed, 0)
  assert.equal(run(0, [['freeze'], ['expose', 1]]).flags[0], 100)
})
test('audience and region filters respect customer identity', () => {
  const s = run(0, [['target', 5]])
  assert.equal(s.exposed, 1)
  assert.equal(trace(s, 0, 48292).enabled, false)
  assert.equal(trace(run(0, [['region', 2]]), 0).enabled, false)
  assert.equal(trace(run(0, [['target', 2]]), 0).enabled, false)
})
test('control plane success leaves cached, disconnected, old and overridden nodes', () => {
  const s = run(30, [...roll, ['verify', 0, 30]])
  assert.equal(s.rollback, true)
  assert.deepEqual(
    s.rows.map((x) => x.ack),
    [20, 0, 0, 20, 0],
  )
  assert.equal(s.drift, 80)
  assert.equal(s.failed, 35280)
  assert.equal(s.verified, false)
  assert.equal(run(30, [...roll, ['refresh', 4, 30]]).rows[4].ack, 0)
})
test('polling changes propagation and repeated rollback preserves acknowledgements', () => {
  assert.ok(run(5, roll).rows[0].ack > 0)
  assert.equal(run(5, [['poll'], ...roll]).rows[0].ack, 0)
  assert.equal(run(30, [...roll, ['rollback', 0, 30]]).rows[0].ack, 20)
})
for (let mode = 0; mode < 3; mode++)
  test('full incident and replay at difficulty ' + mode, () => {
    const steps = [...stable(mode), ...stages, ...safety]
    const s = run(450, steps, mode)
    assert.equal(s.total, [100, 500, 2000][mode])
    assert.equal(s.drift, 0)
    assert.equal(s.score, 1000)
    assert.equal(s.exposed, 10000000)
    assert.equal(s.failed, 3000)
    assert.deepEqual(run(450, steps, mode), s)
    assert.equal(run(449, steps, mode).final, false)
  })
test('no early advance or launch while drift remains', () => {
  assert.equal(run(30, [...roll, ['launch', 0, 30]]).stage, -1)
  assert.equal(run(89, [...stable(), ['launch', 0, 30], ['advance', 0, 89]]).stage, 0)
  assert.equal(run(30, [...stable(), ['override', 0, 30], ['launch', 0, 30]]).stage, -1)
})
test('automatic rollback and manual pause protect the baseline', () => {
  const fault = [
    ['launch', 0, 30],
    ['stress', 0, 30],
  ]
  assert.equal(run(90, [...stable(), ...fault]).stage, -1)
  const paused = run(90, [...stable(), ['auto', 0, 30], ...fault])
  assert.equal(paused.stage, 0)
  assert.equal(paused.blocked, true)
  assert.equal(run(90, [...stable(), ['setting', 50, 30], ['launch', 0, 30]]).stage, -1)
})
test('drill evidence expires after an unsafe change', () => {
  const s = run(450, [...safety, ['setting', 30, 450], ['auto', 0, 450]])
  assert.equal(s.drill, -1)
  assert.equal(s.plan[9].pass, false)
})
test('playground scales without allocating customer records', () => {
  const a = [100000000, 12, 2000, 100, 10000, 1, 500, 0, 10000, 100, 300, 30]
  assert.equal(experiment(a, 0).active, 0)
  assert.equal(experiment(a, 1).cycle, true)
  a[11] = 60
  assert.equal(experiment(a, 3).failed, 58800000)
  a[7] = 100
  assert.equal(experiment(a, 0).synced, 0)
})
test('invalid inputs and out-of-order actions fail replay validation', () => {
  for (const ops of [
    [['inspect', 12]],
    [['constructor']],
    [['setting', 3]],
    [['flag', 6]],
    [
      ['rollback', 0, 5],
      ['trace', 0, 4],
    ],
  ])
    assert.throws(() => run(10, ops))
})
