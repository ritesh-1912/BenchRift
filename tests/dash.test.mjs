import test from 'node:test'
import assert from 'node:assert/strict'
import { live, detect } from '../src/domains/catalog.ts'
import {
  official as b,
  parse,
  invalid,
  arrivals,
  workloads,
  simulate,
  plan,
  starter,
  optimize,
  flow,
  price,
} from '../src/domains/food/model.ts'
import {
  route,
  clear,
  bridge,
  key,
  nodes,
  indexes,
  search,
  candidates,
  batches,
  point,
} from '../src/domains/food/roads.ts'
import { ticket, transition } from '../src/domains/food/ticket.ts'
import { create, save, erase, recent, proofKey, gate } from '../src/domains/food/projects.ts'
const balanced = plan(b, 2)
test('A food brief detects ambiguous domains and accepts scaled quantities', () => {
  assert.ok(live('food'))
  assert.equal(detect('The Dinner Rush').id, 'food')
  assert.equal(detect('restaurant booking and video streaming'), undefined)
  assert.deepEqual(
    parse('50k evening orders, 8,000 riders, 500 restaurants, 35 minutes and 4000 credits').found,
    b,
  )
  assert.ok(parse('5k riders and 6k riders').issue)
  assert.ok(invalid({ ...b, shops: 0 }))
  assert.ok(invalid({ ...b, riders: Infinity }))
})
test('Spatial pruning returns the exact nearest available rider across every intersection', () => {
  for (const n of nodes) {
    const full = search(n, 'Linear')
    for (const method of indexes.slice(1)) {
      const indexed = search(n, method)
      assert.equal(indexed.rider, full.rider)
      assert.equal(indexed.km, full.km)
      assert.ok(indexed.count < full.count)
    }
  }
  assert.deepEqual(
    indexes.map((m) => search(28, m).count),
    [1800, 229, 490, 54],
  )
})
test('A* agrees with Dijkstra through rain, closures and one-way streets', () => {
  const road = { traffic: 125, rain: true, closed: [bridge], oneWay: [key(40, 41)] }
  for (const n of nodes) {
    const a = route(n, 28, 'A*', road),
      d = route(n, 28, 'Dijkstra', road)
    assert.ok(Math.abs(a.time - d.time) < 1e-7)
    assert.deepEqual(point(a.path, a.time + 1, road), [2, 2])
  }
  assert.equal(route(27, 28, 'BFS', clear).time, 9)
  assert.equal(route(27, 28, 'A*', clear).time, 3)
  assert.equal(route(41, 40, 'A*', road).path.length > 2, true)
  assert.equal(
    route(0, 28, 'Dijkstra', { ...clear, closed: [key(0, 1), key(0, 13)] }).time,
    Infinity,
  )
})
test('Distance and arrival disagree. A bundle saves 2.7 km and respects every promise', () => {
  const match = (method) => candidates(28, clear, 'A*', method, 12, 60)[0]
  assert.equal(match('Nearest').name, 'Aarav')
  assert.equal(match('Fastest').name, 'Kabir')
  const pair = batches(28, [58, 59], clear, 'A*', 12, 35, 6, 2, 22)[0]
  assert.ok(pair.ok)
  assert.ok(Math.abs(pair.saved - 2.7) < 0.001)
  const late = batches(28, [58, 59, 60], clear, 'A*', 30, 35, 6, 2, 22)
  assert.equal(late.length, 6)
  assert.ok(late.every((x) => !x.ok))
})
test('All workloads conserve orders at every minute including reconciliation', () => {
  assert.equal(Math.max(...arrivals(b, 'Dinner rush')), 800)
  for (const load of workloads) {
    for (const d of [starter, balanced, plan(b, 0)]) {
      const r = simulate(b, d, load)
      for (const f of r.frames) {
        assert.equal(f.delivered + f.cancel + f.rejected + f.active, f.offered)
        assert.ok(f.occupied >= 0 && f.active >= 0 && f.late <= f.delivered)
      }
      assert.equal(r.end.offered, b.orders)
      assert.equal(r.end.active, 0)
      assert.equal(r.end.occupied, 0)
      assert.equal(
        r.byZone.reduce((a, z) => a + z.served, 0),
        r.end.delivered,
      )
    }
  }
})
test('An unavailable writer cannot silently pass with an empty order book', () => {
  const failed = simulate(b, { ...balanced, reserve: false }, 'Dinner rush', ['Database down'])
  assert.equal(failed.end.rejected, b.orders)
  assert.ok(failed.why[4])
  assert.equal(simulate(b, balanced, 'Dinner rush', ['Database down']).end.rejected, 0)
  assert.equal(flow(b, starter, 0, 'Dinner rush').gps, 4000)
  assert.ok(flow(b, starter, 110, 'Dinner rush').stale)
  assert.ok(simulate(b, balanced, 'Dinner rush', ['Tracking outage']).why[3])
})
test('Mission requirements include pricing, rider pay, fairness and the original traffic', () => {
  assert.equal(price(starter, 0, 1).margin, 30)
  for (const changes of [{ pay: 55 }, { fee: 80 }, { commission: 5, promo: 80 }])
    assert.ok(simulate(b, { ...balanced, ...changes }).why[4])
  assert.equal(simulate({ ...b, budget: 100 }, balanced).pass, 0)
})
test('City Battle reproduces the cost versus rejection trade-off', () => {
  const rows = [0, 1, 2].map((i) => simulate(b, plan(b, i)))
  assert.deepEqual(
    rows.map((r) => [r.pass, r.end.credits, r.end.delivered, r.end.cancel]),
    [
      [2, 1306, 32961, 16689],
      [3, 3896, 43502, 6498],
      [5, 3287, 49730, 270],
    ],
  )
  assert.equal(rows[1].end.onTime, 100)
  assert.ok(rows[1].end.success < 88)
  const tight = { ...b, budget: 2800 }
  const cheaper = simulate(tight, optimize(tight))
  assert.equal(cheaper.pass, 5)
  assert.equal(cheaper.end.rejected, 200)
  assert.equal(cheaper.end.credits, 2641)
  assert.equal(optimize({ ...b, budget: 100 }), undefined)
})
test('All three order views share one assignment and require collection before delivery', () => {
  let t = ticket()
  const doIt = (cmd, value) => (t = transition(t, cmd, balanced, clear, [], -1, value))
  doIt('Place order')
  doIt('Accept order')
  doIt('Accept delivery')
  const first = t.rider
  doIt('Competing claim')
  doIt('Deliver')
  assert.equal(t.rider, first)
  assert.equal(t.phase, 'Assigned')
  doIt('Disconnect')
  doIt('Advance', '15')
  doIt('Collect food')
  assert.equal(t.last, 0)
  assert.equal(t.phase, 'Assigned')
  doIt('Reconnect')
  doIt('Replay old GPS')
  assert.equal(t.last, 15)
  doIt('Collect food')
  doIt('Advance', '30')
  doIt('Deliver')
  doIt('Cancel order')
  assert.equal(t.phase, 'Delivered')
  assert.equal(t.receipt.refunds, 0)
})
test('NovaCart retries and refunds reconcile once, even on repeated cancellation', () => {
  for (const d of [balanced, starter]) {
    let t = ticket()
    for (const cmd of ['Place order', 'Retry payment', 'Cancel order', 'Refund', 'Cancel order'])
      t = transition(t, cmd, d, clear, ['Payment retries'])
    assert.equal(t.receipt.charges, d.safe ? 1 : 2)
    assert.equal(t.receipt.charges, t.receipt.refunds)
  }
})
test('Final verification requires the current SQL evidence and all earlier records', () => {
  const v = create(b, balanced)
  v.mission = 4
  assert.match(gate(v), /Predict/)
  v.picks.fill(1)
  assert.match(gate(v), /earlier/)
  v.records.fill(v.d)
  v.proofs.fill({ key: proofKey(v) })
  assert.equal(gate(v), '')
  v.d = { ...balanced, api: 7 }
  assert.match(gate(v), /zone analytics/)
})
test('Local projects skip damaged saves and respect removal', () => {
  const data = {}
  Object.defineProperties(data, {
    getItem: { value: (key) => data[key] },
    setItem: {
      value: (key, v) => {
        data[key] = v
      },
    },
    removeItem: { value: (key) => delete data[key] },
  })
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: data })
  try {
    const v = create()
    save(v)
    save({ ...create(), d: { ...starter, interval: 0 } })
    assert.deepEqual(
      recent().map((v) => v.id),
      [v.id],
    )
    erase(v.id)
    assert.equal(recent().length, 0)
  } finally {
    delete globalThis.localStorage
  }
})
