import test from 'node:test'
import assert from 'node:assert/strict'
import { consensus } from '../src/studio/consensus.ts'
import { trial, step, end, validRules } from '../src/studio/council.ts'
import { part, wire, parseProject } from '../src/studio/graph.ts'
const frame = (r, t) => r.frames[t / step]
const event = (at, kind, a = 0, b = 1) => ({ at, kind, a, b })
function run(lesson, level = 0, opts = {}, faults) {
  const m = trial(lesson, level)
  return consensus({ ...m, p: { ...m.p, ...opts }, faults: faults ?? m.faults })
}
test('Two Kings exposes two beliefs but only one election in the new term', () => {
  const a = run(0)
  assert.equal(a.frames.length, end / step + 1)
  assert.deepEqual(a.ballots[0].answers, [
    'No reply',
    'No reply',
    'Self vote',
    'Granted',
    'Granted',
  ])
  assert.equal(a.ballots[0].won, 3275)
  const at = frame(a, 3975)
  assert.deepEqual(
    at.nodes.filter((b) => b.role === 'Leader').map((b) => b.term),
    [7, 8],
  )
  assert.equal(at.nodes[0].heard[2].role, 'Follower')
  assert.equal(at.nodes[0].heard[2].term, 7)
  assert.equal(at.nodes[2].heard[0].term, 7)
  assert.equal(at.nodes[0].commit, 30)
  assert.equal(at.decisions, 0)
  assert.equal(frame(a, 4000).decisions, 1)
  assert.equal(frame(a, 4200).decisions, 2)
  assert.deepEqual(
    a.deliveries.map((d) => d.person),
    ['Meera', 'Kabir'],
  )
  assert.equal(frame(a, 8550).nodes[0].role, 'Follower')
  assert.equal(frame(a, 8600).nodes[0].log.find((e) => e.person)?.person, 'Kabir')
  assert.equal(a.stats.unified, true)
  assert.equal(a.stats.duplicates, 1)
  assert.equal(a.stats.won, false)
})
test('Majority protects dispatch while preserving the distinction between lost and uncommitted orders', () => {
  const r = run(0, 1),
    s = r.stats
  assert.deepEqual(
    [s.orders, s.confirmed, s.lost, s.diverged, s.decisions, s.unified, s.won],
    [2500, 2470, 0, 0, 1, true, true],
  )
  assert.equal(frame(r, 4300).decisions, 0)
  assert.deepEqual(
    r.deliveries.map((d) => [d.at, d.person]),
    [[4325, 'Kabir']],
  )
  assert.ok(frame(r, 4400).nodes[0].log.some((e) => e.person === 'Meera'))
  assert.deepEqual(run(0, 1).stats, s)
})
test('A fork retains observations through the selected millisecond, including irreversible dispatches', () => {
  const a = trial(),
    original = consensus(a)
  const protect = (at) => consensus({ ...trial(0, 1), fork: { at, before: a.p } })
  const early = protect(3975),
    late = protect(4000)
  assert.deepEqual(frame(early, 3975), frame(original, 3975))
  assert.equal(early.stats.decisions, 1)
  assert.deepEqual(late.deliveries[0], original.deliveries[0])
  assert.equal(late.stats.decisions, 2)
  assert.equal(late.stats.won, false)
})
test('The silent king and simultaneous self-votes respond to timeout controls', () => {
  const slow = run(1),
    tie = run(2)
  assert.equal(slow.stats.recovery, 1075)
  assert.equal(tie.stats.recovery, -1)
  assert.ok(tie.ballots.every((v) => v.won < 0))
  assert.equal(tie.stats.decisions, 0)
  for (const i of [1, 2]) {
    const r = run(i, 2)
    assert.equal(r.stats.recovery, 275)
    assert.equal(r.stats.won, true)
  }
})
test('Reject stale candidates even when they get the first chance to run', () => {
  const bad = run(3),
    fixed = run(3, 2)
  assert.equal(bad.stats.lost, 20)
  assert.equal(bad.stats.diverged, 2)
  assert.ok(bad.stats.unified)
  assert.equal(fixed.ballots[0].answers[2], 'Log behind')
  assert.equal(fixed.stats.lost, 0)
  assert.equal(fixed.stats.won, true)
})
test('A courier service enforces the highest observed token and remembers the pickup ID', () => {
  const a = run(4),
    b = run(4, 1),
    c = run(4, 2)
  assert.deepEqual([a.stats.decisions, b.stats.decisions, c.stats.decisions], [5, 4, 1])
  assert.deepEqual([c.stats.denied, c.stats.repeats, c.stats.won], [1, 2, true])
  assert.equal(run(4, 2, { dedupe: false }).stats.decisions, 3)
  assert.equal(run(4, 2, { fence: false }).stats.denied, 0)
})
test('Losing the voting majority prevents new commits even when a leader is still up', () => {
  const r = run(
    0,
    2,
    {},
    [2, 3, 4].map((i) => event(3000, 'Crash', i)),
  )
  assert.equal(frame(r, 3000).confirmed, frame(r, end).confirmed)
  assert.equal(r.stats.decisions, 0)
  assert.equal(r.stats.unavailable, 27000)
  assert.equal(r.stats.unified, false)
  assert.equal(r.stats.lost, 0)
})
test('Across cluster sizes and message faults, majorities intersect and acknowledged history survives', () => {
  for (let size = 3; size <= 9; size++) {
    const r = run(0, 2, { size, loss: 10 }, [
      event(500, 'Block one way', 0, 1),
      event(1250, 'Delay heartbeats 1 s', 1),
      event(3000, 'Split regions'),
      event(6500, 'Freeze 1 s', 2),
      event(8500, 'Heal network'),
      event(12000, 'Crash', 0),
      event(15000, 'Restart', 0),
    ])
    assert.equal(r.majority, Math.floor(size / 2) + 1)
    assert.equal(frame(r, 500).links[0][1], false)
    assert.equal(frame(r, 500).links[1][0], true)
    const winners = r.ballots.filter((v) => v.won >= 0)
    assert.equal(winners.length, new Set(winners.map((v) => v.term)).size)
    for (const b of winners)
      assert.ok(b.answers.filter((v) => ['Self vote', 'Granted'].includes(v)).length >= r.majority)
    const history = []
    for (const f of r.frames) {
      for (const b of f.nodes) {
        assert.ok(b.commit <= b.log.length)
        if (b.commit) {
          const id = b.log[b.commit - 1].id
          history[b.commit] ??= id
          assert.equal(history[b.commit], id)
        }
      }
    }
    assert.equal(r.stats.lost, 0)
    assert.equal(r.stats.diverged, 0)
  }
})
test('Studio validates policies on database nodes and uses a repeated local arrival pattern', () => {
  const x = trial(0, 2)
  const r = consensus({ ...x, custom: { name: 'Data', load: Array(10).fill(5) } })
  assert.equal(r.stats.orders, 1250)
  assert.equal(r.stats.won, false)
  const a = part('client', 0, 0),
    b = part('sharded', 200, 0),
    c = part('reply', 400, 0)
  const g = { name: 'Data', parts: [a, b, c], wires: [wire(a, b), wire(b, c)] }
  const parse = () =>
    parseProject(
      JSON.stringify({
        name: 'Election',
        version: 1,
        load: { pattern: 'steady', count: 100 },
        graphs: [g],
      }),
    )
  b.consensus = x.p
  assert.deepEqual(parse().graphs[0].parts[1].consensus, x.p)
  for (const invalid of [{ size: 2 }, { heartbeat: 1 }, { fence: 1 }, { loss: 101 }]) {
    b.consensus = { ...x.p, ...invalid }
    assert.ok(!validRules(b.consensus))
    assert.throws(parse)
  }
  b.consensus = undefined
  a.consensus = x.p
  assert.throws(parse)
  assert.throws(() => run(0, 1, {}, [event(5, 'Isolate')]))
})
test('Preventing a second dispatch cannot fix an incorrect first courier', () => {
  const late = consensus({ ...trial(0, 2), fork: { at: 4000, before: trial().p } })
  const s = late.stats
  assert.deepEqual(
    [s.first, s.assigned, s.decisions, s.repeats, s.won],
    ['Meera', 'Kabir', 1, 1, false],
  )
})
