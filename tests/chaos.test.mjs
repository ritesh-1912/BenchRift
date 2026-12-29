import test from 'node:test'
import assert from 'node:assert/strict'
import {
  chaosPlan,
  policy,
  validate,
  fault,
  kinds,
  store,
  allows,
  imported,
} from '../src/studio/chaosPlan.ts'
import { simulateChaos } from '../src/studio/chaos.ts'
import { createProject } from '../src/studio/templates.ts'

const baseline = chaosPlan()
const run = (changes = {}, protections = {}) =>
  simulateChaos({ ...baseline, p: { ...policy(), ...protections }, ...changes })
const a = run(),
  b = run({ p: policy(true) })
test('the sale sends the same 100,000 customers into both architectures', () => {
  assert.deepEqual(
    a.frames.map((f) => f.count),
    b.frames.map((f) => f.count),
  )
  assert.equal(a.stats.arrived, 100000)
  assert.deepEqual(
    [a.stats.failed, a.stats.retries, a.stats.lost, a.stats.score, a.stats.p95],
    [70654, 161236, 13, 42, 2685],
  )
  assert.deepEqual(
    [
      b.stats.failed,
      b.stats.fallbacks,
      b.stats.peak,
      b.stats.confirmed,
      b.stats.p95,
      b.stats.score,
    ],
    [0, 73436, 615, 9920, 455, 100],
  )
  assert.equal(b.stats.won, true)
  assert.deepEqual(a, run())
})
test('a retry storm emerges after cache misses consume the database, and does not occur with protection', () => {
  const [before, during, after] = a.frames.slice(19, 22)
  assert.equal(before.metrics.db.received, 203)
  assert.equal(during.metrics.db.received, 1136)
  assert.equal(during.metrics.db.errors, 736)
  assert.equal(after.retrying, 736)
  assert.equal(after.metrics.api.errors, 373)
  assert.equal(a.stats.firstError, 20)
  assert.ok(a.events.some((e) => e.at === 21 && e.label.includes('Retry storm')))
  assert.ok(!b.events.some((e) => e.label.includes('Retry storm')))
})
test('removing only the cache fault preserves demand and leaves the baseline intact', () => {
  const x = run({ faults: baseline.faults.filter((f) => f.kind !== 'Cache outage') })
  assert.deepEqual(
    a.frames.map((f) => f.count),
    x.frames.map((f) => f.count),
  )
  assert.equal(x.stats.ok, 65487)
  assert.equal(x.stats.guided, false)
  assert.equal(baseline.faults.length, 6)
  assert.deepEqual(x.frames.slice(0, 20), a.frames.slice(0, 20))
})
test('live shields retain all earlier outcomes, including lost confirmations', () => {
  const branch = run({ actions: [{ at: 76, p: policy(true) }] })
  assert.deepEqual(branch.frames.slice(0, 76), a.frames.slice(0, 76))
  assert.equal(branch.stats.lost, 13)
  assert.ok(!branch.stats.safe && !branch.stats.won)
  assert.ok(branch.stats.ok > a.stats.ok)
})
test('all challenges fail unprotected and pass with protection including all survival seeds', () => {
  for (const [lesson, seed] of [
    [0, 42],
    [1, 42],
    [2, 42],
    [3, 42],
    [4, 42],
    [4, 43],
    [4, 44],
  ]) {
    const input = chaosPlan(lesson, seed)
    assert.equal(simulateChaos(input).stats.won, false)
    const r = simulateChaos({ ...input, p: policy(true) })
    assert.equal(r.stats.won, true)
    assert.equal(r.stats.lost + r.stats.duplicates, 0)
    if (lesson === 4) assert.ok(simulateChaos(input).stats.duplicates > 0)
  }
  assert.equal(chaosPlan(3, 42).faults[0].kind, 'Packet loss')
  assert.notDeepEqual(chaosPlan(4, 42), chaosPlan(4, 43))
})
test('accepted customers and pending work balance every second, even during queues and retries', () => {
  const x = run({}, { buffer: true, backoff: true, budget: true })
  assert.ok(x.frames.some((f) => f.queued > 0))
  for (const r of [a, b, x]) {
    for (const f of r.frames) {
      const s = f.totals
      assert.equal(s.arrived, s.ok + s.failed + f.pending)
      assert.ok(f.pending >= 0)
      for (const m of Object.values(f.metrics)) assert.ok(m.used <= m.cap)
    }
    assert.equal(r.frames[119].pending, 0)
    assert.equal(r.stats.confirmed + r.stats.failedOrders, r.stats.orders)
  }
})
test('abort clears faults next second and cannot pass a challenge', () => {
  const x = run({}, { stop: 90 })
  assert.equal(x.stats.aborted, 21)
  assert.ok(x.frames.slice(21).every((f) => !f.active))
  assert.ok(!x.stats.safe && !x.stats.won)
  assert.equal(run({ faults: [fault('Disconnect service', 'edge', 118, 2)] }).stats.recovery, null)
  assert.ok(!run({ p: { ...policy(true), credits: 300 } }).stats.won)
  assert.ok(!run({ p: policy(true), free: true }).stats.won)
})
test('the nineteen fault types use compatible nodes, bounded history and exclusive end times', () => {
  assert.equal(kinds.length, 19)
  for (const k of kinds) {
    const target = store.parts.find((n) => allows(k, n)).id
    const r = run({ faults: [fault(k, target, 3, 2)] })
    assert.deepEqual(
      r.frames.slice(2, 6).map((f) => f.active),
      [0, 1, 1, 0],
    )
    assert.equal(r.stats.arrived, r.stats.failed + r.stats.ok)
  }
})
test('duplicate delivery damages integrity even if every customer got a response', () => {
  const plan = { faults: [fault('Duplicate delivery', 'orders', 4, 10)] }
  const x = run(plan),
    y = run(plan, { dedupe: true })
  assert.ok(x.stats.success === 100 && x.stats.duplicates > 0 && !x.stats.safe)
  assert.ok(y.stats.safe && y.stats.duplicates === 0)
})
test('when retries are disabled the database still fails without retry amplification', () => {
  const r = run({}, { budget: true, retry: 0 })
  assert.equal(r.stats.retries, 0)
  assert.ok(r.stats.failed > 0)
  assert.ok(!r.events.some((e) => e.label.startsWith('Retry storm')))
})
test('Studio graph routing and cache settings control the custom run without modifying its project', () => {
  const p = createProject('sale'),
    copy = structuredClone(p)
  const results = p.graphs.map((g) => {
    const plan = chaosPlan(0, 42, { g, load: p.load })
    const r = simulateChaos({ ...plan, faults: [] })
    assert.equal(r.stats.guided, false)
    assert.equal(r.frames[0].flow.length, g.wires.length)
    return r
  })
  assert.notEqual(results[0].stats.failed, results[1].stats.failed)
  assert.deepEqual(p, copy)
  for (const key of ['jobs', 'split']) {
    const project = createProject(key)
    for (const g of project.graphs)
      assert.equal(simulateChaos(chaosPlan(0, 42, { g, load: project.load })).stats.won, false)
  }
})
test('malformed files, incompatible faults, extreme sizes and invalid policies are rejected', () => {
  const pack = (input) => JSON.stringify({ model: 'benchrift-chaos-1', input })
  assert.equal(imported(pack(baseline)).free, true)
  assert.throws(() => imported('{}'))
  for (const patch of [
    { seed: -1 },
    { lesson: 9 },
    { faults: Array(25).fill(baseline.faults[0]) },
    { faults: [fault('Cache outage', 'api', 0)] },
    { p: { ...baseline.p, db: 99999 } },
    { actions: [{ at: 121, p: policy() }] },
    { faults: [{ ...baseline.faults[0], start: 100 }] },
    { custom: { g: {}, load: {} } },
  ]) {
    assert.throws(() => validate({ ...baseline, ...patch }))
  }
})
