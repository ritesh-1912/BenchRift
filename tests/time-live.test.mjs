import test from 'node:test'
import assert from 'node:assert/strict'
import {
  simulate,
  parse,
  initial,
  year,
  baseline,
  resilient,
  clock,
  causal,
  wallOrder,
  recorded,
  events,
} from '../src/liveops/time/model.ts'
function run(t, steps, mode = 0) {
  return simulate(
    parse(JSON.stringify({ mode, t, actions: steps.map(([op, v = 0, t = 30]) => ({ op, v, t })) })),
  )
}
const source = [
  ['diagnose', 1],
  ['source', 2],
]
const repair = [1, 2, 3, 4, 5, 6].map((n, i) => ['repair', 24 + n, 30 + 30 * Math.floor(i / 2)])
const route = [
  ['complaint'],
  ['compare'],
  ['order', 12534],
  ...repair.map((_, i) => ['measure', i + 1]),
  ...source,
  ...repair,
]
const verification = [0, 1, 2, 3, 4, 5].map((i) => ['probe', i, 120])
const policy = [...resilient.map((x, i) => ['policy', i * 10 + x, 120]), ['test', 0, 120]]
test('opening drift and midnight wrap use simulation time', () => {
  const s = simulate(initial)
  assert.equal(clock(780), '00:00:00')
  assert.equal(s.login, 61.4)
  assert.equal(s.checkout, 74.8)
  assert.equal(s.affected.length, 6)
  assert.equal(run(30, [], 2).affected.length, 7)
  assert.ok(run(50, []).nodes[1].offset > s.nodes[1].offset)
})
test('concurrent events allow more than one valid ordering', () => {
  assert.ok(recorded(3) < recorded(1))
  assert.equal(causal(wallOrder), false)
  assert.ok(causal([0, 1, 2, 5, 3, 4]) && causal([0, 1, 5, 2, 3, 4]))
  assert.equal(causal([0, 1, 1, 2, 3, 4]), false)
  for (const e of events)
    for (const p of e.parents) assert.ok(events[p].vector.every((v, i) => v <= e.vector[i]))
})
test('source diagnosis, drain capacity and isolation time gate recovery', () => {
  assert.equal(run(70, [['repair', 25]]).affected.length, 6)
  assert.equal(run(59, [...source, ['repair', 25], ['repair', 26], ['repair', 27]]).busy, 2)
  assert.equal(
    run(60, [...source, ['repair', 25], ['repair', 26], ['repair', 27]]).affected.length,
    4,
  )
  assert.equal(run(119, route).affected.length, 2)
  assert.equal(run(120, route).affected.length, 0)
})
test('live steps cost safety points, accelerated slew converges gradually', () => {
  const stepped = run(30, [...source, ['repair', 1]])
  assert.equal(stepped.nodes[1].offset, 0)
  assert.equal(stepped.damage, 1)
  const gradual = [...source, ['repair', 14]]
  assert.ok(Math.abs(run(45, gradual).nodes[2].offset) < 10)
  assert.equal(run(61, gradual).nodes[2].offset, 0)
})
test('all eight goals require verification and a mixed fault test', () => {
  const all = [...route, ...verification, ...policy]
  assert.equal(run(120, all).score, 1000)
  assert.equal(run(120, [...all, ['policy', 0, 120]]).score, 900)
  assert.equal(run(120, [...route, ...policy]).score, 875)
  assert.equal(
    run(780, [...route, ...verification.map(([op, v]) => [op, v, 780])], 1).goals[6],
    false,
  )
  assert.equal(run(30, all).score, 575)
})
test('annual baseline, comparisons and reproducible worst day', () => {
  const b = year(baseline, 0),
    r = year(resilient, 0)
  assert.equal(b.lost, 57600)
  assert.equal(r.lost, 2040)
  assert.equal(r.jobs + r.errors, 0)
  assert.equal(r.days.length, 33)
  assert.equal(new Set(r.days.map((x) => x.f)).size, 10)
  assert.equal(r.days[r.worst].impact, Math.max(...r.days.map((x) => x.impact)))
  assert.ok(r.pass && !b.pass && !year(resilient, 1).pass)
})
test('malformed imports never become active runs', () => {
  for (const steps of [
    [['policy', 89]],
    [['source', 3]],
    [['repair', 36]],
    [
      ['probe', 0, 40],
      ['test', 0, 20],
    ],
    [['unknown']],
    Array(601).fill(['compare']),
  ])
    assert.throws(() => run(150, steps))
  assert.deepEqual(parse(JSON.stringify(initial)), initial)
})
