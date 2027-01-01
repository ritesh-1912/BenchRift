import { useMemo, useEffect, useRef, useState } from 'react'
import { cohorts, features, weights, detection, num, strategies, simulate, limits } from './model'
import { sql, verify, migrationSteps } from './migration'
import type { Props } from './state'
type Fields = Pick<Props, 'b' | 'set'>
function range({ b, set }: Fields, key: keyof typeof limits, title: string, step = 1) {
  const [min, max] = limits[key]
  return (
    <label key={key}>
      {title} · {b.p[key]}
      <input
        aria-label={title}
        type="range"
        min={min}
        max={max}
        step={step}
        value={b.p[key]}
        onChange={(e) => set({ [key]: +e.target.value })}
      />
    </label>
  )
}
export function Strategies(props: Props) {
  const { b, set } = props,
    p = b.p
  const comparison = useMemo(
    () => strategies.map((_, strategy) => simulate({ ...p, strategy, actions: [] })),
    [p],
  )
  return (
    <section className="fg-panel fg-pad">
      <div className="fg-kicker">02 / RELEASE STRATEGY</div>
      <h2>Choose how traffic moves</h2>
      <div className="rl-fields">
        {strategies.map((name, i) => (
          <button
            key={name}
            aria-pressed={i === p.strategy}
            onClick={() => set({ strategy: i, actions: [] })}
          >
            {name}
            <small>
              {
                [
                  'Stop the old fleet first. Expect downtime during startup.',
                  'Replace a batch at a time within the capacity limits.',
                  'Warm a second fleet and switch everyone together.',
                  'Admit a small group, check its health and expand.',
                ][i]
              }
            </small>
          </button>
        ))}
      </div>
      <p>
        Changing strategy clears timed commands. A release starts at 02:00 by default. The controls
        below recalculate this replay.
      </p>
      <div className="rl-fields">
        {range(props, 'n', 'Fleet size')}
        {range(props, 'startup', 'Startup seconds')}
        {range(props, 'batch', 'Rolling batch')}
        {range(props, 'surge', 'Maximum extra')}
        {range(props, 'unavailable', 'Maximum unavailable')}
      </div>
      <div className="fg-row">
        {(['ready', 'drain'] as const).map((k, i) => (
          <button key={k} aria-pressed={p[k]} onClick={() => set({ [k]: !p[k] })}>
            {i ? 'Drain connections' : 'Readiness gate'} · {p[k] ? 'On' : 'Off'}
          </button>
        ))}
      </div>
      <p>
        Readiness keeps traffic away until startup finishes. Draining lets active orders finish
        before removing an instance. With both rolling limits at zero, replacement cannot start.
      </p>
      <h2>Same traffic, four strategies</h2>
      <small>Baseline runs exclude timed commands and retain your release settings.</small>
      {strategies.map((name, strategy) => {
        const out = comparison[strategy]
        return (
          <div key={strategy} className="rl-box">
            <b>
              {name} · {num(out.failed)} failed
            </b>
            <small>
              {out.downtime} s downtime · {out.peak} peak instances · {num(out.exposed)} exposed ·{' '}
              {out.cost} credits
            </small>
          </div>
        )
      })}
    </section>
  )
}
export function Canary(props: Props) {
  const { b, r, set, act } = props,
    p = b.p,
    f = r.frames[b.time]
  const [frequency, rate] = useState(0.1),
    [rps, load] = useState(1000),
    [risk, estimate] = useState(10)
  const share =
    p.split === 100
      ? 1
      : ((p.split / 100) * weights.reduce((s, w, i) => s + (p.cohort[i] ? w : 0), 0)) / 100
  const predicted = Math.floor(share * rps * p.window),
    impact = Math.round((1e6 * share * risk) / 100)
  return (
    <section className="fg-panel fg-pad">
      <div className="fg-kicker">03 / PROGRESSIVE DELIVERY</div>
      <h2>Canary intelligence</h2>
      {p.strategy !== 3 && (
        <button onClick={() => set({ strategy: 3, actions: [] })}>Switch to canary</button>
      )}
      <p>
        Choose a percentage within each selected group. Full promotion includes everyone. A missing
        group blocks automatic promotion. A manual override can bypass checks.
      </p>
      <div className="rl-fields">
        {range(props, 'split', 'Starting exposure %')}
        {range(props, 'window', 'Observe seconds')}
        {range(props, 'min', 'Minimum samples', 100)}
        {range(props, 'error', 'Error ceiling %', 0.1)}
        {range(props, 'latency', 'Latency ceiling ms', 5)}
        {range(props, 'relative', 'Relative rise %', 5)}
        {range(props, 'cpu', 'CPU ceiling %')}
        {range(props, 'lag', 'Telemetry delay s')}
        {range(props, 'slo', 'Success target %', 0.01)}
      </div>
      {cohorts.map((x, i) => (
        <button
          className="rl-cohort"
          key={x}
          aria-pressed={p.cohort[i]}
          onClick={() => set({ cohort: p.cohort.map((v, j) => (i === j ? !v : v)) })}
        >
          <span>
            {p.cohort[i] ? '✓' : '○'} {x} · {weights[i]}%
          </span>
          <span>{num(f.seen[i])} seen</span>
        </button>
      ))}
      <label>
        Guard response
        <select value={p.guard} onChange={(e) => set({ guard: +e.target.value })}>
          {['Monitor only', 'Pause rollout', 'Automatic rollback', 'Disable affected flag'].map(
            (x, i) => (
              <option key={i} value={i}>
                {x}
              </option>
            ),
          )}
        </select>
      </label>
      <div className="fg-row">
        <button aria-pressed={p.auto} onClick={() => set({ auto: !p.auto })}>
          Auto promote · {p.auto ? 'On' : 'Off'}
        </button>
        <button aria-pressed={p.repair} onClick={() => set({ repair: !p.repair })}>
          Hotfix after rollback · {p.repair ? 'On' : 'Off'}
        </button>
        <button onClick={() => act('canary', p.split)}>Override now</button>
      </div>
      <p>
        Promotions need enough reported samples, all five groups and a healthy window. Guardrails
        compare candidate errors, peak CPU and worst latency to the limits. Business violations
        trigger a guard regardless of sample size.
      </p>
      <h2>Blast radius</h2>
      <div className="rl-fields">
        <label>
          Defect frequency · {frequency}%
          <input
            type="range"
            min={0.01}
            max={10}
            step={0.01}
            value={frequency}
            onChange={(e) => rate(+e.target.value)}
          />
        </label>
        <label>
          Requests/s · {rps}
          <input
            type="range"
            min={100}
            max={5000}
            step={100}
            value={rps}
            onChange={(e) => load(+e.target.value)}
          />
        </label>
        <label>
          Failure share · {risk}%
          <input
            type="range"
            min={0}
            max={100}
            value={risk}
            onChange={(e) => estimate(+e.target.value)}
          />
        </label>
      </div>
      <p>
        {num(predicted)} expected samples · {detection(frequency, predicted).toFixed(3)}% chance of
        spotting at least one independent defect. A missing cohort can still hide it.
      </p>
      <div className="rl-box">
        <b>{num(Math.round(1e6 * share))} exposed requests per million</b>
        <p>
          {num(impact)} expected failures · ₹{num(impact * 1500)} at risk · {num(r.budget - impact)}{' '}
          remaining budget.
        </p>
        <small>
          Illustrative ₹1,500 per affected checkout. Requests may include repeat visitors.
        </small>
      </div>
    </section>
  )
}
export function Recovery(props: Props) {
  const { b, change, set, act } = props,
    p = b.p
  const [busy, run] = useState(false),
    [error, tell] = useState(''),
    [retired, retire] = useState(false),
    [closed, close] = useState(false)
  const task = useRef<AbortController | null>(null)
  useEffect(() => () => task.current?.abort(), [])
  async function execute(stage: number) {
    const controller = new AbortController()
    task.current = controller
    run(true)
    tell('')
    try {
      const proof = await verify(stage, controller.signal)
      if (!controller.signal.aborted) change({ proof })
    } catch (e) {
      if (!controller.signal.aborted) tell(String(e))
    } finally {
      if (!controller.signal.aborted) run(false)
    }
  }
  const proof = b.proof
  return (
    <section className="fg-panel fg-pad">
      <div className="fg-kicker">04 / RECOVERY</div>
      <h2>Feature flags</h2>
      <p>
        Deploy the code first. Enable features selectively. Sliders set the starting policy. Kill
        switches add timed decisions to the replay.
      </p>
      <label>
        Target group
        <select value={p.target} onChange={(e) => set({ target: +e.target.value })}>
          <option value={-1}>All groups</option>
          {cohorts.map((x, i) => (
            <option key={i} value={i}>
              {x}
            </option>
          ))}
        </select>
      </label>
      {range(props, 'delay', 'Propagation seconds')}
      {features.map((x, i) => (
        <div key={x} className="rl-flag">
          <label>
            {x} · {p.flags[i]}%
            <input
              type="range"
              value={p.flags[i]}
              onChange={(e) =>
                set({ flags: p.flags.map((v, j) => (j === i ? +e.target.value : v)) })
              }
            />
          </label>
          <button onClick={() => act('disable', i)}>Disable {x}</button>
        </div>
      ))}
      <p>
        UI, recommendations and fraud checks affect latency. Payments and discounts determine
        exposure to their specific defects. A flag cannot restore a missing column.
      </p>
      <h2>The rollback that failed</h2>
      <p>
        In this disposable DuckDB database, the old reader expects full_name. The new one needs
        first_name and last_name. Each step rebuilds the selected snapshot from fixed sample rows.
      </p>
      <div className="fg-row">
        <button disabled={busy} onClick={() => execute(5)}>
          Try unsafe rollback
        </button>
        <button
          disabled={busy}
          onClick={() => {
            retire(false)
            close(false)
            execute(0)
          }}
        >
          Start safe migration
        </button>
      </div>
      {busy && <p role="status">Checking both readers locally…</p>}
      {error && <p role="alert">{error}</p>}
      {proof && (
        <div className="rl-box">
          <b>
            {migrationSteps[proof.stage]} · DuckDB {proof.engine}
          </b>
          <pre tabIndex={0}>{sql[proof.stage]}</pre>
          {[proof.old, proof.next].map((x, i) => (
            <p key={i} className={x.ok ? 'fg-good' : 'rl-alert'}>
              {i ? 'New' : 'Old'} reader · {x.ok ? 'Verified' : 'Incompatible'}
              <small>{x.log}</small>
            </p>
          ))}
          {proof.stage === 4 && (
            <>
              <p>{proof.drift} mismatches. Keep both formats until every old reader has retired.</p>
              <div className="fg-row">
                <button aria-pressed={retired} onClick={() => retire(!retired)}>
                  Retire v1 readers
                </button>
                <button aria-pressed={closed} onClick={() => close(!closed)}>
                  Close rollback window
                </button>
              </div>
            </>
          )}
          {proof.stage < 5 && (
            <button
              className="fg-main"
              disabled={busy || (proof.stage === 4 && (!retired || !closed))}
              onClick={() => execute(proof.stage + 1)}
            >
              {migrationSteps[proof.stage + 1]}
            </button>
          )}
          <button
            disabled={busy || (!proof.next.ok && proof.stage !== 0)}
            onClick={() => set({ schema: proof.stage === 0 ? 0 : proof.stage === 5 ? 2 : 1 })}
          >
            Use snapshot in replay
          </button>
        </div>
      )}
      <p>
        Replay schema · {['Original', 'Expanded and synchronized', 'Contracted'][p.schema]}. Restore
        compatibility before redirecting traffic to legacy readers.
      </p>
      <div className="fg-row">
        <button onClick={() => act('expand')}>Restore compatibility</button>
        <button onClick={() => act('contract')}>Drop legacy column</button>
        <button onClick={() => act('rollback')}>Retry rollback</button>
      </div>
    </section>
  )
}
