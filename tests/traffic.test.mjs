import test from 'node:test'
import assert from 'node:assert/strict'
import { admit, fill, meter, balanced, open, cap, validPolicy } from '../src/studio/admission.ts'
import { runTraffic, preset, journeyTrace } from '../src/studio/traffic.ts'
import { part, wire, parseProject, insert, problems } from '../src/studio/graph.ts'
import { simulate } from '../src/studio/engine.ts'

test('BR-1507 waits 900 ms before service. A shared quota can still hurt browsing', () => {
  const [a, b, c] = [0, 1, 2].map((i) => runTraffic(0, preset(0, i)))
  for (const { summary: s, requests } of [a, b, c]) {
    assert.equal(s.stats.requests, 727500)
    assert.equal(s.stats.orders, 31500)
    assert.equal(s.anchor, 1507)
    assert.equal(requests[1506].arrival, 51)
    assert.equal(s.frames[51].capacity, 5000)
    assert.equal(s.frames[130].capacity, 2000)
  }
  const tr = journeyTrace(a.requests[1506])
  assert.deepEqual(
    tr.spans.map((s) => s.end - s.start),
    [1000, 900, 100],
  )
  assert.equal(c.requests[1506].steps[0].end, 52)
  assert.equal(a.summary.stats.onTime, 6570)
  assert.equal(b.summary.stats.onTime, 16140)
  assert.equal(c.summary.stats.onTime, 31500)
  assert.ok(a.summary.stats.browse > b.summary.stats.browse)
  assert.equal(c.summary.stats.loss, 1)
  assert.equal(c.summary.stats.peak, 0)
  assert.equal(c.summary.stats.retries, 7540)
  assert.equal(c.summary.stats.slowTicks, 10)
  assert.equal(c.summary.frames[130].pressure, true)
  assert.equal(c.summary.frames[140].limit, 2500)
  assert.equal(c.summary.frames[145].limit, 5000)
})

test('All five incidents can be solved. Counts conserve every attempt including rejected retries', () => {
  for (let lesson = 0; lesson < 5; lesson++) {
    for (const level of [0, 2]) {
      const p = preset(lesson, level)
      assert.ok(validPolicy(p))
      const {
        requests,
        summary: { stats, scale, frames },
      } = runTraffic(lesson, p)
      assert.equal(stats.won, level === 2)
      assert.ok(frames.every((f) => f.completed <= f.capacity && f.waiting <= p.queue))
      assert.equal(stats.completed + stats.rejected, stats.requests + stats.retries)
      assert.equal(
        frames.reduce((sum, f) => sum + f.incoming / 10, 0),
        stats.requests + stats.retries,
      )
      assert.equal(
        requests.filter((r) => r.steps.at(-1).code === 200).length * scale,
        stats.completed,
      )
      assert.equal(frames.at(-1).waiting, 0)
      if (lesson === 1) assert.equal(stats.rolling, level === 0 ? 20 : 10)
      if (lesson === 3) assert.equal(stats.retryRate < 5, level === 2)
    }
  }
})

test('Fixed and weighted windows reset differently. A sliding log releases calls at exactly one second', () => {
  for (const method of ['fixed', 'sliding', 'log']) {
    const p = { ...balanced, method },
      m = meter(p)
    for (let i = 0; i < 10; i++) assert.equal(admit(m, p, 9), 9)
    assert.equal(admit(m, p, 10), method === 'fixed' ? 10 : -1)
    assert.equal(admit(m, p, 15), method === 'log' ? -1 : 15)
    assert.equal(admit(m, p, 19), 19)
    assert.equal(fill(m, p, 40), 0)
  }
})
test('Buckets cap stored tokens and paced backlog. Idle time replenishes the allowance', () => {
  const p = { ...balanced, client: 4 }
  const m = meter(p)
  assert.deepEqual(
    [0, 0, 0, 1, 3, 10].map((t) => admit(m, p, t)),
    [0, 0, -1, -1, 3, 10],
  )
  assert.equal(fill(m, p, 100), 2)
  const l = { ...p, method: 'leaky' },
    q = meter(l)
  assert.deepEqual(
    [0, 0, 0, 1, 3].map((t) => admit(q, l, t)),
    [0, 3, -1, -1, 5],
  )
  assert.ok(fill(q, l, 3) <= 2)
  const { summary, requests } = runTraffic(0, l)
  assert.ok(summary.frames.some((f) => f.held))
  assert.equal(summary.frames.at(-1).held, 0)
  assert.ok(requests.some((r) => r.steps.some((s) => s.due > s.at)))
  assert.equal(
    summary.stats.requests + summary.stats.retries,
    summary.stats.completed + summary.stats.rejected,
  )
})
test('A zero retry budget prevents repeat work. Backoff and Retry-After keep a stable client history', () => {
  const { requests, summary } = runTraffic(3, preset(3, 2))
  assert.ok(summary.stats.retries > 0)
  for (const r of requests)
    for (const [i, a] of r.steps.entries()) {
      if (a.retry) {
        assert.equal(r.steps[i + 1].at, a.retry)
        if (a.code === 429) assert.ok(a.retry - a.at >= 10)
      }
    }
  assert.equal(runTraffic(3, { ...cap, budget: 0 }).summary.stats.retries, 0)
  const impossible = { ...balanced, cost: 5, burst: 2 }
  assert.equal(runTraffic(4, impossible).summary.stats.won, false)
})
test('A full graph routes both endpoints and persists independent protection policies', () => {
  const c = part('client', 0, 0),
    gate = part('gateway', 200, 0),
    api = part('api', 450, 0),
    db = part('db', 450, 180),
    r = part('reply', 700, 0)
  const g = {
    name: 'Protected',
    parts: [c, gate, api, db, r],
    wires: [
      wire(c, gate),
      wire(gate, api, 'catalog'),
      wire(gate, db, 'checkout'),
      wire(api, r),
      wire(db, r),
    ],
  }
  const load = { pattern: 'steady', count: 100 }
  assert.deepEqual(problems(g), [])
  const original = simulate(g, load)
  assert.equal(original.frames.at(-1).stats[db.id].received, 40)
  assert.equal(original.frames.at(-1).stats[api.id].received, 60)
  const limiter = part('limiter', 330, 0)
  limiter.protection = { ...cap, global: 20 }
  gate.protection = { ...open }
  const graph = insert(g, g.wires[1], limiter)
  const json = () => JSON.stringify({ version: 1, name: 'Studio', graphs: [graph], load })
  const loaded = parseProject(json())
  assert.deepEqual(loaded.graphs[0], graph)
  const result = simulate(loaded.graphs[0], load).frames.at(-1)
  assert.deepEqual([result.complete, result.dropped, result.waiting], [60, 40, 0])
  for (const bad of [
    { global: 0 },
    { method: 'unknown' },
    { low: 85 },
    { cost: -1 },
    { enabled: 'true' },
    { burst: 2 },
  ]) {
    limiter.protection = { ...cap, ...bad }
    assert.throws(() => parseProject(json()))
  }
})
test('Custom load shares one catalog client and respects service and admission caps', () => {
  const custom = {
    capacity: 100,
    arrivals: [
      { orders: 4, count: 10 },
      { orders: 4, count: 10 },
    ],
    name: 'Gateway',
  }
  const { summary: s } = runTraffic(0, { ...balanced, retries: 0 }, custom)
  assert.equal(s.stats.orders, 8)
  assert.equal(s.stats.completed, 11)
  assert.equal(s.stats.rejected, 9)
  assert.equal(s.scale, 1)
  assert.equal(s.stats.won, false)
})
