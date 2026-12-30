import test from 'node:test'
import assert from 'node:assert/strict'
import { live, detect } from '../src/domains/catalog.ts'
import {
  official as b,
  invalid,
  parse,
  plan,
  report,
  network,
  run,
  practice,
  choose,
  clock,
  valid,
  loads,
  optimize,
  shares,
} from '../src/domains/stream/model.ts'
import { create, gate, proofKey, recent, save, erase } from '../src/domains/stream/projects.ts'
const d = plan(b, 2),
  safe = run(b, d)
test('Pulse accepts a custom load, flags conflicting or unsupported values and keeps ambiguous domains separate', () => {
  assert.ok(live('stream'))
  assert.equal(detect('The Final Whistle').id, 'stream')
  assert.equal(detect('messaging and video'), undefined)
  assert.deepEqual(
    parse(
      'Streaming for 12 million concurrent viewers in 1080p under six seconds for 3,000 credits',
    ).found,
    b,
  )
  assert.equal(parse('Streaming for 3.5m viewers in 4K').found.viewers, 3500000)
  assert.ok(parse('5m viewers and 7m fans').issue)
  for (const patch of [{ delay: NaN }, { quality: 900 }, { budget: -1 }, { viewers: 0 }])
    assert.ok(invalid({ ...b, ...patch }))
  assert.ok(!valid({ ...d, sites: [true] }))
})
test('The football clock, crowd and scheduled faults agree', () => {
  assert.equal(clock(210), '90:30')
  assert.equal(clock(300), '92:00')
  assert.deepEqual(
    [0, 60, 120, 180].map((t) => safe.nets[t].viewers),
    [5e6, 8e6, 10e6, 12e6],
  )
  assert.equal(safe.nets[140].clients[1].j, -1)
  assert.equal(safe.nets[141].clients[1].j, 2)
  assert.equal(safe.nets[210].clients[1].j, 1)
  assert.equal(safe.nets[160].slow, true)
  assert.equal(safe.nets[195].slow, false)
  assert.ok(safe.nets[90].clients[1].speed < safe.nets[89].clients[1].speed)
})
test('A shield removes repeated origin fetches. Edge demand still accounts for every routed cohort', () => {
  const n = safe.nets[200]
  const other = network(b, { ...d, shield: false }, 200)
  assert.equal(n.origin, other.origin * 0.16)
  assert.deepEqual(n.traffic, other.traffic)
  assert.ok(
    Math.abs(n.clients.reduce((a, c) => a + c.demand, 0) - n.traffic.reduce((a, v) => a + v, 0)) <
      1e-9,
  )
  assert.ok(Math.abs(shares.reduce((a, v) => a + v, 0) - 1) < 1e-9)
})
test('Adaptive algorithms independently respond to speed and buffer', () => {
  const select = (a, s = 1, buf = 4, first = false) => choose(a, s, buf, d, 4, first)
  assert.equal(select('Fixed'), 4)
  assert.equal(select('Throughput'), 1)
  assert.equal(select('Buffer', 8, 0), 0)
  assert.equal(select('Hybrid', 10, 4, true), 1)
  assert.equal(select('Hybrid', 10), 4)
})
test('Playback is monotone and waits for download. Frames describe the same goal as the match report', () => {
  for (const r of [safe, run(b, plan(b, 1)), run(b, plan(b, 0))])
    for (const v of r.viewers) {
      for (const x of v.segments)
        assert.ok(
          x.start < x.end &&
            x.end <= x.encode &&
            x.encode <= x.ready &&
            x.ready <= x.request &&
            x.request < x.download &&
            x.download <= x.play,
        )
      for (const [k, f] of v.frames.entries()) {
        assert.ok(f.buffer >= 0 && f.delay >= 0)
        if (k) assert.ok(f.position >= v.frames[k - 1].position - 0.0011)
        if (f.started && !f.stall) assert.ok(v.segments[f.segment].download <= k / 4)
      }
      const goal = v.frames.findIndex((f) => f.position >= 210)
      assert.equal(goal < 0 ? Infinity : goal / 4 - 210, v.goal)
    }
})
test('All sites down or a dead link cannot produce a passing zero-stall result', () => {
  for (const r of [
    run(b, { ...d, sites: d.sites.map(() => false) }),
    run(b, d, { ...practice, speed: 0 }),
  ]) {
    assert.equal(r.stats.startup, Infinity)
    assert.ok(r.stats.unserved > 99)
    assert.equal(r.stats.goal, 0)
    assert.equal(r.stats.stall, 0)
  }
  assert.equal(report(b, { ...d, sites: d.sites.map(() => false) }).pass, 0)
})
test('A dropped segment incurs a retry and the winner cannot appear during the stall', () => {
  const damaged = run(b, d, { ...practice, fault: 'Delay' })
  const find = (r) => r.viewers[0].segments.find((s) => s.start === 210)
  const dropped = run(b, d, { ...practice, fault: 'Drop' })
  assert.equal(find(dropped).download - find(safe).download, 2)
  assert.ok(damaged.viewers[0].goal > safe.viewers[0].goal)
  assert.ok(damaged.viewers[0].goal + 210 >= find(damaged).download)
  assert.ok(damaged.stats.stall > 0)
})
test('Battle and the worker search have reproducible reference results', () => {
  assert.deepEqual(
    [0, 1, 2].map((i) => {
      const r = report(b, plan(b, i))
      return [r.stats.credits, r.pass]
    }),
    [
      [848, 0],
      [2135, 4],
      [2579, 5],
    ],
  )
  const x = optimize({ ...b, budget: 2000 })
  assert.equal(x.stats.credits, 1900)
  assert.equal(x.stats.recovery, 5)
  assert.equal(x.pass, 5)
  assert.equal(optimize({ ...b, budget: 100 }), undefined)
  assert.equal(safe.stats.stall, 0)
  assert.equal(safe.stats.goal, 100)
  assert.equal(safe.stats.recovery, 1)
  assert.equal(safe.stats.startup, 1.25)
})
test('The healthy plan must still respect a custom delay and budget', () => {
  assert.equal(report({ ...b, delay: 3 }, d).pass, 4)
  assert.equal(report({ ...b, budget: 500 }, d).pass, 0)
  assert.equal(
    new Set(
      loads.map((l) =>
        JSON.stringify(
          run(b, d, practice, l).nets.map((n) => [n.viewers, n.encode, n.clients[1].speed, n.slow]),
        ),
      ),
    ).size,
    loads.length,
  )
})
test('Final verification needs predictions, past evidence and an SQL run on the current design', () => {
  const v = create(b, d)
  v.mission = 4
  assert.match(gate(v), /prediction/)
  v.picks.fill(0)
  assert.match(gate(v), /four earlier/)
  v.records.fill(d)
  assert.match(gate(v), /SQL/)
  v.proof = { key: proofKey(v) }
  assert.equal(gate(v), '')
  v.p = { ...practice, speed: 0 }
  assert.equal(gate(v), '')
  v.d = { ...d, workers: 11 }
  assert.match(gate(v), /SQL/)
})
test('Pulse library ignores broken records and removes only the requested project', () => {
  const data = {}
  Object.defineProperties(data, {
    getItem: { value: (key) => data[key] },
    setItem: {
      value: (key, v) => {
        data[key] = v
      },
    },
    removeItem: { value: (key) => delete data[key] },
  })
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: data })
  try {
    const v = create()
    assert.ok(save(v))
    assert.ok(save({ ...create(), d: { ...d, sites: false } }))
    assert.deepEqual(
      recent().map((x) => x.id),
      [v.id],
    )
    erase(v.id)
    assert.equal(recent().length, 0)
  } finally {
    delete globalThis.localStorage
  }
})
