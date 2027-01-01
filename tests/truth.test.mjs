import test from 'node:test'
import assert from 'node:assert/strict'
import {
  Store,
  original,
  champion,
  trace,
  metrics,
  all,
  codeKey,
  codeOk,
  last,
} from '../src/forge/truth/model.ts'
import { fresh, safe, eligible, scenario, decode, verified } from '../src/forge/truth/state.ts'
import { gates, festival, missions } from '../src/forge/truth/festival.ts'
test('ticket starts with a successful cancellation and an unsafe admission', () => {
  const r = trace(original)
  assert.deepEqual(metrics(r), { hit: 3, fresh: 1, stale: 2, invalid: 1, maxAge: 100, delay: null })
  assert.equal(r.find((x) => x.error).time, 80)
  assert.deepEqual(
    last(r).reads.map((x) => x.version),
    [42, 43, 43, 42, 43],
  )
  assert.equal(r[0].copies[0].version, 42)
})
test('a minimum version survives deletion and expiry', () => {
  const s = new Store(),
    v = { version: 42, time: 10, source: 'test' }
  s.put(0, v, true)
  assert.equal(s.get(0, 19, 10), v)
  assert.equal(s.get(0, 20, 10), undefined)
  s.invalidate(0, 43)
  s.invalidate(0, 42)
  assert.equal(s.put(0, v, true), false)
  assert.ok(s.put(0, { ...v, version: 43 }, true))
  assert.equal(s.get(0, 11, 10).version, 43)
})
test('a fork cannot rewrite earlier events and closes the late fill race', () => {
  const d = { ...original, code: [champion.code[0], original.code[1], original.code[2]] }
  const a = trace(d),
    b = trace(d, { at: 'fill', kind: 1 })
  const pos = a.findIndex((x) => x.id === 'fill')
  assert.deepEqual(a.slice(0, pos), b.slice(0, pos))
  assert.equal(a[pos].copies[1].version, 42)
  assert.equal(b[pos].copies[1], null)
  assert.equal(metrics(b).stale, 1)
  assert.equal(metrics(trace({ ...d, late: 25 })).stale, 1)
  assert.equal(metrics(trace({ ...d, late: 40 })).stale, 2)
  assert.deepEqual(trace(d), a)
})
test('all seven faults recover alone and in combination without accepting stale tickets', () => {
  for (const faults of [...all.map((i) => [i]), all]) {
    const r = trace({ ...champion, faults })
    assert.equal(metrics(r).invalid, 0)
    assert.ok(last(r).copies.every((c) => c.version === 43))
  }
  const duplicate = trace({ ...champion, faults: [1] })
  assert.equal(duplicate.find((x) => x.id === 'dup').copies[2].time, champion.delivery)
  const offline = trace({ ...original, faults: [4], ttl: 10 })
  assert.equal(last(offline).reads[3].version, 0)
  assert.ok(!last(offline).reads[3].path.includes('Database'))
})
test('the million scans conserve valid admissions and distinguish safety from availability', () => {
  const frames = festival(champion)
  assert.equal(frames.length, 181)
  for (const f of frames) assert.equal(f.valid, f.admitted + f.waiting)
  const a = frames.at(-1),
    b = festival(original).at(-1)
  assert.deepEqual([b.invalid, b.duplicates, b.charges, b.violations], [29995, 1920, 450, 2985])
  assert.deepEqual(
    [a.scans, a.valid, a.high, a.db, a.p95, a.recovery],
    [1000000, 970005, 1133, 1539640, 125, 10],
  )
  assert.ok(gates(a).every((x) => x[1]))
  for (const change of [
    { offline: 1 },
    { offline: 0 },
    { atomic: false },
    { banner: 0 },
    { verify: false },
    { own: false },
  ])
    assert.ok(!gates(festival({ ...champion, ...change })[180]).every((x) => x[1]))
  assert.ok(missions({ ...champion, offline: 3 }).every(Boolean))
})
test('scenario codes reproduce a design only and reject unsupported data', () => {
  const d = decode(scenario(champion))
  assert.deepEqual(festival(d), festival(champion))
  assert.deepEqual(trace(d), trace(champion))
  for (const bad of [
    'CT1.',
    scenario({ ...d, guards: [1, 1] }),
    scenario({ ...d, traffic: 1000 }),
    scenario({ ...d, proof: 1 }),
  ])
    assert.throws(() => decode(bad))
  assert.equal(codeOk({ ...d, code: ['x', 'y', d.code[2] + ' DELETE FROM tickets'] }, 2), false)
})
test('campaign restore needs a real matching evidence record, branch, full run and interview', () => {
  const d = champion
  const b = {
    ...fresh(),
    d,
    level: 4,
    proof: {
      engine: 'test',
      databaseMs: 10,
      cacheMs: 3,
      hits: 10000,
      correct: 10000,
      refused: 10000,
      changed: 1,
      key: codeKey(d),
      ttl: d.ttl,
      late: d.late,
    },
    ran: true,
    finished: true,
    notes: 'I will monitor both successful admissions and database pressure.',
    answers: [0, 1, 0, 1, 0],
    fork: { d: original, action: { at: 'fill', kind: 1 } },
  }
  assert.ok(eligible(b))
  assert.deepEqual(safe(JSON.parse(JSON.stringify(b))), b)
  for (const delta of [
    { answers: [1, 1, 0, 1, 0] },
    { notes: '' },
    { ran: false },
    { fork: null },
    { proof: null },
  ])
    assert.equal(safe({ ...b, ...delta }).finished, false)
  assert.ok(!verified({ ...b, d: { ...d, ttl: 100 } }))
  assert.deepEqual(safe({ ...b, fork: { d, action: { at: 'xx', kind: 0 } } }), fresh())
})
