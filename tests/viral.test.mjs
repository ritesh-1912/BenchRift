import test from 'node:test'
import assert from 'node:assert/strict'
import {
  start,
  revise,
  simulate,
  checks,
  advance,
  owner,
  cacheTrace,
  safeSQL,
  query,
  validViral,
} from '../src/career/viral/model.ts'
import { valid, begin } from '../src/career/model.ts'
const v = start()
const good = {
  ...v.origin.initial,
  servers: 5,
  size: 2,
  cache: 80,
  invalidate: true,
  shield: true,
  health: true,
  route: 4,
  asyncMask: 15,
  workers: 9,
  dedup: true,
  retry: true,
  outbox: true,
  timeout: true,
}
const proof = { query, top: Array.from({ length: 10 }, (_, i) => i), ms: 12, engine: 'fixture' }
const run = (patch = {}, stage = 4) =>
  simulate(stage, [{ at: 0, d: { ...good, ...patch } }], v.origin)
test('Festival reference designs reproduce the PRD', () => {
  for (const [d, numbers] of [
    [v.origin.initial, [10425, 660, 0, 36, 7290, 1362750]],
    [{ timeout: false, dedup: false }, [946, 4045, 59, 486, 41520, 0]],
    [{}, [131, 4145, 97, 0, 41520, 0]],
  ]) {
    const r = run(d)
    assert.equal(r.last.total, 1660800)
    assert.deepEqual(
      [r.ms, r.cost, r.score, r.last.duplicates, r.last.orders, r.last.failed],
      numbers,
    )
  }
  assert.equal(run().last.sent, 166080)
})
test('Timeline repair preserves preceding failures and drops future changes', () => {
  const base = simulate(4, v.edits, v.origin)
  const checkpoint = revise(v.edits, 38, good)
  const branch = revise(checkpoint, 16, good)
  const r = simulate(4, branch, v.origin)
  assert.deepEqual(
    branch.map((e) => e.at),
    [0, 16],
  )
  assert.deepEqual(r.frames.slice(0, 16), base.frames.slice(0, 16))
  assert.ok(r.last.failed > 0 && r.last.failed < base.last.failed)
  assert.equal(r.last.total, base.last.total)
  assert.deepEqual(simulate(4, v.edits, v.origin), base)
  assert.equal(run().last.failed, 0)
})
test('The queue conserves jobs across outages, retries, pauses, and lost confirmation messages', () => {
  for (const outbox of [true, false])
    for (const retry of [true, false])
      for (const paused of [true, false])
        for (const workers of [0, 3, 9]) {
          const r = run({ outbox, retry, paused, workers })
          for (const f of r.frames) assert.equal(f.sent + f.dead + f.pending + f.lost, f.created)
          assert.equal(r.last.lost === 0, outbox && retry)
        }
  assert.ok(run().frames[34].dead > 0)
  assert.equal(run().last.dead, 0)
})
test('Routing preserves demand and never sends traffic to excluded nodes', () => {
  for (let route = 0; route < 5; route++)
    for (const health of [true, false])
      for (const servers of [1, 3, 5, 12]) {
        const r = run({ route, servers, health })
        for (const f of r.frames) {
          assert.ok(f.ok >= 0 && f.ok <= f.served && f.served <= f.demand)
          assert.equal(
            f.loads.reduce((a, b) => a + b),
            health && f.cap.every((x) => !x) ? 0 : f.demand,
          )
          if (health)
            f.cap.forEach((c, i) => {
              if (!c) assert.equal(f.loads[i], 0)
            })
        }
      }
  for (let i = 0; i < 128; i++) {
    const id = owner(i, [true, true, true])
    if (id !== 1) assert.equal(owner(i, [true, false, true]), id)
  }
})
test('Warm-up delay, expiry storms, stale prices and pressure remain observable', () => {
  const r = run({ auto: true, size: 1, servers: 2 })
  assert.equal(r.frames[6].cap.length, 2)
  assert.ok(r.frames[10].cap.length > 2)
  assert.ok(run({ shield: false }).frames[12].reads > 1750)
  assert.ok(run({ invalidate: false }).last.stale > 0)
  assert.equal(run({ invalidate: false }).frames[24].old, false)
  assert.notDeepEqual(cacheTrace(2, true), cacheTrace(2, false))
})
test('Milestones require measured evidence, workload, correct payments and budget', () => {
  for (const patch of [
    { dedup: false },
    { health: false },
    { outbox: false },
    { traffic: 50 },
    { servers: 12, size: 3 },
    { timeout: false },
    { retry: false },
  ]) {
    assert.ok(checks(4, run(patch), proof).some((x) => !x[1]))
  }
  assert.ok(checks(1, run({}, 1)).some((x) => !x[1]))
  let current = { ...v, sql: proof, edits: [{ at: 0, d: good }] }
  for (let i = 0; i < 5; i++) {
    current = advance(current, run({}, i))
    assert.equal(current.records.length, i + 1)
    assert.ok(validViral(current))
  }
  assert.ok(current.records[4].retained <= 100000)
  assert.equal(advance(current, run()), current)
})
test('Garage backups stay compatible, and malformed controls fail validation', () => {
  const b = begin()
  assert.ok(valid(b))
  b.branches[0].viral = structuredClone(v)
  assert.ok(valid(b))
  b.branches[0].viral.edits[0].d.workers = 999
  assert.equal(valid(b), false)
  assert.equal(validViral({ ...v, pin: [{ at: 2, d: good }] }), false)
  assert.equal(validViral({ ...v, promoted: true }), false)
  assert.equal(safeSQL(query), query)
  for (const s of [
    query + '; DROP TABLE bookings',
    query.replace('10', '100'),
    'select * from bookings',
  ])
    assert.throws(() => safeSQL(s))
})
