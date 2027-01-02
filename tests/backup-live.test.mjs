import test from 'node:test'
import assert from 'node:assert/strict'
import { simulate } from '../src/liveops/backup/engine.ts'
import { chain, quote, defaults, parse, annual, policy } from '../src/liveops/backup/model.ts'
import { rescue } from '../src/liveops/backup/journal.ts'
const run = (t, steps, mode = 0) =>
  simulate(
    parse(JSON.stringify({ t, mode, actions: steps.map(([op, v = 0, t = 0]) => ({ op, v, t })) })),
  )
const contain = [2, 3, 4].map((i) => ['contain', i])
const setup = (mode = 0) => [
  ...contain,
  ['vault', 25],
  ['vault', 27],
  ['point', [121, 138, 165][mode]],
  ['setting', 2],
  ['setting', 12],
  ['restore'],
]
const safe = (t) => [
  ...[0, 1, 2, 3, 4].map((i) => ['guard', i, t]),
  ['replay', 0, t],
  ['verify', 0, t],
]
const reopen = (t) => Array.from({ length: 5 }, () => ['advance', 0, t])
const protect = (t) => [
  ...[40, 50, 60, 71, 81, 90, 101, 112].map((v) => ['setting', v, t]),
  ['drill', 10, t],
  ['year', 0, t],
]
test('a complete last file can depend on a missing incremental', () => {
  assert.deepEqual(
    chain(25, 0).map((x) => x.id),
    [21, 22, 23, 24, 25],
  )
  assert.equal(quote(defaults, 25, 0, -121).issue, 'File missing')
  assert.equal(quote(defaults, 29, 0, -121).issue, 'Backup newer than target')
  assert.equal(quote(defaults, 27, 0, -121).size, 766)
  assert.equal(quote(defaults, 27, 0, -121).issue, '')
  assert.equal(quote(defaults, 27, 0, -1500).issue, 'Backup newer than target')
  assert.equal(quote(defaults, 29, 2, 0).issue, 'Region offline')
})
test('queue and containment change impact', () => {
  assert.equal(run(10, []).damaged, 2400800)
  assert.equal(run(10, contain).queue, 400)
  assert.equal(run(10, [['contain', 1]]).rejected, 400)
  assert.equal(run(10, setup().slice(3)).started, -1)
})
test('fast file restore leaves a ledger to reconstruct', () => {
  const s = run(207, setup())
  assert.equal(s.finish, 207)
  assert.equal(s.progress, 100)
  assert.equal(s.queue, 8280)
  assert.equal(s.errors[0], 18420)
  assert.equal(s.verified, false)
  assert.equal(run(206, [...setup(), ...safe(206)]).ran, false)
})
test('blind replay brings the maintenance job back and blocks rollout', () => {
  const s = run(207, [...setup(), ['replay', 0, 207], ['verify', 0, 207], ...reopen(207)])
  assert.deepEqual(s.errors, [0, 84, 6680000, 12, 2400000, 248, 248, 0])
  assert.equal(s.traffic, 0)
})
test('excluding the job cannot fix a snapshot taken after the damage', () => {
  const s = run(500, [...contain, ['vault', 29], ['restore'], ...safe(500)])
  assert.equal(s.evidence.corrupt, 2400000)
  assert.equal(s.verified, false)
})
test('each rescue rule protects a distinct part of the ledger', () => {
  for (let i = 0; i < 5; i++) {
    const e = rescue(
      2,
      Array.from({ length: 5 }, (_, j) => i !== j),
      false,
    )
    assert.ok(e[['corrupt', 'duplicates', 'orphans', 'refunds', 'gaps'][i]] > 0)
  }
})
for (let mode = 0; mode < 3; mode++)
  test('full recovery with verified payments in mode ' + mode, () => {
    const steps = [...setup(mode), ...safe(207), ...reopen(207), ...protect(207)]
    const s = run(207, steps, mode)
    assert.equal(s.score, 1000)
    assert.equal(s.queue, 0)
    assert.equal(s.released, 207 * (40 + mode * 20))
    assert.equal(s.report.passes, 40)
    assert.deepEqual(s, run(207, steps, mode))
    assert.equal(run(200, steps, mode).verified, false)
    assert.equal(run(210, [...steps, ['setting', 100, 210]], mode).report, null)
  })
test('a new replay, loss of containment or an aborted canary revokes verification', () => {
  const steps = [...setup(), ...safe(207)]
  for (const suffix of [
    [['guard', 1, 207]],
    [['contain', 5, 207]],
    [
      ['advance', 0, 207],
      ['abort', 0, 207],
    ],
  ]) {
    const s = run(207, [...steps, ...suffix])
    assert.equal(s.verified, false)
    assert.equal(s.traffic, 0)
    assert.equal(s.queue, 8280)
  }
})
test('a missed recovery objective costs the rollout points', () => {
  const s = run(1250, [...setup(), ...safe(1250), ...reopen(1250), ...protect(1250)])
  assert.equal(s.score, 900)
})
test('default plan cannot survive a full year', () => {
  assert.ok(annual(defaults, 1200).passes < 40)
  assert.ok(policy(defaults, 1200).tests.some((x) => !x.pass))
})
test('malformed replay files are rejected', () => {
  for (const actions of [
    [['constructor']],
    [['vault', 30]],
    [['setting', 103]],
    [['point', 7201]],
    [
      ['advance', 0, 9],
      ['abort', 0, 8],
    ],
  ])
    assert.throws(() => run(9, actions))
})
