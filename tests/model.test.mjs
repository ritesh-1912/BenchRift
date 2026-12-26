import test from 'node:test'
import assert from 'node:assert/strict'
import { decide, defaults, firstMiss, latency, strategies } from '../src/model.ts'
import { encode, decode, readRuns } from '../src/runs.ts'

test('growing traffic changes the simplest feasible strategy', () => {
  for (const [traffic, pick] of [
    [100, 'scan'],
    [700, 'index'],
    [1100, 'cache'],
  ]) {
    assert.equal(decide({ ...defaults, traffic }).pick, pick)
  }
  assert.equal(decide({ ...defaults, traffic: 1100, hits: 0 }).pick, undefined)
})
test('a cache miss adds overhead, a full hit removes catalog dependency', () => {
  const misses = latency({ ...defaults, hits: 0 })
  assert.ok(misses.cache > misses.index)
  const hits = { ...defaults, hits: 100 }
  assert.equal(latency(hits).cache, latency({ ...hits, catalog: 5000 }).cache)
})
test('first miss agrees with an exhaustive search for all catalog steps', () => {
  for (let catalog = 100; catalog <= 5000; catalog += 100) {
    for (const hits of [0, 65, 100])
      for (const target of [25, 150, 400]) {
        const input = { ...defaults, catalog, hits, target }
        const rows = Array.from({ length: 1201 }, (_, rate) => latency(input, rate))
        for (const key of strategies) {
          const index = rows.findIndex((row) => row[key] > target)
          assert.equal(firstMiss(input, key), index === -1 ? null : index)
        }
      }
  }
})
test('meeting a target exactly qualifies', () => {
  assert.equal(decide({ ...defaults, traffic: 0, catalog: 1500, target: 50 }).pick, 'scan')
})
test('share links round trip, invalid inputs are rejected', () => {
  assert.deepEqual(decode(encode(defaults)), defaults)
  for (const bad of [{ hits: 101 }, { catalog: -100 }, { target: 27 }, { traffic: 1.2 }])
    assert.equal(decode(encode({ ...defaults, ...bad })), null)
  assert.equal(decode('?v=2'), null)
  assert.equal(decode('?v=1&hits=50'), null)
})
test('broken browser storage is ignored', () => {
  const run = { time: 100, input: defaults }
  assert.deepEqual(readRuns('invalid'), [])
  assert.deepEqual(readRuns(JSON.stringify([null, {}, run])), [run])
})
