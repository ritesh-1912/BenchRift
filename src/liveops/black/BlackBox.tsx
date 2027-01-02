import { useEffect, useMemo, useState } from 'react'
import { ScanLine, Pause, Play, Check } from 'lucide-react'
import {
  assess,
  clock,
  fresh,
  limits,
  missions,
  modes,
  simulate,
  stop,
  valid,
  type Plan,
} from './model.ts'
import { Alerts, Ledger, Pipeline, PolicyLab, Signal, type Ctx } from './Labs'
import { Lens, Recovery, Review } from './Room'
import '../live.css'
import './black.css'
const key = 'benchrift.blackbox.1'
function read() {
  try {
    const s = JSON.parse(localStorage.getItem(key) || 'null')
    if (
      valid(s.p) &&
      Number.isInteger(s.t) &&
      s.t >= 21 &&
      s.t <= stop &&
      s.saves.length <= 4 &&
      s.saves.every(valid)
    )
      return { p: s.p as Plan, t: s.t as number, saves: s.saves as Plan[] }
  } catch {}
  return { p: fresh(), t: 60, saves: [] as Plan[] }
}
const titles = [...missions, 'Telemetry', 'Recovery', 'Review']
export default function BlackBox() {
  const [init] = useState(read)
  const [p, plan] = useState(init.p),
    [t, time] = useState(init.t),
    [saves, store] = useState(init.saves),
    [tab, view] = useState(0),
    [running, play] = useState(false),
    [speed, rate] = useState(1),
    [note, tell] = useState(''),
    [seed, change] = useState(String(p.seed)),
    [mode, choose] = useState(p.mode),
    [hint, ask] = useState(false)
  const frames = useMemo(() => simulate(p), [p]),
    original = useMemo(() => simulate({ mode: p.mode, seed: p.seed, events: [] }), [p.mode, p.seed])
  const f = frames[t],
    a = assess(p, t, frames)
  const go = (x: number) => {
    view(x)
    tell('')
    play(false)
  }
  function seek(t: number) {
    time(t)
    play(false)
    tell('')
  }
  const c: Ctx = {
    p,
    f,
    frames,
    original,
    a,
    go,
    pause: () => play(false),
    add(e) {
      const past = p.events.filter((x) => x.t <= t)
      if (past.length >= 200) {
        tell('Timeline full. Rewind to continue.')
        return
      }
      plan({ ...p, events: [...past, { ...e, t }] })
      play(false)
      tell(clock(t) + ' · ' + e.name)
    },
  }
  useEffect(() => {
    if (!running) return
    if (t >= stop) {
      play(false)
      return
    }
    const id = setTimeout(() => time(t + 1), 1000 / speed)
    return () => clearTimeout(id)
  }, [t, speed, running])
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify({ p, t, saves }))
    } catch {
      tell('Local saving unavailable. Export evidence in Review.')
    }
  }, [p, t, saves])
  function save() {
    store([p, ...saves].slice(0, 4))
    tell('Timeline saved as branch 1')
  }
  function restore(b: Plan) {
    plan(b)
    seek(stop)
    go(8)
  }
  function start() {
    const n = Number(seed)
    if (!Number.isInteger(n) || n < 1 || n > 999999) {
      tell('Choose a seed from 1 to 999999.')
      return
    }
    const reset = n !== p.seed || mode !== p.mode
    if (
      (p.events.length || saves.length) &&
      !confirm(
        reset
          ? 'Replace timeline and clear comparisons?'
          : 'Restart this timeline? Saved branches stay available.',
      )
    )
      return
    if (reset) store([])
    plan({ mode, seed: n, events: [] })
    seek(60)
    go(0)
    ask(false)
  }
  const next = a.proof.findIndex((x) => !x)
  const tip = !a.proof[4]
    ? 'Check the payment ledger independently. Run an audit before repairing.'
    : !f.fixed
      ? 'Compare the active deadline with database response time in Recovery.'
      : f.limited
        ? 'Resume capture in Recovery.'
        : !a.verified
          ? 'Reconcile once and run a second audit.'
          : !f.c.metrics || f.c.filter || !f.c.probe || f.c.errors < 100 || a.price > limits[p.mode]
            ? 'Preview a balanced policy in Telemetry and apply it.'
            : next >= 0
              ? 'Open ' + missions[next] + ' and verify the original evidence.'
              : a.diagnosis !== 0
                ? 'Connect the two failures in Recovery.'
                : a.done
                  ? 'Compare the cost of an earlier intervention in Review.'
                  : 'Wait for a passing probe, then advance 20 seconds. Check the streak in Review.'
  return (
    <main className="lo bb">
      <div className="lo-row lo-top">
        <div>
          <small className="lo-tag">
            <ScanLine />
            LIVEOPS　/　02　·　NEXA
          </small>
          <h1>The Black Box</h1>
        </div>
        <div className="lo-row">
          <a className="lo-primary" href="#liveops">
            ← The Silent Outage
          </a>
          <button onClick={save}>Save branch</button>
          <button onClick={() => go(8)}>Review</button>
        </div>
      </div>
      <div className="lo-card bb-call">
        <b>{a.done ? '✓ Incident resolved' : 'Nina · Customer support'}</b>
        <span>
          {a.done
            ? 'All payments accounted for. Monitoring checks passed.'
            : '“Customers have receipts but no orders. The dashboard says everything is fine.”'}
        </span>
        <small>
          {modes[p.mode]} · Seed {p.seed}
        </small>
      </div>
      <div className="lo-row lo-clock">
        <button
          aria-label={running ? 'Pause' : 'Play'}
          disabled={t === stop}
          onClick={() => play(!running)}
        >
          {running ? <Pause /> : <Play />}
        </button>
        <b>{clock(t)}</b>
        <select aria-label="Speed" value={speed} onChange={(e) => rate(+e.target.value)}>
          {[1, 2, 5, 10].map((x) => (
            <option key={x} value={x}>
              {x}×
            </option>
          ))}
        </select>
        <input
          aria-label="Replay second"
          type="range"
          min={21}
          max={stop}
          value={t}
          onChange={(e) => seek(+e.target.value)}
        />
        <button onClick={() => seek(21)}>First failure +1 s</button>
        <button onClick={() => seek(Math.min(stop, t + 20))}>+20 s</button>
        <button onClick={() => seek(stop)}>End</button>
      </div>
      <div className="bb-shell">
        <div className="bb-board lo-card">
          <div className="bb-between">
            <h2>Evidence</h2>
            <small>{a.count} / 6</small>
          </div>
          {titles.map((x, i) => (
            <button key={x} aria-pressed={tab === i} onClick={() => go(i)}>
              {a.proof[i] ? <Check /> : <small>{String(i + 1).padStart(2, '0')}</small>}
              {x}
            </button>
          ))}
          <div className="bb-budget">
            <small>MONITORING BUDGET</small>
            <h2>
              {a.price} / {limits[p.mode]} credits
            </h2>
            <meter
              value={Math.min(a.price, limits[p.mode])}
              max={limits[p.mode]}
              aria-label="Monitoring spend"
            />
            {a.price > limits[p.mode] && <p>Over budget</p>}
          </div>
          <div>
            <button onClick={() => ask(!hint)}>Ask Maya</button>
            {(p.mode === 0 || hint) && <p>{tip}</p>}
          </div>
        </div>
        <div className="lo-center">
          <Lens c={c} />
          <div className="lo-card">
            <div className="bb-between">
              <h2>Signal pipeline</h2>
              <small>
                {f.series.toLocaleString('en-US')} series ·{' '}
                {f.probe < 0 ? 'No probe' : f.probe ? 'Probe failed' : 'Probe passed'}
              </small>
            </div>
            <Pipeline c={c} />
          </div>
          <section className="lo-card bb-work" key={tab}>
            {note && <p role="status">{note}</p>}
            {tab < 4 ? (
              <Signal c={c} i={tab} />
            ) : tab === 4 ? (
              <Ledger c={c} />
            ) : tab === 5 ? (
              <Alerts c={c} />
            ) : tab === 6 ? (
              <PolicyLab key={p.events.filter((e) => e.t <= t && e.policy).length} c={c} />
            ) : tab === 7 ? (
              <Recovery c={c} />
            ) : (
              <Review c={c} saves={saves} save={save} restore={restore} />
            )}
          </section>
          <details className="lo-card">
            <summary>Incident settings · {modes[p.mode]}</summary>
            <p>
              Start paused at 09:17. Independent varies the deadline. Nightmare adds collector
              bursts and a tighter budget. The seed repeats a traffic pattern. Rewinding and acting
              replaces later decisions.
            </p>
            <div className="lo-row">
              <select
                aria-label="Difficulty"
                value={mode}
                onChange={(e) => choose(+e.target.value)}
              >
                {modes.map((m, i) => (
                  <option key={m} value={i}>
                    {m}
                  </option>
                ))}
              </select>
              <label>
                Seed{' '}
                <input
                  type="number"
                  min="1"
                  max="999999"
                  value={seed}
                  onChange={(e) => change(e.target.value)}
                />
              </label>
              <button onClick={start}>New incident</button>
            </div>
          </details>
        </div>
      </div>
    </main>
  )
}
