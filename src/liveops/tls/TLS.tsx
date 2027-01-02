import { useState, useMemo, useEffect } from 'react'
import { ShieldCheck } from 'lucide-react'
import { initial, parse, simulate, modes, regions, type Run, type Op } from './model'
import { Journey, Vault, DNS } from './Journey'
import { Renewal, Future, Console, Report } from './Tools'
import '../live.css'
import './tls.css'
const key = 'benchrift.tls.1'
function read(k: string) {
  try {
    return parse(localStorage.getItem(k) || '')
  } catch {
    return null
  }
}
const tabs = ['Journey', 'Vault', 'DNS', 'Renewal', 'Time Machine', 'Console', 'Review']
const tasks = [
  'Find the break',
  'Inspect validity',
  'Compare DNS',
  'Explain expiry',
  'Prove ownership',
  'Verify recovery',
  'Test a year',
  'Update the team',
]
const hints = [
  'Click Validation on a failed fresh connection.',
  'Inspect the certificate served by a failing edge.',
  'Compare public records with the worker target.',
  'Confirm the renewal failure in the workshop.',
  'Switch to the current zone, publish, advance time and issue.',
  'Stage and activate each expired edge. Probe all regions, then wait 30 seconds.',
  'Run a fault with daily checks, one edge per batch and all safeguards on.',
  'Enable monitoring, paging and verification. Post the incident update.',
]
export default function TLS() {
  const [run, set] = useState<Run>(() => read(key) || initial),
    [branch, save] = useState(() => read(key + '.saved')),
    [tab, go] = useState(0),
    [edge, select] = useState(0),
    [shift, newShift] = useState(0),
    [playing, play] = useState(false),
    [notice, say] = useState('')
  const s = useMemo(() => simulate(run), [run]),
    other = useMemo(() => branch && simulate(branch), [branch])
  const t = run.t,
    next = s.goals.indexOf(false)
  useEffect(() => {
    if (!playing) return
    const id = setInterval(() => set((r) => ({ ...r, t: Math.min(900, r.t + 1) })), 1000)
    return () => clearInterval(id)
  }, [playing])
  useEffect(() => {
    if (t === 900) play(false)
    try {
      localStorage.setItem(key, JSON.stringify(run))
    } catch {
      say('Storage unavailable. Export a replay to keep progress.')
    }
  }, [run, t])
  function jump(n: number) {
    play(false)
    set({ ...run, t: Math.min(900, n) })
  }
  function act(op: Op, v = 0) {
    const events = run.events.filter((e) => e.t <= t)
    if (events.length >= 500) return say('500 actions reached. Export and reset.')
    say('')
    set({ ...run, events: [...events, { t, op, v }] })
  }
  function restore(raw: string) {
    try {
      const r = parse(raw)
      set(r)
      play(false)
      say('Replay loaded')
    } catch {
      say('Invalid replay. Current shift preserved.')
    }
  }
  const ctx = { s, t, act, edge, select }
  const Tool = [Journey, Vault, DNS, Renewal, Future, Console][tab]
  const reset = (mode: number) => {
    play(false)
    newShift(shift + 1)
    set({ ...initial, mode })
    go(0)
    select(0)
    say('New shift')
  }
  return (
    <main className="lo tls">
      <div className="lo-row lo-top">
        <div>
          <small className="lo-tag">
            <ShieldCheck /> LIVEOPS　/　NEXA　·　INC-1053
          </small>
          <h1>The Expired Certificate</h1>
        </div>
        <div className="lo-row">
          <a href="#liveops">← LiveOps</a>
          <select
            aria-label="New shift difficulty"
            value={run.mode}
            onChange={(e) => reset(+e.target.value)}
          >
            {modes.map((x, i) => (
              <option key={x} value={i}>
                {x}
              </option>
            ))}
          </select>
          <button onClick={() => reset(run.mode)}>Reset shift</button>
        </div>
      </div>
      <div className="tls-metrics">
        {[
          ['TLS success', s.secure / 10 + '%'],
          ['Checkout', s.success / 10 + '%'],
          ...regions.map((r, i) => [r, s.loads[i] + ' / 450']),
          ['Score', s.score + ' / 1000'],
        ].map(([x, y], i) => (
          <div key={x}>
            <small>
              {x}
              {i > 1 && i < 5 ? ' · rps' : ''}
            </small>
            <strong
              className={
                (i === 0 && s.secure < 1000) || (i > 1 && i < 5 && s.loads[i - 2] > 450)
                  ? 'bad'
                  : ''
              }
            >
              {y}
            </strong>
          </div>
        ))}
      </div>
      <div className="lo-row lo-clock">
        <button onClick={() => play(!playing)} disabled={t === 900}>
          {playing ? 'Pause' : 'Play'}
        </button>
        <b>
          {new Date((86280 + t) * 1000).toISOString().slice(11, 19)} UTC · T+{t}
        </b>
        <input
          type="range"
          min="0"
          max="900"
          value={t}
          aria-label="Incident second"
          onChange={(e) => jump(+e.target.value)}
        />
        <button onClick={() => jump(119)}>Before expiry</button>
        <button onClick={() => jump(t + 30)}>+30 s</button>
        <button
          disabled={!run.events.length}
          onClick={() => set({ ...run, events: run.events.slice(0, -1) })}
        >
          Undo
        </button>
      </div>
      <div className="lo-row tls-nav">
        {tabs.map((x, i) => (
          <button key={x} aria-pressed={tab === i} onClick={() => go(i)}>
            {x}
          </button>
        ))}
      </div>
      <div className="tls-layout">
        <div className="lo-center">
          {Tool ? (
            <Tool key={shift} {...ctx} />
          ) : (
            <Report
              {...ctx}
              run={run}
              restore={restore}
              branch={branch}
              save={() => {
                save(run)
                try {
                  localStorage.setItem(key + '.saved', JSON.stringify(run))
                  say('Comparison saved')
                } catch {
                  say('Comparison available until reload')
                }
              }}
            />
          )}
          <div className="lo-card lo-banner" role="status">
            {notice || s.message}
          </div>
          {other && (
            <small>
              Saved branch · {other.success / 10}% checkout · {other.score} points　/　Current Δ{' '}
              {(s.success - other.success) / 10} percentage points
            </small>
          )}
          <small>
            Simulated traffic · 1,000 fresh requests/s. Changing difficulty resets the shift. Acting
            after rewind replaces later events.
          </small>
        </div>
        <aside className="lo-card">
          <small className="lo-tag">SHIFT　/　{Number(s.goals.filter(Boolean).length)} OF 8</small>
          {tasks.map((x, i) => (
            <button className="tls-task" key={x} onClick={() => go([0, 1, 2, 3, 3, 1, 4, 6][i])}>
              <span className={s.goals[i] ? 'good' : ''}>{s.goals[i] ? '✓' : '0' + (i + 1)}</span>{' '}
              {x}
            </button>
          ))}
          <h3>{s.success < 1000 ? 'Aisha · Incident lead' : 'Maya · Review'}</h3>
          <p>
            {next < 0
              ? 'Verified. Export your incident report.'
              : !run.mode
                ? hints[next]
                : run.mode === 2
                  ? 'Triple DNS proof delay. No rescue certificate.'
                  : tasks[next]}
          </p>
          <small>
            Support · {1000 - s.success} failed/s
            <br />
            Platform · {s.secure - s.success} over capacity/s
          </small>
        </aside>
      </div>
    </main>
  )
}
