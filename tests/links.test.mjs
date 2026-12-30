import test from 'node:test'
import assert from 'node:assert/strict'
import { domains, live, detect } from '../src/domains/catalog.ts'
import {
  official as b,
  starter,
  parse,
  invalid,
  generate,
  variants,
  simulate,
  scenario,
  verify,
  winner,
  faults,
  code,
  lengthFor,
  collision,
  destination,
  space,
  predict,
  price,
  validDesign,
} from '../src/domains/links/model.ts'
import { create, valid, gate, isOfficial } from '../src/domains/links/projects.ts'

const cache = generate(b, true),
  direct = generate(b, false)
const frame = (d, i, second = 10, fault = 'Normal') =>
  simulate(b, d, { ...scenario(i), second, fault })

test('Domain routing picks one clear profile and preserves the ticket service', () => {
  assert.equal(domains.length, 8)
  assert.deepEqual(
    domains.filter((d) => live(d.id)).map((d) => d.id),
    ['links', 'tickets', 'store', 'chat', 'stream', 'food', 'ride', 'social'],
  )
  assert.equal(detect('Shorten URLs for 50k redirects/s').id, 'links')
  assert.equal(detect('Sell tickets to 1 million fans').id, 'tickets')
  assert.equal(detect('ticket booking with a URL shortener'), undefined)
  assert.equal(detect('something else entirely'), undefined)
})
test('Read daily and peak rates separately, flag contradictory requests and impossible averages', () => {
  assert.deepEqual(
    parse(
      'one billion links, 1m new links per day, 100 million redirects/day, 50k redirects/s, 500 writes/s, 400 credits and 100 ms',
    ),
    { found: b, issue: '' },
  )
  assert.equal(parse('50,000 redirects per second').found.peak, 50000)
  assert.match(parse('20k rps or 50k rps').issue, /Conflicting/)
  assert.match(invalid({ ...b, peak: 1 }), /average/)
  assert.ok(invalid({ ...b, links: NaN }))
  assert.ok(invalid({ ...b, budget: -100 }))
})
test('Base62 packs a sequential ID into a fixed width and refuses overflow', () => {
  for (let w = 4; w <= 8; w++) {
    assert.equal(lengthFor(62 ** w), w)
    assert.equal(lengthFor(62 ** w + 1), w + 1)
    assert.equal(code(62 ** w - 1, w), 'Z'.repeat(w))
    assert.equal(code(62 ** w, w), '')
    assert.equal(code(0, w), '0'.repeat(w))
  }
  assert.equal(new Set(Array.from({ length: 5000 }, (_, i) => code(b.links + i, 6))).size, 5000)
  assert.equal(code(-1, 6), '')
  assert.equal(space(b, starter), false)
  assert.equal(frame(starter, 0).writeOK, 0)
  assert.equal(frame({ ...starter, length: 6 }, 0).writeOK, 50)
  assert.equal(predict(b, 0), 1)
})
test('A viral second drives 40k requests to one link and 45k cache hits across all links', () => {
  const d = { ...starter, length: 6 }
  assert.equal(frame(d, 1, 4).reads, 10000)
  assert.equal(frame(d, 1, 5).hot, 40000)
  assert.equal(frame(d, 1, 14).dropped, 40500)
  assert.equal(frame(d, 1, 15).hot, 0)
  assert.equal(frame(cache, 1).hits, 45000)
  assert.equal(frame(cache, 1).miss, 5000)
  assert.equal(frame(cache, 1).p95, 52)
  assert.equal(frame({ ...cache, hits: 95 }, 1).p95, frame({ ...cache, hits: 95 }, 1).hitMs)
})
test('A deadline on every hit keeps campaigns closed at second eight', () => {
  const stale = { ...cache, deadline: false }
  assert.equal(frame(stale, 2, 7).expired, false)
  assert.equal(frame(stale, 2, 8).stale, true)
  assert.equal(frame({ ...stale, ttl: 3 }, 2, 8).stale, true)
  assert.equal(frame({ ...stale, ttl: 3 }, 2, 9).stale, false)
  assert.equal(frame(stale, 2, 8, 'Cache down').stale, false)
  for (const d of [cache, direct, { ...stale, ttl: 4 }]) assert.equal(frame(d, 2, 8).stale, false)
})
test('Unique claims protect the original. Retry gives the second writer its own code', () => {
  assert.equal(collision(starter).distinct, 1)
  assert.equal(collision({ ...starter, retry: true }).distinct, 1)
  assert.equal(collision({ ...starter, unique: true }).rows, 1)
  assert.equal(collision(cache).distinct, 2)
})
test('The standby takes over only when enabled. Global routing changes the latency target', () => {
  assert.equal(frame({ ...cache, standby: false }, 4).writeOK, 0)
  assert.equal(frame(cache, 4).writeOK, 500)
  assert.equal(frame(cache, 4).p95, 66)
  assert.equal(frame(direct, 4).p95, 79)
  assert.equal(frame({ ...cache, edge: false }, 4).ok, false)
  assert.equal(verify({ ...b, limit: 66 }, cache)[4].ok, false)
})
test('Both generated designs fit the brief. Losing the cache reverses the battle', () => {
  assert.deepEqual(
    variants(b).map((v) => [v.price, v.pass]),
    [
      [305, 5],
      [397, 5],
    ],
  )
  assert.equal(price(starter), 145)
  assert.equal(winner(frame(cache, 4), frame(direct, 4)), 'A costs less')
  assert.equal(
    winner(frame(cache, 4, 10, 'Cache down'), frame(direct, 4, 10, 'Cache down')),
    'B passes',
  )
  assert.equal(
    winner(frame(cache, 4, 10, 'Storage down'), frame(direct, 4, 10, 'Storage down')),
    'Neither passes',
  )
  for (const v of variants({ ...b, budget: 200 })) assert.equal(v.pass, 0)
})
test('Requests are conserved for every tick, incident, growth setting and design', () => {
  for (const d of [starter, cache, direct, { ...cache, servers: 1, hits: 100 }]) {
    for (let mission = 0; mission < 5; mission++)
      for (let second = 0; second < 20; second++)
        for (const fault of faults)
          for (const growth of [1, 100, 300]) {
            const r = simulate(b, d, { mission, second, growth, fault })
            assert.equal(r.served + r.writeOK + r.dropped, r.incoming)
            assert.ok(r.dropped >= 0 && r.served >= r.hits && r.writeOK <= r.writeCap)
            assert.ok(r.served - r.hits + r.writeOK <= r.storage)
            assert.ok(r.served + r.writeOK <= r.cap)
            assert.equal(r.ok, !r.risks.length)
          }
  }
})
test('Practice cannot pass with missing evidence, a previous proof or a broken design', () => {
  const p = create({ ...b, links: 1e6 }, cache)
  assert.equal(isOfficial(p), false)
  assert.match(gate(p), /prediction/)
  p.predictions.fill(0)
  assert.match(gate(p), /short link/)
  p.links.push('https://example.com/')
  assert.equal(gate(p), '')
  p.mission = 3
  assert.match(gate(p), /SQL/)
  p.mission = 4
  assert.match(gate(p), /earlier/)
  p.records.fill({ design: cache, time: 1, prediction: 0, note: '' })
  assert.match(gate(p), /SQL/)
  p.proof = { version: 'fixture', steps: [], unique: true, retry: true, ...collision(cache) }
  assert.equal(gate(p), '')
  assert.equal(valid(p), true)
  p.design = { ...cache, deadline: false }
  assert.match(gate(p), /mission 3/)
  assert.equal(validDesign({ ...cache, readers: -1 }), false)
  assert.equal(valid({ ...p, mission: 9 }), false)
})
test('Only local sample data with well-formed HTTP destinations can be restored', () => {
  const p = create()
  assert.ok(valid(p))
  assert.equal(destination('https://example.com'), 'https://example.com/')
  for (const url of [
    'javascript:alert(1)',
    'file:///foo',
    'https://user:pass@example.org',
    'bad',
  ]) {
    assert.equal(destination(url), undefined)
    assert.equal(valid({ ...p, links: [url] }), false)
  }
})
