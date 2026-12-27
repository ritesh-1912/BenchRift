import test from 'node:test'
import assert from 'node:assert/strict'
import {
  basic,
  full,
  baseline,
  replay,
  stats,
  duration,
  observed,
  coverage,
  occupants,
  waiting,
  series,
  logs,
  unaccounted,
  studioRun,
  diagnose,
  pinSpan,
  leasePin,
  achieved,
} from '../src/studio/tracing.ts'
import { enabled } from '../src/studio/instrument.ts'
import { createProject } from '../src/studio/templates.ts'
import { parseProject } from '../src/studio/graph.ts'
import { simulate } from '../src/studio/engine.ts'

const run = (kind, p = {}) => replay(kind, { ...baseline, ...p })
const fast = { export: 'release', pricing: true, index: true, cap: true }
test('BR-1042 waits for a connection. Parallel spans overlap without adding to elapsed time', () => {
  const a = run('pool'),
    r = a.traces[42]
  assert.deepEqual(
    r.spans.map((s) => [s.key, s.start - r.start, s.end - r.start]),
    [
      ['root', 0, 8000],
      ['gateway', 0, 100],
      ['pay', 100, 700],
      ['inv', 100, 7800],
      ['wait', 100, 7600],
      ['sql', 7600, 7800],
      ['confirm', 7800, 8000],
    ],
  )
  assert.equal(unaccounted(r.spans, r.spans[0]), 0)
  assert.equal(unaccounted(observed(r, { ...basic, db: true }), r.spans[3]), 7500)
  assert.equal(occupants(a, 6000).length, 10)
  assert.equal(occupants(a, 9600)[0].id, 1042)
  assert.equal(waiting(a, 2100), 1)
  assert.equal(occupants(a, 6000)[0].queryEnd, 2100)
  const b = run('pool', { export: 'release' })
  assert.equal(duration(b.traces[42]), 900)
  assert.equal(b.exportEnd, a.exportEnd)
  assert.ok(b.traces[42].spans.find((s) => s.key === 'pay').critical)
  assert.ok(!b.traces[42].spans.find((s) => s.key === 'inv').critical)
  assert.ok(achieved('pool', b, 0))
})
test('Pool alternatives, timeouts and capacity have distinct costs and effects', () => {
  assert.equal(run('pool', { export: 'split' }).size, 20)
  assert.equal(duration(run('pool', { size: 12 }).traces[42]), 900)
  assert.equal(duration(run('pool', { api: true }).traces[42]), 8000)
  assert.equal(duration(run('pool', { cpu: true }).traces[42]), 7950)
  assert.ok(run('pool', { export: 'limit' }).exportEnd > run('pool').exportEnd)
  assert.ok(!achieved('pool', run('pool', { export: 'cancel' }), 0))
  const timed = run('pool', { timeout: 500 })
  assert.ok(stats(timed.traces).errors > 0)
  assert.ok(logs(timed, full).some((l) => l.level === 'ERROR'))
  assert.ok(!achieved('pool', timed, 0))
})
test('Ten outliers remain invisible at nearest-rank P99. Tail sampling keeps them', () => {
  const a = run('tail')
  const m = stats(a.traces)
  assert.deepEqual([m.p99, m.max, m.slow], [900, 5900, 10])
  assert.equal(coverage(a, { ...full, strategy: 'tail', rate: 0 }).captured, 10)
  assert.equal(coverage(a, { ...full, strategy: 'error' }).captured, 0)
  assert.equal(coverage(a, { ...full, strategy: 'slow' }).captured, 10)
  for (const strategy of ['random', 'head'])
    assert.deepEqual(
      coverage(a, { ...full, strategy, rate: 20 }),
      coverage(a, { ...full, strategy, rate: 20 }),
    )
  assert.ok(achieved('tail', run('tail', fast), 0))
})
test('A missing parent ID hides 4,200 ms of work and removes correlated logs', () => {
  const a = run('missing'),
    r = a.traces[42],
    l = { ...full, propagate: false }
  assert.equal(duration(r), 5000)
  assert.equal(unaccounted(observed(r, l), r.spans[3]), 4200)
  assert.equal(unaccounted(observed(r, full), r.spans[3]), 0)
  assert.ok(!logs(a, l).some((e) => e.key === 'pricing'))
  assert.ok(logs(a, full).some((e) => e.key === 'pricing'))
  assert.ok(achieved('missing', run('missing', fast), 0))
})
test('Slow scans cause repeated work, then queueing. The engine honours slot ownership', () => {
  for (const kind of ['pool', 'cascade', 'sale']) {
    const a = run(kind)
    const free = new Map()
    for (const c of a.leases.slice().sort((a, b) => a.start - b.start)) {
      assert.ok(c.start >= (free.get(c.slot) ?? 0))
      free.set(c.slot, c.end)
    }
    assert.equal(series(a).at(-1).waiting, 0)
  }
  const a = run('cascade')
  assert.ok(a.traces[42].spans.some((s) => s.kind === 'retry'))
  assert.ok(a.traces[52].spans.some((s) => s.kind === 'wait'))
  assert.ok(achieved('cascade', run('cascade', fast), 0))
})
test('Black Friday requires all three supported findings, real performance targets and monitoring budget', () => {
  const a = run('sale'),
    b = run('sale', fast)
  const lens = { ...full, strategy: 'head', rate: 15 }
  const data = coverage(a, lens),
    r = a.traces[42]
  const pins = [leasePin(occupants(a, 6000)[0], 6000, r.id), ...r.spans.map((s) => pinSpan(r, s))]
  assert.ok(!diagnose(pins, ['api'], 'sale', data.evidence))
  assert.ok(!diagnose([], ['pricing', 'retry', 'hold'], 'sale', data.evidence))
  assert.ok(diagnose(pins, ['pricing', 'retry', 'hold'], 'sale', data.evidence))
  assert.equal(coverage(a, full).credits > 100, true)
  assert.equal(stats(b.traces).p99, 220)
  assert.ok(achieved('sale', b, data.credits))
  assert.ok(!achieved('sale', b, 101))
  assert.equal(b.traces.length, 5000)
})
test('Custom traces match Studio requests, fault windows and saved per-node settings', () => {
  const project = createProject('sale'),
    g = project.graphs[0],
    load = project.load,
    node = g.parts[1]
  const cfg = {
    g,
    load,
    target: node.id,
    incident: { target: node.id, mode: 'outage', start: 0, end: 5 },
  }
  const a = studioRun(cfg),
    r = simulate(g, load, cfg.incident)
  assert.deepEqual(
    a.traces.map(duration),
    r.requests.map((x) => (x.finish - x.arrival) * 100),
  )
  node.monitor = { ...enabled, context: false }
  assert.equal(observed(a.traces[0], full, g).length, 2)
  node.monitor = { ...enabled, logs: false }
  assert.ok(!logs(a, full, g).some((e) => e.key === node.id))
  assert.deepEqual(parseProject(JSON.stringify(project)), project)
  node.monitor.rate = 101
  assert.throws(() => parseProject(JSON.stringify(project)))
})
test('The expert challenge checks rare unresolved calls even below the P99 cutoff', () => {
  const r = run('sale', { export: 'release', index: true })
  assert.equal(stats(r.traces).p99, 220)
  assert.ok(!achieved('sale', r, 80))
})
