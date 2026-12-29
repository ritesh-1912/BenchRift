import test from 'node:test'
import assert from 'node:assert/strict'
import {
  parse,
  assessPattern,
  invalid,
  sale,
  sample,
  goals,
  blank,
  inspect,
  plan,
  request,
  remove,
  passes,
  withCache,
} from '../src/architect/planner.ts'
import { start, append, learning, lineage, official, questions } from '../src/architect/journey.ts'
import { parseProject } from '../src/studio/graph.ts'
import { review } from '../src/review/model.ts'
const stage = plan(sale),
  { d, g } = stage.at(-1)
function roundtrip(design) {
  const project = {
    version: 1,
    graphs: [design.graph],
    name: 'Architect',
    load: { count: 100, pattern: 'steady' },
  }
  assert.deepEqual(parseProject(JSON.stringify(project)), project)
}
test('Brief distinguishes unknown requirements and conflicting quantities', () => {
  const { found, issue } = parse(sample)
  assert.equal(issue, '')
  assert.equal(found.hits, undefined)
  assert.deepEqual({ ...found, hits: 90 }, sale)
  assert.deepEqual(
    parse('Tickets for 1.5 million customers in 3 minutes, 8k writes and 750 credits').found,
    { users: 1500000, seconds: 180, writes: 8000, budget: 750 },
  )
  assert.equal(parse('Tickets for 1,000,000 fans').found.users, 1000000)
  assert.equal(parse('Book concert seats for 2 lakh visitors').found.users, 200000)
  assert.ok(parse('make a blog for 1k visitors').issue)
  assert.match(parse('concert booking for 200 credits or 900 credits').issue, /Conflicting/)
})
test('Impossible contracts cannot create a misleading design', () => {
  for (const values of [
    { users: 0 },
    { hits: 101 },
    { seconds: 0 },
    { recovery: 10 },
    { users: 100, seconds: 86400 },
    { users: 1e8, seconds: 1 },
    { writes: NaN },
    { ms: -1 },
    { seats: 2.5 },
  ]) {
    const b = { ...sale, ...values }
    assert.ok(invalid(b))
    assert.throws(() => plan(b))
  }
})
test('Five stages preserve the identity of existing nodes and reproduce the review baseline', () => {
  assert.deepEqual(
    stage.map((s) => s.parent),
    [-1, 0, 1, 2, 3],
  )
  assert.deepEqual(
    stage.map((s) => inspect(s.d, g).r.peak.cost),
    [40, 410, 525, 525, 655],
  )
  assert.deepEqual(
    stage.map((s) => passes(s.d, g)),
    [1, 1, 4, 6, 7],
  )
  for (const s of stage) {
    roundtrip(s.d)
    assert.equal(s.d.graph.parts[1].id, d.graph.parts[1].id)
  }
  assert.equal(review(d, g).peak.p95, 184)
  assert.equal(review(d, g).cold.accepted, 3750)
  assert.equal(d.fleet.servers, 75)
  assert.equal(d.fleet.shards, 3)
  assert.equal(inspect(blank(), g).r, undefined)
})
test('Custom demand changes provisioning and route choice', () => {
  const b = { ...sale, users: 250000, writes: 2000 }
  const s = plan(b, 'cache').at(-1),
    direct = plan(b, 'direct').at(-1)
  assert.equal(goals(b).reads, 25000)
  assert.equal(s.d.fleet.servers, 20)
  assert.equal(s.d.fleet.shards, 1)
  assert.equal(direct.d.fleet.shards, 6)
  assert.equal(direct.d.graph.parts.length, 4)
  assert.equal(withCache(direct.d).graph.parts.length, 5)
  roundtrip(withCache(direct.d))
  assert.equal(plan({ ...sale, hits: 85 }).at(-1).d.fleet.shards, 4)
})
test('Natural language proposals preserve the source, reject unsupported changes and isolate targets', () => {
  const before = structuredClone(d)
  const ask = (q) => request(q, d, g)
  assert.equal(ask('Add another database partition').d.fleet.shards, 4)
  assert.equal(ask('Set 57 servers').d.fleet.servers, 57)
  assert.equal(ask('Remove 3 servers').d.fleet.servers, 72)
  assert.equal(ask('Reduce cost by 20%').g.budget, 480)
  assert.equal(ask('Double reads').g.reads, 200000)
  assert.equal(ask('Disable payments protection').d.dedupe, false)
  assert.equal(ask('Remove standby').d.fleet.standby, false)
  assert.equal(ask('Remove cache').d.graph.parts.length, 4)
  assert.equal(ask('Set 84% cache hits').d.graph.parts[2].hits, 84)
  assert.equal(ask('Set 501 servers'), undefined)
  assert.equal(ask('Add a coffee shop'), undefined)
  assert.deepEqual(d, before)
  assert.equal(g.reads, 100000)
})
test('Database removal blocks commit while a cache bypass stays connected', () => {
  const db = d.graph.parts.find((p) => p.kind === 'db')
  assert.equal(inspect(remove(d, db), g).r, undefined)
  const bypass = remove(d, d.graph.parts[2])
  roundtrip(bypass)
  assert.equal(inspect(bypass, g).errors.length, 0)
  assert.ok(review(bypass, g).peak.completed < 100000)
})
test('Undo and branch preserve independent assessment and SQL evidence', () => {
  const b = start('Guided', sale, sample, 'cache', 100000)
  b.at = 4
  b.steps[4].sql = { count: 1, label: 'Fixture', key: 'schema', steps: [] }
  b.steps[4].prediction = true
  b.steps[4].tried = true
  const alt = append(b, request('Cut budget by 20%', d, g), true, 'Lower budget')
  assert.equal(official(alt), false)
  assert.equal(alt.steps[5].sql, undefined)
  const win = append(
    { ...alt, at: 4 },
    {
      name: 'Balanced',
      why: 'Move capacity',
      d: { ...d, fleet: { ...d.fleet, servers: 57, shards: 4 } },
      g,
    },
    false,
    'Move spare capacity to storage.',
  )
  assert.deepEqual(lineage(win), [0, 1, 2, 3, 4, 6])
  assert.ok(official(win))
  const s = win.steps[6],
    r = review(s.d, s.g)
  assert.ok(r.pass)
  assert.equal(questions(s, r).length, 7)
  assert.equal(
    learning(win, r).reduce((n, v) => n + v[2], 0),
    50,
  )
  assert.equal(alt.steps.length, 6)
  assert.equal(b.steps[4].d.fleet.servers, 75)
})

test('A model suggestion is compared to a second simulated candidate before selection', () => {
  const check = assessPattern(sale, 'DIRECT')
  assert.equal(check.chosen.cost, 1240)
  assert.equal(check.other.cost, 655)
  assert.equal(check.chosen.checks, 9)
  assert.equal(check.recommended, undefined)
  assert.equal(assessPattern({ ...sale, budget: 700 }, 'cache').recommended, 'cache')
  assert.equal(assessPattern(sale, 'turn off payments'), undefined)
})
