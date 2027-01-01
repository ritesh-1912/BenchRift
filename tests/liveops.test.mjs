import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fresh, parse, simulate, review, logs, alarm, end } from '../src/liveops/engine.ts'
function run(actions = [], mode = 0, seed = 1050) {
  const p = { ...fresh(), mode, seed, events: actions.map(([t, k]) => ({ t, k, msg: 'test' })) }
  const frames = simulate(p)
  return { p, frames, last: frames[end], result: review(frames[end], p) }
}
test('LiveOps healthy processes mask failed purchases, then pool pressure spreads', () => {
  const { frames, last, result } = run()
  assert.equal(frames[alarm - 1].errors, 0)
  const f = frames[alarm]
  assert.ok(f.errors > 0 && !f.offline && !f.blocked)
  assert.equal(f.extra, f.failed * 3)
  assert.ok(frames[60].blocked > 0)
  assert.equal(last.lost, 32780)
  assert.equal(result.score, 0)
  assert.ok(logs(frames, 60).every((x) => x.f.t <= 60))
})
test('LiveOps rollback, patch and early mitigation reproduce the PRD', () => {
  for (const [actions, lost, recovery] of [
    [[[60, 13]], 2330, 51],
    [[[60, 14]], 3029, 63],
    [
      [
        [20, 12],
        [60, 14],
      ],
      2641,
      52,
    ],
  ]) {
    const { p, last, result, frames } = run(actions)
    assert.equal(last.lost, lost)
    assert.equal(result.recovery, recovery)
    assert.equal(review(frames[alarm + recovery + 18], p).solved, false)
    assert.equal(review(frames[alarm + recovery + 19], p).solved, true)
  }
})
test('LiveOps variants conserve orders, pressure and replay state', () => {
  for (const seed of [1, 1050, 93210])
    for (const mode of [0, 1, 2])
      for (let k = 12; k < 20; k++) {
        const { frames, p } = run([[45, k]], mode, seed)
        assert.ok(
          frames.every(
            (f) => f.used <= f.pool && f.errors <= f.orders && f.errors === f.failed + f.blocked,
          ),
        )
        assert.deepEqual(simulate(parse(JSON.stringify(p))).at(-1), frames.at(-1))
      }
})
test('LiveOps restarts, retry limits and scaling cannot fix a deadline', () => {
  for (const k of [12, 15, 16, 17, 19]) assert.equal(run([[40, k]]).result.solved, false)
  assert.equal(run([[30, 13]], 2).result.solved, false)
  assert.ok(run([[30, 14]], 2).result.solved)
  assert.equal(
    run([
      [30, 17],
      [35, 14],
    ]).result.solved,
    false,
  )
  assert.ok(
    run([
      [30, 17],
      [35, 14],
      [50, 18],
    ]).result.solved,
  )
})
test('LiveOps future actions do not leak into past scores', () => {
  const { p, frames } = run([
    [60, 0],
    [61, 7],
    [62, 8],
    [64, 9],
    [68, 13],
  ])
  assert.equal(review(frames[50], p).events.length, 0)
  assert.deepEqual(frames.slice(0, 60), run().frames.slice(0, 60))
})
test('LiveOps rejects invalid replays', () => {
  for (const events of [
    [{ t: 20, k: -1, msg: '' }],
    [
      { t: 20, k: 5, msg: '' },
      { t: 19, k: 5, msg: '' },
    ],
    [{ t: 360, k: 22, msg: '' }],
    Array(121).fill({ t: 20, k: 0, msg: '' }),
  ])
    assert.equal(parse(JSON.stringify({ ...fresh(), events })), null)
  assert.equal(parse('not json'), null)
})
