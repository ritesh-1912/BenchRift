import assert from 'node:assert/strict'
import test from 'node:test'
import { createProject } from '../src/studio/templates.ts'
import { storm, chain, presets, scenarioFor, summary, maxTicks } from '../src/studio/retry.ts'

function sale() {
  const {
    graphs: [, g],
    load,
  } = createProject('sale')
  return { g, load, s: scenarioFor(g) }
}

test('Retry Storm reproduces the guided queue, timeouts and late responses', () => {
  const { g, load, s } = sale()
  const healthy = storm(g, load, s, presets.Fast, undefined, true)
  const run = storm(g, load, s, presets.Fast)
  assert.equal(summary(healthy).served, 200)
  assert.equal(summary(healthy).peak, 0)
  assert.equal(run.frames[14].waiting, 42)
  assert.equal(run.frames[20].waiting, 64)
  assert.equal(run.frames[20].retryQueue, 47)
  assert.deepEqual(summary(run), {
    served: 179,
    missed: 21,
    retries: 92,
    peak: 64,
    wasted: 113,
    blocked: 0,
    amplification: 1.46,
    p95: 4,
    drained: 31,
    pending: 0,
  })
  const events = chain(g, s, run, healthy)
  assert.deepEqual(
    events.map((e) => e.tick),
    [4, 5, 11, 14, 19, 20, 31],
  )
  assert.equal(events.find((e) => e.title === 'First retry').shopper, 89)
  const shopper = run.shoppers[88]
  assert.equal(shopper.attempts[0].timeoutAt, 10)
  assert.equal(shopper.attempts[1].arrival, 10)
  assert.equal(shopper.finish, 11)
  assert.equal(shopper.attempts.filter((a) => a.winner).length, 1)
})

test('an intervention keeps all prior frames and timers and changes only future decisions', () => {
  const { g, load, s } = sale()
  const a = storm(g, load, s, presets.Fast)
  const b = storm(g, load, s, presets.Fast, { at: 11, policy: presets.Limited })
  assert.deepEqual(a.frames.slice(0, 12), b.frames.slice(0, 12))
  assert.equal(summary(b).retries, 8)
  assert.equal(summary(b).served, 200)
  assert.equal(summary(b).peak, 24)
  assert.equal(summary(a).retries, 92)
  assert.ok(b.frames.slice(12).every((f, i) => f.retries - b.frames[11 + i].retries <= 1))
  const late = storm(g, load, s, presets.Fast, { at: 14, policy: presets.Limited })
  assert.equal(summary(late).served, 194)
  assert.deepEqual(
    storm(g, load, s, presets.Fast, { at: 0, policy: presets.Limited }),
    storm(g, load, s, presets.Limited),
  )
})

test('queue pressure emerges from routing and capacity rather than a scripted timeline', () => {
  const { g, load, s } = sale()
  const db = g.parts.find((n) => n.id === s.target)
  db.rate = 150
  const healthy = storm(g, load, s, presets.Fast, undefined, true)
  const fast = storm(g, load, s, presets.Fast)
  assert.equal(summary(fast).retries, 0)
  assert.equal(summary(fast).peak, 0)
  assert.deepEqual(
    chain(g, s, fast, healthy).map((e) => e.title),
    ['Cache offline', 'Service back', 'Run complete'],
  )
  db.rate = 80
  const noRetry = storm(g, load, s, presets.Off)
  assert.equal(summary(noRetry).served, 200)
  assert.equal(summary(noRetry).retries, 0)
  assert.equal(summary(storm(g, load, s, presets.Limited)).retries, 2)
})
test('work finishing on a deadline counts and later replies cannot reverse a miss', () => {
  const { g, load, s } = sale()
  const r = storm(g, load, s, presets.Fast)
  assert.ok(r.shoppers.some((p) => p.finish === p.arrival + s.deadline))
  const missed = r.shoppers.filter((p) => p.expired)
  assert.ok(missed.length)
  for (const p of missed) {
    assert.equal(p.finish, undefined)
    assert.equal(p.expired, p.arrival + s.deadline)
    assert.ok(p.attempts.every((a) => a.arrival < p.expired && a.finish > p.expired))
  }
})

test('retry delays grow, jitter is repeatable and timeouts never create endless loops', () => {
  const { g, load, s } = sale()
  const locked = { ...s, source: s.target, start: 0, end: 10, deadline: 10 }
  const p = { ...presets.Backoff, jitter: false }
  const result = storm(g, load, locked, p)
  assert.deepEqual(
    result.shoppers[0].attempts.map((a) => a.arrival),
    [0, 2, 5],
  )
  const jittered = storm(g, load, locked, presets.Backoff)
  assert.deepEqual(jittered, storm(g, load, locked, presets.Backoff))
  assert.notDeepEqual(jittered, result)
  const capped = storm(g, { count: 500, pattern: 'burst' }, s, presets.Fast)
  assert.equal(capped.truncated, true)
  assert.equal(capped.frames.length, maxTicks + 1)
  assert.equal(summary(capped).drained, null)
  assert.ok(summary(capped).pending > 0)
})

test('each shopper and each attempt has one outcome across templates and patterns', () => {
  for (const type of ['sale', 'jobs', 'split']) {
    const { graphs } = createProject(type)
    for (const g of graphs) {
      const original = structuredClone(g)
      for (const pattern of ['burst', 'spike', 'ramp', 'steady']) {
        const run = storm(g, { pattern, count: 75 }, scenarioFor(g), presets.Backoff)
        for (const f of run.frames) {
          const rejected = Object.values(f.stats).reduce((sum, n) => sum + n.dropped, 0)
          assert.equal(f.arrived + f.retries, f.complete + f.wasted + rejected + f.waiting)
          assert.equal(f.waiting, f.inFlight)
          assert.ok(f.arrived >= f.complete + f.dropped)
        }
        assert.ok(
          run.shoppers.every(
            (s) => s.attempts.length <= 4 && Boolean(s.expired) !== Boolean(s.finish),
          ),
        )
        assert.deepEqual(g, original)
      }
    }
  }
})
test('invalid configurations are rejected before scheduling', () => {
  const { g, load, s } = sale()
  for (const patch of [
    { deadline: 0 },
    { end: s.start },
    { start: -1 },
    { target: s.source },
    { source: 'missing' },
  ])
    assert.throws(() => storm(g, load, { ...s, ...patch }, presets.Fast))
  for (const patch of [{ max: 4 }, { timeout: 0 }, { budget: -1 }, { jitter: 1 }])
    assert.throws(() => storm(g, load, s, { ...presets.Fast, ...patch }))
})
