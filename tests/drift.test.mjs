import test from 'node:test'
import assert from 'node:assert/strict'
import { detect } from '../src/domains/catalog.ts'
import {
  plan,
  official as b,
  starter,
  simulate,
  cost,
  optimize,
  price,
  invalid,
  parse,
  valid,
  workloads,
  incidents,
} from '../src/domains/ride/model.ts'
import { assign, matrix, pool, rank } from '../src/domains/ride/dispatch.ts'
import { step, pin, fresh } from '../src/domains/ride/trip.ts'
import { create, gate, proofKey, recent, save, erase } from '../src/domains/ride/projects.ts'
import { clear } from '../src/domains/food/roads.ts'
const d = plan(b, 2),
  r = simulate(b, d)
test('Drift brief recognizes drivers and distinguishes meals and ambiguous prompts', () => {
  assert.equal(detect('ride-hailing for 10k drivers').id, 'ride')
  assert.equal(detect('Food delivery for 10k drivers').id, 'food')
  assert.equal(detect('Food delivery or ride hailing'), undefined)
  assert.deepEqual(parse('100,000 rides, 15k drivers, 5000 credits').found, b)
  assert.ok(parse('1000 rides, 2k rides').issue)
  assert.ok(invalid({ ...b, drivers: 0 }))
  assert.ok(!valid({ ...d, cap: 1.19 }))
  assert.ok(!valid({ ...d, policy: 'unsafe' }))
})
test('Exact matching minimizes total pickup time and keeps assignments exclusive', () => {
  assert.deepEqual(assign(matrix, false), { sum: 14, ids: [0, 1] })
  assert.deepEqual(assign(matrix, true), { sum: 6, ids: [1, 0] })
  const result = assign(
    [
      [1, 2, 8],
      [2, 9, 3],
      [5, 6, 1],
    ],
    true,
  )
  assert.equal(result.sum, 5)
  assert.equal(new Set(result.ids).size, 3)
  const near = rank(0, starter, clear)[0],
    fast = rank(0, plan(b, 1), clear)[0]
  assert.ok(near.km < fast.km && near.leg.time > fast.leg.time)
})
test('Pickup precedence, passenger delay, detour and savings constrain the pool', () => {
  const trips = pool({ ...d, seats: 3 })
  assert.equal(trips.length, 90)
  for (const { order, reason, delay, saved } of trips) {
    for (const i of [1, 2, 3]) assert.ok(order.indexOf(i) < order.indexOf(-i))
    if (reason === 'Eligible') assert.ok(Math.max(...delay) <= 8 + 1e-6 && saved >= 15)
  }
  assert.equal(trips.filter((x) => x.reason === 'Eligible').length, 9)
  assert.equal(pool(d)[0].km, 4.95)
  assert.equal(
    pool({ ...d, saving: 80 }).some((x) => x.reason === 'Eligible'),
    false,
  )
})
test('Five pricing rules respect caps, cooldowns and the incentive offset', () => {
  assert.equal(price(plan(b, 0), 20, 1, 0), 1)
  assert.equal(price(starter, 20, 1, 0), 4)
  assert.equal(price({ ...d, policy: 'Capped' }, 20, 1, 0), 1.5)
  assert.equal(price(d, 20, 1.24, 1), 1.24)
  assert.equal(price(d, 20, 1, 3), 1.16)
  assert.equal(price({ ...d, policy: 'Incentive-first' }, 20, 1, 0), 1.3)
})
test('All plans reconcile requests and return the fleet across loads and combined incidents', () => {
  for (const x of [starter, ...[0, 1, 2].map((i) => plan(b, i))])
    for (const load of workloads) {
      const result = simulate(b, x, load, load === 'Overtime' ? incidents : [])
      assert.equal(
        result.end.completed + result.end.cancel,
        b.rides * (load === 'Double demand' ? 2 : 1),
      )
      assert.equal(result.end.active, 0)
      assert.equal(result.end.available, result.end.drivers)
      assert.equal(result.end.transit, 0)
      assert.equal(
        result.byZone.reduce((n, z) => n + z.completed, 0),
        result.end.completed,
      )
      for (const f of result.frames) {
        assert.equal(f.requested, f.active + f.completed + f.cancel)
        assert.ok(f.available + f.transit <= f.drivers && f.active >= 0)
        assert.ok(f.parts.every((p) => p.available >= 0 && p.priced <= p.cancel))
        assert.ok(Number.isFinite(f.profit))
      }
    }
})
test('Scheduled shift counts every lost passenger and verifies all nine targets', () => {
  for (const [i, [credits, served, pass]] of [
    [1825, 71299, 1],
    [4260, 94934, 2],
    [3890, 97709, 5],
  ].entries()) {
    const a = simulate(b, plan(b, i))
    assert.deepEqual([a.end.credits, a.end.completed, a.pass], [credits, served, pass])
  }
  assert.deepEqual(r.targets, Array(9).fill(true))
  assert.equal(r.end.priced, 1052)
  assert.ok(r.worst >= 90 && r.worst < 91)
  assert.ok(r.frames[45].parts[0].expected > r.frames[45].parts[0].count)
  const late = simulate(b, d, 'Overtime')
  assert.ok(late.frames[60].parts[0].count < r.frames[60].parts[0].count)
  assert.equal(r.frames[45].parts[0].expected, late.frames[45].parts[0].expected)
  assert.ok(simulate(b, { ...d, reserve: 40 }).worst < 85)
})
test('Protection and infrastructure matter even with the same fleet', () => {
  const danger = simulate(b, { ...d, lock: false, safe: false })
  assert.ok(danger.end.charges && danger.end.duplicates)
  assert.equal(simulate(b, { ...d, backup: false }, 'Surge hour', ['Writer down']).end.completed, 0)
  assert.equal(simulate(b, d, 'Surge hour', ['Writer down']).end.completed, r.end.completed)
  assert.ok(
    simulate(b, d, 'Surge hour', ['Gateway outage', 'GPS lag']).end.completed < r.end.completed,
  )
})
test('Worker search saves 980 credits and discloses 319 extra losses', () => {
  const test = optimize(b, d),
    result = simulate(b, test)
  assert.equal(cost(d) - cost(test), 980)
  assert.equal(result.end.cancel - r.end.cancel, 319)
  assert.equal(result.end.staleMinutes, 25)
  assert.equal(result.pass, 5)
  assert.equal(optimize({ ...b, budget: 100 }, d), undefined)
})
test('Predictions, prior missions and current coverage evidence gate the defense', () => {
  const p = create(b, d)
  assert.match(gate(p, r), /Predict/)
  p.picks.fill(1)
  assert.match(gate(p, r), /batch match/)
  p.mission = 4
  assert.match(gate(p, r), /earlier/)
  p.records.fill(d)
  p.proofs.fill({ key: 'outdated' })
  assert.match(gate(p, r), /coverage/)
  p.proofs[2] = { key: proofKey(p) }
  assert.equal(gate(p, r), '')
})
test('Malformed saves are isolated and deletion removes only the selected project', () => {
  const a = create(b, d),
    z = create(b, { ...d, cap: 700 })
  const store = {}
  globalThis.localStorage = {
    setItem: (k, v) => {
      store[k] = v
      globalThis.localStorage[k] = v
    },
    getItem: (k) => store[k],
    removeItem: (k) => delete globalThis.localStorage[k],
  }
  try {
    assert.ok(save(a) && save(z))
    assert.deepEqual(
      recent().map((x) => x.id),
      [a.id],
    )
    erase(a.id)
    assert.equal(recent().length, 0)
  } finally {
    delete globalThis.localStorage
  }
})
function journey(policy = d) {
  let o = fresh()
  return (cmd, value) => (o = step(o, cmd, policy, r.frames[165], clear, value))
}
test('Expired offers move to the next car. Cancellation releases the hold without a payment', () => {
  const send = journey()
  const a = send('Book ride')
  send('Wait 5 s')
  send('Wait 5 s')
  assert.equal(send('Wait 5 s').car, a.car + 1)
  assert.equal(send('Cancel ride').charges, null)
  assert.equal(send('Accept offer').phase, 'Cancelled')
})
test('PIN, GPS and NovaCart recover a lost reply with a single protected payment', () => {
  for (const safe of [true, false]) {
    const send = journey({ ...d, safe })
    const o = send('Book ride')
    send('Accept offer')
    send('Toggle network')
    const offline = send('Advance', 'stop')
    assert.ok(offline.last < offline.time)
    send('Toggle network')
    assert.equal(send('Start trip', '0000').phase, 'Pickup')
    assert.equal(send('Start trip', pin(o.id)).phase, 'Riding')
    send('Advance', 'stop')
    send('End trip')
    assert.equal(send('Pay fare').phase, 'Uncertain')
    assert.equal(send('Retry payment').charges.charges, safe ? 1 : 2)
    assert.equal(send('Retry payment').log.filter((e) => e.i === 13).length, 1)
    assert.equal(send('Rate', '5').phase, 'Complete')
  }
})

test('District rounding cannot allocate more bookings than the city can accept', () => {
  const x = { ...d, policy: 'Fixed', api: 1, bonus: 150, preference: 0, commission: 5 }
  const { frames } = simulate({ ...b, drivers: 50000 }, x)
  assert.equal(frames[0].n, 378)
  assert.equal(frames[0].capacity, 240)
  for (const f of frames) assert.ok(f.parts.reduce((n, p) => n + p.assigned, 0) <= f.capacity)
})
