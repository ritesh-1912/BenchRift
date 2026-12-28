import test from 'node:test'
import assert from 'node:assert/strict'
import { cacheSnapshot, cacheTrace, simulateCache, kb, price } from '../src/studio/cacheModel.ts'
import { cachePreset, validCache, choices } from '../src/studio/cachePolicy.ts'
import { part, wire, parseProject, problems } from '../src/studio/graph.ts'
import { simulate } from '../src/studio/engine.ts'

const run = (lesson, level = 0, opts = {}, actions = []) =>
  simulateCache({ lesson, p: { ...cachePreset(lesson, level), ...opts }, actions })

test('At midnight 1,000 readers contend for the same product. BR-2000 is last in line', () => {
  const [a, b, c] = [0, 1, 2].map((i) => run(0, i))
  for (const r of [a, b, c]) {
    assert.equal(r.stats.total, 14900)
    assert.equal(r.visits[1999].at, 2000)
    assert.equal(r.visits[1999].k, 0)
    assert.deepEqual(
      r.visits.map((v) => [v.at, v.k]),
      a.visits.map((v) => [v.at, v.k]),
    )
  }
  const queue = cacheSnapshot(a, 2000)
  assert.deepEqual([queue.started, queue.running, queue.waiting], [100, 100, 900])
  assert.equal(cacheSnapshot(b, 2000).started, 1)
  assert.deepEqual(
    [a, b, c].map((r) => [
      r.visits[1999].end,
      r.stats.queries,
      r.stats.dup,
      r.stats.p95,
      r.stats.hits,
    ]),
    [
      [3000, 9223, 9125, 7590, 5677],
      [2100, 196, 0, 100, 12611],
      [2005, 82, 0, 5, 14898],
    ],
  )
  assert.equal(c.reads.filter((q) => q.purpose === 'Warm').length, 80)
})

test('All five incidents drain every request and trace every millisecond, even at a shared handoff', () => {
  for (let lesson = 0; lesson < 5; lesson++)
    for (let level = 0; level < 3; level++) {
      const r = run(lesson, level)
      if (level !== 1) assert.equal(r.stats.won, level === 2)
      const s = cacheSnapshot(r, r.end)
      assert.deepEqual(
        [s.replies, s.running, s.waiting, s.busy.size, s.hits, s.stale],
        [r.stats.total, 0, 0, 0, r.stats.hits, r.stats.stale],
      )
      assert.ok(r.events.every((e, i) => !i || e.at >= r.events[i - 1].at))
      for (const v of r.visits) {
        assert.ok(v.end > v.at)
        const spans = cacheTrace(r, v).spans.slice(1)
        assert.equal(
          spans.reduce((sum, e) => sum + e.end - e.start, 0),
          v.end - v.at,
        )
      }
    }
})

test('Invalidation needs a version check when a slow read overlaps the sale', () => {
  const [a, b, c] = [0, 1, 2].map((i) => run(1, i))
  assert.equal(price(0, 17), 4999)
  assert.equal(price(0, 18), 3999)
  assert.equal(cacheSnapshot(a, 2050).mem.has(0), false)
  assert.equal(cacheSnapshot(a, 2100).mem.get(0).v, 17)
  assert.deepEqual(
    [a.stats.staleFills, a.stats.stale, a.stats.incorrect, b.stats.stale],
    [1, 2, 1, 42],
  )
  assert.deepEqual(
    [c.stats.prevented, c.stats.stale, c.stats.incorrect, c.stats.oversold],
    [1, 0, 0, 0],
  )
  assert.equal(cacheSnapshot(c, 2250).mem.get(0).v, 18)
})

test('A writer crash can lose an acknowledged write before its scheduled commit', () => {
  const write = 'Write-behind'
  const before = run(1, 0, { write }, [{ type: 'Crash writer', k: 0, at: 2100 }])
  const after = run(1, 0, { write }, [{ type: 'Crash writer', k: 0, at: 2600 }])
  assert.deepEqual([before.stats.lost, after.stats.lost], [1, 0])
  assert.equal(cacheSnapshot(after, 2550).db.get(0), 18)
})

test('Eviction is reproducible and never exceeds 1 MB even when demand moves', () => {
  for (const eviction of choices.eviction) {
    const r = run(2, 0, { eviction })
    assert.equal(r.size, 10000)
    assert.ok(r.stats.peak <= 1024)
    assert.deepEqual(r.stats, run(2, 0, { eviction }).stats)
    assert.ok(eviction === 'No eviction' ? r.stats.refused > 0 : r.stats.evicted > 0)
    for (const at of [0, 3000, 6000]) {
      const s = cacheSnapshot(r, at)
      assert.equal(
        s.used,
        [...s.mem.values()].reduce((sum, e) => sum + kb(e.k), 0),
      )
    }
  }
  assert.ok(run(2, 2).stats.after > run(2, 1).stats.after)
})

test('A missed event is replayed and all local copies converge', () => {
  const a = run(3),
    c = run(3, 2)
  assert.equal(cacheSnapshot(a, 2500).mem.get(3).v, 17)
  assert.deepEqual([a.stats.stale, c.stats.stale], [28, 2])
  for (const node of [1, 2, 3]) assert.equal(cacheSnapshot(c, 2500).mem.get(node).v, 18)
  assert.equal(run(3, 2, { replay: false }).stats.won, false)
})

test('A failed refresh recovers on a bounded retry and checkout protects stock', () => {
  const r = run(4, 2)
  assert.equal(r.reads.filter((q) => q.failed).length, 1)
  const [failed, replacement, extra] = r.reads.filter((q) => q.k === 1 && q.at >= 2000)
  assert.equal(extra, undefined)
  assert.equal(failed.failed, true)
  assert.equal(r.events.find((e) => e.label === 'Retry refresh').at, 2300)
  const affected = r.visits.filter((v) => v.k === 1 && v.at >= failed.at && v.at <= failed.end)
  assert.equal(affected.length, 35)
  assert.ok(affected.every((v) => v.job === replacement.id && v.end === replacement.end))
  assert.equal(r.stats.errors + r.stats.oversold + r.stats.stale, 0)
  assert.ok(run(4, 2, { retry: false }).stats.errors > 0)
})

test('Grace and early refresh do work in the background. A manual flush removes all copies', () => {
  const grace = run(0, 1, { stale: 500 })
  assert.ok(grace.stats.grace > 0)
  assert.equal(grace.visits[1999].source, 'Grace period')
  assert.ok(run(0, 1, { early: 200 }).reads.some((q) => q.purpose === 'Background' && q.at < 2000))
  const flushed = run(3, 0, {}, [{ type: 'Flush', at: 125, k: 0 }])
  assert.equal(cacheSnapshot(flushed, 124).mem.size, 64)
  assert.equal(cacheSnapshot(flushed, 125).mem.size, 0)
})

test('Studio preserves cache and control wires, validates imports and routes ordinary traffic', () => {
  const [c, l, s, d, r, ch, co] = [
    'client',
    'local',
    'shared',
    'db',
    'reply',
    'channel',
    'coordinator',
  ].map((kind, i) => part(kind, i * 175, 0))
  const g = {
    name: 'Shop',
    parts: [c, l, s, d, r, ch, co],
    wires: [
      wire(c, l),
      wire(l, r, 'hit'),
      wire(l, s, 'miss'),
      wire(s, r, 'hit'),
      wire(s, d, 'miss'),
      wire(d, r),
      wire(ch, l, 'control'),
      wire(co, s, 'control'),
    ],
  }
  l.caching = cachePreset(3, 2)
  const load = { pattern: 'steady', count: 100 }
  const json = () => JSON.stringify({ version: 1, name: 'Studio', graphs: [g], load })
  assert.deepEqual(problems(g), [])
  assert.deepEqual(parseProject(json()).graphs[0], g)
  const frame = simulate(g, load).frames.at(-1)
  assert.equal(frame.complete, 100)
  assert.equal(frame.stats[s.id].received, 35)
  for (const bad of [
    { ttl: -1 },
    { jitter: 1 },
    { read: 'unknown' },
    { guard: 0 },
    { timing: { engine: 'test', index: -1 } },
  ]) {
    l.caching = { ...cachePreset(0), ...bad }
    assert.equal(validCache(l.caching), false)
    assert.throws(() => parseProject(json()))
  }
})

test('Studio uses its own arrivals and local timings without claiming a challenge win', () => {
  const timing = { engine: 'local', index: 2.1, cache: 0.02, scan: 3, setup: 50, prefill: 10 }
  const r = simulateCache({
    lesson: 0,
    p: { ...cachePreset(0), timing },
    actions: [],
    custom: { name: 'Prices', capacity: 100, hits: 0, at: [0, 0, 100] },
  })
  assert.deepEqual(
    r.visits.map((v) => v.at),
    [0, 0, 100],
  )
  assert.deepEqual([r.slots, r.service, r.hit, r.stats.won], [10, 3, 1, false])
})
