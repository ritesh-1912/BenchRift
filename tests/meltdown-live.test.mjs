import test from 'node:test'
import assert from 'node:assert/strict'
import {
  initial,
  parse,
  encodeRoute,
  decodeRoute,
  allocate,
  environment,
  metrics,
  game,
  defaults,
  protectedPolicy,
  openingRoute,
} from '../src/liveops/meltdown/model.ts'
import { simulate } from '../src/liveops/meltdown/engine.ts'
const run = (steps, t = 42, mode = 0) =>
  simulate(
    parse(JSON.stringify({ mode, t, actions: steps.map(([op, v = 0, t = 12]) => ({ op, v, t })) })),
  )
const adaptive = encodeRoute(5, 80, 15)
const evidence = [0, 1, 2, 3, 4].flatMap((i) => [
  ['query', i],
  ['resolve', [0, 6, 2, 3, 14][i]],
])
const full = [
  ['attach'],
  ['inspect'],
  ...evidence,
  ['batch'],
  ['preset'],
  ['route', adaptive],
  ...Array.from({ length: 8 }, (_, i) => ['fallback', i * 3 + 1]),
  ['game', 10],
]
test('meltdown opens with lost responses and constrained checkout', () => {
  const s = simulate(initial)
  assert.equal(s.m.rate, 42.8)
  assert.equal(s.m.p95, 28400)
  assert.equal(s.m.pool, 94)
  assert.equal(s.m.retries, 6864)
  assert.equal(s.pending, 12840)
})
test('all payment shares including 100% round-trip through replay encoding', () => {
  for (let strategy = 0; strategy < 6; strategy++)
    for (let a = 0; a <= 100; a++)
      for (let b = 0; b <= 100 - a; b++) {
        assert.deepEqual(decodeRoute(encodeRoute(strategy, a, b)), { strategy, a, b })
      }
  for (const [a, b] of [
    [100, 0],
    [0, 100],
    [0, 0],
  ])
    assert.equal(run([['route', encodeRoute(0, a, b)]]).route, encodeRoute(0, a, b))
})
test('manual backup overload and unsupported wallet traffic are visible', () => {
  const e = environment(10, 0, -1)
  for (const i of [1, 2]) {
    const m = metrics(
      defaults,
      e,
      allocate(encodeRoute(0, 0, i === 1 ? 100 : 0), e, false),
      false,
      Array(8).fill(0),
    )
    assert.ok(m.overloaded)
    assert.equal(m.unsupported, i === 2 ? 800 : 0)
  }
})
test('pending payment status needs proof and matching remedy', () => {
  assert.equal(run([['resolve']]).done[0], false)
  assert.equal(
    run([
      ['query', 1],
      ['resolve', 1],
    ]).done[1],
    false,
  )
  assert.equal(run([['hook', 2]]).checked[2], false)
  assert.equal(run([['hook', 2, 60]], 60).checked[2], true)
  assert.equal(run([['retry', 0]]).damage, 0)
  const bad = run([['retry', 5], ...full])
  assert.ok(bad.damage)
  assert.ok(!bad.batch && bad.score < 1000)
})
test('PayNova trips, probes, opens again and briefly recovers in Nightmare', () => {
  const steps = [['preset']]
  assert.equal(run(steps, 15).phase, 0)
  assert.equal(run(steps, 16).phase, 1)
  assert.equal(run(steps, 36).phase, 2)
  assert.equal(run(steps, 41).phase, 1)
  assert.equal(run(steps, 170, 2).phase, 0)
  assert.notEqual(run(steps, 200, 2).phase, 0)
})
test('completed adaptive rollout, valid evidence and all ten faults earn full credit', () => {
  const s = run(full)
  assert.deepEqual(s.m.load, [0, 2400, 1600])
  assert.equal(s.m.fee, 2.1)
  assert.equal(s.m.ok, 4000)
  assert.equal(s.pending, 1)
  assert.equal(s.score, 1000)
  assert.ok(run(full, 41).score < 1000)
  assert.ok(run([...full, ['inject', 2]]).score < 1000)
  assert.ok(run([...full, ['fallback', 0]]).score < 1000)
  assert.equal(run(full, 42, 2).score, 1000)
})
test('game day reports constrained service under fivefold traffic', () => {
  const s = game(protectedPolicy, adaptive, Array(8).fill(1))
  assert.equal(s.length, 10)
  assert.equal(s[0].held, 16000)
  assert.equal(s[4].ok, 2800)
  assert.equal(s[7].ok, 3200)
  assert.ok(s.every((x) => x.pass))
  assert.ok(game(defaults, openingRoute, Array(8).fill(0))[2].duplicates > 0)
})
test('malformed and unsorted payment histories are rejected', () => {
  for (const steps of [
    [['route', encodeRoute(1, 90, 80)]],
    [['policy', 129]],
    [['query', 5]],
    [
      ['retry', 1, 60],
      ['game', 0, 40],
    ],
    [['garbage']],
    Array(601).fill(['attach']),
  ])
    assert.throws(() => run(steps))
})
