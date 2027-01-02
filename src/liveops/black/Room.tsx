import { useState } from 'react'
import {
  assess,
  clock,
  cost,
  limits,
  missions,
  modes,
  num,
  simulate,
  stop,
  type Plan,
} from './model.ts'
import type { Ctx } from './Labs'
export function Lens({ c }: { c: Ctx }) {
  const [view, set] = useState(0),
    [split, drag] = useState(45)
  const { a, f, frames } = c
  const [source, pick] = useState(1)
  const evidence = [
    'Stale metrics kept the old success rate on screen.',
    'Local errors never reached the central log.',
    'The sampler excluded failed writes.',
    'The mean hid shoppers at the slow end.',
    'Successful payments outnumbered recorded orders.',
    'A ledger alert can surface the gap without the dashboard.',
  ]
  const mode = view === 2 && !a.unlocked ? 0 : view
  const history = frames.slice(0, f.t + 1)
  const line = (actual: boolean) =>
    history
      .map(
        (v, j) =>
          (j ? 'L' : 'M') +
          (j * 1000) / f.t +
          ' ' +
          (14 + Math.min(92, (100 - (actual ? v.rate : v.reported)) * 3)),
      )
      .join(' ')
  const reported = mode === 0,
    real = mode === 2
  return (
    <section className="lo-card bb-lens">
      <div className="bb-between">
        <h2>Reality Lens</h2>
        <div className="lo-row">
          {['Reported', 'Evidence', 'Reality'].map((x, i) => (
            <button
              key={x}
              disabled={i === 2 && !a.unlocked}
              aria-pressed={mode === i}
              onClick={() => set(i)}
            >
              {x}
            </button>
          ))}
        </div>
      </div>
      <div className="bb-stats">
        {(reported
          ? [
              ['Order success', f.reported.toFixed(2) + '%'],
              ['Mean latency', f.shownLatency + ' ms'],
              ['Write errors', f.reportedErrors + '/s'],
              ['Data age', f.age + ' s'],
            ]
          : real
            ? [
                ['Orders now', f.rate.toFixed(1) + '%'],
                ['Unmatched', num(f.gap)],
                ['Lost checkouts', num(f.blocked)],
                ['Exposure', '₹' + num(f.gap * 499)],
              ]
            : [
                ['Ledger gaps', a.proof[4] ? num(f.gap) : 'Audit first'],
                ['Local errors', a.proof[1] ? f.bad + '/s' : 'Inspect logs'],
                ['Traced errors', a.proof[2] ? f.sampled + '/s' : 'Inspect traces'],
                ['Last sample', clock(f.last)],
              ]
        ).map(([name, x]) => (
          <div key={name}>
            <small>{name}</small>
            <strong>{x}</strong>
          </div>
        ))}
      </div>
      {mode === 1 ? (
        <div>
          <p>
            Choose a recorded clue to trace its effect. Open the related tool to verify the
            connection.
          </p>
          <div className="lo-row">
            {missions.map((m, i) => (
              <button
                key={m}
                disabled={!a.proof[i]}
                aria-pressed={source === i && a.proof[i]}
                onClick={() => pick(i)}
              >
                {m}
              </button>
            ))}
          </div>
          {a.proof[source] && (
            <div className="bb-read">
              <b>{evidence[source]}</b>
              <button onClick={() => c.go([0, 2, 1, 4, 7, 5][source])}>
                Follow link →{' '}
                {['Metrics', 'Traces', 'Logs', 'Payments', 'Recovery', 'Alert'][source]}
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="bb-plot">
            <svg
              viewBox="0 0 1000 120"
              preserveAspectRatio="none"
              aria-label="Order success over time, clipped below 70 percent"
              role="img"
            >
              <defs>
                <pattern id="bb-gap" width="14" height="14" patternUnits="userSpaceOnUse">
                  <path d="M0 14 L14 0" stroke="var(--scan)" opacity=".13" />
                </pattern>
              </defs>
              <g style={{ clipPath: real ? 'inset(0 ' + (100 - split) + '% 0 0)' : 'none' }}>
                {history.map(
                  (v) =>
                    v.age > 15 && (
                      <rect
                        key={v.t}
                        x={(1000 * v.t) / f.t}
                        width={1000 / f.t + 1}
                        height="120"
                        fill="url(#bb-gap)"
                      />
                    ),
                )}
                <path
                  d={line(false)}
                  fill="none"
                  stroke="var(--cache)"
                  strokeWidth="3"
                  strokeDasharray={f.age > 15 ? '8 5' : undefined}
                />
              </g>
              {real && (
                <g style={{ clipPath: 'inset(0 0 0 ' + split + '%)' }}>
                  <path d={line(true)} fill="none" stroke="var(--lo-hot)" strokeWidth="3" />
                </g>
              )}
            </svg>
            {real && (
              <>
                <i style={{ left: split + '%' }} />
                <input
                  type="range"
                  aria-label="Reality divider"
                  value={split}
                  onChange={(e) => drag(+e.target.value)}
                />
              </>
            )}
          </div>
          <div className="bb-between">
            <small>09:16:00</small>
            <small>
              {real ? 'Reported ← drag → Actual' : 'Stripes indicate stale samples'} · 70–100%
            </small>
            <small>{clock(f.t)}</small>
          </div>
        </>
      )}
      <p>
        {a.unlocked
          ? 'Reality unlocked. Drag across the graph to compare the same seconds.'
          : 'Unlock Reality with a ledger audit and three other clues.'}
      </p>
    </section>
  )
}
const hypotheses = [
  'Order timeout + telemetry loss',
  'Database completely offline',
  'Payments rejected',
]
export function Recovery({ c }: { c: Ctx }) {
  const [input, set] = useState(''),
    [output, write] = useState('')
  const { f, add, go, a } = c
  const actions = [
    'Pause capture',
    'Restore deadline',
    'Resume capture',
    'Inspect local logs',
    'Inspect collector',
    'Probe checkout',
    'Telemetry audit',
  ]
  const commands = [
    'benchrift capture pause',
    'benchrift orders rollback',
    'benchrift capture resume',
    'kubectl logs deployment/order-service --tail=100',
    'kubectl get pods -n monitoring',
    'benchrift probe checkout',
    'benchrift telemetry audit',
  ]
  function run(line: string) {
    const k = commands.indexOf(line)
    if (k < 0) {
      write('Unknown command. Select one of the examples.')
      return
    }
    if (k < 3) add({ name: actions[k] })
    write(
      [
        'New purchases paused. Resume when safe.',
        'Previous deadline restored. Check the ledger.',
        'Capture enabled.',
        f.bad + ' order write errors this second',
        f.c.metrics ? 'Collector online' : 'Metrics disconnected',
        f.limited ? 'Checkout suspended' : f.fixed ? 'Order confirmed' : 'Order write timed out',
        f.age +
          ' s old · ' +
          f.delivery.toFixed(1) +
          '% error delivery · ' +
          f.c.errors +
          '% failure sampling',
      ][k],
    )
  }
  return (
    <>
      <h2>Recovery console</h2>
      <p>
        09:15 · Order deadline changed from 1,600 ms to {c.original[20].deadline} ms. A separate
        collector change disconnected metrics and excluded errors. Other services still read the
        database.
      </p>
      <div className="bb-read">
        <b>Active limit {f.deadline} ms</b>
        <span>
          Slow writes {f.response} ms · Capture {f.limited ? 'paused' : 'on'}
        </span>
      </div>
      <p>
        Choose an action to preview its simulated command. Pausing capture protects new payments but
        turns shoppers away. A rollback cannot recover previous orders.
      </p>
      <div className="lo-row">
        {actions.map((x, i) => (
          <button key={x} aria-pressed={input === commands[i]} onClick={() => set(commands[i])}>
            {x}
          </button>
        ))}
      </div>
      <form
        className="lo-row"
        onSubmit={(e) => {
          e.preventDefault()
          run(input.trim())
        }}
      >
        <input
          aria-label="Simulation command"
          value={input}
          onChange={(e) => set(e.target.value)}
        />
        <button className="lo-primary">Execute</button>
      </form>
      {output && <p role="status">{output}</p>}
      <h3>Connect the evidence</h3>
      <div className="lo-row">
        {hypotheses.map((x, i) => (
          <button
            key={x}
            aria-pressed={a.diagnosis === i}
            onClick={() => add({ name: x, diagnosis: i })}
          >
            {x}
          </button>
        ))}
      </div>
      <p>
        {a.diagnosis === 0
          ? 'Maya · Explain both paths. The timeout prevents writes, while lost signals hide them.'
          : a.diagnosis === 1
            ? 'Maya · How could SQL still read the orders?'
            : a.diagnosis === 2
              ? 'Maya · Check whether payments succeeded.'
              : 'Which explanation accounts for both customer complaints and a green dashboard?'}
      </p>
      <button onClick={() => go(4)}>Investigate payments</button>
    </>
  )
}
function download(name: string, value: unknown) {
  const a = document.createElement('a')
  a.download = 'black-box-' + name
  a.href = URL.createObjectURL(
    new Blob([typeof value === 'string' ? value : JSON.stringify(value, null, 2)], {
      type: 'text/plain',
    }),
  )
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
export function Review({
  c,
  saves,
  restore,
  save,
}: {
  c: Ctx
  saves: Plan[]
  restore: (b: Plan) => void
  save: () => void
}) {
  const { a, p, f } = c
  const report = [
    '# The Black Box · Nexa',
    modes[p.mode] + ' · ' + p.seed + ' · ' + clock(f.t),
    a.done ? 'Verified' : 'Incomplete',
    ...a.marks.map((x) => x.join(' · ')),
    f.gap +
      ' unmatched · ' +
      f.restored +
      ' restored · ' +
      f.refunded +
      ' refunded · ' +
      f.blocked +
      ' turned away',
    ...a.events.map((e) => clock(e.t) + ' ' + e.name),
    '## Interview',
    'Why did sampling hide failures? How would you monitor the collector itself?',
  ].join('\n')
  return (
    <>
      <h2>
        {a.done ? 'Incident resolved' : 'Investigation open'} · {a.score}/1000
      </h2>
      <p>
        Resolve both failure paths, record all six clues and the right diagnosis, then keep
        monitoring healthy for 20 consecutive seconds.
      </p>
      <div className="lo-grid">
        {a.marks.map(([k, v]) => (
          <div key={k}>
            {k}
            <b>{v} pts</b>
          </div>
        ))}
      </div>
      <p>
        {f.fixed ? 'Deadline restored' : 'Restore the deadline'} ·{' '}
        {f.limited ? 'Resume capture' : 'Capture enabled'} ·{' '}
        {a.verified ? 'Ledger verified' : 'Reconcile and recheck SQL'} ·{' '}
        {a.tested ? 'Alert tested' : 'Test an alert'}
      </p>
      <p>
        Health streak {f.streak} s · Target age ≤ 15 s, error delivery ≥ 99%, failure sampling 100%,
        successful probe and zero gaps. {f.restored} restored · {f.refunded} refunded.
      </p>
      <div className="lo-row">
        <button onClick={() => download('review.md', report)}>Export report</button>
        <button
          onClick={() =>
            download('evidence.json', {
              seed: p.seed,
              mode: p.mode,
              events: a.events,
              alert: a.alert,
              policy: f.c,
              proof: a.proof,
              ledger: a.proof[4]
                ? { paid: f.paid, unmatched: f.gap, restored: f.restored, refunds: f.refunded }
                : null,
            })
          }
        >
          Evidence JSON
        </button>
        <button onClick={save}>Save timeline</button>
      </div>
      <h3>Compare at {clock(stop)}</h3>
      <p>
        Save before rewinding. New decisions replace future changes. Four timelines are stored on
        this device.
      </p>
      {[p, ...saves].map((b, i) => {
        const frames = simulate(b),
          x = frames[stop],
          result = assess(b, stop, frames)
        return (
          <div key={i} className="lo-line">
            <b>{i ? 'Branch ' + i : 'Current'}</b>
            <span>
              {x.missing} affected · {x.blocked} turned away · {cost(x.c).total}/{limits[b.mode]}{' '}
              credits · {result.done ? 'Resolved' : 'Open'}
            </span>
            {i > 0 && <button onClick={() => restore(b)}>Restore {i}</button>}
          </div>
        )
      })}
      <h3>Interview with Maya</h3>
      <details>
        <summary>Why did all sampled requests look successful?</summary>
        <p>
          The filter excluded failures. Compare outcome groups with independent business records
          before estimating overall health.
        </p>
      </details>
      <details>
        <summary>How do you monitor the monitor?</summary>
        <p>
          Send a test purchase and watch for missing samples through an independent path. Check the
          actual business outcome.
        </p>
      </details>
      <h3>Decision log</h3>
      {a.events.map((e, i) => (
        <div key={i} className="lo-line">
          <small>{clock(e.t)}</small> {e.name}
        </div>
      ))}
    </>
  )
}
