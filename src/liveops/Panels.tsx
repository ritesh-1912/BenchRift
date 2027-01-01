import Query from './Query'
import { useState } from 'react'
import {
  alarm,
  clock,
  commands,
  fmt,
  labels,
  logs,
  reason,
  type Frame,
  type Plan,
} from './engine.ts'
import { Activity, Database, Server, ShoppingBag, CreditCard, Radio } from 'lucide-react'
export type Context = {
  p: Plan
  f: Frame
  frames: Frame[]
  go: (x: number) => void
  act: (k: number, msg?: string) => void
  seek: (t: number) => void
}
const metrics = [
  ['Checkout success', 'success', '%'],
  ['Payment retries', 'extra', '/s'],
  ['Pool in use', 'used', ' slots'],
  ['Checkout p95', 'latency', ' ms'],
  ['Traffic', 'rps', '/s'],
  ['CPU', 'cpu', '%'],
  ['Sales', 'revenue', ' ₹/s'],
  ['Failed orders', 'errors', '/s'],
] as const
export function Charts({
  c,
  pins,
  toggle,
}: {
  c: Context
  pins: number[]
  toggle: (i: number) => void
}) {
  const { frames, f } = c
  return (
    <div className="lo-charts">
      {metrics.map(([name, key, unit], i) => {
        if (!pins.includes(i)) return null
        const data = frames.slice(Math.max(0, f.t - 59), f.t + 1).map((x) => x[key])
        const max = Math.max(...data),
          min = Math.min(...data)
        const d =
          data.length === 1
            ? 'M0 48 L295 48'
            : data
                .map(
                  (v, j) =>
                    (j ? 'L' : 'M') +
                    (60 - data.length + j) * 5 +
                    ' ' +
                    (48 - (42 * (v - min)) / Math.max(1, max - min)),
                )
                .join(' ')
        return (
          <button
            key={name}
            title="Open metrics"
            onClick={() => toggle(i)}
            style={{
              color:
                i === 0
                  ? 'var(--cache)'
                  : i === 1
                    ? 'var(--lo-hot)'
                    : i === 2
                      ? 'var(--purple)'
                      : 'var(--scan)',
            }}
          >
            <span>{name}</span>
            <strong>
              {key === 'success' ? f.success.toFixed(1) : fmt(f[key])}
              <small>{unit}</small>
            </strong>
            <svg viewBox="0 0 296 54" preserveAspectRatio="none" aria-hidden="true">
              <path
                d={d + ' L295 54 H' + (60 - data.length) * 5 + 'Z'}
                fill="currentColor"
                opacity=".09"
              />
              <path d={d} stroke="currentColor" fill="none" vectorEffect="non-scaling-stroke" />
              <circle
                cx="294"
                cy={48 - (42 * (data.at(-1)! - min)) / Math.max(1, max - min)}
                r="3"
                fill="currentColor"
              />
            </svg>
            <small>
              {fmt(Math.round(min))} – {fmt(Math.round(max))}
              {unit}
            </small>
          </button>
        )
      })}
    </div>
  )
}
export function Metrics({ pins, set }: { pins: number[]; set: (a: number[]) => void }) {
  return (
    <>
      <h2>Pin signals to compare</h2>
      <p>
        Each chart uses its own scale over the same 60 seconds. P95 is the time within which 95% of
        checkouts finish.
      </p>
      <div className="lo-row">
        {metrics.map(([label], i) => (
          <button
            key={label}
            aria-pressed={pins.includes(i)}
            onClick={() =>
              set(
                pins.includes(i)
                  ? pins.length === 1
                    ? pins
                    : pins.filter((j) => j !== i)
                  : [...pins, i],
              )
            }
          >
            {label}
          </button>
        ))}
      </div>
    </>
  )
}
export function MapView({ c }: { c: Context }) {
  const { f, go } = c
  return (
    <>
      <div className="lo-row">
        <h2>Service map</h2>
        <small>APAC · checkout path</small>
      </div>
      <div className="lo-map">
        {[
          [Radio, 'Gateway', fmt(f.rps) + '/s', false, 1],
          [ShoppingBag, 'Checkout', f.errors + ' failed/s', !!f.errors, 2],
          [
            CreditCard,
            'Payments',
            f.open ? 'Open' : f.offline ? 'Offline' : f.failed ? 'Degraded' : 'Healthy',
            !!f.failed,
            3,
          ],
          [Server, 'Provider', f.provider + ' ms', false, 3],
          [Database, 'Orders DB', f.used + ' / ' + f.pool, f.used >= f.pool * 0.85, 5],
          [Activity, 'Pod checks', f.offline ? 'Offline' : 'Passing', f.offline, 6],
        ].map(([Icon, name, value, bad, tab]) => {
          const I = Icon as typeof Radio
          return (
            <button key={String(name)} className={bad ? 'bad' : ''} onClick={() => go(Number(tab))}>
              <I />
              <b>{String(name)}</b>
              <small>{String(value)}</small>
            </button>
          )
        })}
      </div>
      <p>
        Pod checks tell you if a process is running. Checkout success tells you whether shoppers can
        buy.
      </p>
    </>
  )
}
export function Evidence({
  c,
  tab,
  trace,
  inspect,
}: {
  c: Context
  tab: number
  trace: number | null
  inspect: (x: number) => void
}) {
  const [q, query] = useState(''),
    [svc, service] = useState('All services'),
    [level, severity] = useState('All levels')
  const { f, frames, act, go } = c
  if (tab === 2) {
    const rows = logs(frames, f.t).filter(
      (r) =>
        (svc.startsWith('All') || svc === r.service) &&
        (level.startsWith('All') || level === r.level) &&
        [r.text, clock(r.f.t), 'BR-' + (9200 + r.f.t)]
          .join(' ')
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
    return (
      <>
        <h2>Sampled events · last 120 s</h2>
        <Query frames={frames} t={f.t} pause={() => c.seek(f.t)} />
        <div className="lo-row">
          <input
            aria-label="Search logs"
            placeholder="Time, BR-9216 or text"
            value={q}
            onChange={(e) => query(e.target.value)}
          />
          {[
            [svc, service, ['All services', 'Checkout', 'Payments', 'Database']],
            [level, severity, ['All levels', 'INFO', 'WARN', 'ERROR']],
          ].map(([v, set, options]) => (
            <select
              key={String((options as string[])[0])}
              aria-label={String((options as string[])[0])}
              value={String(v)}
              onChange={(e) => (set as typeof service)(e.target.value)}
            >
              {(options as string[]).map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          ))}
        </div>
        <p>Select a second to trace its representative checkout.</p>
        <div className="lo-feed">
          {!rows.length && 'No matching events.'}
          {rows.map((r) => (
            <button key={r.service + r.f.t} onClick={() => inspect(r.f.t)}>
              <small>
                {clock(r.f.t)} · BR-{9200 + r.f.t} · {r.service} · {r.level}
              </small>
              {r.text}
            </button>
          ))}
        </div>
      </>
    )
  }
  if (tab === 3) {
    const a = frames[Math.min(trace ?? f.t, f.t)]
    const spans =
      a.open || a.offline
        ? [a.latency]
        : [
            40,
            ...Array(a.failed ? 1 + a.retries : 1).fill(Math.min(a.provider, a.timeout)),
            ...(a.blocked ? [a.blocked * 12] : []),
          ]
    return (
      <>
        <h2>
          BR-{9200 + a.t} · {clock(a.t)}
        </h2>
        <p>
          {reason(a)} · {a.latency} ms · representative request
        </p>
        {spans.map((ms, i) => (
          <div key={i}>
            <small>
              {i === 0
                ? 'Gateway + checkout'
                : i === spans.length - 1 && a.blocked
                  ? 'Database wait'
                  : i === 1
                    ? 'Payment'
                    : 'Retry ' + (i - 1)}{' '}
              · {ms} ms
            </small>
            <div className="lo-track">
              <div
                style={{
                  width: (100 * ms) / a.latency + '%',
                  marginLeft:
                    (100 * spans.slice(0, i).reduce((s, n) => s + n, 0)) / a.latency + '%',
                }}
              />
            </div>
          </div>
        ))}
        <p>
          Provider response {a.provider} ms · client deadline {a.timeout} ms. Each retry repeats the
          wait.
        </p>
        <div className="lo-row">
          <button onClick={() => inspect(f.t)}>Trace latest</button>
          <button
            disabled={a.t < alarm}
            onClick={() => {
              act(7, 'BR-' + (9200 + a.t))
              go(4)
            }}
          >
            Record trace
          </button>
        </div>
      </>
    )
  }
  if (tab === 4)
    return (
      <>
        <h2>Deployment history</h2>
        <p>03:30 · payment-api v4.8.2 · {f.old ? 'Reverted' : 'Released'}</p>
        <pre>
          − PAYMENT_TIMEOUT_MS = 1500{'\n'}+ PAYMENT_TIMEOUT_MS = 800{'\n'}− MAX_RETRIES = 1{'\n'}+
          MAX_RETRIES = 3
        </pre>
        <p>
          Now serving v{f.old ? '4.8.1' : '4.8.2'} · {f.timeout} ms · {f.retries} retries
        </p>
        <small>03:12 · search v2.1.0　 /　02:48 · checkout v3.9.1</small>
        <div className="lo-row">
          <button onClick={() => act(8)}>Record change</button>
          <button onClick={() => go(6)}>Open controls</button>
        </div>
      </>
    )
  return (
    <>
      <h2>Orders database</h2>
      <p>
        {f.used} busy connections · {f.pool - f.used} free · {f.blocked} orders blocked this second
      </p>
      <div className="lo-track">
        <div style={{ width: (f.used * 100) / f.pool + '%' }} />
      </div>
      <p>
        Each retry keeps a connection busy. Extra checkout replicas also reserve slots. Once demand
        drops, the pool drains gradually.
      </p>
      <button onClick={() => go(6)}>Manage capacity</button>
    </>
  )
}
export function Terminal({ c }: { c: Context }) {
  const [input, set] = useState(''),
    [out, write] = useState('Choose an action to see its command.')
  const { f, act } = c
  function run(line: string) {
    const id = commands.findIndex((x) => x[1] === line)
    if (id >= 0) {
      if (f.t < alarm) {
        write('Wait for the incident.')
        return
      }
      act(12 + id)
      write(line + '\n' + commands[id][2])
    } else if (line === 'kubectl get pods')
      write(
        'checkout-api  ' +
          f.n +
          '/' +
          f.n +
          ' ready · CPU ' +
          f.cpu +
          '%\npayment-api  ' +
          (f.offline ? 0 : 2) +
          '/2 ready',
      )
    else if (line === 'kubectl logs payment-api-01 --tail=50')
      write(
        logs(c.frames, f.t)
          .filter((x) => x.service === 'Payments')
          .slice(0, 50)
          .map((x) => clock(x.f.t) + ' ' + x.text)
          .join('\n'),
      )
    else write('Supported commands only. Select an example below.')
  }
  return (
    <>
      <h2>Simulated terminal</h2>
      <p>Commands change this replay only. Select a card to preview, then execute.</p>
      <form
        className="lo-row"
        onSubmit={(e) => {
          e.preventDefault()
          run(input.trim())
        }}
      >
        <input
          aria-label="Command"
          value={input}
          onChange={(e) => set(e.target.value)}
          placeholder="kubectl get pods"
        />
        <button className="lo-primary">Execute</button>
      </form>
      <pre tabIndex={0}>{out}</pre>
      <div className="lo-row">
        {['kubectl get pods', 'kubectl logs payment-api-01 --tail=50'].map((x, i) => (
          <button
            key={x}
            onClick={() => {
              set(x)
              run(x)
            }}
          >
            {i ? 'Tail logs' : 'List pods'}
          </button>
        ))}
      </div>
      <div className="lo-grid">
        {commands.map(([name, line, desc]) => (
          <button
            key={line}
            aria-label={name}
            aria-pressed={input === line}
            onClick={() => {
              set(line)
              write(desc)
            }}
          >
            {name}
            <small>{desc}</small>
          </button>
        ))}
      </div>
    </>
  )
}
export function Team({ c }: { c: Context }) {
  const [msg, set] = useState('')
  const { p, f, act, frames } = c
  return (
    <>
      <h2># incident-1050</h2>
      <p>Ask a teammate or publish a status update to the simulated room.</p>
      <div className="lo-row">
        {[2, 3, 4, 5, 1].map((k) => (
          <button key={k} onClick={() => act(k)}>
            {labels[k]}
          </button>
        ))}
      </div>
      <form
        className="lo-row"
        onSubmit={(e) => {
          e.preventDefault()
          if (msg.trim()) {
            act(6, msg.trim())
            set('')
          }
        }}
      >
        <input
          aria-label="Team update"
          value={msg}
          maxLength={180}
          onChange={(e) => set(e.target.value)}
          placeholder="Impact, mitigation, next check…"
        />
        <button disabled={!msg.trim()}>Post update</button>
      </form>
      {p.events
        .filter((e) => e.t <= f.t && e.k >= 1 && e.k <= 6)
        .reverse()
        .map((e, i) => {
          const a = frames[e.t]
          return (
            <p key={i}>
              <b>
                {clock(e.t)} · {['', 'Kabir', 'Nina', 'Zara', 'Arjun', 'Maya', 'You'][e.k]}
              </b>
              <br />
              {
                [
                  '',
                  'I’ll coordinate support. Send an impact estimate and your next check.',
                  a.errors
                    ? a.errors + ' failed orders this second. APAC shoppers are reporting trouble.'
                    : 'Orders are going through again.',
                  a.used +
                    '/' +
                    a.pool +
                    ' slots busy. Payment pods ' +
                    (a.offline ? 'are offline.' : 'pass checks.'),
                  'We deployed v4.8.2 at 03:30. Current deadline is ' + a.timeout + ' ms.',
                  a.open
                    ? 'The breaker still blocks checkout.'
                    : a.offline
                      ? 'Wait for pods to restart.'
                      : a.failed
                        ? 'Compare the provider time in a trace with the latest deployment.'
                        : a.healthy
                          ? 'Hold steady. Confirm recovery for 20 seconds.'
                          : 'Check the remaining database pressure.',
                  e.msg,
                ][e.k]
              }
            </p>
          )
        })}
    </>
  )
}
