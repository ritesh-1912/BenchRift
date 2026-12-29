import { cases, requirements, match, surprises, hints, type Scenario } from './cases.ts'
import {
  claims,
  starter,
  signature,
  verify,
  issues,
  contract,
  submitPair,
  right,
  type Proof,
  type Setup,
  type Claims,
} from './design.ts'
import { cacheKind, type Part } from '../studio/graph.ts'
export type Note = { target: string; choice: string; risk: string; mitigation: string }
export type Entry = { label: string; at: number; design: Setup; claim: Claims; stage: number }
export type Session = {
  maya?: import('./maya/coach.ts').Memory
  id: string
  caseId: number
  mode: number
  start: number
  modified: number
  limit: number
  paused: number
  idle: number
  finished: number
  stage: number
  asked: number[]
  brief: boolean
  answers: string[]
  submitted: boolean
  chat: { who: string; text: string }[]
  hintCount: number
  design: Setup
  claim: Claims
  proofs: Proof[]
  decisions: Note[]
  notes: string
  history: Entry[]
  apiTests: { index: number; status: number; key: string }[]
  sql?: {
    key: string
    count?: number
    label: string
    steps: { sql: string; result: string; ms: number; label: string; connection: string }[]
  }
}
export const elapsed = (x: Session, now = Date.now()) =>
  Math.max(0, Math.floor(((x.finished || x.paused || now) - x.start - x.idle) / 1000))
export const expired = (x: Session, now = Date.now()) => !!x.limit && elapsed(x, now) >= x.limit
export const mark = (x: Session, label: string, now = Date.now()): Session => {
  const e = { label, stage: x.stage, at: elapsed(x, now), design: x.design, claim: x.claim }
  return { ...x, modified: now, history: [...x.history.slice(-149), e] }
}
export function create(
  caseId: number,
  mode: number,
  timed = false,
  now = Date.now(),
  entry?: Entry,
): Session {
  const s = cases[caseId]
  return mark(
    {
      id: crypto.randomUUID(),
      caseId,
      mode,
      start: now,
      modified: now,
      limit: mode === 2 ? 1500 : mode || timed ? 2700 : 0,
      paused: 0,
      idle: 0,
      finished: 0,
      stage: entry ? 2 : 0,
      asked: [],
      brief: false,
      answers: Array(8).fill(''),
      submitted: false,
      chat: [{ who: 'Maya', text: s.brief }],
      hintCount: 0,
      design: entry?.design ?? starter(s),
      claim: entry?.claim ?? claims(s),
      proofs: [],
      decisions: [],
      notes: '',
      history: [],
      apiTests: [],
    },
    entry ? 'Practice branch · ' + entry.label : 'Interview started',
    now,
  )
}
export const finish = (x: Session, now = Date.now()) =>
  mark(
    {
      ...x,
      paused: 0,
      finished: expired(x, now) ? x.start + x.idle + x.limit * 1000 : x.paused || now,
    },
    expired(x, now) ? 'Time expired' : 'Interview completed',
    now,
  )
export function say(x: Session, text: string, question?: string) {
  return {
    ...x,
    chat: [
      ...x.chat,
      ...(question ? [{ who: 'You', text: question }] : []),
      { who: 'Maya', text },
    ].slice(-90),
  }
}
export function ask(x: Session, q: string) {
  const list = requirements(cases[x.caseId]),
    ids = match(q)
  const reply = ids.length
    ? ids.map((i) => list[i][2]).join(' ')
    : 'I could not match that to the brief. Try a shorter question about users, traffic, rules, costs or failure handling. Use Defend to record a design choice.'
  return mark(
    say({ ...x, asked: x.brief ? x.asked : [...new Set([...x.asked, ...ids])] }, reply, q),
    ids.length ? 'Asked about ' + ids.map((i) => list[i][0]).join(', ') : 'Clarification requested',
  )
}
export function hint(x: Session) {
  if (x.mode === 2 && x.hintCount >= 2) return x
  return mark(say({ ...x, hintCount: x.hintCount + 1 }, hints[x.stage]), 'Hint used')
}
export function follow(n: Part, s: Scenario) {
  if (cacheKind(n.kind)) return 'How will you prevent a stale cache entry from authorizing a write?'
  if (n.kind === 'queue') return s.retry + ' How will the consumer recognize a retry?'
  if (n.kind === 'db' || n.kind === 'sharded')
    return s.conflict + ' What will make the second claim fail?'
  if (n.kind === 'api' || n.kind === 'balance')
    return 'Which state must be shared if a request reaches a different server?'
  return 'What failure can ' + n.name + ' introduce, and how will you contain it?'
}
export const attempts = (x: Session) => x.proofs.length + (x.maya?.findings?.length ?? 0)
export function recordTest(x: Session, test: number) {
  if (x.mode === 2 && attempts(x) >= 10)
    throw Error('The ten challenge tests are used. Defend the results or finish.')
  const s = cases[x.caseId],
    proof = verify(s, x.design, x.claim, test)
  const q = proof.failures.length
    ? proof.failures[0] + ' What would you change first?'
    : test === 0
      ? surprises(s)[1] + ' Can you absorb the spike?'
      : s.decision
  return mark(
    say({ ...x, proofs: [...x.proofs.slice(-39), proof] }, q),
    surprises(s)[test] + ' · ' + (proof.pass ? 'Passed' : 'Review'),
  )
}
export const schemaKey = (x: Setup) => JSON.stringify(x.schema)
export const apiKey = (x: Setup) => JSON.stringify([x.apis, x.schema, x.dedupe])
export const currentProofs = (x: Session) =>
  x.proofs.filter((t) => t.signature === signature(x.design, x.claim))
export const areas = [
  'Requirements',
  'Estimation',
  'Architecture',
  'API design',
  'Database',
  'Scalability',
  'Reliability',
  'Trade-offs',
  'Decision clarity',
]
export const weights = [10, 10, 20, 10, 10, 10, 15, 10, 5]
export const lessons = [
  ['Practice the brief', 'interviews'],
  ['The Midnight Drop', 'midnight-drop'],
  ['Flash Sale Replay', 'studio'],
  ['The Double Charge', 'double-charge'],
  ['The Double Booking', 'double-booking'],
  ['The Overloaded Shard', 'overloaded-shard'],
  ['The Continental Blackout', 'continental-blackout'],
  ['The Perfect Storm', 'perfect-storm'],
  ['The Invisible Bottleneck', 'invisible-bottleneck'],
]
export function assess(x: Session) {
  const s = cases[x.caseId],
    d = x.design,
    errors = issues(d.graph)
  const valid = d.apis.filter((_, i) => contract(d, i)).length
  const checked = new Set(
    x.apiTests
      .filter((t) => t.key === apiKey(d) && t.status >= 200 && t.status < 300)
      .map((v) => v.index),
  )
  const runs = currentProofs(x),
    opening = runs.find((r) => r.test === 0),
    spike = runs.find((r) => r.test === 1),
    regional = runs.find((r) => r.test === 4)
  const sql = x.sql?.key === schemaKey(d)
  const correct = x.submitted ? x.answers.filter((_, i) => right(s, x.answers, i)).length : 0
  const notes = x.decisions.filter(
    (a) => d.graph.parts.some((n) => n.id === a.target) && a.choice.trim() && a.risk.trim(),
  )
  const distinct = new Set(notes.map((n) => n.target))
  const collision = submitPair(s, d, false).safe,
    repeat = submitPair(s, d, true).safe
  const critical = [
    ...errors,
    ...(!collision ? ['Overlapping claims are unsafe or the write endpoint is invalid.'] : []),
    ...(!repeat
      ? ['A lost reply can repeat the operation or the confirmation endpoint is invalid.']
      : []),
    ...(!d.schema.expiry ? ['Abandoned holds never expire.'] : []),
    ...(regional?.missing ? ['The standby can lose recent writes.'] : []),
    ...(opening?.failures.filter((f) => f.includes('bypasses')) ?? []),
  ]
  const capacity = (p?: Proof) => !!p && p.completed === p.read && p.accepted === p.write
  const pts = [
    x.asked.length,
    Math.round((10 * correct) / 8),
    (errors.length ? 0 : 10) +
      (opening && capacity(opening) ? 5 : 0) +
      (opening && opening.cost <= opening.budget ? 5 : 0),
    valid + Math.min(4, checked.size),
    (d.schema.unique || d.schema.atomic ? 4 : 0) +
      (d.schema.index ? 1 : 0) +
      (d.schema.foreign ? 1 : 0) +
      (d.schema.expiry ? 1 : 0) +
      (sql ? 3 : 0),
    (capacity(opening) ? 4 : 0) +
      (capacity(spike) ? 4 : 0) +
      (opening?.p95 && opening.p95 <= Math.min(x.claim.ms, s.ms) ? 2 : 0),
    (runs.some((t) => t.test === 2 && t.collision.safe) ? 5 : 0) +
      (runs.some((t) => t.test === 3 && t.repeat.safe) ? 5 : 0) +
      (regional?.pass ? 5 : 0),
    Math.min(10, distinct.size * 5),
    Math.min(5, new Set(notes.filter((n) => n.mitigation.trim()).map((n) => n.target)).size * 3),
  ]
  const reasons = [
    'One point per topic you asked about before revealing the brief.',
    correct + ' of 8 within 2% of the reference estimates. Submit the sheet to count them.',
    '10 for a connected application with storage, 5 for opening capacity, 5 for cost.',
    valid +
      ' valid routes and ' +
      checked.size +
      ' distinct successful endpoint tests, up to 4 test points.',
    '4 for a guarded claim, 1 each for index, parent key and expiry, 3 for current SQL evidence.',
    '4 each for opening and spike capacity, 2 for opening latency.',
    '5 each for checked collision protection, retry protection and a passing regional test.',
    '5 per distinct component with both a reason and a cost, up to 10.',
    '3 per distinct documented mitigation, up to 5. Writing quality needs human review.',
  ]
  return {
    points: pts,
    total: pts.reduce((a, b) => a + b, 0),
    critical,
    reasons,
    verified:
      critical.length === 0 &&
      [0, 1, 2, 3, 4, 5].every((i) => runs.some((t) => t.test === i && t.pass)),
  }
}
