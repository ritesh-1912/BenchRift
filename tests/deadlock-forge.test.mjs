import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  initial,
  replay,
  encode,
  decode,
  ring,
  seat,
  detect,
  exposed,
  victim,
  compatible,
  matrix,
} from '../src/forge/deadlock/locks.ts'
import { simulate, original, maya, battles } from '../src/forge/deadlock/sale.ts'
import { restore, fresh, badges } from '../src/forge/deadlock/state.ts'
test('lock rings of two to five transactions can be broken or prevented', () => {
  for (let n = 2; n <= 5; n++) {
    const p = { ...initial(), ops: ring(n) }
    const frames = replay(p)
    assert.equal(frames.at(-1).cycles[0].length, n)
    assert.equal(frames.at(-1).time, 20 * n)
    assert.deepEqual(replay(decode(encode(p))), frames)
    for (let i = 0; i < n; i++) {
      const end = replay(p, [i]).at(-1)
      assert.ok(end.rows.every((r) => r.status === 'Committed' && !r.held.length))
      assert.equal(end.rows[i].attempt, 2)
      assert.equal(replay(p, [i], false).at(-1).rows[i].status, 'Aborted')
    }
    assert.ok(replay({ ...p, ordered: true }).every((x) => !x.cycles.length))
  }
})
test('DFS excludes a blocked bystander and separates independent cycles', () => {
  assert.deepEqual(detect([[1], [0], [1], [4], [3]]).cycles, [
    [0, 1],
    [3, 4],
  ])
  assert.deepEqual(detect([[1], [2], []]).cycles, [])
  const p = decode('DL1-01.10.23.32--0')
  assert.equal(replay(p, [0]).at(-1).cycles.length, 1)
  assert.ok(
    replay(p, [0, 2])
      .at(-1)
      .rows.every((x) => x.status === 'Committed'),
  )
  assert.equal(victim([0, 1, 2], 0), 2)
  assert.equal(victim([0, 1, 2], 1), 1)
  assert.notEqual(victim([0, 1, 2], 5), 1)
})
test('shared readers can block upgrading writers and ordered requests prevent upgrade cycles', () => {
  assert.ok(compatible(5, 5) && !compatible(0, 5) && compatible(0, 1))
  assert.ok(matrix.every((row, i) => row.every((x, j) => matrix[j][i] === x)))
  const p = decode('DL1-50.50--0')
  assert.equal(replay(p).at(-1).cycles.length, 1)
  assert.ok(
    replay({ ...p, ordered: true })
      .at(-1)
      .rows.every((x) => x.status === 'Committed'),
  )
  assert.equal(replay({ ...initial(), order: [0, 0, 0] }).at(-1).cycles.length, 0)
})
test('all 70 valid seat schedules, including a stale read followed by a second write', () => {
  let total = 0
  function walk(order, a, b) {
    if (a) walk([...order, 0], a - 1, b)
    if (b) walk([...order, 1], a, b - 1)
    if (a || b) return
    total++
    for (let i = 1; i <= 5; i++) assert.equal(seat(order, i).bookings.length, 1)
  }
  walk([], 4, 4)
  assert.equal(total, 70)
  assert.equal(seat(fresh().seatOrder, 0).bookings.length, 2)
})
test('isolation examples distinguish dirty reads, changed rows, phantoms and skew', () => {
  assert.deepEqual(
    [0, 1, 2, 3].map((level) => [0, 1, 2, 3].filter((i) => exposed(i, level))),
    [[0, 1, 2, 3], [1, 2, 3], [2, 3], []],
  )
})
test('puzzle code validates resource and transaction bounds, local progress stays independent', () => {
  for (const bad of [
    'DL1-01--0',
    'DL1-01.23-2-0',
    'DL1-04.1x--0',
    'DL1-01.10--2',
    'DL1-01.10-' + '1'.repeat(31) + '-1',
  ])
    assert.equal(decode(bad), null)
  assert.deepEqual(restore({ ...fresh(), policy: {} }), fresh())
  assert.deepEqual(badges(fresh(), simulate(maya, 0)), [false, false, false, false, false])
})
test('sale gates distinguish prevention, recovery and unsafe retries', () => {
  const base = simulate(original, 0),
    ref = simulate(maya, 0),
    recover = simulate({ ...maya, ordering: 0 }, 0)
  assert.deepEqual([base.arrivals, base.ok, base.score, base.p95], [101500, 54865, 0, 682])
  assert.deepEqual(
    [ref.safe, ref.deadlocks, ref.ok, ref.p95, ref.attempts],
    [true, 0, 101500, 28, 101512],
  )
  assert.deepEqual([recover.safe, recover.deadlocks, recover.rollbacks], [true, 980, 980])
  for (const mode of battles.keys()) {
    for (const p of [
      original,
      maya,
      { ...maya, guard: false },
      { ...maya, isolation: 0 },
      { ...maya, budget: 0 },
    ]) {
      const s = simulate(p, mode)
      assert.equal(s.arrivals, s.ok + s.starved)
      assert.equal(s.safe, p === maya)
      assert.ok(s.attempts <= s.arrivals * (1 + p.budget))
      assert.equal(s.frames.length, 121)
    }
  }
})
