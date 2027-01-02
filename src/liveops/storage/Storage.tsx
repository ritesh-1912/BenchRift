import { useState, useMemo, useEffect } from 'react'
import { HardDrive, Pause, Play, Clock3 } from 'lucide-react'
import {
  budgets,
  clock,
  end,
  fresh,
  gb,
  modes,
  parse,
  review,
  settings,
  simulate,
  sum,
  type Plan,
} from './model.ts'
import { Atlas, Sources, Planner, Archive, type Ctx } from './Panels'
import { Console, Curve, Future, Report, Team } from './Recovery'
import { inspect } from './sql'
import '../live.css'
import './storage.css'
const key = 'benchrift.storage.1'
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(key) || 'null'),
      p = parse(JSON.stringify(s.p))
    if (p && Number.isInteger(s.t) && s.t >= 0 && s.t <= end && Array.isArray(s.branches))
      return {
        p,
        t: s.t as number,
        branches: s.branches
          .map((x: unknown) => parse(JSON.stringify(x)))
          .filter(Boolean)
          .slice(0, 4) as Plan[],
        rewound: !!s.rewound,
      }
  } catch {}
  return { p: fresh(), t: 0, branches: [] as Plan[], rewound: false }
}
const tabs = ['Atlas', 'Logs & WAL', 'Planner', 'Archive', 'Emergency', 'Time Machine', 'Review']
export default function Storage() {
  const [init] = useState(load),
    [p, plan] = useState(init.p),
    [t, time] = useState(init.t),
    [branches, store] = useState(init.branches),
    [rewound, rewind] = useState(init.rewound),
    [tab, view] = useState(0),
    [running, play] = useState(false),
    [speed, rate] = useState(10),
    [notice, tell] = useState(''),
    [config, configure] = useState(settings),
    [mode, select] = useState(p.mode),
    [seed, change] = useState(String(p.seed)),
    [busy, work] = useState(false)
  const { frames, messages } = useMemo(() => simulate(p), [p])
  const f = frames[t],
    r = review(p, f),
    growth = sum(f.growth),
    seconds = growth ? Math.ceil((f.free * 60) / growth) : Infinity
  const go = (n: number) => {
    view(n)
    play(false)
    tell('')
  }
  function seek(n: number) {
    play(false)
    if (n < t || n === 0) rewind(true)
    time(n)
    tell('')
  }
  function restore(b: Plan, at = end) {
    plan(b)
    time(at)
    select(b.mode)
    change(String(b.seed))
    rewind(false)
    go(at === end ? 6 : 0)
  }
  const c: Ctx = {
    p,
    f,
    frames,
    go,
    seek,
    pause: () => play(false),
    add(op, arg = 0, at = t) {
      play(false)
      const past = p.events.filter((e) => !rewound || (t > 0 && e.at <= t))
      if (past.length >= 120) {
        tell('Timeline full. Rewind or start a new shift.')
        return
      }
      plan({ ...p, events: [...past, { op, at, arg }].sort((a, b) => a.at - b.at) })
      rewind(false)
      tell(at > t ? 'Scheduled for ' + clock(at) : '')
    },
    move(index, at) {
      play(false)
      plan({
        ...p,
        events: p.events
          .flatMap((e, i) => (i !== index ? [e] : at < 0 ? [] : [{ ...e, at }]))
          .sort((a, b) => a.at - b.at),
      })
    },
  }
  useEffect(() => {
    if (!running) return
    if (t === end || (f.firstFull === t && p.mode === 0)) {
      play(false)
      return
    }
    const id = setTimeout(() => time(t + 1), 10000 / speed)
    return () => clearTimeout(id)
  }, [running, t, speed, p.mode, f.firstFull])
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify({ p, t, branches, rewound }))
    } catch {
      tell('Local save unavailable. Export a replay from Review.')
    }
  }, [p, t, branches, rewound])
  function replace(b: Plan, at: number) {
    const reset = b.mode !== p.mode || b.seed !== p.seed
    if (
      (p.events.length || branches.length) &&
      !confirm(
        reset
          ? 'Change scenario and clear saved comparisons?'
          : 'Replace active timeline? Saved branches will remain.',
      )
    )
      return
    if (reset) store([])
    configure(settings())
    restore(b, at)
  }
  async function importPlan(file: File) {
    work(true)
    play(false)
    try {
      const b = file.size < 32000 ? parse(await file.text()) : null
      if (!b) throw Error()
      const s = simulate(b).frames[end]
      if (s.verified && !(await inspect(s.archive, false, new AbortController().signal)).ok)
        throw Error()
      replace(b, end)
    } catch {
      tell('Unable to verify this replay. Your current branch is unchanged.')
    } finally {
      work(false)
    }
  }
  const panels = [
    <Atlas c={c} />,
    <Sources c={c} />,
    <Planner c={c} />,
    <Archive c={c} />,
    <Console c={c} />,
    <Future c={c} x={config} set={configure} />,
    <Report c={c} branches={branches} restore={restore} x={config} />,
  ]
  const msg = messages[f.notes - 1]
  return (
    <main className="lo ds">
      <div className="lo-row lo-top">
        <div>
          <small className="lo-tag">
            <HardDrive /> LIVEOPS　/　03　·　NEXA
          </small>
          <h1>The Database Is Full</h1>
        </div>
        <div className="lo-row">
          <a href="#liveops" className="lo-primary">
            ← LiveOps
          </a>
          <button
            onClick={() => {
              store([p, ...branches].slice(0, 4))
              tell('Saved as branch 1')
            }}
          >
            Save branch
          </button>
          <button onClick={() => go(6)}>Review shift</button>
        </div>
      </div>
      <div
        className={'lo-card ds-banner ' + (f.free / f.cap < 0.1 || !f.writable ? 'critical' : '')}
      >
        <div>
          <b>
            {f.damage
              ? 'Recovery chain broken'
              : r.done
                ? 'Recovery verified'
                : !f.writable
                  ? 'Writes blocked'
                  : f.free / f.cap < 0.1
                    ? 'Storage critical'
                    : 'Writes available'}
          </b>
          <small>
            nexa-orders-primary · {modes[p.mode]} · {f.cost} / {budgets[p.mode]} credits
          </small>
        </div>
        <div>
          <small>Free disk</small>
          <strong>{gb(f.free)}</strong>
        </div>
        <div>
          <small>Net growth</small>
          <strong>{growth.toFixed(1)} GB/min</strong>
        </div>
        <div>
          <small>Full at current rate</small>
          <strong>
            {!f.free
              ? 'Full'
              : seconds === Infinity
                ? 'Steady'
                : Math.floor(seconds / 60) + 'm ' + (seconds % 60) + 's'}
          </strong>
        </div>
      </div>
      <div className="lo-row lo-clock">
        <button
          aria-label={running ? 'Pause' : 'Play'}
          disabled={t === end}
          onClick={() => {
            if (f.firstFull === t && !running) time(t + 1)
            play(!running)
          }}
        >
          {running ? <Pause /> : <Play />}
        </button>
        <b>{clock(t)}</b>
        <select aria-label="Speed" value={speed} onChange={(e) => rate(+e.target.value)}>
          {[1, 5, 10, 30, 60].map((n) => (
            <option key={n} value={n}>
              {n}×
            </option>
          ))}
        </select>
        <input
          type="range"
          aria-label="Shift tick"
          min={0}
          max={end}
          value={t}
          onChange={(e) => seek(+e.target.value)}
        />
        <button onClick={() => seek(0)}>Rewind</button>
        <button onClick={() => seek(Math.min(end, t + 6))}>+1 min</button>
        <button onClick={() => seek(Math.min(end, t + 30))}>+5 min</button>
        <button onClick={() => seek(end)}>End shift</button>
      </div>
      <div className="ds-tabs">
        {tabs.map((x, i) => (
          <button key={x} aria-pressed={tab === i} onClick={() => go(i)}>
            {x}
          </button>
        ))}
      </div>
      <div role="status" className="ds-message">
        {notice ||
          (rewound
            ? 'Rewound · acting at the start clears the active plan. Later edits replace future decisions.'
            : msg
              ? clock(msg.t) + ' · ' + msg.text
              : 'Festival sale starts at 21:00. Find the fastest growth and keep every paid order safe.')}
      </div>
      <div className="ds-grid">
        <section key={tab} className="lo-card">
          {panels[tab]}
        </section>
        <aside>
          <section className="lo-card">
            <div className="ds-between">
              <h2>
                <Clock3 /> Disk forecast
              </h2>
              <small>{(100 - (100 * f.free) / f.cap).toFixed(2)}%</small>
            </div>
            <Curve data={frames.map((x) => 100 - (100 * x.free) / x.cap)} />
            <div className="ds-between">
              <small>20:49</small>
              <small>21:30 · {gb(frames[end].free)} free</small>
            </div>
            <p>
              Forecast includes scheduled work and sale traffic. The countdown holds the present
              rate constant.
            </p>
            <div className="ds-list">
              {[
                ['Capacity', gb(f.cap)],
                ['Reusable', gb(f.reusable)],
                ['Scratch', gb(f.scratch)],
                ['Disk demand', f.io + '%'],
                ['Write latency', f.writable ? f.latency + ' ms' : 'Blocked'],
                ['Queued', f.queue],
                ['Receipt gaps', f.gaps],
              ].map(([k, v]) => (
                <div key={k}>
                  <span>{k}</span>
                  <b>{v}</b>
                </div>
              ))}
            </div>
            {f.tasks.map((j) => (
              <div className="ds-between" key={j.op}>
                <small>
                  {
                    [
                      'Rotation',
                      'Report',
                      'Replication',
                      'Vacuum',
                      'Rewrite',
                      'Index',
                      'Archive',
                      'Extension',
                      'Expansion',
                      'Expansion',
                    ][j.op]
                  }
                </small>
                <small>{Math.ceil(j.left * 10)} s work left</small>
              </div>
            ))}
          </section>
          <section className="lo-card">
            <Team f={f} mode={p.mode} />
          </section>
        </aside>
      </div>
      <details className="lo-card">
        <summary>Decision log · {f.notes} events</summary>
        {messages
          .slice(0, f.notes)
          .reverse()
          .map((m, i) => (
            <p key={i}>
              <button onClick={() => seek(m.t)}>{clock(m.t)}</button> {m.text}
            </p>
          ))}
      </details>
      <details className="lo-card">
        <summary>Shift settings and replay import</summary>
        <p>
          Independent and Nightmare start with less room and slower expansion. Nightmare also
          injects an archive error. A seed repeats the same order demand. All infrastructure and
          commands are simulated.
        </p>
        <div className="lo-row">
          <select aria-label="Difficulty" value={mode} onChange={(e) => select(+e.target.value)}>
            {modes.map((m, i) => (
              <option key={m} value={i}>
                {m}
              </option>
            ))}
          </select>
          <label>
            Seed <input type="number" value={seed} onChange={(e) => change(e.target.value)} />
          </label>
          <button
            disabled={busy || !Number.isInteger(+seed) || +seed < 1 || +seed > 999999}
            onClick={() => replace({ mode, seed: +seed, events: [] }, 0)}
          >
            New shift
          </button>
          <label>
            Import replay
            <input
              disabled={busy}
              type="file"
              accept=".json"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void importPlan(file)
                e.target.value = ''
              }}
            />
          </label>
        </div>
      </details>
    </main>
  )
}
