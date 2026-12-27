import test from 'node:test'
import assert from 'node:assert/strict'
import {
  basic,
  standard,
  simulateBroker,
  presets,
  firstChange,
  snapshot,
  won,
  retryDelay,
  payload,
} from '../src/studio/messaging.ts'
import { createProject } from '../src/studio/templates.ts'
import { parseProject } from '../src/studio/graph.ts'

const policy = { ...basic, dedup: true, outbox: true, pressure: true, workers: 4, batch: 2 }
const act = (at, type, lane = 'Shipping', id = 1042) => ({ at, type, id, lane })
const plan = (at, patch) => ({ at, type: 'policy', policy: { ...basic, ...patch } })
const run = (level, p = {}, actions = []) =>
  simulateBroker({ traffic: presets[level].traffic, policy: { ...basic, ...p } }, actions)
test('An outbox can preserve unsent work only if enabled before the commit', () => {
  const a = run('missing'),
    b = run('missing', { outbox: true })
  assert.equal(a.metrics.missing, 1)
  assert.equal(a.metrics.published, 0)
  assert.equal(firstChange(a, b), 100)
  assert.equal(snapshot(b, 200).messages[0].state, 'Pending')
  assert.deepEqual(
    b.events.filter((e) => e.msg).map((e) => e.at),
    [100, 200, 450, 500, 550, 650],
  )
  assert.equal(run('missing', {}, [plan(150, { outbox: true })]).metrics.missing, 1)
  assert.ok(won(b, 'missing'))
})
test('Crash after shipping only redelivers the unacknowledged subscription', () => {
  const a = run('double'),
    b = run('double', {}, [plan(350, { dedup: true })])
  assert.deepEqual(snapshot(a, 349), snapshot(b, 349))
  assert.equal(firstChange(a, b), 650)
  assert.deepEqual([a.metrics.shipments, a.metrics.emails, a.metrics.analytics], [2, 1, 1])
  assert.deepEqual([b.metrics.shipments, b.metrics.prevented, b.metrics.retries], [1, 1, 1])
  assert.equal(b.metrics.last, 750)
  assert.ok(won(b, 'double'))
})
test('Early ACK loses unfinished work and late ACK times out without stale completions', () => {
  const traffic = { ...presets.double.traffic, crash: 260 }
  const early = simulateBroker({ traffic, policy: { ...basic, early: true } })
  assert.equal(early.metrics.lost, 1)
  assert.equal(early.metrics.shipments, 0)
  assert.equal(simulateBroker({ traffic, policy: basic }).metrics.shipments, 1)
  const slow = run('double', { process: 400, timeout: 100 })
  assert.equal(slow.metrics.shipments, 0)
  assert.equal(slow.metrics.dead, 3)
  const atDeadline = run('poison', { timeout: 150 })
  assert.equal(atDeadline.metrics.shipments, 5)
  assert.equal(atDeadline.metrics.dead, 1)
})
test('Poison reaches DLQ after exactly three tries. Repair preserves the event ID', () => {
  const a = run('poison')
  const m = snapshot(a, a.end).messages[0]
  assert.equal(m.attempt, 3)
  assert.equal(m.state, 'Dead letters')
  assert.equal(payload(m).address, null)
  const b = run('poison', {}, [act(a.end, 'repair')])
  const r = snapshot(b, b.end).messages[0]
  assert.equal(payload(r).eventId, payload(m).eventId)
  assert.equal(r.attempt, 4)
  assert.ok(won(b, 'poison'))
  assert.equal(run('poison', { dlq: false }).metrics.lost, 1)
})
test('A full queue can hold publication until capacity returns', () => {
  const a = run('backlog'),
    b = run('backlog', { pressure: true, workers: 4, batch: 2 })
  assert.equal(a.metrics.lost, 47)
  assert.deepEqual([b.metrics.shipments, b.metrics.last], [100, 2215])
  assert.ok(won(b, 'backlog'))
  const held = run('backlog', { pressure: true }, [act(0, 'pause')])
  assert.equal(held.metrics.unfinished, 100)
  assert.ok(!won(held, 'backlog'))
})
test('All five challenges are solvable, including three repairs and two interrupted shipments', () => {
  for (const key of Object.keys(presets)) {
    const a = run(key, policy)
    const b = a.metrics.dead ? run(key, policy, [act(a.end, 'all')]) : a
    assert.ok(won(b, key), key)
    if (key === 'chaos') {
      assert.equal(a.metrics.dead, 3)
      assert.deepEqual(
        [
          b.metrics.unique,
          b.metrics.emails,
          b.metrics.analytics,
          b.metrics.prevented,
          b.metrics.last,
        ],
        [500, 500, 500, 2, 10400],
      )
    }
  }
})
test('Manual pauses, consumer changes, retry and message injection affect live work', () => {
  const actions = [
    act(150, 'pause'),
    act(210, 'poison'),
    act(220, 'add'),
    act(250, 'resume'),
    act(260, 'stop'),
    act(280, 'crash'),
    act(320, 'restart'),
  ]
  const a = run('backlog', { retry: 'fixed' }, actions)
  assert.ok(a.metrics.maxWorkers === 2 && a.metrics.orders < 100)
  assert.equal(snapshot(a, 215).messages[0].bad, true)
  assert.equal(snapshot(a, 215).paused.has('Shipping'), true)
  const b = run('poison', { retry: 'fixed' }, [act(310, 'retry')])
  assert.equal(snapshot(b, 311).messages[0].state, 'Waiting')
  assert.equal(b.metrics.dead, 1)
})
test('Retry delays are deterministic and Studio rejects invalid imports', () => {
  for (const [retry, value] of [
    ['immediate', 0],
    ['fixed', 150],
    ['exponential', 600],
  ]) {
    assert.equal(retryDelay({ ...basic, retry }, 3, 1042), value)
  }
  const a = run('poison', { retry: 'jitter' })
  assert.deepEqual(a, run('poison', { retry: 'jitter' }))
  const p = createProject('jobs'),
    node = p.graphs[0].parts.find((n) => n.kind === 'queue')
  node.broker = structuredClone(standard)
  assert.deepEqual(parseProject(JSON.stringify(p)), p)
  node.broker.policy.batch = 99
  assert.throws(() => parseProject(JSON.stringify(p)))
  assert.throws(() => run('poison', { retry: 'constructor' }))
})
