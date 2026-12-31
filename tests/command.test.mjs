import test from 'node:test'
import assert from 'node:assert/strict'
import { begin, valid } from '../src/career/model.ts'
import { model, validCommand, validScenario } from '../src/career/command/state.ts'
import { change, days, optimize, integrity } from '../src/career/command/engine.ts'
import { start, plan, standard } from '../src/career/command/state.ts'
import {
  reference,
  simulate,
  scenario,
  launch,
  checks,
  forecast,
  trace,
  rank,
} from '../src/career/command/engine.ts'
const origin = {
  quick: true,
  cost: 1102695,
  debt: 9,
  pools: 12,
  desk: Array(7).fill('Example'),
  fleets: [1, 4, 10, 11, 11, 11, 12],
  sources: Array(7).fill(false),
  partners: Array(8).fill('Company'),
  allowance: 160,
}
const run = (d) => simulate(origin, plan(d))
test('ordinary demand and festival demand use different capacity targets', () => {
  assert.equal(forecast(model).servers, 239)
  assert.equal(forecast(model).daily, 3600000000)
  assert.equal(days(reference, 4), 302)
  const r = run(reference)
  assert.equal(r.frames.length, 241)
  assert.deepEqual(
    [r.total, r.blocked, r.failed, r.p95, r.p99, r.rto, r.cost, r.satisfaction],
    [5913540000, 280090000, 0, 150, 263, 30, 1611624, 98],
  )
  assert.ok(trace(r).every(Boolean))
})
test('same cost, same success rate, different waiting time', () => {
  const a = run({ ...reference, shards: 16, replicas: 3 }),
    b = run(reference)
  assert.equal(a.cost, b.cost)
  assert.equal(a.success, b.success)
  assert.deepEqual([a.maxPending, a.peakWait, a.waiting, b.maxPending], [259290000, 36, 0, 0])
  assert.equal(rank(a, standard, 0), -1)
})
test('rewinding replaces later changes but cannot erase earlier double bookings', () => {
  const unsafe = { ...reference, guard: false }
  const p = change(plan(unsafe), 239, reference)
  const r = simulate(origin, p)
  assert.ok(r.duplicates > 0)
  assert.ok(!integrity(r))
  assert.ok(trace(run(unsafe)).includes(false))
  assert.deepEqual(change(p, 0, reference), plan(reference))
})
test('Maya returns a reproducible design and rejects unsafe or unaffordable results', () => {
  const d = optimize(origin, standard, 0)
  assert.deepEqual(d, optimize(origin, standard, 0))
  assert.ok(rank(run(d), standard, 0) > 0)
  assert.equal(rank(run(d), { ...standard, budget: 1 }, 0), -1)
  assert.equal(rank(run({ ...d, guard: false }), standard, 0), -1)
})
test('five releases require evidence, survive a career backup and lock the finale', () => {
  let a = {
    ...start(origin),
    live: plan(reference),
    estimate: '239',
    step: 10,
    proof: { ms: [1, 2, 3], rows: 101, total: 302000, engine: 'test' },
    rollbackTest: true,
  }
  for (let i = 0; i < 5; i++) {
    assert.equal(scenario(a).customers, 60 + i * 10)
    const incomplete = {
      ...a,
      ...[
        { estimate: '' },
        { proof: undefined },
        { live: plan({ ...reference, backup: false }) },
        { rollbackTest: false },
        { step: 9 },
      ][i],
    }
    assert.equal(launch(incomplete), incomplete)
    const r = simulate(origin, a.live, scenario(a), i)
    assert.deepEqual(
      checks(a, r).filter((x) => !x[1]),
      [],
    )
    a = launch(a)
    assert.equal(a.history.length, i + 1)
  }
  assert.equal(launch(a), a)
  const b = begin()
  assert.ok(valid(b))
  b.branches[0].command = a
  assert.ok(valid(JSON.parse(JSON.stringify(b))))
  assert.ok(!validCommand({ ...a, mode: 1 }))
  assert.ok(validCommand({ ...a, mode: 1, promoted: true }))
  assert.ok(!validCommand({ ...a, live: [...a.live, ...a.live] }))
  assert.ok(!validScenario({ ...standard, customers: Infinity }))
})
