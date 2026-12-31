import { useState, useMemo, useEffect } from 'react'
import { chapters, milestones } from '../model'
import type { Tools } from './Command'
import { type Design, defaults, last, plan, standard, validScenario } from './state'
import { simulate, rank, battles, n, reference } from './engine'
export function History({ a, go }: Tools) {
  const [i, select] = useState(0)
  const current = last(a.live),
    o = a.origin
  const past =
    i === 7
      ? current
      : {
          ...defaults,
          servers: o.fleets[i],
          shards: [1, 1, 2, 4, 4, 4, 8][i],
          cache: Math.min(90, i * 15),
          queue: i >= 4,
          breaker: i >= 4,
          keys: i >= 4,
          quota: i >= 5,
          fence: i >= 6,
          guard: i >= 4,
        }
  const before = useMemo(() => simulate(o, plan(past)), [o, i, current]),
    after = useMemo(() => simulate(o, a.live), [o, a.live])
  return (
    <>
      <div className="nc-history">
        {chapters.map((x, j) => (
          <button key={x} aria-pressed={i === j} onClick={() => select(j)}>
            <small>
              0{j + 1} · {j === 7 && a.history.length < 5 ? 'Goal ' : ''}
              {milestones[j]}
            </small>
            {x}
          </button>
        ))}
      </div>
      <div className="nc-box">
        <div className="ga-tag">
          {i === 7 ? 'Current design' : o.sources[i] ? 'Saved chapter' : 'Reference chapter'}
        </div>
        <h3>{chapters[i]}</h3>
        <p>
          {i === 7 ? 'Scale Nexa across six regions while protecting the last ticket.' : o.desk[i]}
        </p>
        <small>
          {i === 6 ? 'Regional API pools' : 'Base servers'} · {past.servers}
        </small>
        <input
          aria-label="Chapter"
          type="range"
          min={0}
          max={7}
          value={i}
          onChange={(e) => select(+e.target.value)}
        />
      </div>
      <h3>Replay against CENTURION</h3>
      <small>
        Historical replays use saved fleet sizes when available and an illustrative service mix for
        that era. The current design uses your complete timeline. Both face the same 10M/s launch.
      </small>
      {[before, after].map((r, j) => (
        <div className="nc-box" key={j}>
          <b>
            {j ? 'Current release' : chapters[i]} · {r.success.toFixed(3)}%
          </b>
          <progress max={100} value={r.success} />
          <small>
            {n(r.failed)} failed · {n(r.waiting)} pending · {n(r.p95)} ms
          </small>
        </div>
      ))}
      <button className="ga-primary" onClick={() => go(0)}>
        Explore Nexa Command
      </button>
    </>
  )
}
export function Battle({ a, p, s, patch, replace, jump, go }: Tools) {
  const [mode, set] = useState(0),
    [maya, choose] = useState<Design>(),
    [busy, wait] = useState(false),
    [error, say] = useState('')
  const scenario = useMemo(
    () =>
      mode === 5
        ? {
            ...(a.mode ? s : standard),
            seed: ((s.seed * 37) % 99999) + 1,
            peak: 8000 + (s.seed % 5) * 500,
          }
        : a.mode
          ? s
          : standard,
    [mode, s, a.mode],
  )
  const r = useMemo(() => simulate(a.origin, p, scenario), [p, scenario, a.origin])
  useEffect(() => {
    choose(undefined)
    wait(false)
    say('')
  }, [scenario, mode])
  useEffect(() => {
    if (!busy) return
    const worker = new Worker(new URL('./battle.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e) => {
      choose(e.data)
      wait(false)
    }
    worker.onerror = () => {
      say('Search stopped. Try again.')
      wait(false)
    }
    worker.postMessage({ origin: a.origin, scenario, mode })
    return () => worker.terminate()
  }, [busy, mode, scenario, a.origin])
  const manual = rank(r, scenario, mode),
    opponent = useMemo(
      () => maya && simulate(a.origin, plan(maya), scenario),
      [a.origin, maya, scenario],
    )
  const compared = useMemo(
    () => a.pins.map((q) => simulate(a.origin, q, scenario)),
    [a.pins, a.origin, scenario],
  )
  const reveal = mode !== 5 || !!maya
  const won = opponent && manual >= 0 && manual > rank(opponent, scenario, mode)
  return (
    <>
      <p>
        Compare your full design against up to three pinned timelines under the same finale. A
        campaign objective uses the current release. Battles always run all twenty minutes.
      </p>
      {mode !== 5 && (
        <div className="ga-row">
          <button
            disabled={a.pins.length > 0}
            onClick={() =>
              patch({
                pins: [
                  plan({ ...reference, servers: 500, burst: 2000, shards: 36 }),
                  plan({ ...reference, servers: 245, burst: 800, shards: 16, replicas: 2 }),
                  plan(reference),
                ],
              })
            }
          >
            Pin performance, economy and balanced
          </button>
          {!!a.pins.length && <button onClick={() => patch({ pins: [] })}>Clear pins</button>}
        </div>
      )}
      {!reveal && (
        <small>
          The workload and scores are hidden until Maya finishes. Commit to your design before
          running the blind challenge.
        </small>
      )}
      {reveal &&
        [p, ...a.pins].map((q, j) => {
          const x = j === 0 ? r : compared[j - 1]
          return (
            <div key={j} className="nc-box">
              <b>
                {j ? 'Pin ' + j : 'Your design'} · {x.success.toFixed(3)}%
              </b>
              <small>
                {last(q).servers} base · {last(q).shards} shards · {last(q).replicas} copies ·{' '}
              </small>
              <small>
                {x.p95} ms · {n(x.cost)} credits · {n(x.failed)} failed · {n(x.maxPending)} peak
                waiting
              </small>
              {!!j && (
                <div className="ga-row">
                  <button
                    disabled={!a.mode && a.history.length === 5}
                    onClick={() => {
                      replace(q)
                      jump(0)
                    }}
                  >
                    Restore {j}
                  </button>
                  <button onClick={() => patch({ pins: a.pins.filter((_, i) => i !== j - 1) })}>
                    Remove {j}
                  </button>
                </div>
              )}
            </div>
          )
        })}
      <label>
        Battle format
        <select aria-label="Battle format" value={mode} onChange={(e) => set(+e.target.value)}>
          {battles.map((x, i) => (
            <option value={i} key={x}>
              {x}
            </option>
          ))}
        </select>
      </label>
      <p>
        Maya tests 36 designs on a background worker. She varies the base fleet, burst ceiling,
        shards and cache rate. Higher scores win. Integrity, staffing, reliability and budget gates
        apply to both sides.
      </p>
      <button
        className="ga-primary"
        disabled={busy}
        onClick={() => {
          say('')
          wait(true)
        }}
      >
        {busy ? 'Testing designs…' : 'Challenge Maya'}
      </button>
      <div role="status">{error}</div>
      {maya && opponent && (
        <div className="nc-box">
          <b>
            {won
              ? 'You win'
              : manual < 0
                ? 'Your design missed a gate'
                : manual === rank(opponent, scenario, mode)
                  ? 'Draw'
                  : 'Maya wins'}
          </b>
          <p>
            {n(scenario.peak * 1000)}/s · CX-{scenario.seed} · You {n(manual)} / Maya{' '}
            {n(rank(opponent, scenario, mode))}
          </p>
          <p>
            {maya.servers} base + {maya.burst} burst · {maya.shards} shards · {maya.cache}% hits ·{' '}
            {opponent.p95} ms · {n(opponent.cost)} credits
          </p>
          {won && mode === 0 && !a.mode && a.history.length === 5 && !a.won && (
            <button onClick={() => patch({ won: true })}>Claim Architecture Champion</button>
          )}
          <button onClick={() => go(5)}>Investigate your replay</button>
        </div>
      )}
    </>
  )
}
export function Infinite({ a, patch, go, jump, r }: Tools) {
  const [code, type] = useState(''),
    [note, say] = useState('')
  if (!a.mode)
    return (
      <p>Complete the architecture defense and select Open Infinite to run custom challenges.</p>
    )
  const s = a.scenario
  function load() {
    try {
      const [tag, ...v] = code.trim().split('.')
      if (
        tag !== 'CX8' ||
        v.length !== 9 ||
        !v.every((x) => /^\d+$/.test(x)) ||
        !['0', '1'].includes(v[8])
      )
        throw Error()
      const [customers, peak, regions, budget, severity, seed, partners, staff, policy] =
        v.map(Number)
      const next = {
        customers,
        peak,
        regions,
        budget,
        severity,
        seed,
        partners,
        staff,
        policy: !!policy,
      }
      if (!validScenario(next)) throw Error()
      patch({ scenario: next })
      jump(0)
      say('Challenge loaded')
    } catch {
      say('Invalid scenario code')
    }
  }
  return (
    <>
      <p>
        Change the workload here and tune your separate sandbox architecture in any of the
        engineering panels. The Chief Architect report stays frozen.
      </p>
      {(
        [
          ['customers', 'Customers (millions)', 50, 1000, 50],
          ['peak', 'Peak (k/s)', 500, 30000, 500],
          ['regions', 'Active regions', 1, 6, 1],
          ['budget', 'Monthly budget', 500000, 5000000, 50000],
          ['severity', 'Failure intensity', 0, 4, 1],
          ['partners', 'Partners', 0, 8, 1],
          ['staff', 'Available engineers', 60, 200, 1],
          ['seed', 'Traffic seed', 1, 99999, 1],
        ] as const
      ).map(([k, label, min, max, step]) => (
        <label key={k}>
          {label} · {n(s[k])}
          <input
            aria-label={label}
            type="range"
            min={min}
            max={max}
            step={step}
            value={s[k]}
            onChange={(e) => patch({ scenario: { ...s, [k]: +e.target.value } })}
          />
        </label>
      ))}
      <button
        aria-pressed={s.policy}
        onClick={() => patch({ scenario: { ...s, policy: !s.policy } })}
      >
        Regional data checks
      </button>
      <b>
        {rank(r, s, 0) < 0 ? 'Challenge in progress' : 'Challenge passed'} · {n(r.cost)} /{' '}
        {n(s.budget)} credits
      </b>
      <label>
        Workload code
        <textarea value={code} onChange={(e) => type(e.target.value)} />
      </label>
      <div className="ga-row">
        <button
          onClick={() =>
            type(
              'CX8.' +
                [
                  s.customers,
                  s.peak,
                  s.regions,
                  s.budget,
                  s.severity,
                  s.seed,
                  s.partners,
                  s.staff,
                  Number(s.policy),
                ].join('.'),
            )
          }
        >
          Generate code
        </button>
        <button onClick={load}>Load challenge</button>
        <button
          onClick={() => {
            patch({ scenario: standard, lab: a.live })
            jump(0)
          }}
        >
          Reset lab
        </button>
      </div>
      <small>{note || 'The code carries the workload. Designs stay local.'}</small>
      <button onClick={() => go(5)}>Run in War Room</button>
    </>
  )
}
