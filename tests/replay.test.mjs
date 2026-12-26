import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  at,
  firstClear,
  link,
  original,
  readLink,
  replay,
  saleEnd,
  trace,
} from '../src/canvas/replay.ts'

test('the flash sale has two consistent paths for #87', () => {
  const { A, B, end } = replay(original)
  const a = at(A, saleEnd),
    b = at(B, saleEnd)
  assert.deepEqual(
    [a.reads, a.waiting.length, b.reads, b.hits, b.waiting.length, end],
    [80, 20, 35, 65, 0, 13],
  )
  assert.equal(trace(A, 87, 8).state, 'pending')
  assert.equal(a.waiting.indexOf(87), 6)
  assert.equal(trace(A, 87, 10).state, 'waiting')
  assert.equal(trace(B, 87, 10).state, 'done')
  assert.equal(B.requests[86].hit, true)
  assert.equal(A.requests[86].finish, 11)
  assert.equal(at(A, 13).waiting.length, 0)
  assert.equal(at(B, 13).cached, 0)
})
test('the threshold depends on timing, reader count and interruptions', () => {
  const waiting = (patch) => at(replay({ ...original, ...patch }).B, 10).waiting.length
  assert.equal(waiting({ hits: 19 }), 1)
  assert.equal(waiting({ hits: 20 }), 0)
  assert.equal(waiting({ cache: false }), 20)
  assert.equal(waiting({ cache: false, replica: true }), 0)
  assert.equal(waiting({ cache: false, outage: true }), 44)
  assert.equal(waiting({ burst: true }), 27)
  assert.equal(waiting({ burst: true, hits: 92 }), 0)
})
test('every request is counted exactly once, in arrival order, across scenarios', () => {
  for (const burst of [true, false])
    for (const outage of [true, false])
      for (const replica of [true, false])
        for (const capacity of [20, 80, 160])
          for (const hits of [0, 1, 42, 99, 100]) {
            const { A, B, end } = replay({ burst, outage, replica, capacity, hits, cache: true })
            for (const route of [A, B]) {
              for (let t = 0; t <= end; t++) {
                const f = at(route, t)
                assert.equal(f.reads + f.hits + f.waiting.length, f.arrived)
                assert.deepEqual(
                  f.waiting,
                  route.requests.filter((r) => r.arrival < t && r.finish > t).map((r) => r.id),
                )
                assert.ok(f.served <= (f.offline ? 0 : (capacity * route.readers) / 10))
              }
              assert.equal(at(route, end).reads + at(route, end).hits, 100)
            }
            assert.equal(at(B, end).hits, hits)
          }
})
test('shared moments round-trip, broken settings stay bounded', () => {
  const design = { ...original, burst: true, capacity: 20, hits: 10, outage: true }
  const hash = link(design, 12, 49)
  assert.deepEqual(readLink(hash), { design, tick: 12, id: 49 })
  for (const bad of [
    hash.replace('db=20', 'db=0'),
    hash + 'abc',
    link(design, 300, 0),
    '#canvas?v=3',
  ]) {
    assert.deepEqual(readLink(bad), readLink('#canvas'))
  }
})

test('the suggested cache rate is the first one that clears route B', () => {
  assert.equal(firstClear(original), 20)
  assert.equal(firstClear({ ...original, burst: true }), 92)
  assert.equal(firstClear({ ...original, replica: true }), 0)
  // At 58% hits, 25 reads still need service after 0.4 s, but only 24 slots remain.
  assert.equal(firstClear({ ...original, outage: true }), 59)
  for (const capacity of [20, 70, 80, 90, 120, 160])
    for (const burst of [false, true])
      for (const outage of [false, true])
        for (const replica of [false, true]) {
          const d = { ...original, capacity, burst, outage, replica }
          const hits = firstClear(d)
          assert.equal(at(replay({ ...d, hits }).B, 10).waiting.length, 0)
          if (hits > 0) assert.ok(at(replay({ ...d, hits: hits - 1 }).B, 10).waiting.length > 0)
        }
})
