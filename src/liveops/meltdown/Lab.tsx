import { useState } from 'react'
import {
  names,
  choices,
  controls,
  defaults,
  protectedPolicy,
  fees,
  capacity,
  strategies,
  allocate,
  decodeRoute,
  encodeRoute,
  openingRoute,
  metrics,
  fallbacks,
  options,
  faults,
  scenarios,
  game,
  money,
} from './model'
import type { Ctx } from './Tower'
export function Resilience({ s, run, act }: Ctx) {
  const { p, m, phase } = s
  return (
    <section className="lo-card">
      <h2>Resilience Playground</h2>
      <p>
        Group requests into dedicated pools so one slow provider cannot occupy every connection.
        Limit attempts and spread them out with backoff and random jitter.
      </p>
      <div className="md-window">
        <small>PAYNOVA BREAKER　/　T+{run.t}s</small>
        <div className="md-grid">
          {['Closed', 'Open', 'Half-open'].map((x, i) => (
            <b key={x} className={phase === i ? 'good' : ''}>
              {phase === i ? '● ' : '○ '}
              {x}
            </b>
          ))}
        </div>
        {
          [
            'Normal requests pass until the error threshold holds for a full window.',
            'Blocking new requests · next probe in ' + (p[8] - run.t + s.since) + 's',
            'Testing one request per second · ' + (run.t - s.since) + ' / ' + p[9],
          ][phase]
        }
        <p>
          {p[10] ? 'Dedicated payment pool' : 'Shared pool'} · {m.pool}% occupied　/　{m.queued}{' '}
          queued　/　{m.retries} retries per second
        </p>
        <progress aria-label="Connection utilization" max={100} value={m.pool} />
      </div>
      <div className="md-grid">
        {controls.map((x, i) => (
          <label key={x}>
            {x}
            <select value={p[i]} onChange={(e) => act('policy', i * 10 + e.target.selectedIndex)}>
              {choices[i].map((n) => (
                <option value={n} key={n}>
                  {i === 2 || i === 3 ? (n ? 'On' : 'Off') : n}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <button className="lo-primary" onClick={() => act('preset')}>
        Apply guardrails
      </button>
      <h3>Compare the same 80% primary allocation</h3>
      {[defaults, [...defaults.slice(0, 1), 3, 1, 0, ...defaults.slice(4)], protectedPolicy, p].map(
        (a, i) => {
          const x = metrics(a, s.env, allocate(openingRoute, s.env, false), false, s.fb)
          return (
            <p key={i}>
              {['Immediate', 'Backoff', 'Guardrails', 'Your policy'][i]} ·{' '}
              {x.amplification.toFixed(2)}× traffic · {x.p95} ms · {x.queued} queued
            </p>
          )
        },
      )}
      <small>
        Preview before breaker trips. The shorter of the timeout and deadline limits the wait. A
        blocked request still needs a safe route.
      </small>
    </section>
  )
}
export function Routing({ s, act }: Ctx) {
  const [strategy, set] = useState(decodeRoute(s.route).strategy),
    [a, first] = useState(decodeRoute(s.route).a),
    [b, second] = useState(decodeRoute(s.route).b)
  const code = encodeRoute(strategy, a, b),
    open = !!s.phase
  const preview = metrics(s.p, s.env, allocate(code, s.env, open), open, s.fb)
  return (
    <section className="lo-card">
      <h2>Payment routing</h2>
      <p>
        Only new attempts move. Wallets account for 20% and require PayNova or SwiftPay. Preserve
        the original provider for unknown charges.
      </p>
      <div className="lo-row">
        {strategies.map((x, i) => (
          <button key={x} aria-pressed={i === strategy} onClick={() => set(i)}>
            {x}
          </button>
        ))}
      </div>
      <p>
        {
          [
            'Fixed shares even when a route fails.',
            'Normalize weights across available routes.',
            'Fill the fastest available capacity first.',
            'Fill the cheapest available capacity first.',
            'Remove unhealthy providers and normalize weights.',
            'Exclude unhealthy providers. Fill low-cost compatible capacity, then hold excess demand.',
          ][strategy]
        }
      </p>
      {names.slice(0, 3).map((x, i) => (
        <div key={x} className="md-window">
          <b>
            {x} · {fees[i]}% · {capacity[i]} slots/s
          </b>
          <p>
            Live {s.m.load[i]}/s → preview {preview.load[i]}/s · {s.env.latency[i]} ms
          </p>
          {[0, 1, 4].includes(strategy) && (
            <label>
              Share {[a, b, 100 - a - b][i]}%
              <input
                aria-label={x + ' share'}
                type="range"
                min="0"
                max={i === 1 ? 100 - a : 100}
                disabled={i === 2}
                value={[a, b, 100 - a - b][i]}
                onChange={(e) => {
                  const v = +e.target.value
                  if (i === 0) {
                    first(v)
                    second(Math.min(b, 100 - v))
                  } else second(v)
                }}
              />
            </label>
          )}
          <progress aria-label={x + ' utilization'} max={capacity[i]} value={preview.load[i]} />
        </div>
      ))}
      <h3>
        Preview · {preview.rate.toFixed(1)}% success · {preview.fee.toFixed(2)}% fee
      </h3>
      <p>
        {preview.overloaded ? 'Overloaded · ' : ''}
        {preview.unsupported} unsupported/s · {preview.p95} ms P95 · {money(preview.fees)}/s fees
      </p>
      <button className="lo-primary" onClick={() => act('route', code)}>
        Shift over 30 seconds
      </button>
      　{s.remaining ? s.remaining + 's left' : strategies[decodeRoute(s.route).strategy] + ' live'}
      <p>
        Target ≥98% success, below two seconds, fees ≤2.2%, no overload or unsupported payments.
        Remove extra faults before final verification.
      </p>
    </section>
  )
}
export function Fallbacks({ s, act }: Ctx) {
  const [customer, show] = useState(false)
  const f = s.fb
  return (
    <section className="lo-card">
      <h2>Graceful Degradation Studio</h2>
      <p>
        Simulate a storefront when external features fail. Protect uncertain payments, retain fraud
        checks and defer nonessential work.
      </p>
      <div className="lo-row">
        <button aria-pressed={!customer} onClick={() => show(false)}>
          Engineering
        </button>
        <button aria-pressed={customer} onClick={() => show(true)}>
          Customer view
        </button>
      </div>
      {customer ? (
        <div className="md-window">
          <small>NEXA　/　YOUR ORDER</small>
          <h3>Wireless headphones · ₹4,999</h3>
          <p>
            {
              [
                'Delivery unavailable',
                'Cached delivery · 3–5 days',
                'Estimated delivery · 5–7 days',
              ][f[2]]
            }
          </p>
          <p>
            {
              [
                'Checkout unavailable · fraud checks offline',
                'Secondary assessment active',
                'Held for manual review',
              ][f[1]]
            }
          </p>
          <b>
            {
              [
                'Payment timeout · another attempt could charge you twice',
                s.done[0]
                  ? 'Payment confirmed'
                  : 'Confirmation pending. Please avoid paying again.',
                'Payments paused',
              ][f[0]]
            }
          </b>
          <p>
            {['Email unavailable', 'Email queued', 'Backup email active'][f[3]]} ·{' '}
            {['SMS unavailable', 'SMS queued', 'Check in-app updates'][f[4]]}
          </p>
          <p>
            {['Rewards unavailable', 'Rewards deferred', 'Rewards queued'][f[6]]} ·{' '}
            {['Invoice unavailable', 'Invoice will follow', 'Pending invoice'][f[7]]}
          </p>
          {f[5] !== 2 && (
            <p>
              {f[5] ? 'Popular picks · headphones and speakers' : 'Recommendations unavailable'}
            </p>
          )}
        </div>
      ) : (
        <div className="md-grid">
          {fallbacks.map((x, i) => (
            <label key={x}>
              {x}
              <select
                aria-label={x}
                value={f[i]}
                onChange={(e) => act('fallback', i * 3 + +e.target.value)}
              >
                {options[i].map((a, j) => (
                  <option key={a} value={j}>
                    {a}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}
      <p>
        {f.filter(Boolean).length}/8 alternate paths ·{' '}
        {f[0] === 1
          ? 'Unconfirmed payments protected'
          : 'Use Hold pending for payment uncertainty.'}
      </p>
    </section>
  )
}
export function Game({ s, act }: Ctx) {
  const [id, pick] = useState(0),
    [tick, jump] = useState(60)
  const old = game(defaults, openingRoute, Array(8).fill(0)),
    worst = s.tests.reduce(
      (a, b, i) =>
        b.held + b.duplicates > (s.tests[a]?.held || 0) + (s.tests[a]?.duplicates || 0) ? i : a,
      0,
    )
  const index = s.test === 10 ? id : s.test,
    x = s.tests[index],
    b = old[index]
  return (
    <section className="lo-card">
      <h2>Game Day</h2>
      <p>
        Test the applied policy against ten independent one-minute faults. During overload, hold
        excess traffic instead of sending more than a provider can handle.
      </p>
      <p>Each replay uses a steady peak load. Approval and hold totals accumulate as you scrub.</p>
      <div className="md-grid">
        {scenarios.map((name, i) => (
          <button
            key={name}
            aria-pressed={index === i}
            onClick={() => {
              pick(i)
              jump(60)
              if (s.test !== 10) act('game', i)
            }}
          >
            {name}
            {s.test === 10 ? (s.tests[i].pass ? ' ✓' : ' ×') : ''}
          </button>
        ))}
      </div>
      <button className="lo-primary" onClick={() => act('game', 10)}>
        Run all ten
      </button>
      {s.test === 10 && (
        <>
          　
          <button
            onClick={() => {
              pick(worst)
              jump(0)
            }}
          >
            Replay worst
          </button>
          <h3>{s.tests.filter((x) => x.pass).length} / 10 passed</h3>
        </>
      )}
      {x && (
        <div className="md-window">
          <b>
            {x.name} · {faults[index]}
          </b>
          <p>Baseline → Current</p>
          <p>
            {b.p95} → {x.p95} ms P95　·　{b.retries} → {x.retries} retries/s
          </p>
          <p>
            {b.ok} → {x.ok} approved/s　·　{b.held} → {x.held} held/s
          </p>
          <p>
            {b.duplicates} → {x.duplicates} duplicate risks　·　{x.pending} require evidence
          </p>
          <label>
            Replay {tick}s · {(x.ok * tick).toLocaleString()} approved ·{' '}
            {(x.held * tick).toLocaleString()} held
            <input
              type="range"
              min="0"
              max="60"
              value={tick}
              onChange={(e) => jump(+e.target.value)}
            />
          </label>
        </div>
      )}
      <p>
        Use bounded retries, isolated pools, a breaker, adaptive routing and eight fallbacks. Each
        test requires at least 98% of available backup throughput and zero duplicate risks. Review
        cannot pass with unresolved ledger exceptions.
      </p>
    </section>
  )
}
