import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh } from '../src/career/model.ts'
import {
  init,
  defaults,
  validProgress,
  stats,
  goals,
  gate,
  campaign,
  mission,
  mutation,
  readSQL,
  orderSQL,
  pool,
} from '../src/career/first/model.ts'

const s = fresh()
test('Practice is independent and a promotion inherits the Garage plan', () => {
  const state = { ...s, servers: 4, search: 2, done: [0, 1], plan: 1 }
  assert.deepEqual(init(state, true).d, defaults)
  const p = init(state)
  assert.ok(p.d.indexed && p.d.cache && p.d.monitor && p.d.dedup)
  assert.equal(p.d.servers, 4)
  assert.ok(validProgress(p))
  for (const bad of [
    { traffic: 183 },
    { duration: -5 },
    { limit: Infinity },
    { monitor: 2 },
    { method: 3 },
  ])
    assert.equal(validProgress({ ...p, d: { ...p.d, ...bad } }), false)
})
test('Each arriving request ends up in exactly one bucket', () => {
  for (const duration of [50, 150, 500])
    for (const leak of [true, false])
      for (const traffic of [20, 180, 600]) {
        const q = pool({ ...defaults, duration, leak, traffic })
        q.frames.forEach(({ completed, waiting, used, lost, rejected }, i) => {
          assert.equal(completed + waiting + used - lost + rejected, ((i + 1) * traffic) / 20)
          assert.ok(lost <= used && used <= q.slots)
        })
      }
  assert.equal(pool(defaults).end.lost, 24)
})
test('Catalog changes reveal offset drift and mobile transfer time', () => {
  assert.match(mutation(1, 20), /duplicate.*skipped #21/)
  assert.doesNotMatch(mutation(2, 20), /duplicate|skipped/)
  assert.ok(stats({ ...defaults, network: 0 }, s, true).p95 > stats(defaults, s, true).p95)
})
test('SQL Studio limits local practice to simple bounded reads', () => {
  for (const q of [
    orderSQL,
    'SELECT * FROM venues LIMIT 5',
    'select price from events order by price desc limit 100',
  ])
    assert.equal(readSQL(q + ';'), q)
  for (const q of [
    'drop table events',
    'select * from events limit 1; select * from events limit 1',
    'select * from events limit 101',
    'select * from events',
    'select * from secret limit 1',
    "select * from read_csv('url') limit 1",
    'select * from events -- limit 1',
  ])
    assert.throws(() => readSQL(q))
})
test('Recover missed signups, verify work, protect rollout and finish under budget', () => {
  let p = init(s, true)
  const report = () => stats(p.d, s, true)
  function advance(i, patch) {
    p = { ...p, d: { ...p.d, ...patch } }
    assert.equal(gate(p, report()), '')
    let waves = 0
    while (mission(p) === i) {
      assert.ok(++waves <= 5)
      const prev = p.runs.at(-1)
      p = campaign(p, report())
      const row = p.runs.at(-1)
      assert.ok(row.joined > 0)
      assert.equal(row.active, (prev?.active ?? 100) + row.joined - row.churn)
      assert.ok(validProgress(p))
    }
    assert.equal(p.runs.at(-1).users, goals[i])
  }
  assert.equal(campaign(p, report()), p)
  advance(0, { monitor: true, inspect: true, endpoint: 0 })
  assert.ok(p.runs[0].abandoned > 0 && p.runs[0].churn > 0)
  assert.ok(gate(p, report()))
  p.evidence = {
    query: orderSQL,
    rows: 10000,
    scan: 1,
    index: 2,
    mode: 'Independent',
    engine: 'fixture',
    plan: 'fixture',
  }
  advance(1, { indexed: true })
  advance(2, { method: 2, checked: true })
  assert.ok(gate(p, report()))
  advance(3, { duration: 50, leak: false })
  p.d = { ...p.d, cache: true, percent: 5 }
  assert.equal(report().risk, 10)
  p.d.percent = 100
  assert.match(gate(p, report()), /price/)
  advance(4, { guard: 1, dedup: true })
  assert.equal(report().cost, 660)
  assert.equal(report().p95, 90)
  assert.equal(campaign(p, report()), p)
})
