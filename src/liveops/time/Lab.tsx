import { useState } from 'react'
import {
  cities,
  clock,
  journeys,
  services,
  signed,
  controls,
  choices,
  resilient,
  baseline,
  hazards,
  year,
} from './model'
import type { Ctx } from './Observe'
export function Customers({ s, act, run }: Ctx) {
  const [j, pick] = useState(0),
    [delta, set] = useState<number | null>(null),
    [life, limit] = useState(300),
    [grace, tolerance] = useState(0)
  const ids = [1, 4, 3, 5, 6, 7],
    i = ids[j],
    d = delta ?? Math.round(s.nodes[i].offset)
  const elapsed = [20, 45, 3, 0, 15, 0][j],
    local = elapsed + d
  const result = [
    local < -grace
      ? 'Token not yet valid'
      : local >= life + grace
        ? 'Session expired'
        : 'Signed in',
    local >= 120 ? 'Reservation released' : 'Cart reserved',
    local < 0 ? 'Capture appears before request' : 'Payment recorded',
    run.t + d >= 780 ? 'Sale live' : 'Waiting for midnight',
    local >= 30 ? 'Lease appears expired' : 'Lock held',
    d < 0
      ? 'Backward step · duplicate run risk'
      : d > 0
        ? 'Forward step · skipped job risk'
        : 'Scheduled once',
  ][j]
  return (
    <section className="lo-card">
      <h2>Customer Impact</h2>
      <div className="lo-row">
        {journeys.map((x, k) => (
          <button
            key={x}
            aria-pressed={j === k}
            onClick={() => {
              pick(k)
              set(null)
            }}
          >
            {x}
          </button>
        ))}
      </div>
      <div className="tm-window">
        <small>NEXA　/　{journeys[j].toUpperCase()}</small>
        <h3>{result}</h3>
        <p>
          {
            [
              'A token was issued 20 seconds ago. The validator sees an age of ' + local + 's.',
              'A cart is held for 120 seconds. It is 45 seconds old. The cart server sees ' +
                local +
                's.',
              'Capture happened 3 seconds after the request. The log shows a gap of ' +
                local +
                's.',
              'Three storefronts check midnight on their own clocks.',
              'A 30-second lease started 15 seconds ago. This client sees ' +
                local +
                's. Use a central authority and fencing to protect writes.',
              'A scheduler that relies on local time can repeat or skip a scheduled minute when its clock jumps.',
            ][j]
          }
        </p>
        {j === 3 && (
          <div className="tm-grid">
            {cities.map((c, k) => {
              const t = run.t + (k === 2 ? d : s.nodes[k].offset)
              return (
                <b key={c}>
                  {c}
                  <br />
                  {clock(t)}
                  <br />
                  {t >= 780 ? 'Live' : 'Waiting'}
                </b>
              )
            })}
          </div>
        )}
      </div>
      <label>
        {services[i]} · experimental offset {signed(d)}
        <input type="range" min="-510" max="510" value={d} onChange={(e) => set(+e.target.value)} />
      </label>
      {j === 0 && (
        <div className="lo-row">
          <label>
            Lifetime {life}s{' '}
            <input
              type="range"
              min="30"
              max="600"
              value={life}
              onChange={(e) => limit(+e.target.value)}
            />
          </label>
          <label>
            Tolerance {grace}s{' '}
            <input
              type="range"
              min="0"
              max="60"
              value={grace}
              onChange={(e) => tolerance(+e.target.value)}
            />
          </label>
          <p>
            Extra tolerance widens the acceptance window. Repair the clocks to keep the intended
            lifetime.
          </p>
        </div>
      )}
      <div className="lo-row">
        <button onClick={() => set(null)}>Use fleet clock</button>
        <button onClick={() => set(0)}>Preview synchronized</button>
        <button className="lo-primary" onClick={() => act('complaint', j)}>
          Attach customer case
        </button>
      </div>
      <h3>Verify live fleet</h3>
      <p>
        These checks always use the real simulation state. Slider changes are private experiments.
      </p>
      <div className="lo-row">
        {journeys.map((x, k) => (
          <button key={x} onClick={() => act('probe', k)}>
            Verify {x}
            {s.verified.has(k) ? ' ✓' : ''}
          </button>
        ))}
      </div>
    </section>
  )
}
export function Recovery({ s, node, select, act, run }: Ctx) {
  const [strategy, set] = useState(2),
    [jump, adjust] = useState(-60)
  const n = s.nodes[node],
    remaining = Math.ceil(Math.abs(n.offset) * 2)
  return (
    <section className="lo-card">
      <h2>Time Recovery Workshop</h2>
      <p>
        Configuration changed seven hours ago. Inspect the simulated console for source
        reachability. Choose the cause.
      </p>
      <div className="lo-row">
        {['Slow database', 'Lost time source', 'Traffic burst'].map((x, i) => (
          <button key={x} onClick={() => act('diagnose', i)}>
            {x}
          </button>
        ))}
      </div>
      <h3>Restore a reference</h3>
      <div className="lo-row">
        {['Primary', 'Secondary', 'Independent peers'].map((x, i) => (
          <button key={x} aria-pressed={s.source === i} onClick={() => act('source', i)}>
            {x}
          </button>
        ))}
      </div>
      <div className="tm-grid">
        {s.nodes.map((x, i) => (
          <button key={i} aria-pressed={i === node} onClick={() => select(i)}>
            {services[i]}
            <br />
            <small>{x.until > run.t ? 'Busy ' + (x.until - run.t) + 's' : signed(x.offset)}</small>
          </button>
        ))}
      </div>
      <div className="lo-row">
        {['Step', 'Slew', 'Drain and restore'].map((x, i) => (
          <button key={x} aria-pressed={strategy === i} onClick={() => set(i)}>
            {x}
          </button>
        ))}
      </div>
      <div className="tm-window">
        <b>
          {services[node]} · {signed(n.offset)}
        </b>
        <p>
          {
            [
              'Instant correction while serving. Jumps over two seconds cost the safe recovery points.',
              'Gradual adjustment at an accelerated 0.5 seconds per second. Estimated ' +
                remaining +
                ' seconds.',
              'Remove traffic, correct the isolated server, check it and restore it after 30 seconds. Two spare slots available across the fleet.',
            ][strategy]
          }
        </p>
        <button
          className="lo-primary"
          disabled={!n.offset || n.until > run.t}
          onClick={() => act('repair', strategy * 12 + node)}
        >
          Execute recovery
        </button>
        　{s.busy}/2 draining
      </div>
      <h3>Code experiment · two-second request</h3>
      <label>
        Wall clock jump {signed(jump)}
        <input
          type="range"
          min="-120"
          max="120"
          value={jump}
          onChange={(e) => adjust(+e.target.value)}
        />
      </label>
      <pre>
        Date.now() − startWall　　 {(2 + jump) * 1000} ms{'\n'}performance.now() − startMono　 2000
        ms
      </pre>
      <p>A monotonic timer measures elapsed time independently of a wall clock adjustment.</p>
    </section>
  )
}
export function Future({ s, act }: Ctx) {
  const [fault, set] = useState(s.tested < 0 ? 0 : s.tested),
    [day, pick] = useState(-1),
    [elapsed, seek] = useState(0)
  const y = s.annual,
    b = year(baseline, s.tested < 0 ? 0 : s.tested),
    event = y?.days[day < 0 ? y.worst : day]
  return (
    <section className="lo-card">
      <h2>Time Machine · 365 days</h2>
      <p>
        Replay 33 incidents across a year. Model the cost of delayed detection and compare your
        policy with a single local source.
      </p>
      <div className="tm-grid">
        {controls.map((x, i) => (
          <label key={x}>
            {x}
            <select value={s.policy[i]} onChange={(e) => act('policy', i * 10 + +e.target.value)}>
              {choices[i].map((a, j) => (
                <option key={a} value={j}>
                  {a}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div className="lo-row">
        <button onClick={() => resilient.forEach((v, i) => act('policy', i * 10 + v))}>
          Load resilient policy
        </button>
        <select aria-label="Annual scenario" value={fault} onChange={(e) => set(+e.target.value)}>
          {hazards.map((x, i) => (
            <option key={x} value={i}>
              {x}
            </option>
          ))}
        </select>
        <button
          className="lo-primary"
          onClick={() => {
            pick(-1)
            seek(0)
            act('test', fault)
          }}
        >
          Run year
        </button>
      </div>
      {y && event && (
        <>
          <h3>
            {hazards[s.tested]} · {y.pass ? 'Resilience verified' : 'Review policy'}
          </h3>
          <p>
            Rejected sessions {b.lost} → {y.lost}　·　Duplicate jobs {b.jobs} → {y.jobs}
            　·　Ordering errors {b.errors} → {y.errors}
          </p>
          <div className="tm-bars">
            {y.days.map((d, i) => (
              <button
                key={d.day}
                aria-label={'Replay day ' + d.day}
                aria-pressed={d === event}
                style={{ height: 8 + (65 * d.impact) / Math.max(1, y.days[y.worst].impact) }}
                onClick={() => {
                  pick(i)
                  seek(0)
                }}
              />
            ))}
          </div>
          <button
            onClick={() => {
              pick(-1)
              seek(0)
            }}
          >
            Replay worst day
          </button>
          <label>
            Incident replay · +{elapsed}s ·{' '}
            {elapsed >= event.seconds
              ? 'Recovered'
              : elapsed >= event.exposed
                ? 'Isolated'
                : 'Exposed'}{' '}
            · {Math.min(elapsed * 4, event.failed)} rejected so far
            <input
              type="range"
              value={elapsed}
              min="0"
              max={event.seconds}
              disabled={!event.seconds}
              onChange={(e) => seek(+e.target.value)}
            />
          </label>
          <pre>
            Day {event.day} · {hazards[event.f]}
            {'\n'}Offset {event.skew}s → response {event.seconds}s → {event.failed} rejected
            sessions{'\n'}
            {event.duplicate} duplicate jobs · {event.inversions} ordering errors
          </pre>
          <p>
            Pass the mixed test with 3+ diverse sources, polls ≤30s, a threshold ≤2s, alerts,
            isolation, adaptive correction, logical or combined ordering and monotonic durations.
          </p>
        </>
      )}
    </section>
  )
}
