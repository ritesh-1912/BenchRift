import test from 'node:test'
import assert from 'node:assert/strict'
import { detect } from '../src/domains/catalog.ts'
import {
  official as b,
  network as n,
  invalid,
  parse,
  valid,
  starter,
  generate,
  verify,
  clock,
  plans,
  battle,
  assess,
  replay,
  fanout,
  loads,
  incidents,
} from '../src/domains/chat/model.ts'
import { initial, nextChat, cursor, status, packets } from '../src/domains/chat/devices.ts'
import { gate, create, save, recent, erase } from '../src/domains/chat/projects.ts'
const ds = [0, 1, 2].map((i) => generate(b, i))
const safe = ds[2]
const send = (device = 0, text = 'Launch') => ({ type: 'send', device, text })
const connect = (device) => ({ type: 'connect', device })
const step = (c, cmd, d = safe, net = n) =>
  nextChat(c, typeof cmd === 'string' ? { type: cmd } : cmd, d, net)
test('Orbit accepts the complete brief and catches contradictions', () => {
  const brief =
    'Messaging for 100m registered users, 5m concurrent connections, 50k normal messages/s, 1m peak messages/s, 1000 members, 300 ms and 2000 credits'
  assert.equal(detect(brief).id, 'chat')
  assert.deepEqual(parse(brief), { found: b, issue: '' })
  assert.equal(detect('chat app and ticket booking'), undefined)
  assert.ok(parse('150 credits and 120 credits').issue)
  for (const patch of [
    { connections: 0 },
    { users: 1000 },
    { target: NaN },
    { peak: 15 },
    { group: 1 },
  ])
    assert.ok(invalid({ ...b, ...patch }))
  assert.equal(valid({ ...safe, workers: 0 }), false)
  assert.equal(clock(0), '23:59:00')
  assert.equal(clock(60), '00:00:00')
  assert.equal(clock(240), '00:03:00')
})
test('Replaying the same accepted message after a gateway crash needs durable history and a sync path', () => {
  for (const d of [starter, safe]) {
    let c = step(initial(), connect(1))
    c = step(c, send(), d)
    assert.equal(status(c.messages[0], 0), 'Sent')
    c = step(step(c, 'tick', d), 'crash', d)
    c = step(c, connect(1), d)
    assert.equal(status(c.messages[0], 0), d.durable ? 'Delivered' : 'Lost')
    assert.equal(c.messages[0].copies[1], d.durable ? 1 : 0)
    if (d.durable) assert.ok(c.messages[0].waits[1] >= 5000)
  }
})
test('Pending sends, packet loss, log outages and paused brokers recover on sync', () => {
  let c = step(initial(), connect(0))
  c = step(c, send())
  assert.equal(status(c.messages[0], 0), 'Pending')
  c = step(c, connect(0))
  assert.equal(status(c.messages[0], 0), 'Delivered')
  for (const fault of [{ gateway: true }, { broker: true }, { storage: true }, { loss: 100 }]) {
    const d = { ...safe, replica: false }
    const start = step(initial(), send(), d, { ...n, ...fault })
    assert.equal(start.messages[0].copies[1], 0)
    const restored = step(start, 'sync', d)
    assert.equal(restored.messages[0].copies[1], 1)
  }
})
test('Losing a receipt is distinct from losing a message. Only stable IDs suppress the retry', () => {
  for (const d of [starter, safe]) {
    let c = step(initial(), send(), d, { ...n, dropAck: true })
    assert.equal(status(c.messages[0], 0), 'No receipt')
    assert.equal(c.messages[0].copies[1], 1)
    c = step(c, { type: 'retry', id: 1 }, d)
    assert.equal(c.messages[0].copies[1], d.dedup ? 1 : 2)
    assert.equal(c.messages[0].seq, 1)
    assert.equal(c.messages.length, 1)
  }
})
test('A laptop resumes once from its own cursor and group conversations have independent sequences', () => {
  let c = step(initial(), send(1))
  assert.equal(cursor(c, 2, 0), 0)
  c = step(c, connect(2))
  assert.equal(cursor(c, 2, 0), 1)
  const reads = c.historyReads
  c = step(c, 'sync')
  assert.equal(c.historyReads, reads)
  c = step(step(c, 'full'), 'sync')
  assert.ok(c.historyReads > reads)
  c = step(c, { type: 'read', device: 2 })
  assert.equal(status(c.messages[0], 1), 'Read')
  c = step(c, { type: 'group', text: 'New group' })
  assert.equal(c.room, 2)
  c = step(c, send(3))
  assert.deepEqual(c.messages[1].copies, [1, 1, 1, 1])
  assert.equal(cursor(c, 2, 2), 1)
  c = step(c, { type: 'room', room: 0 })
  c = step(c, send())
  assert.equal(cursor(c, 2, 0), 2)
  assert.equal(c.messages[2].copies[3], 0)
})
test('Packet sorting must wait at a gap and use a stable ID', () => {
  assert.deepEqual(packets([3, 1, 2, 2], starter), [3, 1, 2, 2])
  assert.deepEqual(packets([3, 1, 2, 2], safe), [1, 2, 3])
  assert.deepEqual(packets([3, 1], safe), [1])
  assert.deepEqual(packets([2, 2, 3], safe), [])
})
test('Fan-out excludes the sender and counts inactive copies separately', () => {
  assert.deepEqual(fanout('Hybrid', 1000, 40, 500), {
    online: 199800,
    offline: 299700,
    copies: 499500,
    shared: true,
    work: 200300,
  })
  assert.equal(fanout('Write', 1000, 40, 500).work, 499500)
  assert.equal(fanout('Hybrid', 12, 40, 500).work, 5500)
})
test('The reference storm preserves accepted history and exposes blocked attempts', () => {
  const r = replay(b, safe)
  assert.equal(r[60].rate, 1000000)
  assert.equal(r[90].retry, 125000)
  assert.equal(r[90].connected, 3875000)
  assert.equal(r[99].connected, 5000000)
  const final = r[240]
  assert.equal(final.accepted, 107675000)
  assert.equal(final.rejected, 4875000)
  assert.equal(final.lost + final.duplicates + final.disorder + final.queue + final.offlineQueue, 0)
  assert.equal(final.recovery, 10)
  assert.equal(final.peakP95, 151)
  assert.ok(!verify({ ...b, target: 151 }, safe)[4].ok)
})
test('Every tick conserves submissions under load and infrastructure faults', () => {
  for (const d of [starter, ...ds])
    for (const fault of [null, ...Object.keys(incidents)])
      for (const load of loads) {
        const frames = replay(b, d, 4, fault ? { ...n, [fault]: true } : n, load)
        assert.equal(frames.length, 241)
        for (const r of frames) {
          assert.equal(r.accepted + r.rejected, r.offered)
          assert.ok(r.lost <= r.accepted && r.sockets <= r.capacity && r.sockets >= 0)
          assert.ok(r.queue >= 0 && r.offlineQueue >= 0 && Number.isFinite(r.p95))
        }
      }
})
test('The generated recommendations must pass the same simulator', () => {
  const options = plans(b)
  assert.deepEqual(
    options.map((v) => [v.credits, v.pass]),
    [
      [885, 2],
      [1340, 4],
      [1759, 5],
    ],
  )
  assert.match(assess(options, 'A'), /Rejected Lean.*Resilient/)
  assert.match(assess(options, 'C'), /Verified AI plan · Resilient/)
  assert.match(assess(options, 'not a choice'), /Verified alternative/)
  assert.match(assess(plans({ ...b, budget: 600 }), 'C'), /No plan/)
})
test('Battle rejects over-budget and overloaded designs, then accepts a 1,523 credit variant', () => {
  assert.equal(battle(b, ds).winner, 2)
  assert.equal(battle(b, ds, n, 'Broadcast').winner, -1)
  assert.equal(battle(b, ds, { ...n, loss: 100 }).winner, -1)
  const tight = { ...b, budget: 1600 }
  assert.equal(battle(tight, ds).winner, -1)
  const v = { ...safe, mode: 'Read', workers: 10, brokers: 6, gateways: 50 }
  const result = battle(tight, [...ds, v])
  assert.equal(result.winner, 3)
  assert.equal(result.rows[3].r.credits, 1523)
  assert.equal(result.rows[3].r.peakP95, 199)
})
test('Final verification needs earlier records, current correctness, SQL and packet evidence', () => {
  const p = create(b, safe)
  p.mission = 4
  assert.match(gate(p), /Predict/)
  p.picks.fill(0)
  assert.match(gate(p), /SQL/)
  p.proof = { version: 'fixture', count: '1', rows: '43 · New, 44 · Year', steps: [] }
  assert.match(gate(p), /shuffled/)
  p.packetProof = true
  assert.match(gate(p), /earlier/)
  p.records.fill(safe)
  assert.equal(gate(p), '')
  p.design = { ...safe, dedup: false }
  assert.match(gate(p), /Protect retries/)
})
test('The local library skips corrupt and incompatible saves', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const data = {
    setItem(k, v) {
      this[k] = v
    },
    getItem(k) {
      return this[k]
    },
    removeItem(k) {
      delete this[k]
    },
  }
  Object.defineProperty(globalThis, 'localStorage', { value: data, configurable: true })
  try {
    const p = create()
    p.chat = step(initial(), send())
    assert.ok(save(p))
    data['benchrift.orbit.1.corrupt'] = '??'
    assert.equal(recent()[0].id, p.id)
    p.design = { ...safe, capacity: 0 }
    save(p)
    assert.equal(recent().length, 0)
    erase(p.id)
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  }
})
