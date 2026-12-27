import test from 'node:test'
import assert from 'node:assert/strict'
import {
  scenarios,
  unsafe,
  protectedPlan,
  preset,
  simulateSaga,
  snapshot,
  price,
  diff,
  passed,
  totals,
} from '../src/studio/saga.ts'
import { createProject } from '../src/studio/templates.ts'
import { parseProject } from '../src/studio/graph.ts'
const play = (level, actions = [], p = preset(level).policy) =>
  simulateSaga({ ...preset(level), policy: p }, actions)
const action = (at, type) => ({ type, at, id: 1042 })
const fault = (step, fault, at = 0) => ({ ...action(at, 'inject'), step, fault })
test('Phantom receipt disagrees with the ledger until service restart and recovery', () => {
  const a = play('phantom')
  const b = play('phantom', [action(900, 'scan'), action(900, 'restart'), action(900, 'fix')])
  assert.equal(snapshot(a, 900)[0].receipt, 'Refunded')
  assert.equal(a.metrics.owed, price)
  assert.equal(a.metrics.mismatch, 1)
  assert.deepEqual(snapshot(a, 899), snapshot(b, 899))
  assert.equal(diff(a, b), 900)
  assert.equal(b.metrics.refunded, price)
  assert.ok(passed(b))
  assert.equal(play('phantom', [action(900, 'fix')]).metrics.open, 1)
})
test('A lost reply causes overpayment unless the result is checked or reused', () => {
  const a = play('double')
  assert.equal(a.metrics.excess, price)
  assert.equal(a.metrics.refunded, 2 * price)
  const b = play('double', [{ at: 900, type: 'policy', policy: { ...unsafe, safe: true } }])
  assert.equal(b.metrics.prevented, 1)
  assert.ok(passed(b))
  assert.ok(passed(play('double', [action(900, 'scan'), action(900, 'fix')])))
  assert.equal(play('double', [action(a.end, 'fix')]).events.at(-1).state.status, 'Review')
})
test('Coordinator recovers saved progress, choreography has no coordinator dependency', () => {
  const a = play('forgotten')
  assert.equal(a.metrics.open, 1)
  assert.equal(
    play('forgotten', [{ at: 400, type: 'policy', policy: protectedPlan }]).metrics.open,
    1,
  )
  const b = play('forgotten', [], protectedPlan)
  assert.ok(b.events.some((e) => e.title === 'Checkpoint loaded'))
  assert.equal(b.metrics.charged, price)
  const c = play('forgotten', [], { ...unsafe, mode: 'Choreography' })
  assert.ok(passed(c))
  assert.ok(c.events.some((e) => e.title === 'Event published'))
  assert.ok(!c.events.some((e) => e.title === 'Coordinator crashed'))
})
test('Compensation order and disabled services affect recovery', () => {
  const a = play('broken')
  assert.equal(a.metrics.stock, 1)
  assert.equal(a.metrics.owed, price)
  const b = play('broken', [], { ...protectedPlan, refundFirst: true })
  const titles = b.events.map((e) => e.title)
  assert.ok(titles.indexOf('Refund posted') < titles.indexOf('Stock released'))
  assert.ok(passed(b))
  assert.equal(play('broken', [], { ...protectedPlan, release: false }).metrics.stock, 1)
  assert.equal(play('broken', [], { ...protectedPlan, shipping: false }).metrics.fulfilled, 1)
  assert.equal(play('phantom', [], { ...protectedPlan, stockFirst: true }).metrics.charged, 0)
})
test('Injected faults, review and late replies never create stale completions', () => {
  const p = { ...protectedPlan, verify: false, delay: 1200 }
  const a = play('forgotten', [fault('Payment', 'delay')], { ...p, mode: 'Choreography' })
  assert.ok(a.events.some((e) => e.title === 'Late reply'))
  assert.equal(a.metrics.charged, price)
  assert.equal(play('phantom', [fault('Payment', 'fail')]).metrics.charged, 0)
  assert.equal(play('double', [fault('Payment', 'duplicate')]).metrics.duplicates, 1)
  assert.ok(passed(play('phantom', [fault('Payment', 'drop')], protectedPlan)))
  assert.equal(play('double', [action(920, 'review')]).metrics.excess, 0)
  assert.equal(play('double', [action(920, 'review')]).metrics.open, 1)
})
test('Both coordination models solve all challenges and conserve final ledger balances', () => {
  for (const level of Object.keys(scenarios)) {
    for (const mode of ['Orchestration', 'Choreography']) {
      const r = play(level, [], { ...protectedPlan, mode })
      assert.ok(passed(r), level + ' ' + mode)
      const m = totals(snapshot(r, r.end))
      assert.equal(m.open, 0)
      assert.equal(m.charged - m.refunded, m.fulfilled * price)
      assert.equal(m.orders, level === 'friday' ? 500 : 1)
    }
  }
})
test('Seeded surge repeats exactly and changing the seed changes the incident mix', () => {
  const a = play('friday')
  assert.deepEqual(a.metrics, play('friday').metrics)
  assert.notDeepEqual(a.metrics, simulateSaga({ ...preset('friday'), seed: 73 }).metrics)
  assert.deepEqual([a.metrics.open, a.metrics.duplicates, a.metrics.mismatch], [208, 72, 43])
  const b = play('friday', [], protectedPlan)
  assert.deepEqual([b.metrics.fulfilled, b.metrics.cancelled, b.metrics.last], [344, 156, 42420])
  assert.ok(play('friday', [], { ...protectedPlan, outbox: false }).metrics.open > 0)
})
test('Studio preserves the workflow and rejects invalid imports', () => {
  const p = createProject('sale'),
    node = p.graphs[0].parts.find((n) => n.kind === 'api')
  node.saga = structuredClone(preset('broken'))
  assert.deepEqual(parseProject(JSON.stringify(p)), p)
  node.saga.policy.limit = 55
  assert.throws(() => parseProject(JSON.stringify(p)))
  assert.throws(() => simulateSaga({ ...preset('phantom'), scenario: 'constructor' }))
})
test('A late change cannot use one refund key to settle two payment records', () => {
  const r = play('double', [
    fault('Payment', 'duplicate'),
    { at: 400, type: 'policy', policy: protectedPlan },
  ])
  assert.equal(r.metrics.duplicates, 1)
  assert.equal(r.metrics.refunded, price)
  assert.equal(r.events.at(-1).state.status, 'Review')
  assert.ok(r.metrics.last < 2000)
  assert.ok(!passed(r))
})
test('Interventions are bounded and cannot change past events', () => {
  assert.throws(() => play('double', [action(300, 'scan'), action(200, 'restart')]))
  assert.throws(() => play('double', [fault('Payment', 'bad')]))
  assert.throws(() => play('double', Array(101).fill(action(0, 'scan'))))
  const a = play('broken'),
    b = play('broken', [action(1000, 'retry')])
  assert.deepEqual(
    a.events.filter((e) => e.at < 1000),
    b.events.filter((e) => e.at < 1000),
  )
  assert.ok(passed(b))
})
