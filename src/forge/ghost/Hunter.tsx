import { useState, useRef, useEffect } from 'react'
import type { Result } from './batch'
import {
  patches,
  names,
  groups,
  profiles,
  settings,
  costs,
  fmt,
  issues,
  maya,
  type Settings,
} from './model'
import type { Props } from './book'
export function Hunter({ b, change, load }: Props) {
  const [size, choose] = useState(10000),
    [busy, start] = useState(false),
    [paused, pause] = useState(false),
    [error, tell] = useState(''),
    [progress, show] = useState<Result | null>(null)
  const worker = useRef<Worker | null>(null)
  useEffect(() => () => worker.current?.terminate(), [])
  const big = b.step === 4,
    s = b.s,
    total = big ? 1e6 : size
  function update(x: Partial<Settings>) {
    change({ s: { ...s, ...x } })
  }
  function stop() {
    worker.current?.terminate()
    worker.current = null
    start(false)
    pause(false)
    show(null)
  }
  function run() {
    tell('')
    try {
      const w = new Worker(new URL('./hunter.worker.ts', import.meta.url), { type: 'module' })
      worker.current = w
      w.onerror = () => {
        stop()
        tell('Worker failed. Reload and retry.')
      }
      w.onmessage = (e: MessageEvent<Result>) => {
        if (worker.current !== w) return
        const x = e.data
        if (x.done === x.run.total) {
          stop()
          change({ last: x })
        } else show(x)
      }
      start(true)
      w.postMessage({ s, total, k: b.k, p: b.p })
    } catch {
      stop()
      tell('This browser could not start a local worker.')
    }
  }
  const result = busy ? progress : b.last
  const current =
    result && JSON.stringify(result.run) === JSON.stringify({ s, total, k: b.k, p: b.p })
  return (
    <section className="fg-panel fg-pad">
      <div className="fg-kicker">
        {big ? 'REGRESSION SUITE' : 'AUTOMATED DISCOVERY'} · {costs(b.p)} CREDITS
      </div>
      <h2>{big ? 'The Million-Execution Challenge' : 'Ghost Hunter'}</h2>
      <p>
        {big
          ? 'Run seven traffic groups against the current patch. Each execution has two main actions. A passing run needs zero final violations, p95 below 250 ms and cost at most 600 credits.'
          : 'Vary timings with a seed, a number that lets you repeat the same experiments. An invariant is a rule that must hold after all requests settle.'}
      </p>
      {big && (
        <details>
          <summary>Active repair and targets</summary>
          <p>
            {patches
              .filter(([key]) => b.p[key])
              .map(([, label]) => label)
              .join(' · ') || 'Original code'}
          </p>
          <p>
            Inspect the seven groups below after running. Maya’s default mobile benchmark has zero
            violations, 240 ms p95 and 480 credits. Compare using seed 847291 and Reset conditions.
          </p>
        </details>
      )}
      <fieldset disabled={busy}>
        <div className="gh-list">
          {!big && (
            <>
              <label>
                Experiment
                <select value={b.k} onChange={(e) => change({ k: +e.target.value })}>
                  {names.map((x, i) => (
                    <option key={x} value={i}>
                      {x}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Executions
                <select value={size} onChange={(e) => choose(+e.target.value)}>
                  {[100, 1000, 10000, 100000].map((n) => (
                    <option key={n} value={n}>
                      {fmt(n)}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          <label>
            Seed
            <input
              type="number"
              min="0"
              max="4294967295"
              value={s.seed}
              onChange={(e) =>
                update({ seed: Math.min(4294967295, Math.max(0, Math.trunc(+e.target.value))) })
              }
            />
          </label>
          <label>
            Network
            <select value={s.profile} onChange={(e) => update({ profile: +e.target.value })}>
              {profiles.map((x, i) => (
                <option value={i} key={x}>
                  {x}
                </option>
              ))}
            </select>
          </label>
          {s.profile === 5 && (
            <label>
              Custom jitter · {s.jitter} ms
              <input
                type="range"
                min="0"
                max="1000"
                value={s.jitter}
                onChange={(e) => update({ jitter: +e.target.value })}
              />
            </label>
          )}
          {!big && (
            <>
              <label>
                Actions · {s.actions}
                <input
                  type="range"
                  min="2"
                  max="12"
                  value={s.actions}
                  onChange={(e) => update({ actions: +e.target.value })}
                />
              </label>
              <label>
                Tabs · {s.users}
                <input
                  type="range"
                  min="1"
                  max="8"
                  value={s.users}
                  onChange={(e) => update({ users: +e.target.value })}
                />
              </label>
            </>
          )}
        </div>
        <details>
          <summary>Failure injection</summary>
          <div className="fg-row">
            {(
              [
                ['duplicate', 'Duplicate charge attempt'],
                ['loss', 'Lost reply + retry'],
                ['slow', 'Slow work'],
                ['interrupt', 'Worker stall'],
                ['refresh', 'Profile refresh'],
                ['stale', 'Delayed first reply'],
                ['expire', 'Expire session'],
                ['logging', 'Logging delay'],
              ] as const
            ).map(([key, x]) => (
              <button key={key} aria-pressed={s[key]} onClick={() => update({ [key]: !s[key] })}>
                {x}
              </button>
            ))}
          </div>
          <small>
            Retries use one payment identity and a delayed acknowledgement. A stall adds 450 ms to
            the first operation. Tabs share the same record and revision source.
          </small>
        </details>
        <div className="fg-row">
          <button className="fg-main" onClick={run}>
            {big ? 'Run one million' : 'Start investigation'}
          </button>
          <button onClick={() => change({ s: settings })}>Reset conditions</button>
          <button onClick={() => change({ p: maya })}>Use Maya’s patch</button>
        </div>
      </fieldset>
      {busy && (
        <div className="fg-row">
          <button
            onClick={() => {
              worker.current?.postMessage(paused ? 'resume' : 'pause')
              pause(!paused)
            }}
          >
            {paused ? 'Resume' : 'Pause batch'}
          </button>
          <button onClick={stop}>Cancel batch</button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {result && (
        <>
          <h2 aria-live="polite">
            {busy
              ? paused
                ? 'Paused'
                : 'Investigating…'
              : !current
                ? 'Previous run'
                : result.pass
                  ? 'Challenge passed'
                  : result.violations
                    ? 'Ghost captured'
                    : big
                      ? 'Performance target missed'
                      : 'No failures in sample'}
          </h2>
          <progress aria-label="Executions complete" value={result.done} max={result.run.total} />
          <div className="gh-stats">
            {[
              ['Executions', fmt(result.done)],
              ['Violations', fmt(result.violations)],
              ['p95', result.p95 + ' ms'],
              ['Credits', result.cost],
            ].map(([name, value]) => (
              <div key={name}>
                <small>{name}</small>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <small>
            {result.run.total === 1e6 ? 'Challenge' : names[result.run.k]} · seed{' '}
            {result.run.s.seed} · {profiles[result.run.s.profile]} ·{' '}
            {result.captures.length
              ? result.repeat + '/' + result.captures.length + ' saved failures reproduced.'
              : 'No failed samples to replay.'}{' '}
            p95 uses the slowest modeled round trip per run plus lock overhead. The suite samples
            schedules. It cannot prove universal correctness.
          </small>
          {result.counts.map(
            (n, i) =>
              !!n && (
                <div className="gh-meter" key={i}>
                  <small>
                    {result.run.total === 1e6 ? groups[i] : names[i]} · {fmt(result.failed[i])}{' '}
                    failed / {fmt(n)}
                  </small>
                  <div style={{ width: (100 * result.failed[i]) / n + '%' }} />
                </div>
              ),
          )}
          {!busy &&
            result.captures.map((x) => (
              <div className="gh-patch" key={x.index}>
                <button
                  onClick={() => {
                    load(x.tape)
                    change({ p: result.run.p, step: 1 })
                  }}
                >
                  Inspect #{x.index}
                </button>
                <small>{issues(x.signature).join(' / ')}</small>
              </div>
            ))}
        </>
      )}
    </section>
  )
}
