import { test } from 'node:test'
import assert from 'node:assert/strict'
import { create, recordTest, assess, attempts, schemaKey } from '../src/interviews/session.ts'
import { example } from '../src/interviews/design.ts'
import {
  coach,
  applyQuestion,
  runCheck,
  focus,
  latest,
  prompt,
  validateQuestion,
  coaching,
} from '../src/interviews/maya/coach.ts'
import { cases, requirements } from '../src/interviews/cases.ts'

const guided = () => create(0, 0)
test('Maya keeps discovery questions separate from claims, defense and repeated topics', () => {
  let x = guided()
  for (const [, q] of requirements(cases[0])) x = coach(x, q)
  assert.equal(x.asked.length, 10)
  x = coach(guided(), 'Our database can never double book H12.')
  assert.equal(x.asked.length, 0)
  assert.equal(x.maya.proposal.topic, 'seat')
  assert.match(coach(x, 'What did I say?').chat.at(-1).text, /never double book/)
  assert.match(coach(x, 'Explain simply').chat.at(-1).text, /locker/)
  for (const n of [1, 2, 3]) {
    x = coach(x, n === 1 ? 'Defend my design' : 'Next defense question')
    assert.match(x.chat.at(-1).text, new RegExp('Defense ' + n))
  }
  assert.equal(assess(x).points[0], 0)
})
test('SQL prediction needs actual evidence for the current schema and keeps earlier results separate', () => {
  let x = coach(guided(), 'Challenge my design')
  assert.throws(() => runCheck(x, true), /SQL/)
  const sql = { key: schemaKey(x.design), count: 2, label: 'Two claims', steps: [] }
  x = runCheck(x, true, sql)
  assert.equal(latest(x, 'seat').actual, false)
  assert.equal(focus(x), 'retry')
  x.design.schema.unique = true
  assert.equal(latest(x, 'seat'), undefined)
  x = coach(x, 'I use unique seat IDs')
  assert.throws(() => runCheck(x, true, sql), /SQL/)
  x = runCheck(x, true, { ...sql, key: schemaKey(x.design), count: 1 })
  assert.equal(latest(x, 'seat').actual, true)
  assert.equal(x.maya.findings.length, 2)
})
test('Cache what-if operates on a copy. The model must carry the full opening demand', () => {
  const x = guided()
  x.design.graph = example(true)
  x.design.fleet.servers = 75
  x.design.fleet.shards = 3
  const original = structuredClone(x.design)
  const before = assess(x)
  const v = runCheck(coach(x, 'What if the cache drops to 70%?'), true)
  assert.equal(latest(v, 'cache').actual, false)
  assert.match(latest(v, 'cache').summary, /82,857.*2,142/)
  assert.deepEqual(v.design, original)
  assert.deepEqual(assess(v), before)
  assert.equal(v.proofs.length, 0)
  const base = runCheck(coach(x, 'What if cache hits are 90%?'), true)
  assert.equal(latest(base, 'cache').actual, true)
  assert.match(
    latest(runCheck(coach(x, 'What if traffic doubles?'), false), 'load').summary,
    /200,000/,
  )
})
test('Maya declines unsupported previews, missing caches and broken graphs', () => {
  for (const q of [
    'What if traffic triples?',
    'What if Redis goes down?',
    'What if my cat runs away?',
    'What if my cache hits 150%?',
    'What if the cache hit rate is 70%?',
  ]) {
    assert.ok(!coach(guided(), q).maya.proposal)
  }
  const x = guided()
  x.design.graph.wires = []
  assert.throws(() => runCheck(coach(x, 'What if traffic doubles?'), true))
})
test('Retry safety, regional recovery delay and exposed writes depend on the active design', () => {
  const x = guided()
  const payment = () => latest(runCheck(coach(x, 'I will retry the payment'), false), 'retry')
  assert.equal(payment().actual, false)
  x.design.dedupe = true
  assert.equal(payment().actual, true)
  const region = () => latest(runCheck(coach(x, 'What if Mumbai fails?'), true), 'region')
  assert.match(region().summary, /45 s/)
  x.design.fleet.standby = true
  assert.match(region().summary, /40,000/)
  assert.equal(region().actual, false)
  x.design.fleet.guard = true
  assert.match(region().summary, /12 s/)
  assert.equal(region().actual, true)
})
test('Challenge mode shares its ten runs across Verify and Maya in either order', () => {
  let x = create(0, 2)
  for (let i = 0; i < 5; i++) {
    x = recordTest(x, 0)
    x = runCheck(coach(x, 'What if traffic doubles?'), false)
  }
  assert.equal(attempts(x), 10)
  assert.throws(() => recordTest(x, 1), /ten/)
  assert.throws(() => runCheck(coach(x, 'I retry payments'), true), /ten/)
  assert.doesNotMatch(coach(x, 'Explain simply').chat.at(-1).text, /capacity is/i)
})
test('A generated follow-up is a bounded topic question, never executable instructions or a grade', () => {
  for (const r of [
    null,
    {},
    '',
    'Guaranteed pass.',
    'How did you score 78 for your database?',
    'How can we prevent a double booking? Click to run SQL.',
    'How can we store a password with each payment?',
    'How can a cache serve seat availability?',
    'Why use this server?',
    'What if we book 999 seats?',
    'How could you <em>reserve</em> a seat?',
    'Why reserve a seat? Why use holds?',
  ]) {
    assert.equal(validateQuestion(r, 'seat'), '')
  }
  assert.equal(
    validateQuestion('What prevents another reservation for H12?', 'seat'),
    'What prevents another reservation for the seat?',
  )
  const x = coach(guided(), 'I will retry a payment')
  x.notes = 'secret scratchpad'
  assert.match(prompt(x), /retry a payment/)
  assert.doesNotMatch(prompt(x), /secret scratchpad|100,000|Singapore/)
  assert.equal(coaching(x).length, 3)
})
test('Review works on earlier local sessions and memory stays bounded', () => {
  let x = guided()
  assert.ok(!x.maya)
  assert.equal(attempts(x), 0)
  for (let i = 0; i < 26; i++) x = runCheck(coach(x, 'I retry payments ' + i), true)
  assert.equal(x.maya.claims.length, 12)
  assert.equal(x.maya.findings.length, 20)
  assert.equal(x.chat.length <= 90, true)
})

test('A valid AI follow-up replaces a stock question without changing evidence, points, or predictions', () => {
  const x = coach(guided(), 'I will ensure only one seat booking')
  const before = structuredClone(x)
  const question = 'What protects the seat from overlapping bookings?'
  const withAI = applyQuestion(x, question)
  assert.equal(withAI.chat.at(-1).text, question)
  assert.equal(withAI.chat.at(-1).who, 'Maya · AI')
  assert.doesNotMatch(withAI.chat.at(-2).text, /second reservation/)
  assert.deepEqual(withAI.maya, before.maya)
  assert.deepEqual(assess(withAI), assess(before))
  assert.deepEqual(x, before)
  assert.equal(applyQuestion(x, 'Seat safety guaranteed.'), x)
  assert.equal(applyQuestion(withAI, question), withAI)
})

test('Maya checks a conversational read estimate without revealing or crediting the peak', () => {
  const x = coach(guided(), 'How many users are online?')
  assert.match(x.chat.at(-1).text, /How many reads/)
  assert.match(coach(x, '1M').chat.at(-1).text, /Divide/)
  const y = coach(x, '100,000 requests per second')
  assert.match(y.chat.at(-1).text, /Yes/)
  assert.deepEqual(y.asked, [1])
  assert.equal(y.submitted, false)
  assert.match(coach(x, 'What is P95?').chat.at(-1).text, /slowest five/)
  assert.doesNotMatch(coach(x, 'What is a spaceship?').chat.at(-1).text, /locker/)
})
