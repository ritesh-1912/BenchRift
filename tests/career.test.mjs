import test from 'node:test'
import assert from 'node:assert/strict'
import {
  begin,
  valid,
  apply,
  fresh,
  metrics,
  review,
  fork,
  validProof,
} from '../src/career/model.ts'
const proof = { engine: 'local fixture', checked: 180, ms: [0.4, 0.3, 0.2], prediction: 1 }
const brief = (deal = 1) => apply(fresh(), { kind: 'brief', deal })
const build = (plan = 0, servers = 1, deal = 1) =>
  apply(brief(deal), { kind: 'build', plan, servers })
const ready = (plan = 0, servers = 1, search = 1, deal = 1) =>
  apply(build(plan, servers, deal), { kind: 'query', search, proof })
const run = (s, kind) => apply(s, { kind })
const work = (s, id) => apply(apply(s, { kind: 'queue', id }), { kind: 'work', id })
test('Only valid decisions advance the career', () => {
  const s = fresh()
  for (const kind of ['work', 'launch', 'repair', 'promote', 'rollout'])
    assert.equal(run(s, kind), s)
  assert.equal(build(2).stage, 1)
  assert.equal(metrics(build(1, 4)).cost, 490)
  assert.equal(ready(1, 4, 1).stage, 2)
  assert.equal(ready(1, 4, 0).stage, 3)
})
test('Three benchmark paths require all verified results and finite times', () => {
  const s = build()
  for (const bad of [
    { checked: 179 },
    { ms: [0, Infinity, 1] },
    { engine: 0 },
    { ms: [] },
    { prediction: -1 },
  ]) {
    const p = { ...proof, ...bad }
    assert.ok(!validProof(p))
    assert.equal(apply(s, { kind: 'query', search: 1, proof: p }), s)
  }
  const fast = apply(s, { kind: 'query', search: 1, proof: { ...proof, ms: [0.01, 0.02, 0.03] } })
  assert.deepEqual(metrics(fast), metrics(ready()))
})
test('A second instance helps until the shared database becomes the bottleneck', () => {
  assert.equal(metrics(ready()).capacity, 90)
  assert.equal(metrics(ready(0, 2)).capacity, 145)
  assert.equal(metrics(ready(0, 3)).capacity, 145)
  assert.equal(metrics(ready(0, 3, 0)).capacity, 55)
})
test('Staging changes peak demand and day count and preserves source plan', () => {
  const s = ready(0, 1, 1, 0)
  const once = run(s, 'launch'),
    waves = run(run(s, 'rollout'), 'launch')
  assert.equal(once.peak, 130)
  assert.equal(waves.peak, 85)
  assert.equal(waves.day - once.day, 2)
  assert.ok(waves.users > once.users)
  assert.equal(s.users, 0)
})
test('Scheduling alone never grants protection. Work cannot consume the last launch day', () => {
  const s = ready(1, 1, 2, 0)
  const queued = apply(s, { kind: 'queue', id: 1 })
  assert.ok(metrics(queued).repeats > 0)
  const protectedPlan = work(s, 1)
  assert.equal(metrics(protectedPlan).repeats, 0)
  assert.deepEqual(work(protectedPlan, 2).done, [1])
  const monitored = work(protectedPlan, 0)
  assert.equal(run(monitored, 'rollout'), monitored)
  assert.equal(run(monitored, 'launch').day, 20)
})
test('Team members change ticket duration and operating expense', () => {
  const solo = ready(1)
  const hire = apply(solo, { kind: 'hire', hire: 2 })
  assert.equal(metrics(hire).cost, 415)
  assert.equal(work(hire, 0).day - hire.day, 1)
  assert.equal(work(hire, 2).day - hire.day, 3)
  assert.equal(apply(hire, { kind: 'hire', hire: 1 }), hire)
})
test('Reference paths reproduce the PRD', () => {
  const pilot = ready(1)
  const staffed = [0, 1, 2].reduce(work, apply(pilot, { kind: 'hire', hire: 2 }))
  for (const [s, cost, day, count, repeats, days] of [
    [ready(0, 1, 0), 120, 6, 50, 6, 8],
    [ready(0, 2), 225, 9, 91, 10, 8],
    [staffed, 415, 21, 97, 0, 1],
  ]) {
    const launch = run(s, 'launch')
    assert.deepEqual(
      [metrics(s).cost, launch.day, launch.users, launch.duplicates, metrics(s).recovery],
      [cost, day, count, repeats, days],
    )
    const done = run(launch, 'repair')
    assert.equal(done.users, 100)
    assert.equal(run(done, 'repair'), done)
    assert.equal(done.day, day + days)
  }
})
test('Promotion is gated by recovery, a written explanation and correct answers', () => {
  const s = run(ready(), 'launch')
  const prepared = { ...s, note: 'A second server gives us more headroom.', exam: [1, 1, 2] }
  assert.equal(run(prepared, 'promote'), prepared)
  const done = run(prepared, 'repair')
  assert.equal(run({ ...done, note: '' }, 'promote').stage, 4)
  assert.equal(run({ ...done, exam: [0, 1, 2] }, 'promote').stage, 4)
  assert.deepEqual(review(done), [true, true, true])
  assert.equal(run(done, 'promote').stage, 5)
})
test('Forked careers survive serialization without altering their parents', () => {
  const c = begin()
  c.branches[0].steps.push(brief(), build())
  const child = fork(c, 1)
  child.branches[1].steps.push(build(1))
  assert.equal(child.active, 1)
  assert.equal(c.branches[0].steps.at(-1).plan, 0)
  assert.equal(fork(c, -1), c)
  assert.ok(valid(JSON.parse(JSON.stringify(child))))
  for (const patch of [
    { stage: 8 },
    { level: 5 },
    { day: -3 },
    { servers: 0 },
    { done: [0, 0] },
    { stage: 3, proof: null },
  ]) {
    const corrupt = begin()
    Object.assign(corrupt.branches[0].steps[0], patch)
    assert.ok(!valid(corrupt))
  }
})
test('Every affordable, feasible plan conserves customers at every difficulty and recovers', () => {
  for (const level of [0, 1, 2])
    for (const plan of [0, 1])
      for (const servers of [1, 2, 3, 4])
        for (const search of [0, 1, 2])
          for (const deal of [0, 1])
            for (const mask of Array.from({ length: 8 }, (_, i) => i)) {
              let s = ready(plan, servers, search, deal)
              if (s.stage !== 3) continue
              s = apply(s, { kind: 'level', level })
              for (const id of [0, 1, 2]) if (mask & (1 << id)) s = work(s, id)
              for (const v of [s, run(s, 'rollout')]) {
                const l = run(v, 'launch')
                assert.equal(l.stage, 4)
                assert.equal(l.users + l.failed, 100)
                assert.ok(l.day <= metrics(l).limit && metrics(l).cost <= 500)
                assert.equal(run(l, 'repair').users, 100)
              }
            }
})
