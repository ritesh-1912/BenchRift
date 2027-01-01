import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  config,
  valid,
  labs,
  sql,
  match,
  maya,
  baseline,
  scenario,
  decode,
  simulate,
  sizes,
  modes,
  boundary,
} from '../src/forge/query/model.ts'
import { fresh, records, verified } from '../src/forge/query/state.ts'
test('guided SQL maps only supported statements to controlled experiments', () => {
  for (const [lab, options] of labs.entries())
    for (const choice of options.keys()) {
      const c = config(lab, choice)
      assert.ok(valid(c))
      assert.equal(match(c, sql(c).replaceAll('\n', '  ') + ';'), choice)
      assert.equal(match(c, sql(c) + '; SELECT 1'), -1)
    }
  assert.equal(match(config(0, 3), sql(config(0, 4))), 4)
  assert.ok(!valid(config(0, 12)))
})
test('pagination boundaries leave room for twenty rows even at smallest scale', () => {
  for (const size of sizes)
    for (let depth = 1; depth <= 95; depth++) {
      const { id, stamp, offset } = boundary(config(3, 2, size, depth))
      assert.equal(id + offset, size + 1)
      assert.equal(stamp, Math.floor(id / 7))
      assert.ok(id >= 21 && id < size)
    }
})
test('reference replay and two winning designs', () => {
  const original = simulate(baseline, 10000, 0)
  assert.deepEqual(
    [original.calls, original.p95, original.frames[60].connections, original.score],
    [1001, 12800, 500, 0],
  )
  for (const mode of modes.keys()) {
    const ref = simulate(maya, 10000, mode),
      batch = simulate([2, 1, 1, 2], 10000, mode)
    assert.ok(ref.safe && batch.safe)
    assert.equal(ref.p95, mode === 4 ? 98 : 84)
    assert.equal(batch.p95, mode === 4 ? 91 : 77)
    assert.equal(ref.success, 100)
    assert.equal(ref.frames.length, 121)
  }
  assert.equal(simulate([4, 2, 1, 2], 1000000, 0).score, 0)
})
test('incorrect results disqualify every combination in every battle', () => {
  for (const mode of modes.keys())
    for (const x of labs[0].keys())
      for (const y of labs[1].keys())
        for (const z of labs[2].keys())
          for (const w of labs[3].keys()) {
            const a = simulate([x, y, z, w], 500000, mode)
            if (x === 3 || z === 2 || w !== 2 || x < 2) assert.equal(a.score, 0)
            assert.ok(a.frames.every((f) => f.cpu <= 100 && f.connections <= 500 && f.backlog >= 0))
          }
})
test('scenario changes never import proof or reuse incompatible pagination evidence', () => {
  const data = { p: maya, size: 10000, mode: 2, depth: 81, mutation: 1 }
  const s = scenario(maya, 10000, 2, 81, 1)
  assert.deepEqual(decode(s), data)
  for (const bad of ['QP1', s + '-0', s.replace('10000', '99999'), s.replace('81', '96')])
    assert.equal(decode(bad), null)
  const book = { ...fresh(), ...data }
  assert.ok(!verified(book).some(Boolean))
  book.runs = maya.map((v, i) => ({
    c: config(i, v, 10000, 81, 1),
    calls: 1,
    mismatch: 0,
    hidden: true,
  }))
  assert.ok(verified(book).every(Boolean))
  assert.equal(records({ ...book, mutation: 0 })[3], undefined)
  assert.ok(!verified({ ...book, size: 1000 }).some(Boolean))
})
