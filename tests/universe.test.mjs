import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  simulate,
  start,
  initial,
  recommended,
  valid,
  names,
  routes,
  clock,
} from '../src/universe/model.ts'
const original = simulate(start)
const lean = { ...recommended, units: [4, 2, 4, 5, 5, 6] }
const simulatePlan = (design, changes = {}) => simulate({ ...start, design, ...changes })
test('Nexa reference night matches the PRD', () => {
  assert.equal(clock(0), '18:00')
  assert.equal(clock(270), '22:30')
  assert.equal(original.frames.length, 271)
  assert.deepEqual(original.checks, [true, false, false, false, false])
  assert.deepEqual(
    [original.end.total, original.end.missed, original.end.lost, original.peak, original.credits],
    [40807782, 9037103, 229301640, 559376, 5640],
  )
})
test('Eleven conversion routes account for every incoming request across eight products', () => {
  assert.equal(names.length, 8)
  for (const f of original.frames) {
    const n = [...f.input]
    routes.forEach(([, b], i) => (n[b] += f.flow[i]))
    assert.deepEqual(f.demand, n)
  }
  assert.equal(original.frames[140].flow[4], 6730)
})
test('Clicks drive visits, orders and confirmation messages', () => {
  const rates = initial.rates.slice()
  rates[4] = 10
  const f = simulatePlan({ ...initial, rates }).frames[140]
  assert.equal(f.flow[4], 33650)
  assert.equal(f.flow[6] - original.frames[140].flow[6], 2692)
  assert.equal(f.flow[7], f.demand[2])
})
test('Replaying a fork changes only minutes at and after intervention', () => {
  const run = simulatePlan(recommended, { before: initial, at: 151 })
  assert.deepEqual(run.frames.slice(0, 151), original.frames.slice(0, 151))
  assert.equal(run.end.duplicates, 1)
  assert.equal(simulatePlan(recommended, { before: initial, at: 150 }).end.duplicates, 0)
  assert.ok(run.end.missed < original.end.missed)
})
test('One receipt retry needs one stable payment key', () => {
  const keyed = simulatePlan({ ...initial, key: true })
  assert.equal(original.end.duplicates, 1)
  assert.equal(keyed.end.duplicates, 0)
  assert.equal(keyed.end.missed, original.end.missed)
})
test('Order lane and extra payment worker keep rides alive through the outage', () => {
  const run = simulatePlan({ ...initial, units: [4, 2, 3, 5, 4, 6], reserve: true })
  assert.equal(original.frames[245].late[6], 19120)
  assert.equal(run.frames[245].late[6], 0)
  assert.equal(run.frames[254].stats[2].fault, false)
})
test('More expensive capacity buys headroom during a gateway fault', () => {
  for (const [design, price, missed] of [
    [lean, 7010, 9266040],
    [recommended, 8630, 8106572],
  ]) {
    const r = simulatePlan(design)
    assert.equal(r.credits, price)
    assert.ok(r.pass)
    assert.equal(r.ontime, 100)
    const fault = simulatePlan(design, { hidden: 5 })
    assert.equal(fault.end.missed, missed)
    assert.deepEqual(fault, simulatePlan(design, { faults: [5] }))
  }
})
test('Dropping a dependency or overprovisioning cannot bypass the mission', () => {
  const reduced = { ...lean, rates: lean.rates.map(() => 0) }
  assert.equal(simulatePlan(reduced).pass, false)
  assert.equal(simulatePlan(lean, { before: reduced, at: 135 }).pass, false)
  assert.equal(simulatePlan({ ...lean, units: Array(6).fill(12) }).pass, false)
})
test('Malformed local and shared replays fail validation', () => {
  assert.equal(valid(start), true)
  for (const changes of [
    { at: -1 },
    { hidden: 6 },
    { before: {} },
    { design: { ...lean, units: [1] } },
    { faults: [0, 10] },
    { design: { ...lean, retry: Infinity } },
  ])
    assert.ok(!valid({ ...start, ...changes }))
})
test('All combinations of practice faults respect capacity, retry caps and nonnegative queues', () => {
  for (let mask = 0; mask < 64; mask++) {
    const faults = initial.units.flatMap((_, i) => (mask & (1 << i) ? [i] : []))
    const run = simulatePlan(initial, { faults })
    for (const f of run.frames) {
      assert.ok(f.bad <= f.count && f.bad >= 0)
      assert.ok(f.retries <= 150000)
      for (const q of f.stats) {
        assert.ok(q.backlog >= 0 && q.backlog <= q.load)
        assert.ok(q.served.reduce((a, n) => a + n, 0) <= q.cap)
      }
    }
  }
})
