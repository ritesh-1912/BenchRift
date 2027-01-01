import { useState, useEffect } from 'react'
import { choices, quota, slots, classes, type Policy, type Frame } from './model'
import { checks, hints, solutions, source, type Result } from './lab'
import { num } from './Universe'
export const titles = [
  'The Flood',
  'Battle of the Algorithms',
  'One User, Three Servers',
  'The Traffic Jam',
  'Million Request Challenge',
]
export const goals = [
  'Slide the second burst past 1,000 ms and turn on the fixed window.',
  'Pass all eight checks and run the comparison.',
  'Choose a shared or leased limit, test the outage and make the final claim atomic.',
  'Limit intake, block automation and reserve payment slots. Try weighted fair scheduling.',
  'Run the sale, meet every target and explain one trade-off.',
]
export function Select({
  field,
  p,
  change,
}: {
  field: keyof typeof choices
  p: Policy
  change: (patch: Partial<Policy>) => void
}) {
  return (
    <label>
      {
        {
          route: 'Quota design',
          outage: 'During outage',
          schedule: 'Scheduling',
          retry: 'Retry timing',
          pressure: 'Backpressure',
        }[field]
      }
      <select value={p[field]} onChange={(e) => change({ [field]: +e.target.value })}>
        {choices[field].map((x, i) => (
          <option key={x} value={i}>
            {x}
          </option>
        ))}
      </select>
    </label>
  )
}
export function Range({
  field,
  p,
  change,
}: {
  field: 'limit' | 'burst' | 'queue' | 'budget'
  p: Policy
  change: (patch: Partial<Policy>) => void
}) {
  const [min, max, step] = {
    limit: [1, 200, 1],
    burst: [1, 100, 1],
    queue: [1000, 20000, 500],
    budget: [0, 3, 1],
  }[field]
  return (
    <label>
      {
        {
          limit: 'Permits / second',
          burst: 'Burst capacity',
          queue: 'Queue ceiling',
          budget: 'Retries allowed',
        }[field]
      }{' '}
      · {num(p[field])}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={p[field]}
        onChange={(e) => change({ [field]: +e.target.value })}
      />
    </label>
  )
}
export function Flood({ pass }: { pass: () => void }) {
  const [at, move] = useState(995),
    [active, toggle] = useState(false),
    [limit, set] = useState(100),
    [global, scope] = useState(false)
  const allowed = !active
    ? 200
    : Math.min(100, limit) + Math.min(100, at >= 1000 ? limit : Math.max(0, limit - 100))
  const ready = active && at >= 1000 && limit === 100
  return (
    <>
      <p>
        One fan sends 100 requests at 990 ms and another 100 just after. A fixed window resets the
        count every second.
      </p>
      <div className="r-grid">
        <label>
          Second burst · {at} ms
          <input
            type="range"
            min={991}
            max={1020}
            value={at}
            onChange={(e) => move(+e.target.value)}
          />
        </label>
        <label>
          Window limit · {limit}
          <input
            type="range"
            min="50"
            max="150"
            value={limit}
            onChange={(e) => set(+e.target.value)}
          />
        </label>
      </div>
      <div className="r-boundary">
        <i style={{ left: '25%' }} />
        <i style={{ left: (at - 980) * 2.5 + '%' }} />
      </div>
      <div className="fg-head">
        <small>980 ms</small>
        <small>Reset · 1,000 ms</small>
        <small>1,020 ms</small>
      </div>
      <div className="fg-row">
        <button aria-pressed={active} onClick={() => toggle(!active)}>
          Fixed window
        </button>
        <button onClick={() => move(1010)}>Cross boundary</button>
        <button onClick={() => scope(!global)}>{global ? 'Global quota' : 'Per customer'}</button>
      </div>
      <p>
        {allowed} allowed in {at - 990} ms · {200 - allowed} denied (429)
        {allowed < 200 ? ' · Retry-After 1 s' : ''}. A new fan at {at} ms gets{' '}
        {!active || !global || limit > (at >= 1000 ? 100 : 200) ? 'in' : 'blocked'}.
      </p>
      {ready ? (
        <button className="fg-main" onClick={pass}>
          Record boundary test
        </button>
      ) : (
        <small>Use a limit of 100 and cross the reset with the limiter on.</small>
      )}
    </>
  )
}
export function Code({
  code,
  edit,
  results,
  save,
  p,
}: {
  code: number[]
  edit: (c: number[]) => void
  results: Result[]
  save: (r: Result[]) => void
  p: Policy
}) {
  const [busy, run] = useState(false),
    [failed, error] = useState(false)
  const tests = checks(code)
  useEffect(() => {
    if (!busy) return
    const worker = new Worker(new URL('./bench.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e) => {
      save(e.data)
      run(false)
    }
    worker.onerror = () => {
      error(true)
      run(false)
    }
    worker.postMessage({ ...p, code })
    return () => worker.terminate()
  }, [busy, p, code])
  return (
    <>
      <p>
        Imagine a jar of permits. Each request spends one. Time refills the jar up to its cap.
        Choose the JavaScript expressions below.
      </p>
      <div className="r-grid">
        {solutions.map((row, i) => (
          <label key={i}>
            {['Elapsed time', 'Refill', 'After spending', 'Bucket key'][i]}
            <select
              value={code[i]}
              onChange={(e) => edit(code.map((n, j) => (i === j ? +e.target.value : n)))}
            >
              {row.map((x, j) => (
                <option key={x} value={j}>
                  {x}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <pre>{source(code)}</pre>
      <div className="r-grid">
        {tests.map((x) => (
          <small key={x.name} className={x.pass ? 'fg-good' : ''}>
            {x.pass ? '✓' : '×'} {x.name}
          </small>
        ))}
      </div>
      <p>
        Checks use two permits and two per second. The timed run uses your settings, 32 customers
        and the same 100,000 attempts for each policy.
      </p>
      <button
        className="fg-main"
        disabled={busy || tests.some((x) => !x.pass)}
        onClick={() => {
          error(false)
          run(true)
        }}
      >
        {busy ? 'Running…' : 'Run comparison'}
      </button>
      {failed && <p role="alert">Worker unavailable. Retry the comparison.</p>}
      {!!results.length && (
        <div className="r-table">
          <table>
            <caption>Local JavaScript · one run</caption>
            <thead>
              <tr>
                {[
                  'Policy',
                  'ms',
                  'Allowed',
                  'Denied',
                  'Peak / 100 ms',
                  'Queued',
                  'Live stamps',
                  'Client gap',
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {results.map((x) => (
                <tr key={x.name}>
                  <td>{x.name}</td>
                  {[
                    x.ms.toFixed(2),
                    x.accepted,
                    100000 - x.accepted,
                    x.high,
                    x.queued,
                    x.peak,
                    x.spread,
                  ].map((v, i) => (
                    <td key={i}>{v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <details>
        <summary>How the six policies work</summary>
        {hints.map((x, i) => (
          <p key={x}>
            {['Fixed', 'Log', 'Estimate', 'Token', 'Leaky', 'GCRA'][i]} · {x}
          </p>
        ))}
        <p>
          Client gap compares the most and least permits awarded. Only the log keeps a timestamp per
          admission. Queued work counts as admitted.
        </p>
      </details>
    </>
  )
}
export function Servers({
  p,
  atomic,
  down,
  toggle,
  test,
}: {
  p: Policy
  atomic: boolean
  down: boolean
  toggle: () => void
  test: () => void
}) {
  const [third, demand] = useState(11)
  return (
    <>
      <p>
        One account has 100 permits per minute. It asks for 100 on A, 100 on B and {third} on C.
        Sticky traffic moves from A to B after failure.
      </p>
      <div className="r-metrics">
        {['Independent', 'Sticky', 'Leases', 'Hybrid'].map((x, i) => (
          <div key={x}>
            <small>{x}</small>
            <strong>{quota({ ...p, route: [0, 2, 3, 4][i] }, false, third)}</strong>
          </div>
        ))}
      </div>
      <label>
        Requests on C · {third}
        <input
          type="range"
          min={0}
          max={100}
          value={third}
          onChange={(e) => demand(+e.target.value)}
        />
      </label>
      <p>
        Leases split permits 34 / 33 / 33. C uses {Math.min(33, third)}, leaving{' '}
        {Math.max(0, 33 - third)} stranded. Hybrid can reclaim spare permits while connected.
      </p>
      <button aria-pressed={down} onClick={test}>
        Disconnect quota store
      </button>
      <p>
        {choices.route[p.route]} · {quota(p, down, third)} allowed.{' '}
        {down
          ? 'Only leases or hybrid have permits reserved in advance. Emergency mode grants up to ten per server.'
          : 'A shared counter checks and spends in one operation.'}
      </p>
      <h2>One permit left</h2>
      <p>
        A and B read the same balance.{' '}
        {atomic ? 'A claims it. B sees zero and waits.' : 'Both spend it. Two people get one seat.'}
      </p>
      <button aria-pressed={atomic} onClick={toggle}>
        Atomic claim
      </button>
    </>
  )
}
export function Jam({ p }: { p: Policy }) {
  const a = slots(p.schedule)
  return (
    <>
      <p>
        25,000 arrivals per second meet a database that falls from 20,000 to 5,000 per second. After
        one slow second,{' '}
        {num(p.pressure === 0 ? 20000 : p.pressure === 1 ? Math.max(0, p.queue - 5000) : 0)} are
        inside the queue. Leave excess demand outside so the database can catch up.
      </p>
      <h2>Fairness lab</h2>
      <p>
        Ten slots, six clients. Change scheduling to see who gets served. Letters show the service
        order.
      </p>
      <div className="r-slots">
        {a.order.map((k, i) => (
          <b key={i} style={{ color: k === 3 ? 'var(--scan)' : 'var(--purple)' }}>
            {'ABCXPM'[k]}
          </b>
        ))}
      </div>
      <div className="r-grid">
        {['A · Fan', 'B · Fan', 'C · Fan', 'X · Automation', 'P · Partner', 'M · Payment'].map(
          (x, i) => (
            <div key={x}>
              {x} · {a.served[i]} / {[2, 3, 1, 1000, 50, 5][i]}
            </div>
          ),
        )}
      </div>
      <p>
        Fan fairness {(a.jain * 100).toFixed(1)}% · Jain’s index compares how much of each fan’s
        demand was met. Check actual completions too. Everyone can be equally underserved.
      </p>
    </>
  )
}
export function Gates({ f, p }: { f: Frame; p: Policy }) {
  return (
    <div>
      {[
        [
          f.completed + f.rejected === 1e6,
          num(f.completed) + ' complete + ' + num(f.rejected) + ' blocked · target 1M',
        ],
        [f.onTime >= 49950, num(f.onTime) + ' / 50,000 payments within 500 ms · need 49,950'],
        [f.rejected >= 190000, num(f.rejected) + ' automation blocked · need 190,000'],
        [
          f.jain >= 0.95 && f.completed - f.done[8] === 800000,
          (100 * f.jain).toFixed(1) + '% fairness · need 95% and all 800k legitimate requests',
        ],
        [f.peak <= p.queue, num(f.peak) + ' peak inside · ceiling ' + num(p.queue)],
        [f.finish < 60 && !f.pending && !f.depth, f.finish + ' s · drain before 60 s'],
      ].map(([ok, s]) => (
        <p key={String(s)} className={ok ? 'fg-good' : ''}>
          {ok ? '✓' : '×'} {s}
        </p>
      ))}
      <details>
        <summary>Completion by class</summary>
        {classes.map((x, i) => (
          <p key={x}>
            {x} · {num(f.done[i])}
          </p>
        ))}
      </details>
    </div>
  )
}
