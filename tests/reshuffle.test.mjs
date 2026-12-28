import test from 'node:test'
import assert from 'node:assert/strict'
import {
  preset,
  layout,
  moved,
  size,
  stable,
  methods,
  validPlan,
  cycle,
} from '../src/studio/placement.ts'
import { runReshuffle, script } from '../src/studio/reshuffle.ts'
import {
  part,
  wire,
  parseProject,
  problems,
  addReplica,
  connectionError,
} from '../src/studio/graph.ts'
import { simulate } from '../src/studio/engine.ts'
const run = (lesson = 0, level = 0, patch = {}) =>
  runReshuffle({ lesson, p: { ...preset(lesson, level), ...patch }, actions: script(lesson) })
const sample = (r, t) => r.frames[t / 100]

test('Adding D changes the divisor. BR-6901 moves from C to an empty D on East only', () => {
  const [a, b, c] = [0, 1, 2].map((level) => run(0, level))
  assert.deepEqual(
    [a, b, c].map((r) => [r.stats.changes, r.stats.queries, r.stats.peak, r.stats.p95]),
    [
      [7449, 7255, 1474, 2000],
      [1524, 1473, 321, 205],
      [2471, 2441, 509, 100],
    ],
  )
  assert.equal(sample(a, 4000).state[3], 'Starting')
  assert.equal(sample(a, 4400).registry, 7)
  assert.equal(sample(a, 4500).registry, 15)
  assert.equal(a.firstSplit, 4600)
  assert.deepEqual(sample(a, 4600).routes, [15, 7])
  assert.equal(sample(a, 4600).delta, 7449)
  assert.equal(sample(a, 5100).delta, 0)
  assert.equal(sample(a, 4600).cached[3], 0)
  assert.ok(sample(a, 4700).cached[3] > 0)
  for (const r of [a, b, c]) {
    assert.equal(r.stats.total, 17250)
    const v = r.visits[6900]
    assert.deepEqual([v.k, v.id, v.at, v.router], [0, 6901, 4600, 0])
    assert.deepEqual([v.primary, v.n, v.end], r === a ? [3, 3, 4700] : [2, 2, 4605])
    assert.deepEqual(
      r.visits.map((v) => [v.at, v.k]),
      a.visits.map((v) => [v.at, v.k]),
    )
  }
  assert.ok(b.stats.imbalance > 39 && c.stats.imbalance < 6)
})
test('Only D can take ownership from surviving nodes under consistent and rendezvous routing', () => {
  for (const method of ['Consistent hashing', 'Rendezvous']) {
    const p = { ...preset(0, 2), method }
    const a = layout(p, 7),
      b = layout(p, 15),
      c = layout(p, 13)
    assert.equal(moved(a, b), b.counts[3])
    assert.equal(moved(b, c), b.counts[1])
    assert.equal(
      c.counts.reduce((s, v) => s + v),
      size,
    )
    assert.deepEqual(a.owners, layout(p, 7).owners)
    const heavy = layout({ ...p, weights: [1, 1, 1, 4, 1, 1] }, 15)
    assert.ok(heavy.counts[3] > b.counts[3])
    assert.equal(moved(b, heavy), heavy.counts[3] - b.counts[3])
  }
})
test('All five incidents are solvable with real queues, stable identities and bounded database work', () => {
  for (let i = 0; i < 5; i++)
    for (let level of [0, 2]) {
      const r = run(i, level)
      assert.equal(r.stats.won, level === 2)
      const end = r.frames.at(-1)
      assert.equal(end.queue + end.waiting.reduce((sum, n) => sum + n, 0), 0)
      assert.equal(r.visits.filter((v) => v.failed).length, r.stats.failed)
      assert.equal(
        r.visits.filter((v) => v.db >= 0).length,
        r.frames.reduce((s, f) => s + f.reads, 0),
      )
      assert.equal(r.visits.filter((v) => v.db < 0 && !v.failed).length, r.stats.hits)
      assert.ok(
        r.frames.every((f) => f.reads <= 100 && f.active.every((n, j) => n <= r.rates[j] / 10)),
      )
      assert.ok(
        r.visits.every(
          (v) =>
            v.end > v.at &&
            v.end <= end.at &&
            (v.failed ||
              ((1 << v.n) & v.mask &&
                v.start >= v.at &&
                (v.db < 0 ? v.end === v.start + 5 : v.end === v.db + 100 && v.db >= v.start))),
        ),
      )
    }
})
test('Delayed registry entries can be masked by local health checks or retried', () => {
  const a = run(1),
    b = run(1, 0, { probe: 100 }),
    c = run(1, 0, { retry: true })
  assert.equal(a.stats.failed, 251)
  assert.equal(sample(a, 4000).real, 5)
  assert.equal(sample(a, 4000).registry, 7)
  assert.equal(sample(a, 4500).registry, 5)
  assert.equal(sample(b, 4000).routes[0], 5)
  assert.equal(b.stats.failed, 0)
  assert.equal(c.stats.stale, a.stats.stale)
  assert.equal(c.stats.failed, 0)
  assert.ok(c.visits.some((v) => v.reason.startsWith('Retry after')))
})
test('A popular product can overload a balanced ring. Adaptive copies keep queues small', () => {
  const a = run(3),
    c = run(3, 2)
  assert.equal(c.visits.filter((v) => v.k === 0 && v.at >= 4000).length, 3600)
  assert.equal(new Set(c.visits.filter((v) => v.k === 0).map((v) => v.n)).size, 3)
  assert.ok(a.stats.imbalance < 5 && a.stats.largestQueue > 1700)
  assert.ok(c.stats.largestQueue < 10)
})
test('Seven methods route reproducibly. Request-based policies have no fictional ownership', () => {
  for (const method of methods) {
    const r = run(0, 1, { method })
    assert.equal(r.stats.changes !== null, stable(r.input.p))
    assert.deepEqual(run(0, 1, { method }).stats, r.stats)
  }
  assert.deepEqual(
    cycle({ ...preset(0), method: 'Weighted round robin', weights: [2, 1, 3, 1, 1, 1] }, [0, 1, 2]),
    [0, 0, 1, 2, 2, 2],
  )
})
test('Draining completes accepted work. A crash loses queued calls. Empty pools fail explicitly', () => {
  const p = { ...preset(2), push: true, delay: 0, skew: 0 }
  const stop = (type) =>
    runReshuffle({ lesson: 2, p, actions: [{ type, n: 2, at: 4000 }], sandbox: true })
  const drain = stop('Drain'),
    crash = stop('Crash')
  assert.equal(drain.stats.failed, 0)
  assert.equal(sample(drain, 4000).state[2], 'Draining')
  assert.equal(drain.frames.at(-1).state[2], 'Offline')
  assert.ok(crash.stats.failed > 0)
  const none = runReshuffle({
    lesson: 0,
    p,
    actions: [0, 1, 2].map((n) => ({ type: 'Drain', n, at: 0 })),
    sandbox: true,
  })
  assert.equal(none.stats.failed, none.stats.total)
  assert.equal(none.stats.won, false)
})
test('Static Studio graphs accept only compatible discovery wires and validate persisted plans', () => {
  for (const kind of ['balance', 'hash', 'pool']) {
    const [c, h, a, b, r, reg, probe] = [
      'client',
      kind,
      'api',
      'api',
      'reply',
      'registry',
      'checker',
    ].map((s, i) => part(s, i * 170, 0))
    const g = {
      name: 'Shop',
      parts: [c, h, a, b, r, reg, probe],
      wires: [
        wire(c, h),
        wire(h, a),
        wire(h, b),
        wire(a, r),
        wire(b, r),
        wire(reg, h, 'control'),
        wire(probe, h, 'control'),
      ],
    }
    const load = { pattern: 'steady', count: 100 }
    const json = () => JSON.stringify({ version: 1, name: 'Shop', graphs: [g], load })
    h.distribution = preset(0, 2)
    assert.deepEqual(problems(g), [])
    assert.ok(connectionError(g, wire(reg, a, 'control')))
    assert.deepEqual(parseProject(json()).graphs[0], g)
    const frame = simulate(g, load).frames.at(-1)
    assert.equal(frame.complete, 100)
    assert.equal(frame.stats[a.id].received + frame.stats[b.id].received, 100)
    assert.equal(frame.stats[reg.id].received, 0)
    assert.deepEqual(problems(addReplica(g, h.id, a.id)), [])
    for (const bad of [
      { method: 'bad' },
      { vnodes: 0 },
      { points: [1] },
      { heartbeat: 110 },
      { weights: [1, 2, 3, 4, 5, 6] },
      { push: 1 },
    ]) {
      h.distribution = { ...preset(0), ...bad }
      assert.equal(validPlan(h.distribution), false)
      assert.throws(() => parseProject(json()))
    }
  }
})
test('Custom replays keep sparse arrivals past ten seconds and use the supplied capacities', () => {
  const arrivals = []
  arrivals[0] = 3
  arrivals[120] = 5
  const r = runReshuffle({
    lesson: 0,
    p: preset(0),
    design: { arrivals, name: 'Demo', rates: [10, 20], names: ['East', 'West'] },
    actions: [],
  })
  assert.equal(r.stats.total, 8)
  assert.equal(r.startMask, 3)
  assert.equal(r.stats.won, false)
  assert.equal(r.visits.at(-1).at, 12000)
  assert.ok(r.frames.every((f) => f.active[0] <= 1 && f.active[1] <= 2))
})
