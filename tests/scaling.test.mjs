import test from 'node:test'
import assert from 'node:assert/strict'
import {
  base,
  sale,
  scheduled,
  policies,
  simulateScaling,
  difference,
  passed,
  clock,
} from '../src/studio/scaling.ts'
import { createProject } from '../src/studio/templates.ts'
import { parseProject } from '../src/studio/graph.ts'
const group = { plan: base, scenario: sale }
const run = (settings, at = 10) => simulateScaling(group, [{ at, plan: { ...base, ...settings } }])
const original = simulateScaling(group)
test('Midnight Drop has a reproducible, achievable budget and deadline', () => {
  const b = run(scheduled)
  assert.equal(clock(10), '23:59:58.0')
  assert.equal(clock(30), '00:00:00.0')
  assert.deepEqual(
    [original.metrics.arrived, original.metrics.served, original.metrics.cost],
    [1620, 1032, 20.2],
  )
  assert.deepEqual(
    [b.metrics.served, b.metrics.cost, b.metrics.peak, b.metrics.final],
    [1620, 54.6, 0, 2],
  )
  assert.ok(!passed(original) && passed(b))
  assert.ok(!passed(run({ ...scheduled, lead: 30 }, 0)))
  assert.equal(difference(original, b), 10)
  assert.equal(difference(original, run(base)), -1)
  assert.equal(b.frames[10].starting, 4)
  assert.equal(b.frames[29].capacity, 120)
  assert.equal(b.frames[30].capacity, 360)
  assert.equal(b.frames[95].units.filter((u) => u.state === 'Draining').length, 4)
  assert.equal(b.frames[96].units.length, 2)
  assert.equal(b.metrics.draining, 0.4)
})
test('A fork preserves its prefix and cannot pre-warm retroactively', () => {
  const late = run(scheduled, 30)
  assert.deepEqual(late.frames.slice(0, 30), original.frames.slice(0, 30))
  assert.equal(late.frames[30].ready, 2)
  assert.equal(late.frames[50].ready, 6)
  assert.equal(late.metrics.served, 1350)
  assert.equal(difference(original, late), 30)
  assert.equal(late.frames[50].missed, original.frames[50].missed)
})
test('Target ignores outstanding orders and a scheduled floor can protect the lull', () => {
  const target = run({ policy: 'target' })
  assert.equal(target.frames[30].desired, 6)
  assert.equal(target.frames[31].starting, 4)
  assert.equal(target.frames[31].decision, 'Hold')
  assert.equal(run({ policy: 'target', target: 75 }).frames[30].desired, 7)
  const early = run({ policy: 'target', prewarm: true })
  assert.ok(passed(early))
  assert.equal(early.frames[60].ready, 6)
  const jumpy = run({ policy: 'target', cooldown: 0 })
  assert.equal(jumpy.frames[60].decision, 'Drain 4')
  assert.equal(jumpy.frames[70].ready, 2)
  assert.ok(jumpy.metrics.missed > target.metrics.missed)
})
test('Buffer, threshold, queue, maxima and manual interventions change the actual work', () => {
  assert.ok(run({ buffer: 0 }).metrics.limited > 0)
  assert.equal(run({ buffer: 0 }).metrics.peak, 0)
  assert.equal(run({ policy: 'threshold' }).frames[30].starting, 2)
  assert.equal(run({ policy: 'queue' }).frames[32].starting, 2)
  assert.equal(run({ ...scheduled, max: 4, warm: 4 }).metrics.maximum, 4)
  const manual = simulateScaling(group, [
    { at: 30, plan: { ...base, min: 6 }, manual: 6 },
    { at: 65, plan: base, manual: 2 },
  ])
  assert.equal(manual.frames[50].ready, 6)
  assert.equal(manual.frames[65].ready, 2)
  assert.equal(manual.metrics.final, 2)
})
test('Conserve shoppers, costs, slots and drained work under all policies and edge loads', () => {
  for (const policy of Object.keys(policies))
    for (const peak of [0, 300, 500])
      for (const rate of [10, 60, 1000]) {
        const result = simulateScaling({
          scenario: { ...sale, peak, rate },
          plan: { ...base, policy },
        })
        const m = result.metrics
        assert.equal(m.arrived, m.served + m.missed)
        assert.equal(m.lost, 0)
        assert.ok(m.maximum <= 8)
        assert.equal(Math.round((m.starting + m.ready + m.draining) * 10), Math.round(m.cost * 10))
        assert.equal(
          result.history.reduce((sum, u) => sum + (u.end ?? result.frames.at(-1).t) - u.born, 0),
          Math.round(m.cost * 10),
        )
        for (const unit of result.history) assert.equal(unit.assigned, unit.served)
        for (const j of result.jobs)
          if (j.server) {
            const u = result.history[j.server - 1]
            assert.ok(
              j.start >= u.ready &&
                j.start < (u.stop ?? Infinity) &&
                j.end <= (u.end ?? Infinity) &&
                j.end - j.arrived <= 5,
            )
          }
      }
})
test('Reject invalid schedules and protect saved Studio group settings', () => {
  assert.throws(() => run({ startup: -1 }))
  assert.throws(() => run({ policy: 'toString' }))
  assert.throws(() => run(base, 100))
  const p = createProject('split')
  const bal = p.graphs[0].parts.find((p) => p.kind === 'balance')
  bal.scaling = group
  assert.deepEqual(parseProject(JSON.stringify(p)), p)
  bal.scaling = { ...group, plan: { ...base, max: 900 } }
  assert.throws(() => parseProject(JSON.stringify(p)))
})

test('All five PRD comparisons and the first missed shopper reproduce from the default sale', () => {
  for (const [policy, onTime, misses, peak, cost] of [
    ['fixed', 1032, 588, 90, 20.2],
    ['threshold', 1272, 348, 90, 44.1],
    ['target', 1350, 270, 90, 46.6],
    ['queue', 1248, 372, 90, 41.4],
    ['schedule', 1620, 0, 0, 54.6],
  ]) {
    const result = run({ policy })
    const m = result.metrics
    assert.deepEqual([m.served, m.missed, m.peak, m.cost], [onTime, misses, peak, cost])
    assert.deepEqual(run({ policy }, 0).metrics, m)
  }
  assert.equal(original.jobs.find((j) => j.outcome !== 'served').id, 313)
  const job = run(scheduled).jobs[312]
  assert.deepEqual([job.arrived, job.start, job.end, job.server], [32, 32, 34, 1])
})
