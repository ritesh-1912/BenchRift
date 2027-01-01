import test from 'node:test'
import assert from 'node:assert/strict'
import {
  initial,
  mentor,
  simulate,
  encode,
  decode,
  detection,
  strategies,
  faults,
} from '../src/forge/release/model.ts'
import { pipeline, preset, workflow } from '../src/forge/release/pipeline.ts'

test('Release CI schedules independent checks in parallel and enforces gates', () => {
  const p = preset()
  const result = pipeline(p)
  assert.equal(result.duration, 307)
  assert.equal(result.compute, 417)
  assert.equal(result.rows[2].start, result.rows[4].start)
  for (const delta of [
    { approved: false },
    { timeout: 15 },
    { fault: 4 },
    { order: p.order.slice(1) },
    { order: p.order.toReversed() },
  ]) {
    const pipe = { ...p, ...delta }
    assert.equal(pipeline(pipe).ready, false)
    assert.equal(simulate({ ...initial(), pipe }).safe, false)
  }
  const retry = pipeline({ ...p, fault: 4, transient: true })
  assert.ok(retry.ready)
  assert.equal(retry.rows[4].tries, 2)
  assert.match(workflow(p), /needs: \[lint, typecheck, test\]/)
})
test('Release routes each request once across strategies and incidents', () => {
  for (const strategy of strategies.keys())
    for (const fault of faults.keys()) {
      const r = simulate({ ...initial(), strategy, fault })
      assert.equal(r.frames.length, 720)
      assert.equal(
        r.frames.reduce((s, f) => s + f.n, 0),
        1e6,
      )
      assert.ok(
        r.frames.every((f) => f.sent + f.stable === f.n && f.errors >= 0 && f.errors <= f.n),
      )
    }
})
test('Sale replay and guarded hotfix match the reference experiment', () => {
  const p = initial()
  const original = simulate(p)
  assert.deepEqual([original.failed, original.recovery, original.safe], [8219, 420, false])
  const r = simulate({ ...p, auto: true, guard: 2, repair: true, min: 2000, window: 45, split: 5 })
  assert.deepEqual([r.failed, r.recovery, r.releaseAt, r.cost, r.safe], [96, 2, 517, 463, true])
  for (const mode of [0, 1, 2]) {
    const plan = mentor({ ...p, mode })
    assert.deepEqual(decode(encode(plan)), plan)
    const m = simulate(plan)
    assert.deepEqual([m.failed, m.cost, m.safe], [0, 530, true])
  }
})
test('Promotion requires all audiences and a sufficient sample', () => {
  const p = mentor(initial())
  p.cohort[0] = false
  assert.equal(simulate(p).safe, false)
  assert.ok(Math.abs(detection(0.1, 1000) - 63.23) < 0.01)
})
test('Dropping the legacy column breaks rollback until it is restored', () => {
  const actions = ['contract', 'rollback', 'expand', 'rollback'].map((op, i) => ({
    op,
    t: 350 + i * 10,
    value: 0,
  }))
  const r = simulate({ ...initial(), actions })
  assert.ok(r.frames[361].stableBad > 0)
  assert.equal(r.frames[381].stableBad, 0)
})
test('Release imports reject malformed data and unknown commands', () => {
  for (const s of [
    'BRD1-?',
    'null',
    JSON.stringify({ ...initial(), split: 105 }),
    JSON.stringify({ ...initial(), actions: [{ t: 1, op: 'shell', value: 0 }] }),
  ])
    assert.equal(decode(s), null)
})
