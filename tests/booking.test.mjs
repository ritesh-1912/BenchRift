import test from 'node:test'
import assert from 'node:assert/strict'
import { simulateBookings, findRace } from '../src/studio/booking.ts'
import { bookingPlan, validBooking, methods, seat } from '../src/studio/bookingPlan.ts'
import { part, wire, parseProject } from '../src/studio/graph.ts'
function run(i = 0, level = 0, opts = {}, overrides = {}) {
  const x = bookingPlan(i, level)
  return simulateBookings({ ...x, p: { ...x.p, ...opts }, ...overrides })
}
const fault = (kind, at = 100, worker = 0) => ({ kind, at, worker })
test('H12 has one owner but two tickets after a lost update', () => {
  const r = run()
  assert.equal(seat(97), 'H12')
  assert.equal(seat(197), 'S2 · H12')
  assert.deepEqual(
    r.requests.map((x) => x.versions),
    [[17], [17]],
  )
  assert.deepEqual(
    r.requests.map((x) => x.ops.map((o) => o.at)),
    [
      [0, 100, 200],
      [50, 150, 250],
    ],
  )
  assert.equal(r.owners[97], 1)
  const s = r.stats
  assert.deepEqual([s.booked, s.tickets, s.excess, s.charges], [1, 2, 1, 2])
  assert.equal(
    run(
      0,
      0,
      {},
      {
        timing: [
          { read: 0, pay: 100, write: 200 },
          { read: 300, pay: 400, write: 500 },
        ],
      },
    ).stats.tickets,
    1,
  )
})
test('all seven policies distinguish unsafe overwrites, changed versions and rejected claims', () => {
  const trials = methods.map((method) => run(0, 0, { method }))
  assert.deepEqual(
    trials.map((r) => r.stats.tickets),
    [2, 2, 1, 1, 1, 1, 1],
  )
  assert.equal(trials[2].requests[1].ops.at(-1).label, 'Reservation rejected')
  assert.equal(trials[4].requests[1].ops.at(-1).label, 'Version changed')
  assert.equal(run(1, 0, { servers: 1 }).stats.tickets, 1)
  assert.equal(run(1, 0, { servers: 3 }).stats.tickets, 2)
})
test('a guard preserves the past, including tickets already issued', () => {
  const a = run(),
    b = run(0, 0, {}, { guard: 190 }),
    c = run(0, 0, {}, { guard: 250 })
  const past = (r) => r.requests.map((v) => v.ops.filter((o) => o.at <= 190))
  assert.deepEqual(past(a), past(b))
  assert.equal(b.stats.tickets, 1)
  assert.deepEqual(a.requests, c.requests)
})
test('bounded search replays counterexamples and never reports a false positive', () => {
  const a = findRace(bookingPlan(0))
  assert.equal(a.tested, 1)
  assert.equal(a.result.stats.excess, 1)
  assert.deepEqual(simulateBookings(a.result.input), a.result)
  assert.ok(findRace(bookingPlan(2)).result.stats.excess)
  assert.deepEqual(findRace(bookingPlan(0, 1)), { tested: 40, result: null })
})
test('expired token 41 cannot replace token 42 when storage checks the lease', () => {
  const a = run(2),
    c = run(2, 2)
  assert.deepEqual(
    a.holds.map((h) => [h.token, h.start, h.end]),
    [
      [41, 0, 300],
      [42, 320, 350],
    ],
  )
  assert.deepEqual(
    a.requests.map((r) => r.end),
    [450, 350],
  )
  assert.equal(a.owners[97], 0)
  assert.equal(c.owners[97], 1)
  assert.equal(c.stats.blocked, 1)
  assert.equal(c.stats.charges, 1)
  assert.equal(c.requests[0].ops.at(-1).label, 'Stale token rejected')
})
test('renewals extend live leases while freezes and disconnected clients miss them', () => {
  const timing = [
    { read: 0, pay: 50, write: 450 },
    { read: 320, pay: 330, write: 350 },
  ]
  const trial = (faults) => run(2, 2, { renew: 100 }, { timing, faults })
  assert.deepEqual(trial([]).holds[0].renewals, [100, 200, 300, 400])
  for (const kind of ['Freeze worker', 'Disconnect lock client', 'Expire lock']) {
    const r = trial([fault(kind)])
    assert.equal(r.holds[0].expired, true)
    assert.equal(r.stats.blocked, 1)
  }
  assert.equal(trial([fault('Lock service outage', 0)]).stats.retries, 1)
})
test('a wait cycle can be prevented, timed out or broken by rolling back a victim', () => {
  const a = run(3)
  assert.deepEqual(a.cycles, [{ at: 50, ids: [1, 0] }])
  assert.equal(a.stats.pending, 2)
  assert.equal(a.stats.unclean, 2)
  for (const config of [
    { ordered: true },
    { detect: true, retry: 1 },
    { timeout: 100, retry: 1 },
  ]) {
    const r = run(3, 0, config)
    assert.equal(r.stats.unclean, 0)
    assert.equal(r.stats.pending, 0)
    assert.equal(r.stats.charges, 1)
    assert.equal(r.stats.tickets, 2)
    if (config.ordered) assert.equal(r.cycles.length, 0)
    else assert.ok(r.stats.rollbacks && r.stats.retries)
  }
})
test('paired seats survive a worker loss or payment failure without a partial sale', () => {
  for (const kind of ['Crash worker', 'Payment timeout', 'Delay write', 'Slow payment']) {
    const r = run(0, 2, {}, { extra: 0, faults: [fault(kind)] })
    assert.equal(r.owners[0], r.owners[97])
    assert.equal(r.stats.tickets, 2)
    assert.equal(r.stats.charges, 1)
    assert.equal(r.stats.unclean, 0)
  }
})
test('deduplication protects the payment even when an atomic seat claim succeeds', () => {
  const replay = { faults: [fault('Duplicate request', 300)] }
  assert.equal(run(0, 1, {}, replay).stats.duplicateOrders, 1)
  const b = run(0, 1, { dedupe: true }, replay)
  assert.equal(b.stats.prevented, 1)
  assert.equal(b.stats.charges, 1)
})
test('the five guided incidents keep their seeded outcomes and sale totals', () => {
  for (let i = 0; i < 5; i++) {
    const first = run(i),
      last = run(i, 2)
    assert.equal(first.stats.won, false)
    assert.equal(last.stats.won, true)
    if (i === 4) {
      const middle = run(i, 1)
      assert.equal(first.requests.length, 10000)
      assert.deepEqual(
        [first, middle, last].map((r) => [
          r.stats.booked,
          r.stats.tickets,
          r.stats.excess,
          r.stats.duplicateOrders,
        ]),
        [
          [961, 1004, 43, 40],
          [962, 1003, 41, 41],
          [961, 961, 0, 0],
        ],
      )
      assert.equal(last.stats.blocked, 12)
      assert.equal(last.stats.prevented, 39)
      assert.deepEqual(run(i, 2).stats, last.stats)
    }
  }
})
test('Studio traffic and free play remain separate from challenge scoring', () => {
  const custom = { name: 'Club', counts: Array(10).fill(10) }
  const r = run(0, 2, {}, { custom })
  assert.equal(r.requests.length, 2000)
  assert.equal(r.requests.at(-1).at, 19900)
  assert.equal(r.stats.won, false)
  assert.equal(run(0, 1, {}, { free: true }).stats.won, false)
  assert.equal(run(4, 2, { buyers: 1000 }).requests.length, 1000)
})
test('invalid inputs cannot create impossible schedules or unbounded workloads', () => {
  for (const bad of [
    { target: -1 },
    { extra: 97 },
    { guard: 4 },
    { faults: [fault('Expire lock', 10, 8)] },
    { custom: { counts: Array(10).fill(51) } },
    { timing: [{ read: 0, pay: 10, write: 10 }, bookingPlan().timing[1]] },
  ])
    assert.throws(() => run(0, 0, {}, bad), /booking settings/)
  for (const policy of [
    { ttl: 5 },
    { servers: 9 },
    { method: 'Mystery' },
    { buyers: 20000 },
    { detect: 'true' },
  ])
    assert.equal(validBooking({ ...bookingPlan().p, ...policy }), false)
})
test('Studio accepts valid database booking policies and rejects malformed or misplaced ones', () => {
  const a = part('client', 0, 0),
    b = part('db', 200, 0),
    d = part('reply', 400, 0)
  b.booking = bookingPlan(0, 2).p
  const g = { name: 'Seats', parts: [a, b, d], wires: [wire(a, b), wire(b, d)] }
  const parse = () =>
    parseProject(
      JSON.stringify({
        name: 'Event',
        version: 1,
        load: { pattern: 'steady', count: 100 },
        graphs: [g],
      }),
    )
  assert.ok(parse())
  a.booking = b.booking
  assert.throws(parse)
  delete a.booking
  b.booking.ttl = -1
  assert.throws(parse)
})

test('storage rejects writes exactly on the renewed expiry tick', () => {
  const timing = [
    { read: 0, pay: 50, write: 400 },
    { read: 500, pay: 530, write: 550 },
  ]
  const r = run(2, 2, { renew: 100 }, { timing, faults: [fault('Disconnect lock client', 150)] })
  assert.deepEqual(r.holds[0].renewals, [100])
  assert.equal(r.holds[0].end, 400)
  assert.equal(r.requests[0].ops.at(-1).label, 'Stale token rejected')
  assert.equal(r.owners[97], 1)
})
