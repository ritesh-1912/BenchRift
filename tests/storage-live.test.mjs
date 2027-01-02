import test from 'node:test'
import assert from 'node:assert/strict'
import {
  fresh,
  parse,
  sum,
  simulate,
  review,
  settings,
  forecast,
  clock,
  end,
} from '../src/liveops/storage/model.ts'
const plan = (actions = [], mode = 0) => ({
  ...fresh(),
  mode,
  events: actions.map(([at, op, arg = 0]) => ({ at, op, arg })),
})
const run = (actions) => simulate(plan(actions)).frames
const route = [
  [0, 20],
  [0, 21],
  [0, 10],
  [0, 0],
  [0, 2],
  [0, 1],
  [0, 6, 4],
  [6, 3],
  [80, 17, 2],
  [80, 17, 1],
  [80, 18],
  [80, 19],
]
test('Storage opens with a real countdown and keeps simulating after exhaustion', () => {
  const f = run([])
  assert.equal(f[0].free, 101)
  assert.equal(sum(f[0].growth), 9.2)
  assert.equal(clock(f[end].firstFull), '21:00:00')
  assert.ok(f[end].gaps > 0)
  for (const [mode, t] of [
    [1, 40],
    [2, 14],
  ])
    assert.equal(simulate(plan([], mode)).frames[end].firstFull, t)
})
test('Safe recovery reproduces the storage reference in every mode', () => {
  for (const mode of [0, 1, 2]) {
    const p = plan(route, mode),
      { frames } = simulate(p),
      f = frames[end]
    assert.deepEqual(parse(JSON.stringify(p)), p)
    assert.ok(review(p, f).done)
    assert.equal(review(p, f).score, 1000)
    assert.equal(f.cost, 90)
    assert.equal(f.paid, 190130)
    assert.equal(f.gaps, 0)
    assert.equal(f.free.toFixed(1), '666.2')
    assert.equal(f.reusable.toFixed(1), '123.4')
    assert.ok(!frames[79].released)
    assert.ok(frames[80].verified)
  }
})
test('A corrupted copy cannot release the source and replay cannot double release', () => {
  const incomplete = run([
    [0, 6, 4],
    [60, 17, 2],
    [60, 18],
  ])[60]
  assert.ok(!incomplete.verified && !incomplete.released)
  const once = run(route)[80]
  const twice = run([...route, [80, 18]])[80]
  assert.equal(twice.free, once.free)
  assert.equal(
    run([
      [0, 6],
      [60, 18],
    ])[60].released,
    false,
  )
})
test('Scratch space, transaction pins and disk contention change completion', () => {
  assert.equal(run([[0, 3]])[0].tasks.length, 0)
  assert.equal(
    run([
      [0, 1],
      [6, 4],
    ])[6].tasks.length,
    0,
  )
  const fast = run([[0, 2]]),
    slow = run([
      [0, 2],
      [0, 6],
    ])
  assert.ok(fast[36].sync && !slow[36].sync)
  assert.ok(slow[0].latency > fast[0].latency)
  const f = run([
    [0, 1],
    [3, 3],
  ])
  assert.equal(f[21].reusable, 145)
  assert.equal(f[21].sizes[5], 145)
  assert.ok(f[40].reusable < 145)
})
test('A full queue rejects excess demand and reconciliation is safe to retry', () => {
  const f = run([
    [70, 13],
    [100, 1],
    [135, 15],
    [136, 15],
    [137, 14],
  ])
  assert.equal(f[99].queue, 12000)
  assert.ok(f[99].turned > 0 && f[99].gaps > 0)
  assert.equal(f[135].queue, 0)
  assert.equal(f[135].repaired, f[136].repaired)
  assert.equal(f[136].gaps, 0)
  for (const x of f) assert.equal(x.paid, x.stored + x.gaps)
})
test('Irreversible loss of required WAL blocks completion even with spare room', () => {
  const p = plan([...route, [100, 16]])
  const f = simulate(p).frames[end]
  assert.ok(f.free > 300 && !f.writable && !review(p, f).done)
})
test('Forecast uses sustained demand and rejects invalid event sequences', () => {
  const f = run(route)[end]
  const x = forecast(f, settings())
  assert.equal(x.points.length, 31)
  assert.equal(x.points[30].used.toFixed(1), '1451.4')
  assert.equal(forecast({ ...f, policy: false }, { ...settings(), days: 365 }).first > 0, true)
  for (const e of [
    [
      [3, 1],
      [1, 2],
    ],
    [[100, 100]],
    [[0, 1, 9]],
  ])
    assert.equal(parse(JSON.stringify(plan(e))), null)
  assert.equal(parse('bad json'), null)
})
test('Volume allocations and customer records remain conserved through mixed operations', () => {
  for (let i = 0; i < 22; i++) {
    const p = plan(
      [
        [0, i],
        [4, 1],
        [8, 5],
        [9, 2],
        [90, 7],
        [140, 15],
      ],
      i % 3,
    )
    for (const f of simulate(p).frames) {
      assert.ok(f.sizes.every((n) => n >= 0))
      assert.ok(Math.abs(sum(f.sizes) + f.scratch + f.free - f.cap) < 1e-6)
      assert.ok(f.reusable <= f.sizes[5] && f.queue <= 12000 && f.paid === f.stored + f.gaps)
    }
  }
})
