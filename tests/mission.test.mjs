import test from 'node:test'
import assert from 'node:assert/strict'
import { start, defaults, fresh, validMission } from '../src/career/mission/state.ts'
import {
  simulate,
  schedule,
  mystery,
  stamp,
  revise,
  race,
  close,
  answers,
} from '../src/career/mission/engine.ts'
const m = start(),
  good = {
    ...defaults,
    breaker: true,
    backoff: true,
    jitter: true,
    pressure: true,
    degrade: true,
    retries: 1,
    reserve: 20,
    lock: 3,
    expiry: true,
    keys: true,
    outbox: true,
    sync: true,
    fence: true,
    reconcile: true,
    capacity: 350,
    region: 3,
    freeze: true,
    rollback: true,
  }
const run = (d) => simulate(m.origin, schedule(4), fresh(d).edits)

test('Breaking Point reference replay accounts for requests, promotion backlog and costs', () => {
  const a = run(defaults),
    b = run({ ...good, capacity: 250 }),
    c = run(good)
  assert.equal(a.total, 101400000)
  assert.equal(a.budget, 101400)
  assert.equal(a.failed, 75328500)
  assert.equal(a.rto, 120)
  assert.deepEqual([a.duplicates, a.missing, a.unmatched], [5905, 440, 30])
  assert.deepEqual([b.failed, b.cost, c.failed, c.cost], [45960, 72395, 0, 78595])
  assert.equal(Math.max(...c.frames.map((x) => x.buffered)), 7500000)
  assert.deepEqual(
    [c.buffered, c.rto, c.lag, c.split, c.healthyP95, c.satisfaction],
    [0, 30, 0, 0, 213, 97],
  )
})
test('Rewinding replaces later changes without erasing earlier losses', () => {
  const a = fresh().edits
  const b = revise(revise(a, 75, good), 50, good)
  assert.deepEqual(
    b.map((x) => x.at),
    [0, 50],
  )
  const late = simulate(m.origin, schedule(4), b)
  assert.deepEqual(late.frames.slice(0, 50), run(defaults).frames.slice(0, 50))
  assert.ok(late.failed > late.budget && late.duplicates > 0)
  assert.equal(a.length, 1)
})
test('Only overlapping unguarded buyers can both confirm H12', () => {
  for (const order of ['AABB', 'ABAB', 'ABBA', 'BAAB', 'BABA', 'BBAA']) {
    assert.equal(race(order, 0).conflict, order[0] !== order[1])
    for (let k = 1; k <= 4; k++)
      assert.equal(race(order, k).log.filter((x) => x.includes('Confirmed')).length, 1)
  }
})
test('Five incident gates require matching evidence and retain independent records', () => {
  let h = start()
  for (const [i, t] of [18, 24, 36, 48, 66].entries()) {
    const live = {
      ...fresh(good),
      answer: answers[i],
      evidence: ['Log ' + stamp(t) + ' · sample', 'Trace ' + stamp(t) + ' · sample'],
      sql: { ms: 1, avg: 180.9, tail: 8310, query: 'fixture', engine: 'fixture' },
      team: [0, 1, 2],
      severity: 1,
      update: 'We will update customers in ten minutes.',
    }
    const ready = { ...h, live }
    for (const change of [
      { answer: -1 },
      { evidence: live.evidence.slice(1) },
      { evidence: [live.evidence[0], 'Trace ' + stamp(t + 1) + ' · mismatch'] },
      [
        { sql: undefined },
        { edits: fresh({ ...good, jitter: false }).edits },
        { edits: fresh({ ...good, lock: 0 }).edits },
        { edits: fresh({ ...good, fence: false }).edits },
        { team: [1, 1, 2] },
      ][i],
    ]) {
      const attempt = { ...h, live: { ...live, ...change } }
      assert.equal(close(attempt), attempt)
    }
    h = close(ready)
    assert.equal(h.stage, i + 1)
    assert.ok(validMission(JSON.parse(JSON.stringify(h))))
  }
  assert.equal(h.promoted, false)
  assert.equal(h.records.length, 5)
  assert.equal(close(h), h)
})
test('Seeds cover all twelve fault types and have stable replay times', () => {
  assert.deepEqual(mystery(' nx-843921 '), mystery(m.seed))
  const events = Array.from({ length: 200 }, (_, i) => mystery('NX-' + i))
  assert.equal(new Set(events.map((x) => x.id)).size, 12)
  for (const event of events) {
    const r = simulate(m.origin, [event], fresh().edits)
    assert.ok(r.failed >= 0 && r.availability >= 0 && r.availability <= 100)
  }
})
test('Invalid saves reject impossible progress, policies and timelines', () => {
  for (const bad of [
    { promoted: true },
    { stage: 2 },
    { custom: [{ id: 12 }] },
    { live: { ...fresh(), seat: 'AAAA' } },
    { live: fresh({ ...good, region: 5 }) },
    { live: { ...fresh(), edits: [...fresh().edits, ...fresh().edits] } },
  ])
    assert.equal(validMission({ ...m, ...bad }), false)
})
