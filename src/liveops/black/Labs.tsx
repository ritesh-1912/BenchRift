import { useState, useEffect, useRef } from 'react'
import {
  assess,
  backtest,
  clock,
  cost,
  limits,
  missions,
  num,
  percentile,
  rule,
  signals,
  type Action,
  type Frame,
  type Plan,
  type Policy,
} from './model.ts'
import { audit, query } from './ledger.ts'
export type Ctx = {
  p: Plan
  f: Frame
  frames: Frame[]
  original: Frame[]
  a: ReturnType<typeof assess>
  add: (e: Omit<Action, 't'>) => void
  go: (tab: number) => void
  pause: () => void
}
export function Pipeline({ c }: { c: Ctx }) {
  const { f, go } = c
  return (
    <div className="bb-pipe">
      {['Order API', 'Collector', 'Metrics', 'Logs', 'Traces', 'Alerts'].map((label, i) => {
        const warning = [
          false,
          f.load > f.c.capacity,
          f.age > 15,
          f.delivery < 99,
          f.c.errors < 100,
          !c.a.tested,
        ][i]
        return (
          <button
            key={label}
            className={warning ? 'warn' : ''}
            onClick={() => go([7, 6, 0, 1, 2, 5][i])}
          >
            <b>{label}</b>
            <small>
              {
                [
                  f.limited ? 'Paused' : 'Running',
                  f.load + ' / ' + f.c.capacity,
                  f.age + ' s old',
                  f.c.filter ? 'Filtered' : Math.round(f.delivery) + '% sent',
                  f.c.errors + '% errors',
                  c.a.tested ? 'Tested' : 'CPU only',
                ][i]
              }
            </small>
          </button>
        )
      })}
    </div>
  )
}
export function Signal({ c, i }: { c: Ctx; i: number }) {
  const { f, original, add, a, go } = c
  const [q, setQ] = useState(50)
  const sample = original[Math.min(f.t, 60)]
  const items = [
    [
      'Metric freshness',
      'Reported signals are a snapshot. A running clock does not mean the data is fresh.',
      'The opening metrics exceeded the 15-second target.',
    ],
    [
      'Log delivery',
      'Compare what the order service wrote with what the central collector retained.',
      'The collector discarded ERROR events.',
    ],
    [
      'Sampling bias',
      'Successful traces alone cannot estimate a failure rate. Tail sampling keeps requests based on how they ended.',
      'Failed requests had zero chance of selection.',
    ],
    [
      'Tail latency',
      'A percentile tells you how long a given share of customers waited. Move to P99 to inspect the slow end.',
      'The mean hides slow order writes.',
    ],
  ][i]
  const proof = () => add({ name: items[2], proof: i })
  return (
    <>
      <h2>{items[0]}</h2>
      <p>{items[1]}</p>
      <small>Original incident · {clock(sample.t)}</small>
      {i === 0 && (
        <>
          <div className="bb-read">
            <b>Last sample {clock(sample.last)}</b>
            <b>{sample.age} s old</b>
            <span>Target ≤ 15 s</span>
          </div>
          <p>
            Current collector · {f.c.metrics ? 'Enabled' : 'Disconnected'} · last refresh{' '}
            {clock(f.last)}
          </p>
        </>
      )}
      {i === 1 && (
        <>
          <pre>
            LOCAL / order-api · {sample.bad} errors{'\n'}ERROR write timeout · db replied in{' '}
            {sample.response} ms{'\n'}ERROR order record missing · deadline {sample.deadline} ms
            {'\n\n'}CENTRAL / orders · {sample.delivered} errors{'\n'}INFO health check passed
          </pre>
          <p>
            Now receiving {f.delivered} of {f.bad} error events per second.{' '}
            {f.c.filter ? 'The severity filter excludes errors.' : 'Capacity determines delivery.'}
          </p>
        </>
      )}
      {i === 2 && (
        <>
          <div className="bb-read">
            <b>{sample.good} successes retained</b>
            <b>{sample.sampled} failures retained</b>
            <span>{sample.bad} failures occurred</span>
          </div>
          <p>
            Current samples per second · {f.good} successes / {f.sampled} failures / {f.slow}{' '}
            additional slow successes. Inspect the policy in Telemetry.
          </p>
        </>
      )}
      {i === 3 && (
        <>
          <div className="bb-read">
            <b>Mean {sample.mean} ms</b>
            <b>
              P{q} · {percentile(sample, q)} ms
            </b>
          </div>
          <div className="bb-dist">
            {Array.from({ length: 100 }, (_, j) => (
              <i
                key={j}
                className={percentile(sample, j + 1) > 500 ? 'tail' : ''}
                style={{ opacity: j < q ? 1 : 0.22 }}
              />
            ))}
          </div>
          <input
            type="range"
            aria-label="Percentile"
            min={1}
            max={100}
            value={q}
            onChange={(e) => setQ(+e.target.value)}
          />
          <div className="lo-row">
            {[50, 90, 95, 99, 100].map((x) => (
              <button key={x} onClick={() => setQ(x)}>
                P{x}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="lo-row">
        <button className="lo-primary" disabled={a.proof[i] || (i === 3 && q < 99)} onClick={proof}>
          {a.proof[i] ? 'Evidence recorded' : 'Record evidence'}
        </button>
        <button onClick={() => go(6)}>Tune telemetry</button>
      </div>
    </>
  )
}
export function Ledger({ c }: { c: Ctx }) {
  const { f, frames, a, add, pause } = c
  const [result, set] = useState(''),
    [busy, work] = useState(false)
  const task = useRef<AbortController | null>(null)
  useEffect(() => () => task.current?.abort(), [])
  useEffect(() => {
    task.current?.abort()
    work(false)
    set('')
  }, [f.t])
  async function run(settle = false) {
    pause()
    work(true)
    const controller = new AbortController()
    task.current = controller
    try {
      const r = await audit(frames, f.t, settle, controller.signal)
      if (controller.signal.aborted) return
      if (
        r.gaps !== (settle ? 0 : f.gap) ||
        r.returned !== (settle ? Math.floor(f.missing / 5) : f.refunded)
      )
        throw Error()
      set(
        num(r.gaps) +
          ' unmatched · ₹' +
          num(r.gaps * 499) +
          ' exposed · ' +
          num(r.booked) +
          ' orders · ' +
          num(r.returned) +
          ' refunds. ' +
          r.ids.join('  '),
      )
      if (settle) add({ name: 'Settle once', audit: r })
      else if (!r.gaps && f.resolvedThrough >= 0) add({ name: 'Verify ledger', audit: r })
      else if (r.gaps && !a.proof[4])
        add({ name: 'SQL found unmatched payments', audit: r, proof: 4 })
    } catch {
      if (!controller.signal.aborted)
        set('No changes committed. Check the local database and try again.')
    } finally {
      if (!controller.signal.aborted) work(false)
    }
  }
  return (
    <>
      <h2>Payment reconciliation</h2>
      <p>
        Compare successful charges with both orders and refunds. Each missing purchase is worth ₹499
        in this simulation.
      </p>
      <pre>{query}</pre>
      <div className="lo-row">
        <button className="lo-primary" disabled={busy} onClick={() => run()}>
          {busy ? 'Running DuckDB…' : 'Run audit'}
        </button>
        <button disabled={busy || !a.proof[4] || !f.fixed || !f.gap} onClick={() => run(true)}>
          Reconcile payments
        </button>
      </div>
      <p role="status">{result}</p>
      <p>
        Repair the order deadline first. Every fifth affected shopper has requested a refund.
        Restore the other orders. DuckDB runs the repair twice to check that a retry adds no
        duplicates. Run the audit again to verify.
      </p>
      <button onClick={() => c.go(7)}>Open recovery controls</button>
    </>
  )
}
export function Alerts({ c }: { c: Ctx }) {
  const [r, edit] = useState(c.a.alert ?? rule())
  const result = backtest(c.original, r)
  return (
    <>
      <h2>Replay an alert</h2>
      <p>
        The existing CPU alert never crossed 90%. Replay a new rule against the full, untreated
        incident. Page on call within 30 seconds of the failure with no early pages.
      </p>
      <div className="bb-fields">
        <label>
          Signal
          <select
            value={r.signal}
            onChange={(e) =>
              edit({
                ...r,
                signal: +e.target.value,
                threshold: [99, 0, 15, 90, 0][+e.target.value],
              })
            }
          >
            {signals.map((x, i) => (
              <option key={x} value={i}>
                {x}
              </option>
            ))}
          </select>
        </label>
        <label>
          {r.signal ? 'Above' : 'Below'}
          <input
            aria-label="Threshold"
            type="number"
            min="0"
            max="100000"
            value={r.threshold}
            onChange={(e) =>
              edit({ ...r, threshold: Math.min(100000, Math.max(0, +e.target.value)) })
            }
          />
        </label>
        <label>
          Hold seconds
          <input
            type="number"
            min={1}
            max={90}
            value={r.seconds}
            onChange={(e) =>
              edit({ ...r, seconds: Math.max(1, Math.min(90, Math.round(+e.target.value))) })
            }
          />
        </label>
        <label>
          Missing data
          <select value={+r.missing} onChange={(e) => edit({ ...r, missing: !!+e.target.value })}>
            <option value={1}>Raise warning</option>
            <option value={0}>Ignore</option>
          </select>
        </label>
        <label>
          Severity
          <select value={r.severity} onChange={(e) => edit({ ...r, severity: e.target.value })}>
            <option>Critical</option>
            <option>Warning</option>
          </select>
        </label>
        <label>
          Notify
          <select value={r.team} onChange={(e) => edit({ ...r, team: e.target.value })}>
            <option>On call</option>
            <option>Support</option>
          </select>
        </label>
      </div>
      <div className="bb-read">
        <b>{result.first < 0 ? 'Missed outage' : 'Detected in ' + (result.first - 20) + ' s'}</b>
        <span>
          {result.noise} false pages · {result.pages} total
        </span>
      </div>
      <p>
        Unmatched payments come from the independent ledger. The original dashboard was stale even
        before the sale. A warning that stays open can miss a second problem. To qualify, use a
        purchase signal rather than CPU or sample age.
      </p>
      <button
        className="lo-primary"
        disabled={!result.pass}
        onClick={() => c.add({ name: 'Install alert', rule: r, proof: 5 })}
      >
        {c.a.tested ? 'Update alert' : 'Install tested alert'}
      </button>
    </>
  )
}
export function PolicyLab({ c }: { c: Ctx }) {
  const [v, set] = useState(c.f.c)
  const price = cost(v)
  const fields: [keyof Policy, string, number, number, number][] = [
    ['interval', 'Refresh (s)', 1, 60, 1],
    ['capacity', 'Collector events/s', 100, 1000, 50],
    ['days', 'Retention days', 1, 30, 1],
    ['success', 'Success sample %', 0, 100, 1],
    ['errors', 'Failure sample %', 0, 100, 1],
    ['slow', 'Extra slow sample %', 0, 100, 1],
    ['probe', 'Probe seconds · 0 off', 0, 60, 5],
  ]
  return (
    <>
      <h2>Telemetry policy</h2>
      <p>
        Preview the cost, then apply. Collectors share capacity. A customer ID creates 100,000
        distinct series here and overwhelms metrics. Retention affects storage cost beyond this
        four-minute replay.
      </p>
      <div className="lo-row">
        <button aria-pressed={v.metrics} onClick={() => set({ ...v, metrics: !v.metrics })}>
          Metrics · {v.metrics ? 'Connected' : 'Offline'}
        </button>
        <button aria-pressed={!v.filter} onClick={() => set({ ...v, filter: !v.filter })}>
          Error logs · {v.filter ? 'Excluded' : 'Included'}
        </button>
        <button
          onClick={() =>
            set({
              ...v,
              metrics: true,
              filter: false,
              capacity: 500,
              errors: 100,
              success: 5,
              slow: 50,
              days: 3,
              interval: 5,
              probe: 10,
              labels: 0,
            })
          }
        >
          Preview balanced policy
        </button>
      </div>
      <div className="bb-fields">
        {fields.map(([k, title, min, max, step]) => (
          <label key={k}>
            {title} · {String(v[k])}
            <input
              type="range"
              min={min}
              max={max}
              step={step}
              value={Number(v[k])}
              onChange={(e) => set({ ...v, [k]: +e.target.value })}
            />
          </label>
        ))}
        <label>
          Metric labels
          <select value={v.labels} onChange={(e) => set({ ...v, labels: +e.target.value })}>
            <option value={0}>Region · 3</option>
            <option value={1}>Region + service · 24</option>
            <option value={2}>Customer ID · 100k</option>
          </select>
        </label>
      </div>
      <div className="bb-read">
        <b>
          {price.total} / {limits[c.p.mode]} credits
        </b>
        <span>
          Metrics {price.metrics} · Logs {price.logs} · Traces {price.traces} · Probes{' '}
          {price.checks}
        </span>
      </div>
      <button className="lo-primary" onClick={() => c.add({ name: 'Apply policy', policy: v })}>
        Apply policy
      </button>
      <p>
        Next, let the clock run for a sample and a synthetic checkout. These simulated checks test a
        purchase even when customers are quiet.
      </p>
    </>
  )
}
