import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  fresh,
  defaults,
  rule,
  assess,
  simulate,
  percentile,
  valid,
  backtest,
  cost,
} from '../src/liveops/black/model.ts'
const policy = {
  ...defaults(),
  metrics: true,
  filter: false,
  errors: 100,
  slow: 50,
  capacity: 500,
  probe: 10,
}
const ledger = { ...rule(), signal: 1, threshold: 0 }
const plan = (mode = 0) => ({
  ...fresh(),
  mode,
  events: [
    ...[0, 1, 2, 3, 4].map((proof) => ({ name: 'Finding', proof })),
    { name: 'Install alert', rule: ledger, proof: 5 },
    { name: 'Diagnosis', diagnosis: 0 },
    { name: 'Restore deadline' },
    { name: 'Settle once' },
    { name: 'Verify ledger' },
    { name: 'Apply policy', policy },
  ].map((e) => ({ ...e, t: 60 })),
})
test('Black Box presents a stale green snapshot while real payments fail', () => {
  const f = simulate(fresh())[60]
  assert.deepEqual(
    [f.paid, f.gap, f.age, f.reported, f.delivered, f.sampled],
    [18270, 2127, 420, 100, 0, 0],
  )
  assert.equal(percentile(f, 99), 2840)
  assert.ok(f.rate < 84 && f.mean < 600)
})
test('A repair preserves the current payment batch, a repeat settlement conserves every charge', () => {
  const p = plan()
  p.events.push({ name: 'Settle once', t: 90 })
  const frames = simulate(p)
  assert.deepEqual(
    [frames[60].missing, frames[60].restored, frames[60].refunded],
    [2127, 1702, 425],
  )
  assert.equal(frames[61].bad, 0)
  for (const f of frames) assert.equal(f.gap + f.restored + f.refunded, f.missing)
  assert.equal(frames[90].refunded, 425)
  assert.equal(assess(p, 90).verified, false)
})
test('Only a timely independent alert detects the untreated incident', () => {
  const frames = simulate(fresh())
  assert.deepEqual(backtest(frames, ledger), { first: 29, pages: 1, noise: 0, pass: true })
  for (const r of [
    rule(),
    { ...rule(), seconds: 25 },
    { ...ledger, team: 'Support' },
    { ...ledger, seconds: 40 },
    { ...ledger, signal: 3 },
  ])
    assert.equal(backtest(frames, r).pass, false)
})
test('Completion needs verified recovery and the full 20-second observation period', () => {
  for (const m of [0, 1, 2]) {
    const p = plan(m)
    assert.ok(valid(p))
    assert.equal(assess(p, 59).count, 0)
    assert.equal(assess(p, 88).done, false)
    assert.ok(assess(p, 89).done)
    for (const e of p.events)
      assert.equal(assess({ ...p, events: p.events.filter((x) => x !== e) }, 100).done, false)
  }
  assert.equal(assess(plan(), 100).score, 979)
})
test('Label explosion overwhelms the collector and exceeds budget', () => {
  assert.equal(cost(policy).total, 214)
  const p = plan()
  p.events.push({ t: 70, name: 'Apply policy', policy: { ...policy, labels: 2 } })
  const f = simulate(p)[100]
  assert.ok(f.delivery < 50 && f.age > 15)
  assert.equal(assess(p, 100).done, false)
})
test('Rewinding hides later findings and malformed timelines are rejected', () => {
  const p = plan()
  assert.equal(assess(p, 59).unlocked, false)
  assert.equal(assess(p, 60).unlocked, true)
  for (const seed of [0, 1.2, 1000000]) assert.equal(valid({ ...p, seed }), false)
  assert.equal(valid({ ...p, events: [...p.events, { t: 35, name: 'bad' }] }), false)
})
