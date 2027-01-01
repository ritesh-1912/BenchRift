import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  lab,
  snapshot,
  defaults,
  reference,
  hold,
  sale,
  topology,
  failure,
} from '../src/forge/pool/model.ts'
import { fresh, restore, cases, diagnosed, mitigated, command } from '../src/forge/pool/case.ts'
test('Pool snapshot separates request arrival, provider failure and missing return', () => {
  const r = lab(defaults),
    s = (t) => snapshot(defaults, r, t)
  const { job } = s(39200).slots[26]
  assert.equal(job.id, 3328)
  assert.equal(job.end, 38795)
  assert.equal(s(job.start).slots[26].state, 1)
  assert.equal(s(job.sqlEnd).slots[26].state, 4)
  assert.equal(s(job.end).slots[26].state, 3)
  assert.equal(s(60000).slots[26].job.id, job.id)
  assert.equal(s(39200).leaks, 32)
  assert.equal(s(39200).waiting, 299)
})
test('Visible arrivals equal admissions plus timeouts and waiters even during scrubbing', () => {
  for (const p of [
    defaults,
    reference,
    { ...defaults, rate: 410, pool: 1 },
    { ...reference, rate: 500, pool: 100 },
  ]) {
    const r = lab(p)
    for (let ms = 0; ms <= 60000; ms += 137) {
      const f = snapshot(p, r, ms)
      assert.equal(f.started + f.waiting + f.lost, Math.ceil(((ms + 1) * p.rate) / 1000))
      assert.ok(f.waiting >= 0)
      for (const x of f.slots) if (x.job) assert.ok(x.job.start <= ms)
    }
  }
})
test('Short loans and connection reuse increase capacity', () => {
  assert.equal(hold(defaults), 3000)
  assert.equal(hold(reference), 35)
  const p = { ...reference, pool: 5, rate: 300 }
  assert.ok(lab(p).completed > lab({ ...p, strategy: 0 }).completed)
  assert.equal(lab({ ...p, strategy: 1 }).lanes.length, 1)
})
test('Cleanup distinguishes rollback, discard and a return with an open transaction', () => {
  assert.ok(failure({ ...defaults, fault: 2, fix: 1 }).dirty)
  assert.ok(failure({ ...defaults, fault: 2, fix: 2 }).discard)
  assert.equal(failure({ ...reference, fault: 3 }).inside, false)
  for (const fault of [1, 2, 3, 4]) {
    const p = { ...defaults, fault, fix: 2 }
    const r = lab(p)
    assert.equal(snapshot(p, r, 60000).leaks, 0)
    assert.ok(r.lanes.flat().every((x) => !x.dirty && isFinite(x.free)))
  }
})
test('Scaling honors admin reserves with or without proxy', () => {
  assert.equal(topology(defaults, 10).denied, 310)
  assert.equal(topology(reference, 10).waiting, 170)
  assert.equal(topology(reference, 10).denied, 0)
  assert.equal(topology(reference, 10).slots, 190)
})
test('Every sale original is accounted for during overload, timeout, retry and drain', () => {
  for (const v of [0, 1, 2])
    for (const p of [
      defaults,
      reference,
      { ...defaults, pressure: true },
      { ...reference, servers: 1, pool: 1, queue: 100 },
    ]) {
      const s = sale(p, v)
      assert.equal(s.arrivals, 1000000)
      assert.equal(s.frames.length, 330)
      for (const f of s.frames) {
        assert.equal(f.waiting + f.lost + f.done, f.arrivals)
        assert.equal(f.queued + f.upstream, f.waiting)
        assert.ok(f.queued <= p.queue && f.slots <= 200 - p.reserve)
        if (!p.pressure) assert.equal(f.upstream, 0)
      }
    }
})
test('Standard rescue separates fixing a leak from sufficient throughput', () => {
  const orig = sale(defaults),
    patch = sale({ ...defaults, fix: 2, key: true }),
    s = sale(reference)
  assert.deepEqual([orig.done, orig.p95, orig.leaks, orig.score], [7984, 2950, 17, 0])
  assert.deepEqual([patch.done, patch.p95, patch.leaks, patch.score], [8272, 2950, 0, 0])
  assert.deepEqual([s.done, s.cost, s.safe, s.score], [1000000, 450, true, 550])
  assert.equal(s.frames[210].servers, 9)
  assert.deepEqual(s, sale(reference))
})
test('Throughput alone cannot win with unsafe transactions, duplicate charges or overspending', () => {
  for (const p of [{ atomic: false }, { key: false }, { fix: 1 }, { servers: 20 }]) {
    const result = sale({ ...reference, ...p })
    assert.equal(result.done, 1000000)
    assert.equal(result.score, 0)
  }
})
test('Hidden peak defeats the standard design until service time improves', () => {
  assert.equal(sale(reference, 2).done, 984481)
  assert.ok(sale({ ...reference, sql: 25 }, 2).safe)
})
test('Each mystery needs the matching diagnosis and mitigation, and on call requires two updates', () => {
  for (const incident of cases.keys()) {
    const b = { ...fresh(), incident, attempts: [(incident + 1) % 7] }
    assert.ok(!diagnosed(b))
    b.attempts.push(incident)
    assert.ok(!mitigated(b))
    b.actions.push(incident)
    assert.ok(mitigated(b))
    assert.ok(!command({ ...b, updates: [1, 2] }))
    assert.ok(command({ ...b, updates: [0, 2] }))
  }
})
test('Invalid persisted policies and scenario indices are rejected', () => {
  const b = { ...fresh(), step: 4, branches: [reference] }
  assert.deepEqual(restore(b), b)
  for (const x of [
    { p: { ...defaults, rate: 1e9 } },
    { branches: [{}] },
    { incident: 7 },
    { variant: 3 },
    { seen: [-1] },
  ])
    assert.deepEqual(restore({ ...b, ...x }), fresh())
})
