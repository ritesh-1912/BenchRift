import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  initial,
  maya,
  slots,
  quota,
  decode,
  scenario,
  replay,
  totals,
  sum,
} from '../src/forge/traffic/model.ts'
import { limiter, benchmark, correct, checks } from '../src/forge/traffic/lab.ts'
import { loadBook, score, fresh, badges } from '../src/forge/traffic/state.ts'
test('all frames conserve originals even under outages, delays and different schedulers', () => {
  for (let i = 0; i < 12; i++) {
    const p = {
      ...maya,
      route: i % 5,
      outage: i % 4,
      schedule: i % 6,
      pressure: i % 3,
      retry: i % 5,
      budget: i % 4,
      queue: 1000 + 500 * i,
    }
    for (const f of replay(p, i % 2)) {
      assert.equal(f.originals, f.completed + f.pending + f.depth + f.rejected)
      assert.ok(f.pending >= 0 && f.processed <= f.capacity && f.retries <= f.throttled)
      assert.ok(f.done.every((n, j) => n <= totals[j]))
      assert.ok(!p.pressure || f.peak <= p.queue)
      if (f.t >= 100) assert.equal(f.originals, 1e6)
    }
  }
})
test('reference, bounded and blind outcomes with payment deadlines', () => {
  assert.equal(sum(totals), 1e6)
  const a = replay(initial)[599]
  assert.deepEqual([a.peak, a.p95, a.finish, a.onTime, score(a, 0)], [823500, 31300, 42.9, 909, 0])
  for (const v of [0, 1]) {
    const b = replay(maya, v)[599]
    assert.deepEqual(
      [b.safe, b.peak, b.completed, b.finish, b.p95, b.onTime],
      [true, 2500, 804690, 35.5, 100, 50000],
    )
    assert.equal(b.rejected, 195310)
    assert.ok(b.trail.every((row) => row.filter((s) => s.includes('Completed')).length === 1))
    const c = replay({ ...maya, pressure: 1 }, v)[599]
    assert.ok(c.safe && c.p95 === 500 && c.finish === 35.1)
    assert.ok(score(b, 1) > score(c, 1))
  }
  assert.equal(replay({ ...maya, budget: 0 })[599].retries, 0)
  assert.equal(replay({ ...maya, shield: false })[599].safe, false)
})
test('distributed limits and scheduling', () => {
  assert.equal(quota(initial, false, 100), 300)
  assert.equal(quota(maya, true), 78)
  assert.equal(quota({ ...maya, route: 1 }, true), 0)
  assert.equal(quota({ ...maya, route: 3 }, false, 40), 100)
  for (let i = 0; i < 6; i++) assert.equal(sum(slots(i).served), 10)
  assert.ok(slots(4).served[5] > 0)
})
test('window edge and limiter correctness', () => {
  for (const i of [0, 1, 2, 3, 4, 5]) {
    const g = limiter(i, 100, 100)
    for (let j = 0; j < 100; j++) assert.ok(g.allow(0, 990))
    assert.equal(g.allow(0, 990), false)
    assert.ok(g.allow(1, 990))
    const n = Array.from({ length: 100 }, () => +g.allow(0, 1010))
    assert.equal(sum(n), [100, 0, 1, 2, 2, 2][i])
    const b = benchmark(i, 100, 20, correct)
    assert.ok(b.accepted > 0 && b.accepted < 100000 && b.ms >= 0)
    if (i === 4) assert.ok(b.queued > 0)
  }
  for (let i = 0; i < 54; i++) {
    const code = [i % 3, Math.floor(i / 3) % 3, Math.floor(i / 9) % 3, Math.floor(i / 27)]
    assert.equal(
      checks(code).every((x) => x.pass),
      String(code) === String(correct),
    )
  }
})
test('scenario validation and local progress', () => {
  assert.deepEqual(decode(scenario(maya)), maya)
  for (const x of [
    '',
    scenario(maya) + '-1',
    scenario(maya).replace('5000', '1001'),
    scenario(maya).replace('MR1', 'MR2'),
  ])
    assert.equal(decode(x), null)
  assert.deepEqual(loadBook({ p: maya }), fresh())
  assert.deepEqual(badges(fresh(), replay(maya)[599]), [false, false, false, false, false])
})
