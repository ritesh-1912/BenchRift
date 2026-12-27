import test from 'node:test'
import assert from 'node:assert/strict'
import { EventQueue } from '../src/studio/events.ts'
import {
  simulateCluster,
  original,
  pair,
  cases,
  inspectAt,
  divergence,
  solved,
  reads,
  checkouts,
} from '../src/studio/consistency.ts'
import { createProject } from '../src/studio/templates.ts'
import { parseProject } from '../src/studio/graph.ts'
const config = { rule: original, work: pair }
const replay = (rule = {}, work = {}) =>
  simulateCluster({ rule: { ...original, ...rule }, work: { ...pair, ...work } })
test('queue orders equal millisecond events by phase and insertion, including nested work', () => {
  const queue = new EventQueue(),
    result = []
  queue.at(30, 1, () => result.push(4))
  queue.at(2, 1, () => {
    result.push(1)
    queue.at(2, 2, () => result.push(3))
  })
  queue.at(2, 1, () => result.push(2))
  queue.run()
  assert.deepEqual(result, [1, 2, 3, 4])
  assert.throws(() => queue.at(2, 0, () => {}))
})
test('The Last Pair reproduces two confirmations despite all replicas catching up', () => {
  const a = replay(),
    snap = inspectAt(a, 200)
  assert.deepEqual(
    snap.rows.map((r) => r.stock),
    [0, 1, 1],
  )
  assert.deepEqual(
    snap.transit.map((p) => p.due),
    [400, 600],
  )
  assert.deepEqual(
    a.receipts.map((r) => [r.time, r.valid]),
    [
      [100, true],
      [300, false],
    ],
  )
  assert.deepEqual(
    inspectAt(a, 600).rows.map((r) => r.stock),
    [0, 0, 0],
  )
  assert.equal(a.metrics.invalid, 1)
  assert.equal(a.metrics.stale, 1)
  assert.ok(!solved(a))
})
test('a repair after the stale read keeps the prefix and changes the reservation at 300 ms', () => {
  const a = replay(),
    b = simulateCluster(config, [{ after: 200, rule: { ...original, checkout: 'atomic' } }])
  assert.deepEqual(inspectAt(b, 200), inspectAt(a, 200))
  assert.equal(divergence(a, b), 300)
  assert.equal(b.metrics.stale, 1)
  assert.deepEqual([b.metrics.orders, b.metrics.oversold, b.metrics.slowest], [1, 0, 100])
  assert.ok(solved(b))
  assert.equal(
    divergence(
      a,
      simulateCluster(config, [{ after: 300, rule: { ...original, checkout: 'atomic' } }]),
    ),
    -1,
  )
})
test('read freshness and reservation safety are independent', () => {
  assert.equal(replay({ read: 'primary' }).metrics.orders, 1)
  const race = replay({ read: 'primary' }, cases.race.work)
  assert.deepEqual([race.metrics.stale, race.metrics.orders], [0, 2])
  assert.equal(replay({ read: 'session' }).metrics.stale, 1)
  assert.equal(replay({ read: 'session', checkout: 'atomic' }).metrics.staleRefresh, 0)
  assert.equal(replay({ read: 'bounded', bound: 99 }).metrics.stale, 0)
  assert.equal(replay({ read: 'bounded', bound: 100 }).metrics.stale, 1)
  assert.equal(replay({ read: 'wait' }).metrics.slowest, 200)
  assert.equal(replay({ read: 'wait' }, { deadline: 150 }).metrics.timeouts, 1)
  assert.equal(replay({}, { dev: 400 }).metrics.stale, 0)
  assert.equal(replay({}, { lag: 0, dev: 101 }).metrics.stale, 0)
})
test('locks serialize writes and optimistic updates catch changed versions', () => {
  const locked = replay({ checkout: 'lock' }, cases.race.work)
  assert.equal(locked.metrics.waits, 1)
  assert.equal(locked.metrics.slowest, 180)
  assert.equal(replay({ checkout: 'optimistic' }, cases.race.work).metrics.conflicts, 1)
  assert.equal(replay({ checkout: 'lock' }, cases.crowd.work).metrics.timeouts, 90)
  assert.equal(replay({ checkout: 'atomic' }, cases.crowd.work).metrics.orders, 10)
})
test('every challenge can be solved, retries must reuse a purchase key', () => {
  for (const { work } of Object.values(cases))
    assert.ok(solved(replay({ checkout: 'atomic', deduplicate: true }, work)))
  const duplicate = { repeat: true, stock: 2, dev: 750 }
  assert.equal(replay({ checkout: 'atomic' }, duplicate).metrics.invalid, 1)
  assert.equal(replay({ checkout: 'atomic', deduplicate: true }, duplicate).metrics.invalid, 0)
  assert.equal(
    replay({ checkout: 'atomic', deduplicate: true }, cases.retry.work).metrics.replays,
    1,
  )
})
test('high contention stays deterministic, bounded and correct with protected checkout', () => {
  for (const read of Object.keys(reads))
    for (const checkout of Object.keys(checkouts).filter((k) => k !== 'unsafe')) {
      const w = {
        buyers: 500,
        stock: 100,
        replicas: 5,
        network: 17,
        lag: 7,
        repeat: true,
        deadline: 2000,
      }
      const r = replay({ read, checkout, deduplicate: true }, w)
      assert.ok(r.metrics.orders <= 100 && !r.metrics.invalid)
      assert.equal(r.metrics.orders + r.metrics.stock, 100)
      assert.equal(new Set(r.receipts.map((x) => x.buyer)).size, r.receipts.length)
      assert.ok(r.events.every((e, i) => e.stock >= 0 && (!i || r.events[i - 1].time <= e.time)))
      assert.ok(inspectAt(r, r.end).rows.every((x) => x.stock === r.metrics.stock))
      assert.deepEqual(r.metrics, replay({ read, checkout, deduplicate: true }, w).metrics)
    }
})
test('Studio round-trips cluster settings and rejects malformed policies or ranges', () => {
  const p = createProject('sale'),
    n = p.graphs[0].parts.find((n) => n.kind === 'db')
  n.cluster = structuredClone(config)
  assert.deepEqual(parseProject(JSON.stringify(p)), p)
  n.cluster.work.buyers = 5000
  assert.throws(() => parseProject(JSON.stringify(p)))
  assert.throws(() => replay({ read: 'toString' }))
  assert.throws(() => replay({}, { lag: -1 }))
})

test('the five reference experiments match the PRD and a timing edit can reverse the winner', () => {
  const fixed = simulateCluster(config, [{ after: 200, rule: { ...original, checkout: 'atomic' } }])
  const stats = [
    replay(),
    fixed,
    replay({ read: 'primary' }),
    replay({ read: 'primary' }, cases.race.work),
    replay({ read: 'primary', checkout: 'atomic' }, cases.race.work),
  ].map(({ metrics: m }) => [m.stale, m.orders, m.invalid])
  assert.deepEqual(stats, [
    [1, 2, 1],
    [1, 1, 0],
    [0, 1, 0],
    [0, 2, 1],
    [0, 1, 0],
  ])
  const devFirst = replay({ checkout: 'atomic' }, { ...cases.race.work, devBuy: 90 })
  assert.equal(devFirst.receipts[0].buyer, 2)
  assert.ok(solved(devFirst))
})
