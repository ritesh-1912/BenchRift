import test from 'node:test'
import assert from 'node:assert/strict'
import {
  batchSize,
  checkResult,
  order,
  sizes,
  summarize,
  validate,
  workload,
} from '../src/benchmark/experiment.ts'
import { strategies } from '../src/model.ts'

test('the hot keys stay fixed and cold keys never repeat in a run', () => {
  for (const rows of sizes) {
    for (let hits = 0; hits <= 100; hits += 5) {
      const config = { rows, hits, rounds: 9 }
      validate(config)
      const hot = workload(config, 0).filter((k) => k.hot)
      const cold = new Set()
      for (let round = 0; round <= 9; round++) {
        const items = workload(config, round)
        assert.equal(new Set(items.map((k) => k.sku)).size, batchSize)
        assert.deepEqual(
          items.filter((k) => k.hot),
          hot,
        )
        assert.equal(hot.length, hits / 5)
        for (const { sku, hot } of items) {
          assert.ok(sku >= 0 && sku < rows)
          assert.ok(!cold.has(sku))
          if (!hot) cold.add(sku)
        }
      }
    }
  }
})
test('the starting strategy rotates evenly', () => {
  const cycle = [order(1), order(2), order(3)]
  for (let position = 0; position < 3; position++) {
    assert.deepEqual(new Set(cycle.map((keys) => keys[position])), new Set(strategies))
  }
})
test('invalid runs, wrong products and wrong prices fail validation', () => {
  for (const invalid of [
    { rows: 1 },
    { rows: 1100000 },
    { hits: -5 },
    { hits: 67 },
    { rounds: 0 },
  ]) {
    assert.throws(() => validate({ rows: 100000, hits: 65, rounds: 6, ...invalid }))
  }
  checkResult(43, 43, 1832)
  assert.throws(() => checkResult(43, 44, 1832))
  assert.throws(() => checkResult(43, 43, 0))
})
test('summary preserves sample order and handles odd and even lengths', () => {
  const samples = [0.7, 0, 0.2, 0.4]
  assert.deepEqual(summarize(samples.slice(0, 3)), { min: 0, max: 0.7, median: 0.2 })
  assert.ok(Math.abs(summarize(samples).median - 0.3) < 1e-10)
  assert.deepEqual(samples, [0.7, 0, 0.2, 0.4])
})
