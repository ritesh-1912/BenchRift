import test from 'node:test'
import assert from 'node:assert/strict'
import {
  original,
  review,
  defaults,
  cost,
  breaking,
  checkGraph,
  probe,
  harden,
} from '../src/review/model.ts'
import { search, apply, enumerate, interpret, standard } from '../src/review/search.ts'

const base = original(),
  g = defaults
const options = search(base, g, standard)
const balanced = apply(base, options.best[0])

test('Opening, cold cache and budget expose independent failures', () => {
  const r = review(base, g)
  assert.equal(cost(base), 655)
  assert.equal(r.peak.p95, 184)
  assert.deepEqual(
    [r.cold.completed, r.cold.accepted, r.cold.rows.find((row) => row.name === 'Database').dropped],
    [96250, 3750, 5000],
  )
  assert.deepEqual(
    r.list.filter((t) => !t.ok).map((t) => t.name),
    ['Cache at 85% or lower', 'Steady budget', 'Cold cache + spike'],
  )
  assert.equal(r.points, 70)
  assert.equal(
    r.categories.reduce((t, [, max]) => t + max, 0),
    100,
  )
  assert.equal(r.categories.find(([name]) => name === 'Observability')[2], null)
  assert.equal(r.findings[0].title, 'Database overloaded')
  assert.equal(r.spike.cost, 815)
  assert.equal(r.spike.read, 500000)
  assert.equal(r.offline.accepted, 0)
  assert.equal(r.peak.recovery, 12)
})

test('Bounded search keeps original inputs and separates over-budget trade-offs', () => {
  const snapshot = structuredClone(base)
  const a = search(base, g, standard)
  assert.deepEqual(a.best, options.best)
  assert.deepEqual([a.tested, a.valid, a.feasible, a.floor], [854, 240, 5, 580])
  assert.deepEqual(
    a.best.map((p) => [p.price, p.latency, p.reserve, p.ok]),
    [
      [600, 175, 7.9, true],
      [580, 186, 0.9, true],
      [750, 133, 34.4, false],
    ],
  )
  for (const [i, p] of a.frontier.entries()) {
    if (i) {
      assert.ok(p.price > a.frontier[i - 1].price)
      assert.ok(p.latency < a.frontier[i - 1].latency)
    }
    assert.ok(!a.points.some((q) => q.price < p.price && q.latency <= p.latency))
  }
  for (const p of a.best) {
    const next = apply(base, p),
      r = review(next, g)
    assert.equal(cost(next), p.price)
    assert.equal(r.pass, p.ok)
    assert.ok(r.safe && r.region)
  }
  assert.deepEqual(base, snapshot)
})

test('600-credit solution survives the full workload with a separate temporary charge', () => {
  const r = review(balanced, g)
  assert.equal(r.pass, true)
  assert.equal(r.points, 95)
  assert.equal(r.cold.p95, 210)
  assert.equal(r.spike.cost, 742)
  assert.equal(r.combined.accepted, 5000)
  assert.equal(r.combined.completed, 500000)
  assert.equal(r.combined.p95, 176)
  assert.equal(breaking(balanced, g).length, 40)
  assert.equal(breaking(balanced, g).find((p) => !p.ok).reads, 110000)
  assert.equal(breaking(base, g).find((p) => !p.ok).reason, 'Database')
  assert.equal(probe(balanced, { ...g, reads: 100 }).read, 100)
})

test('Critical risks block acceptance even with low latency and spare credits', () => {
  const d = structuredClone(balanced)
  d.schema.unique = false
  d.schema.expiry = false
  d.dedupe = false
  d.fleet.guard = false
  const r = review(d, g)
  assert.equal(r.critical, true)
  assert.equal(r.peak.missing, 40000)
  assert.equal(r.peak.repeat.count, 2)
  assert.equal(r.peak.collision.count, 2)
  assert.equal(r.pass, false)
  assert.equal(review(harden(d), g).pass, true)
  assert.equal(review(balanced, { ...g, recovery: 11 }).region, false)
  d.apis[3].path = '/not valid'
  assert.equal(review(harden(d), g).pass, false)
})

test('Search respects fixed servers, goals, unavailable solutions and cancellation boundaries', () => {
  assert.deepEqual(
    [0, 1, 2].map((depth) => enumerate(base, { ...standard, depth }).length),
    [80, 854, 5152],
  )
  const quick = { ...standard, depth: 0 }
  const lock = search(base, g, { ...quick, lock: true })
  assert.equal(lock.feasible, 0)
  assert.ok(lock.points.every((p) => p.servers === 75))
  assert.equal(search(base, g, { ...quick, goal: 1 }).best[0].price, 580)
  assert.equal(search(base, { ...g, budget: 500 }, quick).feasible, 0)
  assert.equal(search(base, { ...g, ms: 1 }, quick).best.length, 0)
  const counts = []
  search(base, g, quick, (n) => counts.push(n))
  assert.deepEqual(counts, [0, 40, 80])
})
test('Optimization requests only preview supported numeric targets', () => {
  const ask = (q) => interpret(q, base, g, standard)
  assert.equal(ask('reduce cost by 20%').g.budget, 524)
  assert.equal(ask('fastest reads under 600 credits').opt.goal, 2)
  assert.equal(ask('cheapest design for 125k reads').g.reads, 125000)
  assert.ok(ask('keep my servers').opt.lock)
  assert.equal(ask('1000001 reads'), undefined)
  assert.equal(ask('invent an answer'), undefined)
  assert.equal(g.budget, 600)
})

test('A paused database and an invalid graph cannot produce a passing design', () => {
  const d = structuredClone(balanced)
  d.graph.parts.find((n) => n.kind === 'db').outage = true
  assert.equal(review(d, g).list[4].ok, false)
  d.graph.wires = []
  assert.ok(checkGraph(d.graph).length)
  assert.throws(() => review(d, g))
})
