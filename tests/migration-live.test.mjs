import test from 'node:test'
import assert from 'node:assert/strict'
import { simulate } from '../src/liveops/migration/engine.ts'
import { parse, plan, defaults, throughput } from '../src/liveops/migration/model.ts'

function run(t, steps, mode = 0) {
  const actions = steps.map(([op, v = 0, t = 0]) => ({ op, v, t }))
  return simulate(parse(JSON.stringify({ mode, t, actions })))
}
const start = [
  ['inspect', 3],
  ['restart', 3],
  ['setting', 3],
]
const repairs = Array.from({ length: 8 }, (_, i) => ['repair', i, 60])
const verified = [...start, ...repairs, ['audit', 0, 60]]
const ready = [
  ...verified,
  ['schema', 1, 60],
  ['schema', 2, 60],
  ['legacy', 0, 60],
  ['shadow', 2, 60],
]
const shift = (t) => Array.from({ length: 6 }, () => ['advance', 0, t])
const route = [...ready, ...shift(65), ['checkpoint', 0, 65], ['reverse', 1, 65]]
const transfer = (t) => [
  ['fence', 0, t],
  ['promote', 0, t],
]
const cut = [...route, ...transfer(65), ['reverse', 0, 65]]
const recover = (t) => [
  ['verify', 0, t],
  ['fence', 0, t],
  ['rollback', 0, t],
  ['patch', 0, t],
]
const restored = [...cut, ['reverse', 1, 75], ...recover(85)]
test('snapshot finishes before the live stream catches up', () => {
  assert.equal(run(3, start).missing, 0)
  assert.equal(run(30, start).gap, 54000)
  assert.equal(run(48, start).gap, 0)
  assert.equal(run(60, start.slice(0, 2)).gap, 144000)
  assert.equal(run(60, start, 2).failed.has(6), true)
})
test('plan separates downtime, partial writes and CDC', () => {
  assert.equal(throughput(defaults), 3000)
  assert.ok(plan(defaults, 0, 0).downtime > 0)
  assert.ok(plan(defaults, 1, 0).partial > 0)
  assert.equal(plan(defaults, 2, 0).downtime, 0)
})
test('equal counts alone cannot authorize cutover', () => {
  const s = run(60, [...start, ['audit', 0, 60], ...transfer(60)])
  assert.equal(s.checks.has(1), false)
  assert.equal(s.writer, false)
  assert.equal(run(60, verified).checks.size, 6)
})
test('each migration prerequisite matters', () => {
  for (const op of ['schema', 'legacy', 'shadow', 'checkpoint', 'reverse', 'advance', 'fence']) {
    assert.equal(
      run(
        65,
        [...route, ...transfer(65)].filter(([x]) => x !== op),
      ).writer,
      false,
      op,
    )
  }
  assert.equal(run(65, route).canPromote, true)
  assert.equal(run(65, [...route, ['schema', 3, 65]]).schema, 2)
})
test('a fence queues arrivals and releases them once on transfer or timeout', () => {
  const held = [...route, ['fence', 0, 65]]
  assert.equal(run(67, held).buffer, 6000)
  const s = run(67, [...held, ['promote', 0, 67]])
  assert.equal(s.acceptedAfter, 6000)
  assert.equal(s.lost, 0)
  assert.equal(s.buffer, 0)
  const expired = run(70, [...held, ['promote', 0, 70]])
  assert.equal(expired.writer, false)
  assert.equal(expired.lost, 0)
  assert.equal(expired.fenced, -1)
})
test('rollback refuses to abandon destination writes even with the original backup', () => {
  const s = run(75, [...cut, ...recover(75)])
  assert.equal(s.latency, 820)
  assert.equal(s.gap, 30000)
  assert.equal(s.writer, true)
  assert.equal(s.rolled, false)
  assert.equal(s.lost, 0)
})
test('reverse catch-up permits recovery and a fresh cutover with all ten drills', () => {
  const final = [...restored, ...shift(90), ...transfer(90), ['rehearse', 10, 90]]
  const s = run(90, final)
  assert.equal(s.rto, 10)
  assert.equal(s.score, 1000)
  assert.equal(s.tests[9].peak, 24000)
  assert.equal(s.position, 414000)
  assert.equal(s.applied, s.position)
  assert.equal(s.lost, 0)
  assert.deepEqual(run(90, final), s)
  assert.equal(run(80, final).gap, 15000)
})
test('late recovery misses the time objective even when no data is lost', () => {
  const s = run(140, [...cut, ['reverse', 1, 75], ...recover(140)])
  assert.equal(s.rto, 65)
  assert.equal(s.goals[6], false)
  assert.equal(s.lost, 0)
})
test('unsafe event handling invalidates previous evidence', () => {
  for (const [guard, fault, id] of [
    [1, 3, 1],
    [0, 4, 4],
    [2, 5, 3],
  ]) {
    const s = run(66, [...route, ['guard', guard, 65], ['fault', fault, 65]])
    assert.equal(s.fixed[id], false)
    assert.equal(s.traffic, 0)
    assert.equal(s.clean, false)
  }
  assert.equal(run(66, [...route, ['fault', 1, 65]]).traffic, 0)
})
test('customer policy can wait or fall back during lag', () => {
  assert.match(run(0, [['read', 0]]).customer, /stale/)
  assert.match(run(0, [['read', 12]]).customer, /Waiting/)
  assert.match(run(0, [['read', 18]]).customer, /Source · latest/)
})
test('reject invalid actions, options and out-of-order histories', () => {
  for (const steps of [
    [['constructor']],
    [['setting', 9]],
    [['repair', 8]],
    [
      ['audit', 0, 9],
      ['inspect', 3, 8],
    ],
  ])
    assert.throws(() => run(10, steps))
})
test('partial repairs expose a count mismatch and the second orphaned payment', () => {
  const base = [...start, ['repair', 1, 60], ['repair', 5, 60], ['audit', 0, 60]]
  const both = run(60, base)
  assert.ok(both.checks.has(0))
  assert.ok(!both.checks.has(4))
  const one = run(60, [...base, ['repair', 0, 60], ['audit', 0, 60]])
  assert.ok(!one.checks.has(0))
  assert.ok(one.checks.has(4))
})
