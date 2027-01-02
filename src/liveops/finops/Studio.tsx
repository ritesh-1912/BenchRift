import { useState } from 'react'
import {
  choices,
  controls,
  groups,
  base,
  excess,
  rules,
  incidents,
  annual,
  opening,
  price,
} from './cost'
import type { Ctx } from './Explore'
export function Optimize({ s, fmt, act }: Ctx) {
  const x = s.preview
  return (
    <section className="lo-card">
      <div className="lo-row lo-top">
        <h2>Optimization Studio</h2>
        <button onClick={() => act('template')} disabled={!!s.remaining}>
          Load balanced draft
        </button>
      </div>
      <p>
        Adjust the draft. Preview pricing updates immediately. A tested rollout shifts 10%, 50% and
        100% of the fleet at ten-second intervals.
      </p>
      <div className="fin-grid">
        {controls.map((label, i) => (
          <label key={label}>
            {label}
            <select
              aria-label={label}
              value={s.draft[i]}
              disabled={!!s.remaining}
              onChange={(e) => act('edit', i * 10 + +e.target.value)}
            >
              {choices[i].map((x, j) => (
                <option key={x} value={j}>
                  {x}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div className="fin-window">
        <small>DRAFT　/　30 DAYS</small>
        <h3>
          {fmt(x.total)} · {fmt(s.live.total - x.total)} savings vs live
        </h3>
        <p>
          {x.normal} normal → {x.peak} peak instances · {x.cpu.toFixed(1)}% normal CPU ·{' '}
          {x.available.toFixed(1)} peak vCPU
        </p>
        {[
          ['Peak reserve', x.headroom, 100],
          ['Availability', x.availability, 100],
          ['P95 latency', x.latency, 500],
        ].map(([label, n, max], i) => (
          <div className="fin-bar" key={label}>
            <b>{label}</b>
            <progress aria-label={String(label)} value={Math.max(0, +n)} max={+max} />
            <small>
              {Number(n).toFixed(i === 1 ? 2 : 0)}
              {i === 2 ? ' ms' : '%'}
            </small>
          </div>
        ))}
        <p className={x.safe ? 'good' : 'bad'}>
          {x.safe ? 'Meets peak targets' : x.risks.join(' · ')}
        </p>
        <p>
          Spot interruption leaves {s.interrupted.headroom.toFixed(1)}% reserve. Mixed fleets keep a
          guaranteed core. Commitments can go unused in August.
        </p>
      </div>
      <div className="lo-row">
        {['Run peak test', 'Interrupt spot'].map((label, i) => (
          <button key={i} onClick={() => act('test', i)}>
            {label}
            {s.tests.has(i) ? ((i ? s.interrupted : x).safe ? ' ✓' : ' ×') : ''}
          </button>
        ))}
        <button disabled={!!s.remaining} className="lo-primary" onClick={() => act('apply')}>
          Apply gradually
        </button>
      </div>
      <small>
        Targets · 25% peak reserve, availability ≥99.95%, P95 ≤250 ms. Unsafe choices can lose
        recovery points. Rewind before the rollout to undo damage.
      </small>
    </section>
  )
}
export function Xray({ s, fmt, act, node, select, currency }: Ctx) {
  const [layer, set] = useState(0),
    [before, compare] = useState(false)
  const x = before ? price(opening) : s.live
  const risk = [
    'Keep audit records',
    'Protect restricted data',
    'Retain failed work',
    'Keep peak reserve',
    'Protect snapshots',
    'Keep a standby',
  ]
  return (
    <section className="lo-card">
      <h2>Architecture Cost X-Ray</h2>
      <div className="lo-row">
        {['Cost', 'Usage', 'Waste', 'Risk'].map((l, i) => (
          <button key={l} aria-pressed={layer === i} onClick={() => set(i)}>
            {l}
          </button>
        ))}
        <button onClick={() => compare(!before)}>{before ? 'Show live' : 'Show opening'}</button>
      </div>
      <div className="fin-arch">
        <small>{before ? 'OPENING' : 'LIVE'}　/　CUSTOMERS → CHECKOUT</small>
        <div className="fin-grid fin-flow">
          <svg aria-hidden="true" viewBox="0 0 600 300" preserveAspectRatio="none">
            <path
              stroke="var(--purple)"
              strokeWidth="2"
              fill="none"
              d="M100 50H500 M100 50V250H500 M300 50V250 M500 50V250"
            />
          </svg>
          {[3, 5, 0, 1, 2, 4].map((i) => (
            <button
              key={i}
              className={x.parts[i] > base[i] * 2 ? 'fin-hot' : 'fin-cool'}
              aria-pressed={node === i}
              onClick={() => {
                select(i)
                act('xray', i)
              }}
            >
              <b>{groups[i]}</b>
              <br />
              <small className={x.parts[i] > base[i] * 2 ? 'bad' : 'good'}>
                {
                  [
                    fmt(x.parts[i]),
                    i === 3
                      ? x.cpu.toFixed(1) + '% CPU'
                      : ((100 * x.parts[i]) / x.total).toFixed(1) + '% of bill',
                    fmt(Math.max(0, x.parts[i] - base[i])),
                    risk[i],
                  ][layer]
                }
              </small>
            </button>
          ))}
        </div>
        <button
          className="fin-wire"
          onClick={() => {
            select(1)
            act('xray', 1)
          }}
        >
          Mumbai API → Singapore analytics · {fmt(x.parts[1])}
        </button>
      </div>
      <p>
        {groups[node]} · {fmt(base[node] + excess[node])} opening → {fmt(s.live.parts[node])} live ·{' '}
        {risk[node]}
      </p>
      <h3>Unit economics</h3>
      {[
        ['Successful order', x.orders],
        ['API request', 100000000],
        ['1,000 API calls', 100000],
        ['Active customer', 200000],
        ['GB processed', 50000],
      ].map(([l, n]) => (
        <div className="fin-line" key={l}>
          <b>{l}</b>
          <span>{fmt(x.total / Number(n), currency ? 6 : 4)}</span>
        </div>
      ))}
      <p>
        {x.orders.toLocaleString()} successful orders at ₹300 each. Infrastructure consumes{' '}
        {((100 * x.total) / (x.orders * 300)).toFixed(3)}% of sales. Contribution after ₹245 other
        variable costs per order · {fmt(x.orders * 55 - x.total)}.
      </p>
      <small>
        Illustrative monthly volumes · 100M requests · 200K customers · 50K GB. The transfer link is
        included once.
      </small>
    </section>
  )
}
export function Autopilot({ s, run, act, fmt }: Ctx) {
  const [month, pick] = useState(0),
    [day, seek] = useState(1)
  const y = s.forecast,
    old = annual(
      opening,
      rules.map(() => 0),
      s.budget,
      s.thresholds,
      run.mode,
    )
  return (
    <section className="lo-card">
      <h2>FinOps Autopilot</h2>
      <p>
        Replay 365 days. The annual model uses live capacity, seasonal costs and your controls.
        Budget thresholds trigger notifications.
      </p>
      <label>
        Monthly limit{' '}
        <select value={s.budget} onChange={(e) => act('budget', e.target.selectedIndex)}>
          {[250000, 275000, 300000].map((x) => (
            <option key={x} value={x}>
              {fmt(x)}
            </option>
          ))}
        </select>
      </label>
      <div className="fin-grid">
        {['Warning', 'Critical', 'Emergency'].map((x, i) => (
          <label key={x}>
            {x} {s.thresholds[i]}%
            <input
              type="range"
              min="1"
              max="100"
              value={s.thresholds[i]}
              onChange={(e) => act('threshold', 100 * i + +e.target.value - 1)}
            />
          </label>
        ))}
      </div>
      <div className="fin-checks">
        {rules.map((x, i) => (
          <label key={x} className={i === 9 ? 'bad' : ''}>
            <input type="checkbox" checked={!!s.rules[i]} onChange={() => act('rule', i)} /> {x}
          </label>
        ))}
      </div>
      <div className="lo-row">
        <button onClick={() => act('policy')}>Load safe controls</button>
        <button disabled={!!s.remaining} className="lo-primary" onClick={() => act('year')}>
          Run 365 days
        </button>
      </div>
      {y && (
        <>
          <h3>
            {y.pass ? 'Annual test passed' : 'Review protections'} · {y.maturity}/100 maturity
          </h3>
          <p>
            {fmt(old.total)} opening → {fmt(y.total)} projected · {y.violations}{' '}
            {y.violations === 1 ? 'month' : 'months'} over budget
          </p>
          <div className="fin-months">
            {y.rows.map((r, i) => (
              <button
                key={r.name}
                aria-label={r.name}
                aria-pressed={month === i}
                onClick={() => {
                  pick(i)
                  seek(1)
                }}
              >
                <i
                  style={{
                    height: (90 * r.spend) / Math.max(...y.rows.map((x) => x.spend)),
                    background: r.over ? 'var(--lo-hot)' : 'var(--cache)',
                  }}
                />
                {'JFMAMJJASOND'[i]}
              </button>
            ))}
          </div>
          <button
            onClick={() => {
              seek(1)
              pick(y.rows.findIndex((r) => r.spend === Math.max(...y.rows.map((x) => x.spend))))
            }}
          >
            Replay worst month
          </button>
          <div className="fin-window">
            <b>
              {incidents[month]} · {fmt(y.rows[month].spend)}
            </b>
            <p>
              {y.rows[month].days} days · {y.rows[month].alerts} budget thresholds crossed ·{' '}
              {y.rows[month].detected ? 'Owner notified' : 'Detection gap'} ·{' '}
              {y.rows[month].downtime ? 'Service disruption' : 'Service maintained'}
            </p>
            <p>
              Base usage {fmt((s.live.total * y.rows[month].days) / 30)} · Extra incident cost{' '}
              {fmt(y.rows[month].spend - (s.live.total * y.rows[month].days) / 30)}
            </p>
            <label>
              Day {day} · accrued{' '}
              {fmt(
                (s.live.total * day) / 30 +
                  (day >= 7 ? y.rows[month].spend - (s.live.total * y.rows[month].days) / 30 : 0),
              )}
              <input
                type="range"
                min="1"
                max={y.rows[month].days}
                value={day}
                onChange={(e) => seek(+e.target.value)}
              />
            </label>
            <small>
              Incident posts on day 7. Average daily spend ·{' '}
              {fmt(y.rows[month].spend / y.rows[month].days)}
            </small>
          </div>
        </>
      )}
      <small>
        Pass with active detection, governed cleanup, owner notifications, no production shutdown
        and at most one budget breach.
      </small>
    </section>
  )
}
export function CFO({ s, act, fmt, go }: Ctx) {
  return (
    <section className="lo-card">
      <h2>Executive review</h2>
      <div className="fin-window">
        <small>MEERA　/　FINANCE</small>
        <h3>Can we cut another 15% by removing the standby?</h3>
        <p>
          Current forecast {fmt(s.live.total)} · requested {fmt(s.live.total * 0.85)} · budget{' '}
          {fmt(s.budget)}
        </p>
      </div>
      <p>
        Maya · A backup restores historical data. A standby can take over when the primary fails.
        Use both load tests and show the cost of keeping redundancy.
      </p>
      <p>
        {s.live.headroom.toFixed(1)}% peak reserve · {s.live.latency} ms P95 ·{' '}
        {s.live.availability.toFixed(2)}% availability · {s.tests.size}/2 tests
      </p>
      {[
        'Remove the standby to save money',
        'Keep everything without evidence',
        'Defend tested capacity and recovery coverage',
      ].map((x, i) => (
        <button
          className="fin-answer"
          key={x}
          aria-pressed={s.defense === i}
          onClick={() => act('defend', i)}
        >
          {x}
        </button>
      ))}
      <p>
        {s.goals[6]
          ? 'Meera · Approved. The tested fleet fits our budget and protects recovery.'
          : s.defense === 2
            ? 'Meera · Show both tests on an applied, safe draft under budget.'
            : 'Select the argument you would make to finance.'}
      </p>
      <button onClick={() => go(3)}>Revise proposal</button>
    </section>
  )
}
