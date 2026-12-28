import test from 'node:test'
import assert from 'node:assert/strict'
import { simulateCharges } from '../src/studio/charge.ts'
import { disruptions, paymentPlan, strategies, validPayment } from '../src/studio/chargePlan.ts'
import { parseProject, part, wire } from '../src/studio/graph.ts'

const action = (kind, at, order = 0) => ({ kind, at, order })
function run(lesson = 0, preset = 0, policy = {}, overrides = {}, focus = 0) {
  const m = paymentPlan(lesson, preset)
  return simulateCharges({ ...m, p: { ...m.p, ...policy }, ...overrides }, focus)
}
const choose = (index, actions, options = {}) =>
  run(0, 0, { method: strategies[index], ...options }, { actions })
test('a lost provider reply causes two debits with a single recorded receipt', () => {
  const r = run()
  assert.deepEqual(
    r.attempts.map((a) => [a.id, a.at, a.key, a.server]),
    [
      [1, 0, 'PAY-1042', 0],
      [2, 700, 'PAY-1042', 1],
    ],
  )
  assert.deepEqual(
    r.trace.filter((e) => e.delta).map((e) => [e.at, e.delta]),
    [
      [250, 2499],
      [950, 2499],
    ],
  )
  assert.equal(r.stats.receipts, 1)
  assert.equal(r.stats.charged, 4998)
  assert.equal(r.stats.extra, 2499)
  assert.equal(r.stats.p95, 1000)
  const first = r.frames.find((f) => f.at === 500)
  assert.equal(first.values.charges, 1)
  assert.equal(first.values.receipts, 0)
})
test('interrupted request and interrupted reply look similar at checkout but differ at the provider', () => {
  const lost = choose(0, [action('Drop request', 0)])
  assert.equal(lost.stats.charges, 1)
  assert.equal(lost.stats.requests, 2)
  assert.equal(lost.stats.completed, 1)
  for (const m of [[action('Drop request', 0)], [action('Drop response', 300)]]) {
    const r = choose(5, m)
    assert.equal(r.stats.charges, 1)
    assert.equal(r.stats.receipts, 1)
  }
})
test('provider keys work only when the same intended payment keeps its identity', () => {
  const options = [action('Drop response', 300)]
  assert.equal(choose(5, options).stats.reused, 1)
  assert.equal(choose(5, options, { fresh: true }).stats.duplicates, 1)
  assert.equal(choose(1, options).stats.duplicates, 1)
  assert.equal(choose(6, [action('Change amount', 400)]).stats.conflicts, 1)
})
test('simultaneous arrivals distinguish all seven protection strategies', () => {
  const rs = strategies.map((method) => run(1, 0, { method }).stats)
  assert.deepEqual(
    rs.map((s) => s.calls),
    [2, 1, 2, 1, 1, 2, 1],
  )
  assert.deepEqual(
    rs.map((s) => s.duplicates),
    [1, 0, 1, 0, 0, 0, 0],
  )
  assert.equal(run(1, 1, { servers: 1 }).stats.charges, 1)
  assert.equal(run(1, 0, { method: 'Shared cache', wait: false }).stats.duplicates, 1)
})
test('unknown states require recovery even when a database prevents a repeated claim', () => {
  const db = run(2, 0, { method: 'Database uniqueness' })
  assert.equal(db.stats.missing, 1)
  assert.equal(db.stats.unresolved, 1)
  const safe = run(2, 2)
  assert.equal(safe.stats.p95, 600)
  assert.equal(safe.stats.recovered, 1)
  assert.deepEqual(
    safe.trace.filter((e) => e.step === 'Registry').map((e) => e.text),
    ['Processing', 'Unknown', 'Completed'],
  )
})
test('an expired key allows a late replay while a second purchase retains its own key', () => {
  assert.equal(run(3).stats.duplicates, 1)
  assert.equal(run(3, 0, { ttl: 60 }).stats.duplicates, 0)
  const r = run(3, 2)
  assert.equal(r.stats.completed, 2)
  assert.equal(r.stats.charged, 4998)
  assert.equal(run(3, 2, {}, {}, 1).attempts[0].key, 'PAY-1043')
})
test('restarting, evicting or expiring a temporary registry loses duplicate protection', () => {
  const repeat = action('Replay request', 500)
  for (const [method, kind] of [
    [2, 'Restart API'],
    [3, 'Cache outage'],
    [3, 'Expire key'],
    [5, 'Expire key'],
  ]) {
    const actions = [action(kind, 400), repeat]
    assert.equal(choose(method, actions, { servers: 1 }).stats.duplicates, 1)
    assert.equal(choose(6, actions).stats.duplicates, 0)
  }
  const evicted = run(3, 0, { ttl: 90, capacity: 1 })
  assert.ok(evicted.trace.some((e) => e.text === 'Evicted'))
  assert.equal(evicted.stats.duplicates, 1)
})
test('repeated deliveries bypass a unique application row but a protected worker skips them', () => {
  const opts = [action('Duplicate message', 200)]
  assert.equal(choose(4, opts).stats.charges, 2)
  const guarded = choose(6, opts)
  assert.equal(guarded.stats.deliveries, 2)
  assert.equal(guarded.stats.blocked, 1)
  assert.equal(guarded.stats.executions, 1)
  assert.equal(guarded.stats.charges, 1)
})
test('repeated webhooks can duplicate receipts without a second debit', () => {
  const webhook = [action('Duplicate webhook', 600)]
  const r = choose(0, webhook)
  assert.equal(r.stats.receipts, 2)
  assert.equal(r.stats.charges, 1)
  assert.equal(r.stats.won, false)
  assert.equal(choose(6, webhook).stats.receipts, 1)
})
test('delayed records can race with retries, and workers can crash during a delayed write', () => {
  const delayed = [action('Delay database write', 200)]
  assert.equal(choose(0, delayed).stats.duplicates, 1)
  const safe = choose(6, [...delayed, action('Crash worker', 600)])
  assert.equal(safe.stats.recovered, 1)
  assert.equal(safe.stats.charges, 1)
})
test('fork protection preserves every event through the chosen instant', () => {
  const a = run()
  for (const t of [0, 250, 500, 700, 900, 950, 1000]) {
    const fork = run(0, 0, {}, { guard: t })
    assert.deepEqual(
      fork.trace.filter((e) => e.at <= t),
      a.trace.filter((e) => e.at <= t),
    )
    assert.equal(fork.stats.duplicates, t >= 950 ? 1 : 0)
  }
})
test('reconciliation and repeated refunds preserve the original excess debit', () => {
  const r = choose(0, [
    action('Drop response', 300),
    action('Reconcile', 1100),
    action('Refund extras', 1200),
    action('Refund extras', 1300),
  ])
  assert.equal(r.stats.refunded, 2499)
  assert.equal(r.stats.duplicates, 1)
  assert.equal(r.stats.extra, 0)
  assert.equal(r.stats.unresolved, 0)
  assert.equal(r.stats.won, false)
  assert.deepEqual(
    r.trace.filter((e) => e.delta).map((e) => e.delta),
    [2499, 2499, -2499],
  )
})
test('a thousand simultaneous retries reuse one protected operation', () => {
  const r = choose(6, [{ ...action('Retry', 10), count: 1000 }])
  assert.equal(r.stats.requests, 1001)
  assert.equal(r.stats.calls, 1)
  assert.equal(r.stats.receipts, 1)
})
test('all five guided challenges fail on A and pass with end-to-end protection', () => {
  for (let i = 0; i < 5; i++) {
    const original = run(i).stats
    const safe = run(i, 2).stats
    assert.equal(original.won, false)
    assert.equal(safe.won, true)
    if (i === 4) {
      assert.deepEqual(
        [original.requests, original.duplicates, original.extra],
        [13237, 4007, 10013493],
      )
      assert.deepEqual(
        [
          safe.requests,
          safe.deliveries,
          safe.executions,
          safe.calls,
          safe.receipts,
          safe.charged,
          safe.recovered,
          safe.p95,
        ],
        [12415, 10770, 10000, 10000, 10000, 24990000, 1071, 600],
      )
      assert.deepEqual(run(i, 2, {}, {}, 9999).stats, safe)
    }
  }
})
test('Studio and free play use their own load and remain unscored', () => {
  const custom = { name: 'API', counts: Array(10).fill(10) }
  const r = run(0, 2, {}, { custom, actions: [] }, 1999)
  assert.equal(r.stats.count, 2000)
  assert.equal(r.start, 19900)
  assert.equal(r.stats.won, false)
  assert.equal(run(0, 2, {}, { free: true }).stats.won, false)
})
test('reject invalid inputs and ensure Studio policy import is scoped to servers and workers', () => {
  for (const m of [
    { guard: 5 },
    { actions: [action('Pay', 0, 3)] },
    { actions: [{ ...action('Retry', 0), count: 999999 }] },
    { custom: { counts: Array(10).fill(51) } },
  ])
    assert.throws(() => run(0, 0, {}, m))
  const a = part('client', 0, 0),
    b = part('api', 200, 0),
    d = part('reply', 400, 0)
  b.payment = paymentPlan(0, 2).p
  const g = { name: 'Payments', parts: [a, b, d], wires: [wire(a, b), wire(b, d)] }
  const parse = () =>
    parseProject(
      JSON.stringify({
        name: 'Event',
        version: 1,
        load: { pattern: 'steady', count: 100 },
        graphs: [g],
      }),
    )
  assert.ok(parse())
  a.payment = b.payment
  assert.throws(parse)
  delete a.payment
  b.payment.ttl = -1
  assert.equal(validPayment(b.payment), false)
  assert.throws(parse)
})

test('protected orders never take a second debit across fault boundaries', () => {
  for (const lesson of [0, 1, 2, 3]) {
    const plan = paymentPlan(lesson, 2)
    for (const kind of disruptions)
      for (const at of [0, 100, 150, 200, 250, 270, 300, 500, 600, 700, 1000, 1500]) {
        const { stats } = simulateCharges({
          ...plan,
          free: true,
          actions: [...plan.actions, action(kind, at)],
        })
        assert.equal(stats.duplicates, 0, 'Lesson ' + lesson + ' · ' + kind + ' at ' + at + ' ms')
        assert.equal(stats.receipts, stats.completed)
        assert.equal(stats.charged, stats.charges * 2499)
        assert.ok(stats.charges <= stats.count)
      }
  }
})
