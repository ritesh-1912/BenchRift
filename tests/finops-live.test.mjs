import test from 'node:test'
import assert from 'node:assert/strict'
import { parse, simulate, initial } from '../src/liveops/finops/engine.ts'
import {
  annual,
  guards,
  balanced,
  opening,
  price,
  base,
  excess,
  sum,
  allocations,
  resources,
} from '../src/liveops/finops/cost.ts'
const run = (steps, t = 30, mode = 0) =>
  simulate(
    parse(JSON.stringify({ t, mode, actions: steps.map(([op, v = 0, t = 0]) => ({ op, v, t })) })),
  )
const draft = [['template'], ['test'], ['test', 1], ['apply']]
const full = [
  ['alert'],
  ...base.map((_, i) => ['trace', i]),
  ['inspect'],
  ['tag'],
  ...draft,
  ['xray', 3, 30],
  ['defend', 2, 30],
  ['policy', 0, 30],
  ['year', 0, 30],
]
test('six increases and 248 resources reconcile to both run rates', () => {
  assert.equal(sum(base), 200000)
  assert.equal(sum(excess), 4600000)
  assert.equal(simulate(initial).live.total, 4800000)
  assert.equal(simulate(initial).unowned, 42)
  for (const p of [opening, balanced]) {
    const { parts, total } = price(p)
    const costs = allocations(parts)
    assert.equal(costs.length, 248)
    assert.equal(sum(costs), total)
    parts.forEach((n, i) => assert.equal(sum(costs.filter((_, j) => resources[j].group === i)), n))
  }
})
test('tested rollout changes rates in waves and cannot erase accrued charges', () => {
  assert.equal(run([['template'], ['apply']]).live.total, 4800000)
  const bill = run(draft, 30, 2)
  assert.deepEqual(
    bill.changes.map((x) => x.total),
    [4800000, 4346976, 2534880, 269760],
  )
  assert.equal(run(draft, 14).live.total, 4346976)
  assert.equal(run(draft, 28).live.total, 2534880)
  assert.equal(bill.billed, 4800000)
  assert.equal(run(draft, 150, 2).billed, 269760)
  assert.equal(bill.spent, 320000 + (10 * (4800000 + 4346976 + 2534880)) / 2592000)
})
test('all eight goals require live evidence, testing and a passing year', () => {
  for (let mode = 0; mode < 3; mode++) assert.equal(run(full, 30, mode).score, 1000)
  assert.equal(run(full, 29).forecast, null)
  for (const key of ['alert', 'inspect', 'tag', 'test', 'xray', 'defend', 'policy', 'year'])
    assert.ok(run(full.filter(([op]) => op !== key)).score < 1000)
  assert.ok(run([...full, ['budget', 0, 30]]).score < 1000)
})
test('permanent destructive actions survive a later cheap rollout until rewind', () => {
  for (const v of [21, 34, 43, 113]) {
    const first = [
      ['edit', v],
      ['test'],
      ['apply'],
      ['template', 0, 31],
      ['test', 0, 31],
      ['apply', 0, 31],
    ]
    assert.equal(run(first, 62).damage, true)
    assert.equal(run(first, 29).damage, false)
  }
})
test('unsafe sizes, spot-only workers and missing standby cannot pass', () => {
  for (const [i, v] of [
    [5, 0],
    [7, 0],
    [10, 2],
    [12, 3],
    [9, 2],
  ]) {
    const p = [...balanced]
    p[i] = v
    assert.equal(price(p, 2, true).safe, false)
  }
  assert.equal(price(balanced).total, 269760)
  assert.equal(price(balanced).headroom, 50)
})
test('annual replay uses calendar lengths, controls and interruption risk', () => {
  const y = annual(balanced, guards, 300000, [60, 85, 100])
  assert.equal(sum(y.rows.map((x) => x.days)), 365)
  assert.equal(y.total, 3511540)
  assert.equal(y.rows[11].spend, 421752)
  assert.equal(y.violations, 1)
  assert.ok(y.pass)
  assert.equal(
    annual(
      balanced,
      guards.map(() => 1),
      300000,
      [60, 85, 100],
    ).pass,
    false,
  )
  const noControls = annual(
    balanced,
    guards.map(() => 0),
    300000,
    [60, 85, 100],
  )
  assert.equal(noControls.rows[1].spend, 297776)
  assert.equal(noControls.violations, 11)
  assert.deepEqual(run([['threshold', 95]]).thresholds, [60, 85, 100])
})
test('malformed and oversized replay files cannot become active', () => {
  for (const steps of [
    [['assign', 992]],
    [['edit', 129]],
    [['rule', 10]],
    [['trace', 6]],
    [
      ['edit', 0, 20],
      ['test', 0, 10],
    ],
    [['bogus']],
    Array(601).fill(['tag']),
  ])
    assert.throws(() => run(steps))
})
