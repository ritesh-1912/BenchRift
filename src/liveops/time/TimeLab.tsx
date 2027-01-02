import { useState, useEffect, useMemo } from 'react'
import { Clock3 } from 'lucide-react'
import { initial, parse, simulate, modes, clock, type Run, type Op } from './model'
import { Observatory, Detective } from './Observe'
import { Customers, Recovery, Future } from './Lab'
import { Console, Review } from './Tools'
import '../live.css'
import './time.css'
const key = 'benchrift.time.1'
function read(k: string) {
  try {
    return parse(localStorage.getItem(k) || '')
  } catch {
    return null
  }
}
const tabs = ['Observatory', 'Events', 'Customers', 'Recovery', 'Time Machine', 'Console', 'Review']
const tools = [Observatory, Detective, Customers, Recovery, Future, Console]
const tasks = [
  'Attach a case',
  'Compare timestamps',
  'Measure drift',
  'Reconstruct events',
  'Restore the source',
  'Repair safely',
  'Verify journeys',
  'Test a year',
]
const hints = [
  'Open Customers and attach a case.',
  'In Events, compare wall and corrected time.',
  'Measure each clock that differs from UTC. Check the lanes for outliers.',
  'In Events, put parents first and check the order.',
  'Inspect chronyc sources. Confirm the lost source and choose independent peers.',
  'Drain two affected servers, advance 30 seconds and repeat.',
  'Open Customers. Verify all six journeys before midnight.',
  'Run mixed faults with a resilient policy.',
]
export default function TimeLab() {
  const [run, set] = useState<Run>(() => read(key) || initial),
    [branch, save] = useState(() => read(key + '.saved')),
    [tab, go] = useState(0),
    [node, select] = useState(1),
    [speed, play] = useState(0),
    [notice, say] = useState(''),
    [focus, expand] = useState(false),
    [shift, resetView] = useState(0)
  const s = useMemo(() => simulate(run), [run]),
    next = s.goals.indexOf(false),
    t = run.t
  useEffect(() => {
    if (!speed) return
    const id = setInterval(() => set((r) => ({ ...r, t: Math.min(780, r.t + speed) })), 1000)
    return () => clearInterval(id)
  }, [speed])
  useEffect(() => {
    if (t === 780) play(0)
    try {
      localStorage.setItem(key, JSON.stringify(run))
    } catch {
      say('Storage unavailable. Export a replay.')
    }
  }, [run, t])
  function act(op: Op, v = 0) {
    say('')
    set((r) => {
      const actions = r.actions.filter((a) => a.t <= r.t)
      return actions.length >= 600 ? r : { ...r, actions: [...actions, { op, v, t: r.t }] }
    })
  }
  function jump(t: number) {
    play(0)
    set({ ...run, t: Math.min(t, 780) })
  }
  function start(r: Run) {
    set(r)
    play(0)
    select(1)
    go(0)
    resetView(shift + 1)
    say('')
  }
  function restore(raw: string) {
    try {
      start(parse(raw))
      say('Replay loaded')
    } catch {
      say('Invalid replay. Current shift preserved.')
    }
  }
  const Tool = tools[tab],
    ctx = { s, run, node, select, act, go }
  return (
    <main className="lo tm">
      <div className="lo-row lo-top">
        <div>
          <small className="lo-tag">
            <Clock3 />
            LIVEOPS　/　NEXA　·　INC-1054
          </small>
          <h1>The Day Time Broke</h1>
        </div>
        <div className="lo-row">
          <a href="#liveops">← LiveOps</a>
          <select
            aria-label="New shift difficulty"
            value={run.mode}
            onChange={(e) => start({ ...initial, mode: +e.target.value })}
          >
            {modes.map((x, i) => (
              <option key={x} value={i}>
                {x}
              </option>
            ))}
          </select>
          <button onClick={() => expand(!focus)}>{focus ? 'Show missions' : 'Focus'}</button>
          <button onClick={() => start({ ...initial, mode: run.mode })}>Reset shift</button>
        </div>
      </div>
      <div className="tm-metrics">
        {[
          ['Login success', s.login.toFixed(1) + '%'],
          ['Checkout', s.checkout.toFixed(1) + '%'],
          ['Drifting', s.affected.length + ' / 12'],
          [
            'Measured peak',
            s.nodes.some((n) => n.seen)
              ? Math.max(...s.nodes.map((n) => (n.seen ? Math.abs(n.offset) : 0))).toFixed(1) + 's'
              : 'Unknown',
          ],
          [
            'Before sale',
            Math.floor((780 - t) / 60) + ':' + String((780 - t) % 60).padStart(2, '0'),
          ],
          ['Score', s.score + ' / 1000'],
        ].map(([label, value], i) => (
          <div key={label}>
            <small>{label}</small>
            <strong className={i < 3 && s.affected.length ? 'bad' : ''}>{value}</strong>
          </div>
        ))}
      </div>
      <div className="lo-row lo-clock">
        <select
          aria-label="Playback"
          value={speed}
          onChange={(e) => play(+e.target.value)}
          disabled={t === 780}
        >
          {[0, 1, 5, 30].map((x) => (
            <option key={x} value={x}>
              {x ? 'Play ' + x + '×' : 'Paused'}
            </option>
          ))}
        </select>
        <b>
          {clock(t)} UTC · T+{t}
        </b>
        <input
          aria-label="Incident second"
          type="range"
          min="0"
          max="780"
          value={t}
          onChange={(e) => jump(+e.target.value)}
        />
        <button onClick={() => jump(t + 30)}>+30 s</button>
        <button
          disabled={!run.actions.length}
          onClick={() => set({ ...run, actions: run.actions.slice(0, -1) })}
        >
          Undo
        </button>
      </div>
      <div className="lo-row">
        {tabs.map((x, i) => (
          <button key={x} aria-pressed={tab === i} onClick={() => go(i)}>
            {x}
          </button>
        ))}
      </div>
      <div className={'tm-layout ' + (focus ? 'wide' : '')}>
        <div className="lo-center">
          <div role="status" className="lo-card lo-banner">
            {run.actions.length >= 600
              ? 'Action limit reached. Export or rewind.'
              : notice || s.message}
          </div>
          {Tool ? (
            <Tool key={shift} {...ctx} />
          ) : (
            <Review
              {...ctx}
              branch={branch}
              restore={restore}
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
          <small>
            Local simulation · Changing difficulty restarts the shift. Acting after rewind replaces
            later actions. Save a comparison in Review first.
          </small>
        </div>
        {!focus && (
          <aside className="lo-card">
            <small className="lo-tag">MISSIONS　/　{s.goals.filter(Boolean).length} OF 8</small>
            {tasks.map((x, i) => (
              <button key={x} className="tm-task" onClick={() => go([2, 1, 0, 1, 3, 3, 2, 4][i])}>
                <span className={s.goals[i] ? 'good' : ''}>{s.goals[i] ? '✓' : '0' + (i + 1)}</span>
                {x}
              </button>
            ))}
            <h3>Aisha · Incident lead</h3>
            <p>
              {s.damage
                ? 'Unsafe jump recorded. Rewind and isolate first.'
                : t === 780 && run.mode && !s.goals[6]
                  ? 'Sale started. Rewind to verify before midnight.'
                  : s.busy
                    ? s.busy + ' servers draining. Watch spare capacity.'
                    : s.affected.length
                      ? 'All regions are online. Customers report early expiry.'
                      : s.goals[6]
                        ? 'All six regional checks passed.'
                        : 'Clocks aligned. Verify every journey.'}
            </p>
            <h3>Maya · Mentor</h3>
            <p>
              {next < 0
                ? 'Verified. Save your report.'
                : run.mode === 2
                  ? 'A restored snapshot also affected Ledger. Verify the reference.'
                  : run.mode
                    ? tasks[next]
                    : hints[next]}
            </p>
            <small>
              Rohan ·{' '}
              {s.goals[3]
                ? 'Event dependencies verified.'
                : 'Payment logs disagree with order history.'}
            </small>
          </aside>
        )}
      </div>
    </main>
  )
}
