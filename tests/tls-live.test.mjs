import test from 'node:test'
import assert from 'node:assert/strict'
import { initial, simulate, parse, forecast, matches, status } from '../src/liveops/tls/model.ts'
const simulateAt = (t, events = [], mode = 0) =>
  simulate(
    parse(
      JSON.stringify({ t, mode, events: events.map(([op, v = 0, t = 140]) => ({ op, v, t })) }),
    ),
  )
test('TLS expiry blocks new requests at midnight', () => {
  assert.equal(simulateAt(119).success, 1000)
  assert.equal(simulateAt(120).secure, 316)
  assert.equal(status(-1, 119, 1), 'Expired')
  assert.equal(status(0, 140, -180), 'Not yet valid')
  assert.equal(matches('*.nexa.example', 'checkout.NEXA.example'), true)
  assert.equal(matches('*.nexa.example', 'api.checkout.nexa.example'), false)
})
test('TLS traffic waits for cached answers and respects regional capacity', () => {
  const events = [
    ['route', 2],
    ['ttl', 10],
  ]
  assert.equal(simulateAt(179, events).secure, 316)
  assert.equal(simulateAt(180, events).secure, 516)
  assert.equal(simulateAt(240, events).secure, 716)
  assert.equal(simulateAt(240, events).success, 450)
  assert.equal(simulateAt(240, [['route', 11]]).secure, 0)
})
test('TLS proof is gated by method, visibility, mode and publication', () => {
  const attempt = (method, zone, t, mode = 0) =>
    simulateAt(t, [['method', method], ['zone', zone], ['publish'], ['issue', 0, t]], mode).issued
  assert.equal(attempt(0, 0, 300), false)
  assert.equal(attempt(0, 1, 159), false)
  assert.equal(attempt(0, 1, 160), true)
  assert.equal(attempt(0, 1, 199, 2), false)
  assert.equal(attempt(1, 0, 145), true)
})
test('TLS canary rejects mismatched key, exposes bad chains, restricts reference rescue', () => {
  for (const [v, outcome] of [
    'Trusted',
    'Missing intermediate',
    'Expired',
    'Wrong SNI',
    'Untrusted root',
  ].entries()) {
    const events = [['stage', v], ['activate']]
    assert.equal(status(simulateAt(140, events).active[0], 140), outcome)
    assert.equal(simulateAt(140, events, 1).active[0], -1)
  }
})
const policy = [0, 1, 3, 1, 1, 1, 1, 1, 1]
test('TLS forecast measures missed windows and exposed deployments', () => {
  for (let f = 1; f <= 8; f++) {
    const result = forecast(policy, f)
    assert.equal(result.pass, f !== 7)
    assert.equal(result.down, 0)
  }
  assert.ok(forecast([7, ...policy.slice(1)], 1).down > 0)
  assert.ok(forecast([0, 1, 3, 1, 1, 6, 1, 1, 1], 6).down > 0)
})
test('TLS review requires secure regional observation and prevention', () => {
  const actions = [
    ['trace'],
    ['inspect'],
    ['lookup'],
    ['diagnose'],
    ['zone', 1],
    ['publish'],
    ['issue', 0, 170],
    ...[0, 1, 2, 3].flatMap((i) => [
      ['stage', 5 * i, 170],
      ['activate', i, 170],
    ]),
    ...[0, 1, 2].map((i) => ['probe', i, 170]),
    ...policy.map((v, i) => ['policy', i * 100 + v, 170]),
    ['forecast', 1, 170],
    ['notify', 0, 170],
  ]
  assert.equal(simulateAt(199, actions).score, 900)
  assert.equal(simulateAt(200, actions).score, 1000)
  assert.equal(simulateAt(201, [...actions, ['activate', 0, 201]]).observed, 0)
  assert.equal(simulateAt(201, [...actions, ['zone', 0, 201]]).goals[4], false)
})
test('TLS rejects corrupt or oversized action histories', () => {
  for (const events of [
    [['activate', 6]],
    [['policy', 100]],
    [['stage', 30]],
    [
      ['issue', 0, 150],
      ['probe', 0, 140],
    ],
    Array(501).fill(['inspect']),
  ])
    assert.throws(() => simulateAt(180, events))
  assert.deepEqual(parse(JSON.stringify(initial)), initial)
})
