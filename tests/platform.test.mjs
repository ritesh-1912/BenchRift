import test from 'node:test'
import assert from 'node:assert/strict'
import { begin, valid } from '../src/career/model.ts'
import { start, validPlatform, draft, partner } from '../src/career/platform/state.ts'
import {
  checks,
  close,
  request,
  delivery,
  incident,
  signature,
  simulate,
  compatible,
} from '../src/career/platform/engine.ts'
const base = start().base
function protectedDesign() {
  const a = incident(2)
  a.d.queue = true
  a.d.tries = 1
  a.replayed = true
  a.api = true
  a.proof = [1, 2, 3]
  a.contracts = signature(a)
  return a
}
test('Public gateway enforces publication, identity, scopes, valid reservations and quota', () => {
  const a = draft(),
    w = a.partners[0]
  const post = (key = 'demo-0', body = '{"event":42,"seat":"H12"}', taken = false, load = 1) =>
    request(a, 0, 1, key, body, taken, load)[0]
  assert.equal(post(), 503)
  a.d.published = true
  assert.equal(post(), 401)
  w.key = true
  assert.equal(post('demo-1'), 401)
  assert.equal(post(), 403)
  w.access = 3
  assert.equal(post(undefined, '{}'), 400)
  assert.equal(post(), 201)
  assert.equal(post(undefined, undefined, true), 409)
  assert.equal(post(undefined, undefined, false, 50001), 429)
  assert.equal(request(a, 0, 3, 'demo-0', '', true)[0], 403)
  assert.equal(request(a, 0, 0, 'demo-0', '', true)[0], 200)
})
test('Full replay balances every request and reproduces the three cost scenarios', () => {
  for (const [capacity, cost, failed, p95, profit] of [
    [400, 144095, 23850000, 505, 113705],
    [500, 154095, 0, 177, 126705],
    [550, 159095, 0, 167, 121705],
  ]) {
    const a = protectedDesign()
    a.d.capacity = capacity
    const r = simulate(base, a, 4)
    assert.deepEqual(
      [r.peak, r.eligible, r.rejected, r.failed, r.p95, r.cost, r.profit],
      [500, 207975000, 0, failed, p95, cost, profit],
    )
    assert.equal(r.frames.length, 97)
    assert.equal(r.frames[36].pending, 100000)
    assert.equal(r.frames[60].pending, 0)
    assert.equal(
      checks(a, 4, r).every((x) => x[1]),
      capacity >= 500,
    )
  }
})
test('Quotas cannot inflate launch readiness and fair allocation respects finite capacity', () => {
  const a = protectedDesign()
  a.partners[2].plan = 0
  const r = simulate(base, a, 4)
  assert.equal(r.success, 100)
  assert.ok(r.coverage < 99)
  assert.ok(!checks(a, 4, r).every((x) => x[1]))
  a.partners.push(partner('CampusPass', 8))
  for (const capacity of [150, 300, 500, 650])
    for (const share of [true, false]) {
      Object.assign(a.d, { capacity, share })
      for (const f of simulate(base, a, 4).frames) {
        const ok = f.rows.reduce((v, x) => v + x.ok, f.home),
          blocked = f.rows.reduce((v, x) => v + x.blocked, 0)
        assert.ok(ok <= f.pool + 0.00001)
        assert.ok(Math.abs(f.demand - ok - blocked - f.errors) < 0.00001)
      }
    }
})
test('Webhook delivery shows retries, missing receipts, replay and ordering risks', () => {
  const a = draft()
  assert.equal(delivery(a).lost, 100000)
  a.d.queue = true
  a.replayed = true
  assert.deepEqual([delivery(a).at, delivery(a).duplicates, delivery(a).stale], [120, 1000, 500])
  a.replayed = false
  a.d.tries = 4
  assert.deepEqual(delivery(a).attempts, [0, 20, 60, 140])
  assert.equal(delivery(a, false).at, 0)
  assert.equal(delivery(a, false, true).timely, 0)
})
test('Changing the rollout or migration invalidates contract evidence', () => {
  const a = protectedDesign()
  a.d.adapter = false
  assert.equal(compatible(a, 1), false)
  assert.notEqual(a.contracts, signature(a))
  a.partners.forEach((x) => (x.v2 = true))
  assert.ok(a.partners.every((_, i) => compatible(a, i)))
  assert.ok(!checks(a, 4, simulate(base, a, 4)).every((x) => x[1]))
  a.contracts = signature(a)
  assert.ok(checks(a, 4, simulate(base, a, 4)).every((x) => x[1]))
})
test('Career progress is isolated from lab cases and validates backups across chapters', () => {
  const book = begin()
  assert.ok(valid(book))
  let p = start()
  assert.equal(close(p), p)
  p.live = protectedDesign()
  for (let i = 0; i < 5; i++) {
    const lab = { ...p, mode: 1 }
    assert.equal(close(lab), lab)
    p = close(p)
    assert.equal(p.history.length, i + 1)
    assert.ok(validPlatform(p))
  }
  book.branches[0].platform = p
  assert.ok(valid(JSON.parse(JSON.stringify(book))))
  for (const bad of [
    { seed: -1 },
    { mode: 4 },
    { history: [], promoted: true },
    { live: { ...p.live, partners: [] } },
  ])
    assert.ok(!validPlatform({ ...p, ...bad }))
})
test('Every mystery seed has a reproducible, measurable regression', () => {
  for (let i = 1; i <= 5; i++) {
    const r = simulate(base, incident(i), 4)
    assert.deepEqual(incident(i), incident(i + 5))
    assert.ok(r.failed || r.rejected || r.hooks.lost)
  }
})
