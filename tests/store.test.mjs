import test from 'node:test'
import assert from 'node:assert/strict'
import { detect } from '../src/domains/catalog.ts'
import {
  official as b,
  plans,
  assess,
  parse,
  invalid,
  valid,
  starter,
  generate,
  cost,
  price,
  verify,
  score,
  battle,
  faults,
  replay,
} from '../src/domains/store/model.ts'
import { buy, action, create, gate } from '../src/domains/store/projects.ts'
const designs = [0, 1, 2].map((i) => generate(b, i))
const [budget, fast, safe] = designs
const end = (d, i = 4) => replay(b, d, i)[180]
test('E-commerce routes a specific brief. Million, k and second units become editable rates', () => {
  const text =
    'An online store for 5 million visitors, 500k concurrent users, 150k browsing requests/s, 20k checkout requests/s, 10,000 units, 1500 credits, page under 200 ms and checkout below 2 seconds.'
  assert.equal(detect(text).id, 'store')
  assert.deepEqual(parse(text), { found: b, issue: '' })
  assert.equal(detect('ticket booking and an online store'), undefined)
  assert.ok(parse('200 credits or 300 credits').issue)
  for (const patch of [
    { budget: NaN },
    { units: 1e9 },
    { visitors: 10 },
    { reads: -1 },
    { concurrent: 1e8 },
  ])
    assert.ok(invalid({ ...b, ...patch }))
  assert.ok(!valid({ ...starter, lanes: 0 }))
})
test('The calculator rejects invalid or failing model suggestions without applying them', () => {
  const options = plans(b)
  assert.deepEqual(
    options.map((v) => [v.credits, v.pass]),
    [
      [783, 2],
      [861, 3],
      [1114, 5],
    ],
  )
  assert.match(assess(options, 'BUDGET'), /rejected .*Resilient/)
  assert.match(assess(options, 'arbitrary text'), /No recognized plan.*Resilient/)
  assert.match(assess(options, 'RESILIENT'), /verified .*5\/5/)
  assert.match(assess(plans({ ...b, budget: 100 }), 'Budget'), /No generated plan/)
})
test('The midnight peak sends 3k reads to the catalog after CDN and cache', () => {
  const frames = replay(b, safe)
  assert.equal(frames[30].reads, 150000)
  assert.equal(frames[30].origin, 60000)
  assert.equal(frames[30].misses, 3000)
  assert.equal(frames[45].cold, true)
  assert.equal(frames[65].cold, false)
  assert.equal(frames[45].rejected, 0)
  assert.ok(replay(b, { ...safe, shield: false })[45].rejected > 0)
  assert.equal(verify({ ...b, page: 88 }, safe)[0].ok, false)
})
test('Protection checks distinguish oversell, reservation and payment outcomes', () => {
  assert.ok(end({ ...safe, atomic: false }).extra > 0)
  assert.ok(end({ ...safe, reserve: false }).refunds > 0)
  assert.ok(end({ ...safe, key: false }).duplicate > 0)
  assert.ok(end({ ...safe, recover: false }).unknown > 0)
  assert.ok(end({ ...safe, breaker: false }).peakPay > 2000)
  assert.equal(end({ ...safe, standby: false }).orders, 9000)
  assert.ok(!verify({ ...b, pay: 980 }, safe)[4].ok)
})
test('The storefront freezes payment policy at checkout and prevents double refunds', () => {
  const d = { ...budget, breaker: true }
  const r = replay(b, d, 2)[63]
  const uncertain = buy(1, 'Graphite', r, d)
  assert.equal(uncertain.state, 'Uncertain')
  const duplicate = action(uncertain, 'Retry payment')
  assert.equal(duplicate.charges, 2)
  const refund = action(duplicate, 'Request refund')
  assert.equal(refund.refunds, 2)
  assert.equal(action(refund, 'Request refund'), refund)
  assert.equal(uncertain.charges, 1)
  assert.equal(action(uncertain, 'Reconcile').charges, 1)
  const keyed = buy(2, 'Cobalt', r, { ...d, key: true })
  assert.equal(action(keyed, 'Retry payment').charges, 1)
  assert.equal(action(keyed, 'Cancel order').held, false)
  assert.equal(buy(3, 'Cobalt', replay(b, safe)[150], safe).charges, 0)
  assert.equal(buy(4, 'Graphite', replay(b, fast)[92], fast).charges, 0)
})
test('Outbox, retry and dead-letter redrive preserve jobs while slow workers leave a backlog', () => {
  const frames = replay(b, safe)
  assert.equal(frames[105].held, 66)
  assert.equal(frames[124].backlog, 1333)
  assert.equal(frames[180].backlog, 0)
  assert.equal(end(fast).lost, 266)
  assert.equal(end({ ...fast, dlq: true }).lost, 0)
  assert.ok(end({ ...safe, workers: 1 }).backlog > 0)
  assert.ok(end({ ...fast, retry: 0 }).lost > end(fast).lost)
  assert.ok(end({ ...fast, retry: 2 }).lost < end(fast).lost)
})
test('Every tick conserves stock, revenue, eligible outcomes and delivery work', () => {
  for (const d of [
    starter,
    ...designs,
    { ...safe, buffer: 8, workers: 1 },
    { ...fast, backpressure: true, buffer: 5 },
  ]) {
    for (let mission = 0; mission < 5; mission++)
      for (const growth of [50, 100, 200])
        for (const fault of faults) {
          const frames = replay(b, d, mission, growth, fault)
          assert.equal(frames.length, 181)
          for (const r of frames) {
            assert.equal(r.orders + r.remaining, b.units)
            assert.equal(r.missed + r.orders, r.eligible)
            assert.ok(r.eligible <= b.units && r.orders <= r.attempts && r.missed >= 0)
            assert.equal(r.net, r.gross - price * r.refunds)
            assert.equal(r.orders + r.extra, r.done + r.backlog + r.lost)
            assert.equal(r.backlog, r.held + r.parked + r.pending)
            assert.ok(r.pending >= 0 && r.pending <= d.buffer)
            assert.ok(r.net <= price * b.units)
          }
        }
  }
})
test('Battle uses matching conditions, rejects an impossible budget and rewards a cheaper qualifying plan', () => {
  const result = battle(b, designs)
  assert.equal(result.winner, 2)
  assert.deepEqual(
    result.rows.map((v) => v.r.orders),
    [7019, 7184, 10000],
  )
  assert.equal(result.rows[2].r.net, 299990000)
  assert.equal(result.rows[2].points, 100)
  assert.equal(battle({ ...b, budget: 600 }, designs).winner, -1)
  assert.equal(battle(b, designs, 200).winner, -1)
  const cheaper = { ...safe, dlq: false }
  assert.ok(cost(cheaper) < cost(safe))
  assert.equal(battle(b, [safe, cheaper, fast]).winner, 1)
  assert.equal(score(b, end(safe)), 100)
})
test('A guided win requires all records, protected SQL evidence and the current design', () => {
  const p = create(b, safe)
  p.mission = 4
  assert.match(gate(p), /prediction/)
  p.picks.fill(1)
  assert.match(gate(p), /SQL/)
  p.proof = { atomic: true, remaining: 0, steps: [], version: 'fixture' }
  assert.match(gate(p), /earlier/)
  p.records.fill(safe)
  assert.equal(gate(p), '')
  p.design = { ...safe, standby: false }
  assert.match(gate(p), /failover/)
})
