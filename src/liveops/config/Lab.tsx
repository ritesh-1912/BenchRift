import { useState } from 'react'
import { RadioTower, Server, ArrowRight } from 'lucide-react'
import {
  audiences,
  names,
  controls,
  thresholds,
  protections,
  num,
  bucket,
  paymentTime,
  steps,
  type Op,
  type Run,
} from './model'
import { trace, type State } from './engine'
import { audit, queries } from './sql'
export type Ctx = {
  s: State
  act: (op: Op, v?: number) => void
  go: (v: number) => void
  run: Run
  jump: (v: number) => void
}
function Regions({ s, act }: Ctx) {
  return (
    <select
      aria-label="Inspect region"
      value={s.selected}
      onChange={(e) => act('inspect', +e.target.value)}
    >
      {s.rows.map((x) => (
        <option key={x.i} value={x.i}>
          {x.name}
        </option>
      ))}
    </select>
  )
}
export function MapView(ctx: Ctx) {
  const { s, act, go } = ctx,
    r = s.rows[s.selected]
  return (
    <section className="lo-card cf-map">
      <div className="lo-row lo-top">
        <h2>Blast radius</h2>
        <small className="lo-tag">NEXA / {num(s.total)} SERVERS</small>
      </div>
      <div className="cf-network">
        <div className="cf-hub">
          <RadioTower /> Configuration service · v{s.rollback ? 42 : 43}
        </div>
        <svg viewBox="0 0 1000 62" preserveAspectRatio="none" aria-hidden="true">
          {s.rows.slice(0, 5).map((x, i) => (
            <path
              key={i}
              d={'M500 0 C500 40 ' + (100 + i * 200) + ' 15 ' + (100 + i * 200) + ' 62'}
              stroke={x.offline ? 'var(--lo-hot)' : 'var(--purple)'}
            />
          ))}
        </svg>
        <div className="cf-cities">
          {s.rows.map((x) => (
            <button
              key={x.i}
              title={num(x.exposed) + ' exposed · ' + num(x.failed) + ' affected'}
              aria-pressed={x.i === s.selected}
              onClick={() => act('inspect', x.i)}
            >
              <Server />
              <b>{x.name}</b>
              <strong className={x.failed ? 'bad' : 'good'}>
                {(100 - (100 * x.failed) / ((10000000 * x.size) / s.total)).toFixed(1)}%
              </strong>
              <small>{x.issue}</small>
            </button>
          ))}
        </div>
        <small>Estimated checkout success by region · select a region to inspect its fleet</small>
      </div>
      <div className="lo-row lo-top">
        <h3>
          {r.name} · {r.ack}/{r.size} on v42
        </h3>
        <small>{num(r.failed)} affected</small>
      </div>
      <div className="cf-fleet">
        {Array.from({ length: r.size }, (_, i) => (
          <button
            key={i}
            aria-label={'Inspect server ' + (i + 1)}
            onClick={() => {
              act('server', i)
              go(1)
            }}
            title={'Server ' + (i + 1) + ' · v' + (i < r.ack ? 42 : 43)}
            className={i < r.ack ? 'ok' : ''}
          />
        ))}
      </div>
      <small>Pick a server to inspect its timeout. Red means v43, green means v42.</small>
      <p>18:36 · Database checks passed　 /　 18:41 · v43 published　 /　 18:42 · checkout alert</p>
      <div className="lo-row">
        <button onClick={() => go(1)}>Inspect changes →</button>
        <button onClick={() => go(3)}>Track delivery</button>
        <button onClick={() => act('isolate', r.i)}>
          {r.isolated ? 'Restore region' : 'Isolate region'}
        </button>
      </div>
    </section>
  )
}
const changes = [
  ['checkout.timeoutMs', '3000', '300'],
  ['newCheckout', 'false', 'true'],
  ['rolloutPercent', '1', '100'],
  ['catalog.pageSize', '24', '36'],
  ['search.highlight', 'false', 'true'],
]
export function Xray(ctx: Ctx) {
  const { s, act } = ctx,
    r = s.rows[s.selected]
  const [node, set] = useState(s.node),
    i = Math.min(node, r.size - 1),
    old = i >= r.ack
  const layers = [5000, 3000, old ? 300 : 3000, r.local ? 300 : null, r.emergency ? 3000 : null]
  const winner = layers.reduce<number>((a, x, i) => (x === null ? a : i), 0)
  const [mask, update] = useState(7)
  return (
    <section className="lo-card">
      <h2>Configuration X-Ray</h2>
      <p>
        v42 → v43 · Select the three changes behind the outage. An 840 ms payment needs time to
        finish.
      </p>
      {changes.map(([key, a, b], i) => (
        <button
          className="cf-row"
          key={key}
          aria-pressed={!!(s.diagnosis & (1 << i))}
          onClick={() => act('diagnose', i)}
        >
          <code>{key}</code>
          <span className="good">− {a}</span>
          <span className="bad">+ {b}</span>
        </button>
      ))}
      <details>
        <summary>Test edits in isolation</summary>
        <div className="lo-row">
          {changes.slice(0, 3).map(([x], i) => (
            <button
              key={x}
              aria-pressed={!!(mask & (1 << i))}
              onClick={() => update(mask ^ (1 << i))}
            >
              {x}
            </button>
          ))}
        </div>
        <p>
          Projected failures · {num((mask & 3) === 3 ? (mask & 4 ? 5880000 : 58800) : 0)} / 10M at
          uniform exposure.
        </p>
      </details>
      <div className="lo-row">
        <Regions {...ctx} />
        <label>
          Server{' '}
          <input
            type="number"
            min={1}
            max={r.size}
            value={i + 1}
            onChange={(e) => set(Math.max(0, Math.floor(+e.target.value) - 1))}
          />
        </label>
      </div>
      <h3>
        Timeout · server {i + 1} · v{old ? 43 : 42}
      </h3>
      {layers.map((x, i) => (
        <div key={i} className="cf-row">
          <span>{['Application default', 'Global', 'Production', 'Regional', 'Emergency'][i]}</span>
          <b>{x === null ? '—' : x + ' ms'}</b>
          <small className={i === winner ? 'good' : ''}>
            {i === winner ? 'Effective' : x ? 'Overridden' : 'Inactive'}
          </small>
        </div>
      ))}
      <p>The last active layer wins. This timeout applies to the new checkout path.</p>
      <div className="lo-row">
        <button onClick={() => act('override', r.i)}>Toggle 3,000 ms override</button>
        <button onClick={() => act('clear', r.i)}>Clear local settings</button>
      </div>
    </section>
  )
}
export function Flags(ctx: Ctx) {
  const { s, act } = ctx
  const [flag, pick] = useState(0)
  return (
    <section className="lo-card">
      <h2>Feature flags</h2>
      <div className="mig-grid">
        {names.map((name, i) => (
          <button key={name} aria-pressed={flag === i} onClick={() => pick(i)}>
            {name}
            <br />
            {s.flags[i]}%
          </button>
        ))}
      </div>
      <h3>{names[flag]}</h3>
      <p>
        Owner · {['Checkout', 'Discovery', 'Logistics', 'Billing', 'Pricing', 'Search'][flag]}
        　/　Expires in {7 + flag * 4} days　/　Requires {flag ? 'Catalog' : 'Payments'} API
      </p>
      <div className="lo-row">
        <button onClick={() => act('flag', flag)}>
          {s.flags[flag] ? 'Disable' : 'Enable'} flag
        </button>
        <button aria-pressed={s.kill} onClick={() => act('kill')}>
          Edge kill switch
        </button>
        <button aria-pressed={s.frozen} onClick={() => act('freeze')}>
          Freeze edits
        </button>
      </div>
      <p>
        Only new checkout affects this incident. The edge switch bypasses it immediately. A freeze
        still allows emergency recovery.
      </p>
      <h3>New checkout · v43 targeting</h3>
      <label>
        Exposure {s.flags[0]}%{' '}
        <input
          type="range"
          min={0}
          max={100}
          value={s.flags[0]}
          onChange={(e) => act('expose', +e.target.value)}
        />
      </label>
      <div className="lo-row">
        <select
          aria-label="Audience"
          value={s.target}
          onChange={(e) => act('target', +e.target.value)}
        >
          {audiences.map((x, i) => (
            <option key={x} value={i}>
              {x}
            </option>
          ))}
        </select>
        <select
          aria-label="Region filter"
          value={s.region}
          onChange={(e) => act('region', +e.target.value)}
        >
          <option value={0}>All regions</option>
          {s.rows.map((x) => (
            <option key={x.i} value={x.i + 1}>
              {x.name}
            </option>
          ))}
        </select>
        <button onClick={() => act('expose', 1)}>Reduce to 1%</button>
      </div>
      <p>
        {num(s.exposed)} estimated exposures · ID {s.customer} belongs to bucket{' '}
        {bucket(s.customer)} of 10,000.
      </p>
      <button onClick={() => ctx.go(4)}>Replay checkout →</button>
    </section>
  )
}
function Settings({ s, act, fields }: Ctx & { fields: number[] }) {
  return (
    <div className="mig-grid">
      {fields.map((i) => (
        <label key={i}>
          {controls[i]}
          <select
            value={s.cfg[i]}
            onChange={(e) => act('setting', i * 10 + thresholds[i].indexOf(+e.target.value))}
          >
            {thresholds[i].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      ))}
    </div>
  )
}
export function Delivery(ctx: Ctx) {
  const { s, act } = ctx
  const [out, set] = useState(''),
    [busy, wait] = useState(false)
  const [q, pick] = useState(0)
  return (
    <section className="lo-card">
      <h2>Configuration delivery</h2>
      <p>
        Publishing v42 updates the central service first. Each server acknowledges when it has
        applied the change. Push starts in seconds. Polling waits for the next interval.
      </p>
      <div className="lo-row">
        <button className="lo-primary" onClick={() => act('rollback')}>
          Roll back to v42
        </button>
        <button aria-pressed={s.poll} onClick={() => act('poll')}>
          {s.poll ? 'Polling' : 'Push delivery'}
        </button>
      </div>
      <Settings {...ctx} fields={[4]} />
      <strong className={s.rollback ? 'good' : ''}>
        {s.rollback ? 'Control plane · v42 accepted' : 'Control plane · v43 active'}
      </strong>
      <p>
        {num(s.drift)} servers still differ from a clean v42 baseline. Repair a disconnected or old
        client, then force refresh. Clear local settings separately.
      </p>
      {s.rows.map((r) => (
        <div key={r.i} className="cf-region">
          <div className="lo-row lo-top">
            <b>
              {r.name} · {r.issue}
            </b>
            <small>
              {r.ack} / {r.size} applied
            </small>
          </div>
          <progress value={r.ack} max={r.size} />
          <div className="lo-row">
            {(r.offline || r.legacy) && (
              <button onClick={() => act('repair', r.i)}>Repair {r.name}</button>
            )}
            {r.old > 0 && <button onClick={() => act('refresh', r.i)}>Refresh {r.name}</button>}
            {(r.local || r.emergency || r.isolated) && (
              <button onClick={() => act('clear', r.i)}>Clear {r.name}</button>
            )}
          </div>
        </div>
      ))}
      <h3>DuckDB · fleet audit</h3>
      <select
        disabled={busy}
        aria-label="SQL audit"
        value={q}
        onChange={(e) => {
          pick(+e.target.value)
          set('')
        }}
      >
        {queries.map(([x], i) => (
          <option value={i} key={x}>
            {x}
          </option>
        ))}
      </select>
      <pre>{queries[q][1]}</pre>
      <button
        disabled={busy}
        onClick={async () => {
          wait(true)
          try {
            set('Snapshot T+' + ctx.run.t + ' s\n' + (await audit(s, q)))
          } catch (e) {
            set(String(e))
          } finally {
            wait(false)
          }
        }}
      >
        {busy ? 'Running…' : 'Run audit'}
      </button>
      <pre role="status">{out}</pre>
    </section>
  )
}
export function Journey(ctx: Ctx) {
  const { s, act } = ctx,
    r = s.rows[s.selected],
    x = trace(s, r.i)
  return (
    <section className="lo-card">
      <h2>Customer journey replay</h2>
      <div className="lo-row">
        <label>
          Customer ID{' '}
          <input
            type="number"
            min={0}
            max={100000000}
            value={s.customer}
            onChange={(e) =>
              act('customer', Math.min(100000000, Math.max(0, Math.floor(+e.target.value))))
            }
          />
        </label>
        <Regions {...ctx} />
      </div>
      <p>
        Bucket {bucket(s.customer)} · {s.customer % 5 === 1 ? 'Premium' : 'Standard'} ·{' '}
        {s.customer % 3 ? 'App 6.4' : 'App 6.3'}
      </p>
      <div className="cf-path">
        {[
          r.name,
          'Server ' + (x.server + 1),
          'v' + x.version,
          x.enabled ? 'New checkout' : 'Classic',
          x.latency + ' ms',
          x.success ? 'Confirmed' : 'Timeout',
        ].map((v, i) => (
          <span key={v}>
            {i > 0 && <ArrowRight />}
            {v}
          </span>
        ))}
      </div>
      <p>
        {x.enabled
          ? 'New checkout deadline ' + x.timeout + ' ms.'
          : 'Classic checkout bypasses the new deadline.'}{' '}
        {x.success ? 'Payment confirmed.' : 'Payment response arrived too late.'}
      </p>
      <div className="mig-window">
        Same customer · classic v42 succeeds in 480 ms. Unrestricted v43 needs{' '}
        {paymentTime(s.customer)} ms against a 300 ms limit.
      </div>
      <div className="lo-row">
        <button onClick={() => act('trace')}>Record trace</button>
        <button onClick={() => act('verify')}>Verify all regions</button>
      </div>
    </section>
  )
}
export function Release(ctx: Ctx) {
  const { s, act } = ctx
  return (
    <section className="lo-card">
      <h2>Progressive delivery · v44</h2>
      <p>
        The repaired feature uses the synchronized fleet with a separate release switch. Each step
        needs a full clean window, including the final stage.
      </p>
      <div className="cf-path">
        {steps.map((x, i) => (
          <b key={i} className={s.stage === i ? 'cf-active' : ''}>
            {i ? x + '%' : 'Employees'}
          </b>
        ))}
      </div>
      <Settings {...ctx} fields={[0, 1, 2, 3, 5]} />
      <div className="lo-row">
        <button aria-pressed={s.auto} onClick={() => act('auto')}>
          Automatic rollback
        </button>
        <button aria-pressed={s.stress} onClick={() => act('stress')}>
          Slow payments
        </button>
      </div>
      <h3>Checkout comparison · modeled</h3>
      <div className="cf-comparison">
        <small>Metric</small>
        <small>Classic</small>
        <small>Candidate</small>
      </div>
      {[
        ['Success', '99.95%', (100 - s.metrics.error).toFixed(2) + '%'],
        ['P95 latency', '480 ms', s.metrics.latency + ' ms'],
        ['Duplicate payments', '0', String(s.metrics.duplicates)],
        ['Cost / 1M', '₹12,000', '₹' + num(Math.round(9500 + s.metrics.error * 120))],
      ].map(([k, a, b]) => (
        <div key={k} className="cf-comparison">
          <span>{k}</span>
          <small>{a}</small>
          <b>{b}</b>
        </div>
      ))}
      <p>
        {s.stage < 0
          ? s.verified
            ? 'Baseline verified · ready for employees'
            : 'Verify the baseline in Journey first'
          : s.final
            ? 'Global release verified'
            : s.blocked
              ? 'Paused · stop release to reset'
              : Math.min(s.cfg[0], s.elapsed) + ' / ' + s.cfg[0] + ' s observed'}
      </p>
      <div className="lo-row">
        <button disabled={s.stage >= 0} onClick={() => act('launch')}>
          Start employee canary
        </button>
        <button
          onClick={() => ctx.jump(ctx.run.t + Math.max(0, s.cfg[0] - s.elapsed))}
          disabled={s.stage < 0 || s.final || s.blocked}
        >
          Observe window
        </button>
        <button disabled={s.stage < 0 || s.final || s.blocked} onClick={() => act('advance')}>
          Advance cohort
        </button>
        <button onClick={() => act('stop')}>Stop release</button>
      </div>
    </section>
  )
}
export function Safety({ s, act }: Ctx) {
  const [draft, edit] = useState(
      '{"timeoutMs":300,"rollout":100,"environment":"test","paymentReady":false}',
    ),
    [approved, approve] = useState(false)
  let feedback = ''
  try {
    const d = JSON.parse(draft)
    if (
      !d ||
      typeof d !== 'object' ||
      !Number.isInteger(d.timeoutMs) ||
      !Number.isInteger(d.rollout) ||
      typeof d.environment !== 'string' ||
      typeof d.paymentReady !== 'boolean'
    )
      throw Error()
    const failures = [
      s.guards[0] && (d.timeoutMs < 2000 || d.timeoutMs > 5000) && 'Timeout outside 2,000–5,000 ms',
      s.guards[1] &&
        (d.rollout < 0 || d.rollout > s.cfg[3]) &&
        'First cohort exceeds the allowed range',
      s.guards[6] && d.environment !== 'production' && 'Wrong environment',
      s.guards[7] && !d.paymentReady && 'Payments dependency unavailable',
      s.guards[9] && !approved && 'Peer approval missing',
    ].filter(Boolean)
    feedback = failures.length
      ? 'Blocked · ' + failures.join(' · ')
      : 'Accepted by enabled checks · preview only'
  } catch {
    feedback =
      'Blocked · use valid JSON with integer timeoutMs and rollout, text environment and Boolean paymentReady.'
  }
  return (
    <section className="lo-card">
      <h2>Safety pipeline · Game Day</h2>
      <p>
        Enable the checks that should protect the next release. Each drill combines these checks
        with your delivery and rollout settings.
      </p>
      <div className="lo-row">
        {protections.map((x, i) => (
          <button key={x} aria-pressed={s.guards[i]} onClick={() => act('guard', i)}>
            {x}
          </button>
        ))}
      </div>
      <details>
        <summary>Test a proposed configuration</summary>
        <textarea
          aria-label="Draft change"
          rows={4}
          value={draft}
          onChange={(e) => {
            edit(e.target.value)
            approve(false)
          }}
        />
        <button aria-pressed={approved} onClick={() => approve(!approved)}>
          Simulate approval
        </button>
        <p role="status">{feedback}</p>
      </details>
      <button onClick={() => act('drill', 10)}>Run all ten</button>
      {s.drill === 10 && <h3>{s.plan.filter((x) => x.pass).length} / 10 passed</h3>}
      {s.plan.map((x, i) => (
        <div key={x.name}>
          <button className="cf-row" onClick={() => act('drill', i)}>
            {x.name}
            {(s.drill === 10 || s.drill === i) && (
              <strong className={x.pass ? 'good' : 'bad'}>
                {x.pass ? 'Protected' : num(x.exposed) + ' exposed'}
              </strong>
            )}
          </button>
          {(s.drill === 10 || s.drill === i) && !x.pass && (
            <p>
              {x.tip} Detection estimate {x.seconds} s.
            </p>
          )}
        </div>
      ))}
    </section>
  )
}
