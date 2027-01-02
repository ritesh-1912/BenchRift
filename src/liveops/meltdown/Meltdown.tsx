import { useState, useEffect, useMemo } from 'react'
import { Network } from 'lucide-react'
import { initial, parse, modes, clock, type Run, type Op } from './model'
import { simulate } from './engine'
import { Tower, Payments } from './Tower'
import { Resilience, Routing, Fallbacks, Game } from './Lab'
import { Console, Review } from './Tools'
import '../live.css'
import './meltdown.css'
const key = 'benchrift.meltdown.1'
function read(k: string) {
  try {
    return parse(localStorage.getItem(k) || '')
  } catch {
    return null
  }
}
const tabs = [
  'Control Tower',
  'Payments',
  'Resilience',
  'Routing',
  'Fallbacks',
  'Game Day',
  'Console',
  'Review',
]
const tools = [Tower, Payments, Resilience, Routing, Fallbacks, Game, Console]
const tasks = [
  'Attach complaint',
  'Trace dependency',
  'Check five cases',
  'Limit retries',
  'Isolate failure',
  'Route new traffic',
  'Reconcile & protect',
  'Pass Game Day',
]
const hints = [
  'Attach the checkout complaint in Control Tower.',
  'Select PayNova and trace its failures.',
  'Query the provider for each mystery in Payments. Resolve each with matching evidence.',
  'In Resilience, set a tight deadline, spaced retries and a queue limit.',
  'Use dedicated slots and a breaker. Advance time to observe the trip.',
  'Apply adaptive routing, advance 30 seconds and check fees and capacity.',
  'Reconcile the batch in Payments. Set safe fallbacks for all eight features.',
  'Run all ten scenarios and review the worst result.',
]
export default function Meltdown() {
  const [run, set] = useState<Run>(() => read(key) || initial),
    [branch, save] = useState(() => read(key + '.saved')),
    [tab, go] = useState(0),
    [node, select] = useState(0),
    [speed, play] = useState(0),
    [notice, say] = useState(''),
    [focus, expand] = useState(false),
    [shift, resetView] = useState(0)
  const s = useMemo(() => simulate(run), [run]),
    next = s.goals.indexOf(false),
    t = run.t
  useEffect(() => {
    if (!speed) return
    const id = setInterval(() => set((r) => ({ ...r, t: Math.min(900, r.t + speed) })), 1000)
    return () => clearInterval(id)
  }, [speed])
  useEffect(() => {
    if (t === 900) play(0)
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
    set({ ...run, t: Math.min(t, 900) })
  }
  function start(r: Run) {
    set(r)
    play(0)
    select(0)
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
    <main className="lo md">
      <div className="lo-row lo-top">
        <div>
          <small className="lo-tag">
            <Network />
            LIVEOPS　/　NEXA　·　INC-1055
          </small>
          <h1>The Third-Party Meltdown</h1>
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
      <div className="md-metrics">
        {[
          ['Checkout', s.m.rate.toFixed(1) + '%'],
          ['Payment P95', s.m.p95 + ' ms'],
          ['Pending', s.pending.toLocaleString('en-IN')],
          ['Pool used', s.m.pool + '%'],
          ['Sale ends', Math.floor((900 - t) / 60) + ':' + String((900 - t) % 60).padStart(2, '0')],
          ['Score', s.score + ' / 1000'],
        ].map(([label, value], i) => (
          <div key={label}>
            <small>{label}</small>
            <strong className={i < 2 && s.m.rate < 98 ? 'bad' : ''}>{value}</strong>
          </div>
        ))}
      </div>
      <div className="lo-row lo-clock">
        <select
          aria-label="Playback"
          value={speed}
          onChange={(e) => play(+e.target.value)}
          disabled={t === 900}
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
          max="900"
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
      <div className={'md-layout ' + (focus ? 'wide' : '')}>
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
              <button key={x} className="md-task" onClick={() => go([0, 0, 1, 2, 2, 3, 4, 5][i])}>
                <span className={s.goals[i] ? 'good' : ''}>{s.goals[i] ? '✓' : '0' + (i + 1)}</span>
                {x}
              </button>
            ))}
            <h3>Aisha · Incident lead</h3>
            <p>
              {s.damage
                ? 'Unsafe retry recorded. Undo or rewind before the new charge.'
                : s.m.overloaded
                  ? 'Backup capacity exceeded. Review routing.'
                  : s.remaining
                    ? 'Traffic is moving. Watch the destination pools.'
                    : s.batch
                      ? 'One refund remains under settlement tracking.'
                      : 'Some charges may have succeeded. Check their status first.'}
            </p>
            <h3>Maya · Mentor</h3>
            <p>
              {next < 0
                ? 'Verified. Save your report.'
                : run.mode === 2
                  ? 'Watch for false recovery and repeating demand spikes.'
                  : run.mode
                    ? tasks[next]
                    : hints[next]}
            </p>
            <small>
              Rohan ·{' '}
              {s.goals[3]
                ? 'Retry pressure controlled.'
                : 'Payment requests are holding connections.'}
            </small>
          </aside>
        )}
      </div>
    </main>
  )
}
