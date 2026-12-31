import test from 'node:test'
import assert from 'node:assert/strict'
import { begin, valid } from '../src/career/model.ts'
import {
  start,
  simulate,
  checks,
  merge,
  rollout,
  codeCheck,
  solutions,
  schedule,
  impact,
  limits,
  validHQ,
} from '../src/career/growth/model.ts'
function fixture(service = false) {
  const h = start(),
    p = (h.work = {
      ...h.work,
      d: { ...h.work.d },
      team: [0, 1, 2, 3, 4],
      sql: {
        engine: 'fixture',
        rows: 10000,
        found: 20,
        ms: 12,
        ids: [1, 1000],
        mismatches: 0,
        sql: solutions[2],
      },
    })
  Object.assign(p.d, {
    boundary: true,
    formula: true,
    contract: true,
    extract: service ? 8 : 0,
    storage: service ? 2 : 1,
    owners: [0, 1, 2, 3],
    capacity: 11,
    workers: 12,
    replica: true,
    shards: 4,
    tests: true,
    fee: true,
    phase: 5,
    percent: 100,
    async: true,
    breaker: true,
    compatible: true,
  })
  p.day = schedule(p, h.source)[4].end
  return h
}
test('Both reference designs can ship all five milestones within the deadline', () => {
  for (const service of [false, true]) {
    let h = fixture(service)
    const r = simulate(h.work, h.source)
    assert.deepEqual(
      [h.work.day, r.cost, r.debt, r.p95, r.score],
      service ? [32, 19835, 12, 163, 96] : [27, 17695, 9, 149, 96],
    )
    assert.equal(r.requests, 10680000)
    assert.equal(r.frames[9].load, 50000)
    assert.equal(r.failed + r.backlog, 0)
    for (let i = 1; i <= 5; i++) {
      assert.equal(merge(h), h)
      h = merge({ ...h, pr: 2 })
      assert.equal(h.history.length, i)
      assert.ok(validHQ(h))
    }
    assert.equal(h.tab, 9)
  }
})
test('No silent re-approval for a failing launch', () => {
  const h = fixture()
  h.history = Array(4).fill(h.work)
  h.pr = 2
  for (const patch of [
    { async: false },
    { contract: false },
    { compatible: false },
    { breaker: false },
    { capacity: 2 },
    { shards: 1 },
    { workers: 3 },
    { owners: [0, 1, 2, 2] },
    { phase: 3, incident: true },
    { storage: 0 },
    { tests: false },
    { formula: false },
  ]) {
    const v = { ...h, work: { ...h.work, d: { ...h.work.d, ...patch } } }
    assert.ok(checks(v).some((x) => !x[1]))
    assert.equal(merge(v), v)
  }
})
test('Staff share a schedule and parallel work cannot outrun dependencies', () => {
  const h = fixture()
  const parallel = schedule(h.work, h.source)
  assert.equal(parallel[2].begin, parallel[3].begin)
  assert.equal(parallel[4].begin, Math.max(parallel[2].end, parallel[3].end))
  assert.ok(schedule({ ...h.work, team: [0, 0, 0, 0, 0] }, h.source)[4].end > h.work.day)
  assert.equal(schedule({ ...h.work, team: [0, -1, 2, 3, 4] }, h.source)[4].end, Infinity)
  assert.ok(impact(start().work.d, 4).length > impact(h.work.d, 4).length)
})
test('Every release policy halts incorrect fees and recovers after rollback', () => {
  for (let deploy = 0; deploy < 5; deploy++) {
    const d = { ...start().work.d, deploy }
    for (let i = 0; i < 10 && !d.paused; i++) Object.assign(d, rollout(d))
    assert.equal(d.incident, true)
    assert.deepEqual(rollout(d), {})
    Object.assign(d, { percent: 0, paused: false, incident: false, fee: true })
    for (let i = 0; i < 10; i++) Object.assign(d, rollout(d))
    assert.equal(d.phase, 5)
    assert.equal(d.percent, 100)
  }
})
test('Budget and isolation require different design choices', () => {
  for (let i = 0; i < 3; i++) {
    const h = fixture(i === 2)
    h.history = Array(4).fill(h.work)
    h.work.scenario = i
    if (i === 1) Object.assign(h.work.d, { capacity: 10, deploy: 0, workers: 11 })
    assert.ok(simulate(h.work, h.source).cost <= limits[i])
    assert.ok(checks(h).every((x) => x[1]))
  }
})
test('Constrained exercises accept only the reviewed query and examples', () => {
  for (const [i, code] of solutions.entries()) {
    assert.ok(codeCheck(i, code))
    assert.ok(!codeCheck(i, code + '; DROP TABLE payments'))
  }
})
test('Career backups retain inherited risks and reject invalid plans', () => {
  const b = begin()
  assert.ok(valid(b))
  const h = start({
    origin: { plan: 'Pilot' },
    records: [
      null,
      null,
      null,
      null,
      {
        retained: 86754,
        spend: 4300,
        debt: ['Manual capacity'],
        edits: [{ d: { servers: 8, workers: 10 } }],
      },
    ],
  })
  b.branches[0].growth = h
  assert.ok(valid(JSON.parse(JSON.stringify(b))))
  assert.equal(h.work.d.capacity, 8)
  assert.equal(h.source.active, 86754)
  h.work.d.storage = 9
  assert.equal(valid(b), false)
})
