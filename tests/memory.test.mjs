import test from 'node:test'
import assert from 'node:assert/strict'
import {
  simulate,
  original,
  maya,
  parse,
  fixes,
  validProof,
  checks,
  reference,
  clock,
} from '../src/forge/memory/model.ts'
import { benchmark } from '../src/forge/memory/arena.ts'
import { fresh, qualify, restore } from '../src/forge/memory/state.ts'
const broken = simulate(original),
  repair = { ...maya, policy: 2, limit: 256 },
  fixed = simulate(repair)
test('memory day balances the heap, models five crashes and preserves the reference workload', () => {
  assert.equal(broken.length, 289)
  assert.equal(clock(288), '24:00')
  assert.equal(clock(broken.find((f) => f.crashed).t), '07:35')
  for (const f of broken)
    assert.equal(
      f.used,
      f.mb.reduce((a, b) => a + b),
    )
  const f = broken.at(-1)
  assert.deepEqual(
    [f.crashes, f.total, f.failed, f.peak, f.worst],
    [5, 280080000, 648000, 4204, 1220],
  )
  assert.equal(f.total, fixed.at(-1).total)
  assert.deepEqual(broken, simulate(original))
})
test('manual GC reclaims only unreachable buffers, restart postpones the leak', () => {
  const gc = simulate({ ...original, gc: [85] }),
    restarted = simulate({ ...original, restart: [85] })
  assert.deepEqual([broken[85].live, broken[85].expired, broken[85].used], [50000, 152320, 3743])
  assert.equal(gc[85].expired, broken[85].expired)
  assert.equal(gc[85].freed, 29)
  assert.equal(gc[85].used, 3714)
  assert.ok(restarted[85].expired < broken[85].expired)
  assert.ok(restarted[90].expired > restarted[85].expired)
  assert.deepEqual(restarted[84], broken[84])
  assert.ok(!reference({ ...original, gc: [85] }))
})
test('repair editor recognizes only supported operations', () => {
  assert.equal(parse("window.removeEventListener( 'resize', render )", 1), true)
  assert.equal(parse('sessions.get(user.id)', 0), false)
  assert.equal(parse('sessions.clear()', 0), null)
  assert.equal(parse(fixes[0] + fixes[0], 0), null)
  const one = simulate({ ...original, code: [fixes[0], original.code[1]] })[85]
  assert.equal(one.expired, 0)
  assert.ok(one.views > 0)
})
test('capacity policies keep the cache bounded, TTL can exceed capacity', () => {
  for (const policy of [1, 2, 3, 5]) {
    const frames = simulate({ ...repair, policy, limit: 128 })
    assert.ok(frames.every((f) => f.entries <= 64 && f.hits <= f.reads))
  }
  assert.ok(simulate({ ...repair, policy: 4 }).some((f) => f.entries > 128))
  assert.ok(simulate({ ...repair, policy: 1 }).at(-1).hit < 80)
  assert.ok(simulate({ ...repair, repeat: 20 }).at(-1).hit < fixed.at(-1).hit)
})
test('multiple designs survive the full day, with distinct costs', () => {
  const m = simulate(maya).at(-1),
    f = fixed.at(-1)
  assert.ok(
    [m, f].every((x) => x.crashes === 0 && x.success === 100 && x.expired === 0 && x.views === 0),
  )
  assert.deepEqual([m.peak, f.peak, f.worst, f.hits, f.reads], [906, 970, 139, 41852, 46680])
  assert.ok(checks(repair, f).every((x) => x[1]))
  assert.ok(f.hit > m.hit)
})
test('benchmark validates every membership answer and completion survives a reload', () => {
  const proof = benchmark(() => {})
  assert.ok(validProof(proof))
  const b = {
    ...fresh(),
    proof,
    config: repair,
    snaps: [0, 85].map((t) => ({ config: original, frame: broken[t] })),
    level: 4,
    t: 288,
    passed: true,
    answers: [0, 1, 0, 1, 0],
    notes: 'Track the trade-off between hits and peak heap size.',
  }
  const end = fixed.at(-1)
  assert.ok(qualify(b, end))
  for (const change of [
    { notes: '' },
    { proof: [] },
    { t: 100 },
    { answers: [1, 1, 0, 1, 0] },
    { snaps: [] },
    { config: { ...repair, traffic: 120 } },
  ])
    assert.ok(!qualify({ ...b, ...change }, end))
  assert.deepEqual(restore(JSON.parse(JSON.stringify(b))), b)
  assert.deepEqual(restore({ ...b, config: { ...repair, limit: 0 } }), fresh())
  assert.ok(restore({ ...b, t: 0 }).passed)
})

test('LFU preserves oldest-first ties through catalog refresh under a heavy workload', () => {
  const f = simulate({ ...maya, traffic: 200, repeat: 20, limit: 1024, policy: 3 }).at(-1)
  assert.deepEqual([f.hits, f.evictions], [18479, 74369])
})
