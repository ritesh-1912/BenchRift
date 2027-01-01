import { test } from 'node:test'
import assert from 'node:assert/strict'
import { replay } from '../src/forge/ghost/replay.js'
import {
  original,
  maya,
  opening,
  sample,
  nightmare,
  settings,
  dna,
  decode,
  valid,
  generate,
  minimize,
  counter,
  schedules,
  quotas,
  challenge,
} from '../src/forge/ghost/model.ts'
import { experiment } from '../src/forge/ghost/batch.ts'

test('Opening race separates customer intent, storage and UI', () => {
  const r = replay(opening, original)
  assert.deepEqual(
    r.frames.map((x) => x.time),
    [0, 100, 180, 220, 800, 840],
  )
  assert.deepEqual(
    r.frames.map((x) => x.after.ui),
    [1, 1, 1, 5, 5, 2],
  )
  assert.equal(r.frames[4].conflict, 2)
  assert.equal(r.frames[5].conflict, 3)
  assert.equal(r.signature, 3)
  assert.equal(replay(opening, { ...original, cancel: true }).signature, 1)
  assert.equal(replay(opening, maya).signature, 0)
  assert.equal(
    replay({ ...opening, actions: [[0, 0, 45, 10, 2, 1], opening.actions[1]] }, original).signature,
    0,
  )
})
test('Late delivery can corrupt only the screen even if writes are ordered', () => {
  const t = { ...opening, actions: [[0, 0, 40, 800, 2, 1], opening.actions[1]] }
  assert.equal(replay(t, original).signature, 2)
  assert.equal(replay(t, { ...original, version: true }).signature, 2)
  assert.equal(replay(t, { ...original, sequence: true }).signature, 0)
})
test('Ties use send, commit, reply and input order', () => {
  const t = {
    ...opening,
    actions: [
      [0, 0, 10, 10, 2, 1],
      [0, 0, 10, 10, 3, 2],
      [0, 10, 10, 10, 4, 1],
    ],
  }
  assert.deepEqual(
    replay(t, original).frames.map((x) => [x.phase, x.id]),
    [
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 0],
      [1, 1],
      [1, 2],
      [2, 0],
      [2, 1],
      [2, 2],
    ],
  )
})
test('Every teaching fixture fails before repair and round-trips across GH1 and JSON', () => {
  for (const t of [opening, nightmare, ...Array.from({ length: 7 }, (_, k) => sample(k))]) {
    const a = replay(t, original)
    assert.ok(a.signature)
    assert.deepEqual(replay(decode(dna(t)), original), a)
    assert.deepEqual(decode(JSON.stringify(t)), t)
    assert.equal(replay(t, maya).signature, 0)
    a.frames.forEach((x, i) => {
      assert.ok(x.parent < i && x.conflict < i)
    })
  }
})
test('Recording validation rejects unknown, unordered, malformed and oversized schedules', () => {
  for (const x of [
    'GH2-1-0.0.10.10.1.1',
    '{}',
    'GH1-1-0.0.10.10.1.0',
    'GH1-0-8.1.2.3.4.1',
    'GH1-1-0.0.1.1.1.1-extra',
    JSON.stringify({ ...opening, actions: opening.actions.slice().reverse() }),
    JSON.stringify({ ...opening, actions: Array(25).fill(opening.actions[0]) }),
    'x'.repeat(12001),
  ])
    assert.equal(decode(x), null)
})
test('Failure minimizer drops noise and preserves every violated rule', () => {
  const t = {
    ...opening,
    actions: [...opening.actions, [3, 120, 5, 5, 1, 2], [6, 240, 10, 10, 1, 1]],
  }
  const m = minimize(t, original)
  assert.deepEqual(m.tape, opening)
  for (const t of [m.tape, nightmare]) {
    const { tape, target } = minimize(t, original)
    assert.equal(replay(tape, original).signature, target)
    for (const i of tape.actions.keys())
      assert.notEqual(
        replay({ ...tape, actions: tape.actions.filter((_, j) => i !== j) }, original).signature,
        target,
      )
  }
})
test('Exactly 18 of 20 like schedules lose one update before an atomic increment', () => {
  const orders = schedules()
  assert.equal(new Set(orders).size, 20)
  assert.equal(orders.filter((x) => counter(x, false).likes === 101).length, 18)
  assert.ok(orders.every((x) => counter(x, true).likes === 102))
})
test('Every injected schedule remains bounded, deterministic and replayable', () => {
  for (let k = 0; k < 7; k++)
    for (let profile = 0; profile < 6; profile++) {
      const s = {
        ...settings,
        profile,
        jitter: 1000,
        actions: 12,
        users: 8,
        slow: true,
        expire: true,
        refresh: true,
        duplicate: true,
        loss: true,
        interrupt: true,
        logging: true,
        stale: true,
      }
      const t = generate(4294967295, s, k)
      assert.ok(valid(t))
      assert.deepEqual(t, generate(4294967295, s, k))
      assert.equal(replay(t, original, false).signature, replay(t, original).signature)
      assert.equal(replay(t, maya, false).signature, 0)
    }
})
test('Batch boundaries do not change failures and captures reproduce', () => {
  const run = { s: settings, p: original, k: 0, total: 10000 }
  const step = experiment(run)
  step(103)
  const r = step(9897)
  assert.deepEqual(r, experiment(run)(10000))
  assert.ok(r.violations > 0 && r.captures.length > 0 && r.repeat === r.captures.length)
  for (const x of r.captures) assert.equal(replay(x.tape, original).signature, x.signature)
})
test('Logging changes the schedule without repairing the code', () => {
  const count = (logging) =>
    experiment({ s: { ...settings, logging, actions: 2 }, p: original, k: 0, total: 1000 })(1000)
      .violations
  assert.ok(count(false) > count(true))
  assert.ok(replay(opening, original).signature)
})
test('Million-execution baseline and repair use identical workloads and count each execution once', () => {
  const run = (p) => experiment({ s: settings, p, k: 0, total: 1000000 })(1000000)
  const a = run(original),
    b = run(maya)
  assert.deepEqual(a.counts, quotas)
  assert.deepEqual(a.counts, b.counts)
  assert.deepEqual([a.violations, a.p95, a.cost, a.pass], [463075, 240, 180, false])
  assert.deepEqual([b.violations, b.p95, b.cost, b.pass], [0, 240, 480, true])
  for (const x of a.captures) assert.deepEqual(challenge(x.index - 1, settings).tape, x.tape)
})
