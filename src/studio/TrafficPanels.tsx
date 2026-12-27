import { useMemo, useState, useRef, useEffect } from 'react'
import { Gauge, ShieldCheck, Download, Printer, X, Store, ArrowUpRight } from 'lucide-react'
import {
  algorithms,
  limits,
  admit,
  meter,
  fill,
  type Policy,
  type Method,
  validPolicy,
} from './admission'
import {
  journeyTrace,
  lessons,
  pct,
  preset,
  type Result,
  type Journey,
  type Frame,
  type CustomLoad,
} from './traffic'
import { Waterfall } from './TraceViews'
import { full, ms, type Pin } from './tracing'
import { Shoe } from './ConsistencyLab'
import { downloadJSON } from './projects'

export const num = (n: number) => n.toLocaleString('en-US')
export const secs = (t: number) => (t / 10).toFixed(1) + ' s'
export const label = (p: Policy) =>
  !p.enabled ? 'No cap' : p.fair ? algorithms[p.method] : 'Global cap'
const descriptions = {
  token: 'One request spends tokens. Idle time refills the bucket up to its capacity.',
  fixed: 'Count admissions in each clock second. The counter resets at the next whole second.',
  sliding: 'Combine this second with the part of the previous second still inside the window.',
  log: 'Keep each admission time until it is one second old. This uses more memory.',
  leaky:
    'Hold a limited burst and let work out at a steady pace. A full bucket refuses extra requests.',
}
export function Protection({
  p,
  set,
  run,
  busy,
  save,
  lesson,
  custom,
  change,
}: {
  p: Policy
  set: (p: Policy) => void
  run: (index: number) => void
  busy: boolean
  save?: (p: Policy) => void
  lesson: number
  custom?: CustomLoad
  change: (lesson: number) => void
}) {
  const [tab, switchTab] = useState('Limits')

  function range(k: keyof typeof limits, name: string) {
    const [min, max, step] = limits[k]
    function apply(value: number) {
      if (!Number.isFinite(value)) return
      const next = { ...p, [k]: Math.max(min, Math.min(max, Math.round(value / step) * step)) }
      if (k === 'initial') next.burst = Math.max(next.initial, next.burst)
      next.initial = Math.min(next.initial, next.burst)
      if (k === 'low') next.high = Math.max(next.high, next.low + 5)
      next.low = Math.min(next.low, next.high - 5)
      set(next)
    }
    return (
      <div className="lp-field">
        <span>
          <label htmlFor={'tf-' + k}>{name}</label>
          <input
            className="tf-number"
            type="number"
            aria-label={'Value for ' + k}
            key={k + p[k]}
            defaultValue={p[k]}
            min={min}
            max={max}
            step={step}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
            }}
            onBlur={(e) => {
              apply(e.currentTarget.valueAsNumber)
              e.currentTarget.value = String(p[k])
            }}
          />
        </span>
        <input
          id={'tf-' + k}
          type="range"
          value={p[k]}
          min={min}
          max={max}
          step={step}
          onChange={(e) => apply(e.target.valueAsNumber)}
        />
      </div>
    )
  }
  function toggle(
    k: 'enabled' | 'fair' | 'adaptive' | 'shed' | 'respect' | 'backoff' | 'jitter' | 'borrow',
    name: string,
  ) {
    return (
      <label className="tf-toggle">
        <input type="checkbox" checked={p[k]} onChange={() => set({ ...p, [k]: !p[k] })} />
        {name}
      </label>
    )
  }
  return (
    <aside className="lp-controls">
      {custom ? (
        <>
          <h2>
            <Gauge />
            {custom.name}
          </h2>
          <p>
            Replay arrivals at this component. Catalog requests share one client. Local service
            capacity is {custom.capacity}/s. Save the policy to test its admission rules on the full
            canvas.
          </p>
        </>
      ) : (
        <label className="lp-field">
          Challenge
          <select aria-label="Challenge" value={lesson} onChange={(e) => change(+e.target.value)}>
            {lessons.map(([v], i) => (
              <option value={i} key={v}>
                {i + 1} · {v}
              </option>
            ))}
          </select>
        </label>
      )}
      <h2>
        <ShieldCheck /> Protection
      </h2>
      <div className="lp-row lp-tabs">
        {['Limits', 'Pressure', 'Retries'].map((v) => (
          <button key={v} aria-pressed={tab === v} onClick={() => switchTab(v)}>
            {v}
          </button>
        ))}
      </div>
      <div className="lp-row tf-presets">
        {['Open', 'Global', 'Balanced'].map((v, i) => (
          <button key={v} className="btn" onClick={() => set(i ? preset(lesson, i) : preset(0, 0))}>
            {v}
          </button>
        ))}
      </div>
      {tab === 'Limits' ? (
        <>
          {toggle('enabled', 'Rate limiting')}
          {p.enabled && (
            <>
              {range('global', 'Global cap / s')}
              {toggle('fair', 'Limit each client')}
              {p.fair && (
                <>
                  <label className="lp-field">
                    Algorithm
                    <select
                      value={p.method}
                      onChange={(e) => set({ ...p, method: e.target.value as Method })}
                    >
                      {Object.entries(algorithms).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                  <p>{descriptions[p.method]}</p>
                  {range('client', p.method === 'token' ? 'Refill / s' : 'Client limit / s')}
                  {['token', 'leaky'].includes(p.method) && range('burst', 'Bucket capacity')}
                  {p.method === 'token' && (
                    <details>
                      <summary>Token settings</summary>
                      {range('initial', 'Starting tokens')}
                      {range('cost', 'Cost per call')}{' '}
                      {p.cost > p.burst && <p>No call fits this bucket.</p>}
                    </details>
                  )}
                </>
              )}
              <details>
                <summary>Endpoint limits</summary>
                {range('checkout', 'Checkout / s')}
                {range('browse', 'Catalog / s')}
              </details>
            </>
          )}
          {range('reserve', 'Reserve checkout %')}
          {!!p.reserve && toggle('borrow', 'Lend spare slots to browsing')}
        </>
      ) : tab === 'Pressure' ? (
        <>
          {toggle('adaptive', 'Automatic backpressure')}
          {p.adaptive && (
            <>
              {range('high', 'Slow down at %')}
              {range('low', 'Recover below %')}
              <p>
                Slow admissions when the line fills or service slows. Raise the cap gradually after
                recovery.
              </p>
            </>
          )}
          {toggle('shed', 'Pause recommendations')}
          {range('queue', 'Maximum waiting')}
          {range('wait', 'Wait limit · ms')}
          {range('concurrency', 'Concurrent operations')}
          <p>
            Each operation takes 100 ms. A limit of 100 running together can serve up to 1,000 per
            second.
          </p>
        </>
      ) : (
        <>
          {range('retries', 'Extra attempts')}
          {range('budget', 'Retry budget / tick')}
          {range('delay', 'Base delay · ms')}
          {toggle('respect', 'Honor Retry-After')}
          {toggle('backoff', 'Double the delay each time')}
          {toggle('jitter', 'Spread retries with jitter')}
          <p>
            429 asks the client to wait one second. Jitter adds up to 400 ms so clients return at
            different times. Client limits allow only one retry booking per client per tick.
          </p>
        </>
      )}
      <div className="tf-apply">
        <p>Draft · {label(p)}. Replay the same arrivals from the start.</p>
        <div className="lp-row">
          {[1, 2].map((i) => (
            <button
              key={i}
              className={'btn ' + (i === 1 ? 'primary' : '')}
              disabled={busy || !validPolicy(p)}
              onClick={() => run(i)}
            >
              Run as {'ABC'[i]}
            </button>
          ))}
        </div>
        {save && (
          <button
            className="btn"
            onClick={() => {
              save(p)
            }}
          >
            Save policy to design
          </button>
        )}
      </div>
    </aside>
  )
}

export function Meters({
  run,
  t,
  p,
  set,
  custom,
}: {
  run: Result
  t: number
  p: Policy
  set: (p: Policy) => void
  custom: boolean
}) {
  const all = useMemo(
    () =>
      Object.entries(algorithms).map(([key, name]) => {
        const config = { ...p, method: key as Method },
          m = meter(config)
        let total = 0,
          admitted = 0
        const values = run.frames.map((f, t) => {
          // Demonstrate the same meter on one active client in quiet workloads.
          const count = custom
            ? f.browsing / 10
            : run.lesson === 2
              ? Math.floor(f.browsing / 500)
              : f.one
          let passed = 0
          for (let j = 0; j < count; j++) if (admit(m, config, t) >= 0) passed++
          total += count
          admitted += passed
          return { total, admitted, value: fill(m, config, t), passed, count }
        })
        return { key: key as Method, name, values }
      }),
    [run, p, custom],
  )
  return (
    <div className="tf-pad">
      <h2>Algorithm comparison</h2>
      <p>
        {custom || run.lesson === 2
          ? 'Combine catalog traffic into one example client.'
          : 'Replay client 1 before global checks.'}{' '}
        Each row uses your draft settings. Choose a row to edit the draft.
      </p>
      <div className="tf-meters">
        {all.map(({ key, name, values }) => {
          const v = values[t],
            max = ['token', 'leaky'].includes(key) ? p.burst : p.client
          return (
            <button
              key={key}
              aria-pressed={p.fair && p.enabled && p.method === key}
              onClick={() => set({ ...p, enabled: true, fair: true, method: key })}
            >
              <span>
                {name}
                <small>
                  {v.admitted} / {v.total} accepted so far
                </small>
              </span>
              <span className="tf-track">
                <i style={{ width: Math.min(100, (v.value / max) * 100) + '%' }} />
              </span>
              <span>
                {+v.value.toFixed(1)} / {max}
                <small>
                  {key === 'token' ? 'tokens left' : key === 'leaky' ? 'backlog' : 'counted'}
                </small>
              </span>
            </button>
          )
        })}
      </div>
      <p>
        {descriptions[p.method]} This preview isolates the client rule. Use Run as B or C for
        customer outcomes.
      </p>
    </div>
  )
}

export function Shop({
  r,
  t,
  f,
  inspect,
  seek,
}: {
  r: Journey
  t: number
  f: Frame
  inspect: () => void
  seek: (t: number) => void
}) {
  const step = r.steps
    .slice()
    .reverse()
    .find((s) => s.at <= t)
  const done = step && step.end <= t + 1
  const text = !step
    ? 'Waiting for arrival'
    : !done
      ? 'Waiting for service'
      : step.code === 200
        ? r.route === 'Checkout'
          ? 'Order confirmed'
          : 'Product available'
        : step.retry
          ? 'Retry in ' + secs(Math.max(0, step.retry - t - 1))
          : step.code === 429
            ? 'Too many requests'
            : step.reason
  return (
    <div className="tf-pad tf-shop">
      <div className="tf-store">
        <div className="lp-row">
          <Store /> Rift Store <small>BR-{r.id}</small>
        </div>
        <div className="lp-product">
          <Shoe />
          <span>
            <strong>Midnight Runner</strong>
            <small>₹4,999 · Midnight edition</small>
          </span>
        </div>
        <b>{text}</b>
        <small>
          {f.degraded ? 'High demand · Suggestions paused' : 'You may also like · Running socks'}
        </small>
      </div>
      <div className="tf-story">
        <h2>
          {r.route} · Client {r.client}
        </h2>
        <p>
          {r.source} · Arrives at {secs(r.arrival)}. Follow each attempt on the incident clock.
        </p>
        <div className="lp-row">
          <button className="btn" onClick={() => seek(r.arrival)}>
            View arrival
          </button>
          {r.steps.map((a, i) => (
            <button key={i} className="btn" onClick={() => seek(a.end - 1)}>
              {i ? 'Retry ' + i : 'First reply'} · {a.code}
            </button>
          ))}
        </div>
        <button className="btn" onClick={inspect}>
          Inspect decision <ArrowUpRight />
        </button>
      </div>
    </div>
  )
}
export function Inspector({
  r,
  t,
  seek,
  trace,
  follow,
  pin,
}: {
  r: Journey
  t: number
  seek: (n: number) => void
  trace: boolean
  follow: () => void
  pin: (p: Pin) => void
}) {
  const [selected, select] = useState('root')
  const tr = journeyTrace(r)
  return trace ? (
    <>
      <div className="tf-pad">
        <h2>Trace Lab · BR-{r.id}</h2>
        <p>
          One customer journey, including retries. Select a span to move the playhead or pin
          evidence for the report.
        </p>
      </div>
      <Waterfall
        scope={{
          r: tr,
          lens: full,
          list: tr.spans,
          t: (t + 1) * 100,
          selected,
          pick: (s) => {
            select(s.key)
            seek(s.start / 100)
          },
          pin,
        }}
      />
    </>
  ) : (
    <div className="tf-pad">
      <div className="lp-row">
        <h2>
          BR-{r.id} ·{' '}
          {r.route === 'Checkout'
            ? 'POST /checkout'
            : r.route === 'Browse'
              ? 'GET /products'
              : 'GET /related'}
        </h2>
        <button className="btn" onClick={follow}>
          Follow in Trace Lab <ArrowUpRight />
        </button>
      </div>
      <p>
        Client {r.client} · {r.source} · Full journey {ms(tr.end - tr.start)} ·{' '}
        {tr.error
          ? 'Unserved'
          : r.route === 'Checkout' && tr.end - tr.start > 500
            ? 'Late'
            : 'Served'}
      </p>
      {r.steps.map((a, i) => (
        <button className="tf-decision" key={i} onClick={() => seek(a.at)}>
          <b>
            {secs(a.at)} · {i ? 'Retry ' + i : 'Original'}
          </b>
          <span>
            {a.reason}
            <small>
              {a.meter !== undefined ? 'Client meter ' + +a.meter.toFixed(1) + ' · ' : ''}
              {a.left !== undefined ? a.left + ' slots left · ' : ''}
              {a.code === 429 ? 'Retry-After 1 s · ' : ''}
              {a.retry ? 'Next try ' + secs(a.retry) : 'Reply ' + secs(a.end)}
            </small>
          </span>
          <strong className={a.code === 200 ? 'lp-green' : 'lp-red'}>{a.code}</strong>
        </button>
      ))}
    </div>
  )
}

export function Report({
  runs,
  people,
  pins,
  close,
  custom,
}: {
  runs: (Result | null)[]
  people: Journey[]
  pins: string[]
  close: () => void
  custom?: CustomLoad
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = dialog.current!
    d.showModal()
    return () => d.close()
  }, [])
  const histories = runs.flatMap((r, i) =>
    r
      ? [
          {
            branch: 'ABC'[i],
            policy: r.policy,
            stats: r.stats,
            selected: people[i],
            timeline: r.frames,
          },
        ]
      : [],
  )
  const title = custom?.name ?? lessons[runs[0]!.lesson][0]
  const rows: [string, (r: (typeof histories)[number]) => string | number][] = [
    ['Protection', (r) => label(r.policy)],
    ['On-time checkout', (r) => pct(r.stats.checkout)],
    ['Browsing served', (r) => pct(r.stats.browse)],
    ['Checkout P95', (r) => (r.stats.p95 ? ms(r.stats.p95) : '—')],
    ['Lost shoppers', (r) => pct(r.stats.loss)],
    ['Peak waiting', (r) => num(r.stats.peak)],
    ['Retries', (r) => num(r.stats.retries)],
    ['Extra attempts', (r) => pct(r.stats.retryRate)],
    ['Rejected attempts', (r) => num(r.stats.rejected)],
    ['Client 1 · peak / s', (r) => r.stats.rolling],
    ['Backpressure', (r) => secs(r.stats.slowTicks)],
    ['Recommendations paused', (r) => secs(r.stats.shedTicks)],
    ['Recovery after 20 s', (r) => (custom ? '—' : ms(r.stats.recovery))],
    [
      'Selected journey',
      (r) => {
        const j = journeyTrace(r.selected)
        return (j.error ? 'Failed · ' : '') + ms(j.end - j.start)
      },
    ],
  ]
  return (
    <dialog
      className="lp-report tr-report tf-report"
      ref={dialog}
      aria-labelledby="tf-title"
      onCancel={close}
    >
      <div className="lp-row">
        <h2 id="tf-title">Traffic report</h2>
        <button className="icon" aria-label="Close report" onClick={close}>
          <X />
        </button>
      </div>
      <h3>{title}</h3>
      <p>
        Simulated · {num(histories[0].stats.requests)} original calls · Matched arrivals · BR-
        {histories[0].selected.id}
      </p>
      {!custom && <p>{lessons[runs[0]!.lesson][1]}</p>}
      <table>
        <thead>
          <tr>
            <th>Full replay</th>
            {histories.map((h) => (
              <th key={h.branch}>
                {h.branch} {custom ? '' : h.stats.won ? '· Passed' : '· Review'}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, get]) => (
            <tr key={name}>
              <td>{name}</td>
              {histories.map((h) => (
                <td key={h.branch}>{get(h)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        On time means within 500 ms of the first attempt. P95 counts successful checkouts. Lost
        shoppers include failed browsing and checkout journeys. Rejections include optional work and
        repeated calls.
      </p>
      <h3>Policy and evidence</h3>
      {histories.map((h) => (
        <p key={h.branch}>
          {h.branch} · {h.policy.enabled ? num(h.policy.global) + '/s' : 'Open'} ·{' '}
          {h.policy.reserve}% checkout reserve · {h.policy.adaptive ? 'Adaptive' : 'Static'} ·{' '}
          {h.policy.retries} retries · BR-{h.selected.id}{' '}
          {h.selected.steps.map((s) => s.reason + ' (' + s.code + ')').join(' → ')}
        </p>
      ))}
      {pins.map((v) => (
        <p key={v}>{v}</p>
      ))}
      <h3>Prevention</h3>
      <p>
        Track checkout deadlines alongside rejected calls. Compare demand with downstream capacity
        before changing the admission rate.
      </p>
      <button
        className="btn primary"
        onClick={() =>
          downloadJSON(
            { model: 'benchrift-traffic-1', title, simulated: true, custom, pins, histories },
            'benchrift-traffic-report',
          )
        }
      >
        <Download />
        Export report
      </button>
      <button className="btn" onClick={() => window.print()}>
        <Printer />
        Print / PDF
      </button>
    </dialog>
  )
}
