import { useState } from 'react'
import {
  CreditCard,
  Wallet,
  Landmark,
  ShieldCheck,
  Truck,
  Mail,
  MessageCircle,
  Sparkles,
  ShoppingBag,
} from 'lucide-react'
import {
  names,
  roles,
  fees,
  local,
  cases,
  evidence,
  remedies,
  money,
  type Op,
  type Run,
} from './model'
import type { simulate } from './engine'
export type Ctx = {
  s: ReturnType<typeof simulate>
  run: Run
  node: number
  select: (n: number) => void
  act: (op: Op, v?: number) => void
  go: (n: number) => void
}
const icons = [CreditCard, Wallet, Landmark, ShieldCheck, Truck, Mail, MessageCircle, Sparkles]
export function Tower({ s, node, select, act }: Ctx) {
  const [layer, view] = useState(0),
    { m, env } = s
  const loads = [...m.load, env.demand, 3200, m.ok, m.ok, 25000]
  const errors = names.map((_, i) => (env.loads[i] ? 100 : i === 0 ? env.error * 100 : 0))
  const impact = [
    'Pool → orders → retries',
    'Overflow → checkout',
    'Cards & UPI → checkout',
    'Review → checkout',
    'Delivery → cart',
    'Invoice → support',
    'Updates → support',
    'Discovery → cart',
  ]
  return (
    <section className="lo-card md-tower">
      <div className="lo-row lo-top">
        <h2>Dependency Control Tower</h2>
        <small className="lo-tag">NEXA　/　25K REQUESTS/S</small>
      </div>
      <div className="lo-row">
        {['Health', 'Latency', 'Traffic', 'Errors', 'Cost', 'Blast radius'].map((x, i) => (
          <button key={x} aria-pressed={layer === i} onClick={() => view(i)}>
            {x}
          </button>
        ))}
      </div>
      <div className="md-map">
        <div className="md-hub">
          <ShoppingBag />
          <b>Checkout</b>
          <small>{env.demand}/s</small>
          <strong>{m.rate.toFixed(1)}%</strong>
        </div>
        {names.map((x, i) => {
          const Icon = icons[i],
            bad = errors[i] > 0
          return (
            <button
              key={x}
              style={{ gridColumn: i < 4 ? 1 : 3, gridRow: (i % 4) + 1 }}
              className={'md-node ' + (bad ? 'bad' : 'good')}
              aria-pressed={node === i}
              onClick={() => select(i)}
            >
              <Icon />
              <span>
                <b>{x}</b>
                <small>
                  {
                    [
                      env.loads[i] ? 'Offline' : bad ? 'Degraded' : 'Healthy',
                      env.latency[i] + ' ms',
                      loads[i] + '/s',
                      errors[i].toFixed(1) + '%',
                      i < 3 ? fees[i] + '% fee' : 'Fixed plan',
                      impact[i],
                    ][layer]
                  }
                </small>
              </span>
              <i aria-hidden="true" />
            </button>
          )
        })}
      </div>
      <h3>
        {names[node]} · {roles[node]}
      </h3>
      <p>
        {env.latency[node].toLocaleString()} ms P95　·　{errors[node].toFixed(1)}% errors　·　
        {loads[node]} requests/s　·　{impact[node]}
      </p>
      {layer === 5 && (
        <div className="md-window">
          <small>DEPENDENCY PATH　/　{names[node]}</small>
          <h3>{impact[node]}</h3>
          <p>
            {node === 0
              ? s.phase
                ? 'Breaker isolates PayNova. Send only new attempts to healthy capacity.'
                : m.retries +
                  ' retries/s → ' +
                  m.queued +
                  ' queued → ' +
                  m.pool +
                  '% occupied. ' +
                  (s.p[10]
                    ? 'Other pools are isolated.'
                    : 'Shared connections put browsing and notification traffic at risk.')
              : node < 3
                ? m.load[node] + ' calls/s competing for ' + env.caps[node] + ' places.'
                : s.fb[node - 2]
                  ? 'Fallback configured. Test an outage to check checkout.'
                  : 'No backup path. A failure here blocks checkout.'}
          </p>
        </div>
      )}
      <div className="lo-row">
        <button onClick={() => act('attach')}>Attach complaint</button>
        <button className="lo-primary" onClick={() => act('inspect', node)}>
          Trace {names[node]}
        </button>
        <select
          aria-label="Inject dependency fault"
          value={s.injection + 1}
          onChange={(e) => act('inject', +e.target.value)}
        >
          <option value={0}>No extra fault</option>
          {names.map((x, i) => (
            <option key={x} value={i + 1}>
              Stop {x}
            </option>
          ))}
        </select>
      </div>
      <div className="md-window">
        <small>BUSINESS IMPACT　/　PER SECOND · ₹300 AVERAGE ORDER</small>
        <div className="md-grid">
          {[
            ['Protected', m.protected],
            ['At risk', m.atRisk],
            ['Fees', m.fees],
          ].map(([l, n]) => (
            <div key={l}>
              {l}
              <br />
              <b>{money(Number(n))}</b>
            </div>
          ))}
        </div>
        <svg
          role="img"
          aria-label="Checkout success every ten seconds"
          width="100%"
          viewBox="0 0 500 54"
        >
          <path d="M0 3H500M0 27H500M0 51H500" stroke="var(--edge)" />
          <polyline
            stroke="var(--cache)"
            strokeWidth="2"
            fill="none"
            points={s.history
              .map((v, i) => (i * 500) / Math.max(1, s.history.length - 1) + ',' + (51 - v * 0.48))
              .join(' ')}
          />
        </svg>
        <small>Checkout success · 0–100% · sampled every 10s</small>
      </div>
    </section>
  )
}
export function Payments({ s, act, run }: Ctx) {
  const [id, pick] = useState(0),
    [step, set] = useState(4)
  const seen = s.checked[id],
    resolved = s.done[id]
  const lines = [
    'Customer → Nexa · ' + (id === 4 ? 'Refund requested' : 'Confirm order'),
    'Nexa → PayNova · operation ' + (84921 + id),
    'PayNova → Bank · ' + (seen ? evidence[id] : 'Awaiting evidence'),
    [
      'PayNova ⇢ Nexa · response lost',
      'Nexa → PayNova · new key submitted',
      'PayNova ⇢ Nexa · webhook delayed',
      'Nexa · local status failed',
      'PayNova ⇢ Nexa · settlement pending',
    ][id],
  ]
  return (
    <section className="lo-card">
      <h2>Payment Detective</h2>
      <p>
        Investigate five exceptions from the opening batch of 12,840. An unanswered request can
        still move money.
      </p>
      <div className="lo-row">
        {cases.map((x, i) => (
          <button
            key={x}
            aria-pressed={id === i}
            onClick={() => {
              pick(i)
              set(4)
            }}
          >
            {x}
            {s.done[i] ? ' ✓' : ''}
          </button>
        ))}
      </div>
      <div className="md-window">
        <small>
          PAY-{84921 + id}　/　PAYNOVA　·　{money([4999, 899, 1299, 299, 749][id])}
        </small>
        <div className="md-sequence">
          <div className="md-actors">
            {['Customer', 'Nexa', 'PayNova', 'Bank'].map((x) => (
              <b key={x}>{x}</b>
            ))}
          </div>
          {lines.slice(0, step).map((x, i) => {
            const reverse = i === 3 && id !== 1
            return (
              <div key={x} className="md-hop">
                <span
                  aria-hidden="true"
                  className={i === 3 ? 'bad' : 'good'}
                  style={{ gridColumn: Math.min(i, i === 3 ? 1 : 2) + 1 }}
                >
                  {reverse ? (id === 3 ? '●' : '← ┄ ×') : '───→'}
                </span>
                <small>
                  0{i + 1}　{x}
                </small>
              </div>
            )
          })}
        </div>
        <label>
          Replay {step}/4
          <input type="range" min="1" max="4" value={step} onChange={(e) => set(+e.target.value)} />
        </label>
        <p>
          Nexa ·{' '}
          {resolved
            ? ['Confirmed', 'Extra reversed', 'Confirmed', 'Confirmed', 'Tracking settlement'][id]
            : local[id]}
          <br />
          Provider · {seen ? evidence[id] : 'Unknown'}
        </p>
      </div>
      <div className="lo-row">
        <button className="lo-primary" onClick={() => act('query', id)}>
          Query status
        </button>
        <button onClick={() => act('hook', id)}>Inspect webhook</button>
        <small>Callback due T+{id === 2 ? 60 + run.mode * 30 : 20}s</small>
      </div>
      <h3>Reconcile using evidence</h3>
      <div className="lo-row">
        {remedies.map((x, i) => (
          <button key={x} disabled={resolved} onClick={() => act('resolve', i * 5 + id)}>
            {x}
          </button>
        ))}
      </div>
      <details>
        <summary>Experiment with idempotency keys</summary>
        <p>
          A provider recognizes its own operation key. Another provider cannot check that history.
          Cross-provider retries can create a second charge.
        </p>
        <div className="lo-row">
          <button onClick={() => act('retry', id)}>Reuse original key</button>
          <button onClick={() => act('retry', 5 + id)}>Simulate unsafe retry</button>
        </div>
      </details>
      <p>
        The other 12,835 records have matching provider evidence. The refund stays under settlement
        tracking.
      </p>
      <button onClick={() => act('batch')}>Reconcile opening batch</button>　
      {s.pending.toLocaleString()} pending
    </section>
  )
}
