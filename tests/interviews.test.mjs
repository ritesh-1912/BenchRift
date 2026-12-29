import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cases, reads, requirements, tests } from '../src/interviews/cases.ts'
import {
  example,
  starter,
  estimates,
  right,
  contract,
  claims,
  verify,
  request,
  fresh,
  submitPair,
} from '../src/interviews/design.ts'
import {
  ask,
  create,
  mark,
  hint,
  finish,
  elapsed,
  expired,
  recordTest,
  assess,
  currentProofs,
  apiKey,
  schemaKey,
} from '../src/interviews/session.ts'

const rush = cases[0]
function ready(i = 0) {
  const x = create(i, 0)
  const d = x.design
  d.graph = example(true)
  d.fleet = {
    servers: [60, 17, 19, 40, 114][i],
    shards: Math.ceil((reads(cases[i]) * 0.1 + cases[i].writes) / 5000),
    standby: true,
    guard: true,
    elastic: true,
  }
  d.schema.unique = true
  d.schema.index = true
  d.dedupe = true
  return x
}

test('Maya recognizes all prompts once per topic and locks discovery credit on reveal', () => {
  let x = create(0, 0)
  for (const [, q] of requirements(rush)) x = ask(x, q)
  assert.deepEqual(x.asked, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
  assert.equal(ask(x, 'What are peak traffic and latency?').asked.length, 10)
  assert.equal(ask({ ...x, brief: true, asked: [] }, 'Budget?').asked.length, 0)
  assert.deepEqual(ask(create(0, 1), 'Which tool?').asked, [])
})

test('Peak reads, storage, downtime, headroom and backlog have reproducible units', () => {
  const values = estimates(rush).map((r) => r[1])
  assert.deepEqual(values, [100000, 5000, 72, 216, 200, 43.2, 10000, 1000])
  assert.ok(right(rush, ['98000'], 0))
  assert.ok(!right(rush, ['97999'], 0))
  assert.ok(!right(cases[1], Array(8).fill(''), 7))
  assert.equal(Math.ceil((values[0] + values[1]) / 1400), 75)
})

test('Adding servers moves the bottleneck to the database. Only reads can hit the cache', () => {
  const c = claims(rush),
    d = starter(rush)
  const run = () => verify(rush, d, c, 0)
  assert.equal(run().completed, 9523)
  d.fleet.servers = 75
  d.fleet.shards = 3
  assert.equal(run().completed, 14285)
  d.graph = example(true)
  assert.equal(run().completed, 100000)
  assert.equal(run().accepted, 5000)
  assert.equal(run().rows.find((r) => r.name === 'Database').demand, 15000)
  assert.equal(run().pass, false)
  d.graph.parts.find((n) => n.kind === 'db').outage = true
  assert.equal(run().accepted, 0)
  assert.equal(run().completed, 90000)
  d.graph.wires = []
  assert.throws(run)
})

test('Verified promotion protects eight seconds of writes. Cost pressure changes the sizing choice', () => {
  const x = ready(),
    d = x.design
  d.fleet.servers = 75
  const run = (i) => verify(rush, d, x.claim, i)
  assert.equal(run(0).cost, 655)
  assert.equal(run(0).p95, 184)
  assert.equal(run(1).read, 500000)
  assert.equal(run(1).cost, 815)
  assert.equal(run(5).budget, 600)
  assert.equal(run(5).pass, false)
  assert.equal(run(4).recovery, 12)
  d.fleet.guard = false
  assert.equal(run(4).missing, 40000)
  assert.equal(run(4).pass, false)
  d.fleet.standby = false
  assert.equal(run(4).recovery, 45)
  d.fleet.elastic = false
  assert.equal(run(1).pass, false)
  const proof = verify(rush, d, { ...x.claim, reads: 1, writes: 1, ms: 5000, budget: 100000 }, 5)
  assert.deepEqual([proof.read, proof.write, proof.budget], [100000, 5000, 600])
})

test('Holding a seat checks customer, ID, five-minute expiry, release and replay key', () => {
  const d = ready().design,
    body = { id: 'H12', customer: 'Asha' }
  const send = (i, ledger = fresh(), t = 0, data = body, key = 'k') =>
    request(d, i, data, key, t, ledger, rush)
  assert.equal(send(2, fresh(), 0, null).code, 404)
  const a = send(2).ledger
  assert.equal(send(2, a, 299).code, 409)
  assert.equal(send(3, a, 300).code, 410)
  assert.equal(send(2, a, 300).code, 201)
  assert.equal(send(5, a).code, 204)
  assert.equal(send(3, a, 1, { ...body, customer: 'Dev' }).code, 403)
  assert.equal(send(3, a, 1, body, '').code, 400)
  const paid = send(3, a, 299).ledger
  assert.equal(send(3, paid, 301).ledger.effects, 1)
  assert.equal(send(3, paid, 301, body, 'other').code, 409)
  assert.equal(send(5, paid).code, 409)
  d.apis[2].path = d.apis[3].path
  assert.equal(contract(d, 2), false)
  assert.equal(send(2).code, 400)
})

test('A uniqueness rule and a retry key prevent different failures', () => {
  const d = starter(rush)
  const counts = () => [false, true].map((t) => submitPair(rush, d, t).count)
  assert.deepEqual(counts(), [2, 2])
  d.schema.unique = true
  assert.deepEqual(counts(), [1, 2])
  d.dedupe = true
  assert.deepEqual(counts(), [1, 1])
  d.schema.unique = false
  d.schema.atomic = true
  assert.deepEqual(counts(), [1, 1])
})

for (const [i, s] of cases.entries())
  test(s.name + ' supports all six tests on one unchanged design', () => {
    let x = ready(i)
    for (const t of tests.keys()) x = recordTest(x, t)
    assert.ok(assess(x).verified)
    const branch = create(i, 0, false, 1000, x.history.at(-1))
    assert.deepEqual(branch.design, x.design)
    assert.notEqual(branch.id, x.id)
    assert.equal(branch.proofs.length, 0)
    x.design.graph.parts[0].x += 20
    assert.equal(currentProofs(x).length, 6)
    x = { ...x, claim: { ...x.claim, budget: x.claim.budget - 1 } }
    assert.equal(currentProofs(x).length, 0)
    assert.equal(assess(x).verified, false)
  })

test('Rubric can reach 100, but changed schema invalidates old evidence and exposes critical risks', () => {
  let x = ready()
  for (const [, q] of requirements(rush)) x = ask(x, q)
  for (const t of tests.keys()) x = recordTest(x, t)
  const d = x.design
  x.answers = estimates(rush).map((r) => String(r[1]))
  x.submitted = true
  x.decisions = d.graph.parts
    .slice(1, 3)
    .map((n) => ({ target: n.id, choice: 'Use', risk: 'Cost', mitigation: 'Test' }))
  x.apiTests = d.apis.map((_, index) => ({ index, key: apiKey(d), status: 200 }))
  x.sql = { key: schemaKey(d), steps: [], label: 'Test fixture' }
  assert.equal(assess(x).total, 100)
  x.design = { ...d, schema: { ...d.schema, unique: false } }
  assert.equal(assess(x).points[3], 6)
  assert.equal(assess(x).points[4], 3)
  assert.ok(assess(x).critical.length)
  assert.ok(!assess(x).verified)
})

test('Practice pauses, timed modes expire at their deadline, and challenge limits persist', () => {
  const x = create(0, 0, false, 1000)
  assert.ok(!expired(x, 9999999))
  assert.equal(elapsed({ ...x, paused: 7000 }, 40000), 6)
  const mock = create(0, 1, false, 1000)
  assert.equal(elapsed(finish(mock, 9999999)), 2700)
  let challenge = create(0, 2, false, 1000)
  assert.ok(!expired(challenge, 1500999))
  assert.ok(expired(challenge, 1501000))
  assert.equal(hint(hint(hint(challenge))).hintCount, 2)
  for (let i = 0; i < 10; i++) challenge = recordTest(challenge, 0)
  assert.throws(() => recordTest(challenge, 0), /ten challenge/)
  let log = x
  for (let i = 0; i < 180; i++) log = mark(log, String(i))
  assert.equal(log.history.length, 150)
  assert.equal(log.history[0].label, '30')
})
