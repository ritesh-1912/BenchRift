import { useState, useEffect, useMemo } from 'react'
import { Database } from 'lucide-react'
import { initial, parse, modes, clock, num, type Run, type Op } from './model'
import { simulate } from './engine'
import { Control, Movement, Integrity } from './Control'
import { Schema, Cutover, Recovery, Customers, Rehearsal } from './Lab'
import { Console, Review } from './Tools'
import '../live.css'
import './migration.css'
const key = 'benchrift.migration.1'
function read(k: string) {
  try {
    return parse(localStorage.getItem(k) || '')
  } catch {
    return null
  }
}
const tabs = [
  'Mission Control',
  'Data Movement',
  'Integrity',
  'Schema',
  'Cutover',
  'Recovery',
  'Customers',
  'Rehearsal',
  'Console',
  'Review',
]
const tools = [
  Control,
  Movement,
  Integrity,
  Schema,
  Cutover,
  Recovery,
  Customers,
  Rehearsal,
  Console,
]
const tasks = [
  'The false finish',
  'Repair workers',
  'Catch up',
  'Trust the data',
  'Evolve the schema',
  'Switch writers',
  'Roll back safely',
  'Final migration',
]
const hints = [
  'Select partition 04 in Mission Control.',
  'Restart each stopped partition under Data Movement.',
  'Choose eight workers and advance until the gap is zero.',
  'Repair eight differences and validate all six checks.',
  'Expand, backfill and retire legacy readers.',
  'Shadow 20% and advance 5s. Complete the read rollout, save a checkpoint, arm reverse CDC, fence and promote.',
  'Advance 10s. Verify the old database, fence and roll back within 60s.',
  'Patch the query, repeat the cutover and run all ten rehearsals.',
]
export default function Migration() {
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
    const id = setInterval(() => set((r) => ({ ...r, t: Math.min(1800, r.t + speed) })), 1000)
    return () => clearInterval(id)
  }, [speed])
  useEffect(() => {
    if (t === 1800) play(0)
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
    set({ ...run, t: Math.min(t, 1800) })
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
    ctx = {
      s,
      run,
      node,
      select,
      act,
      go,
    }
  return (
    <main className="lo mig">
      <div className="lo-row lo-top">
        <div>
          <small className="lo-tag">
            <Database />
            LIVEOPS　/　NEXA　·　INC-1057
          </small>
          <h1>The Great Migration</h1>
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
      <div className="mig-metrics">
        {[
          ['Snapshot', ((55000000 - s.missing) / 550000).toFixed(2) + '%'],
          ['Pending changes', num(s.gap)],
          ['Lag estimate', (s.gap / s.writes).toFixed(1) + 's'],
          ['Checks', s.checks.size + ' / 6'],
          ['Writer', s.fenced >= 0 ? 'Buffered' : s.writer ? 'Destination' : 'Source'],
          ['Score', s.score + ' / 1000'],
        ].map(([label, value], i) => (
          <div key={label}>
            <small>{label}</small>
            <strong className={i === 1 && s.gap > 0 ? 'bad' : ''}>{value}</strong>
          </div>
        ))}
      </div>
      <div className="lo-row lo-clock">
        <select
          aria-label="Playback"
          value={speed}
          onChange={(e) => play(+e.target.value)}
          disabled={t === 1800}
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
          aria-label="Shift second"
          type="range"
          min="0"
          max="1800"
          value={t}
          onChange={(e) => jump(+e.target.value)}
        />
        <button onClick={() => jump(t + 5)}>+5 s</button>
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
      <div className={'mig-layout ' + (focus ? 'wide' : '')}>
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
              <button key={x} className="mig-task" onClick={() => go([0, 1, 1, 2, 3, 4, 5, 7][i])}>
                <span className={s.goals[i] ? 'good' : ''}>{s.goals[i] ? '✓' : '0' + (i + 1)}</span>
                {x}
              </button>
            ))}
            <h3>Aisha · Incident lead</h3>
            <p>
              {s.regression >= 0
                ? 'Query regression · ' + (run.t - s.regression) + 's elapsed. Restore in 60s.'
                : s.fenced >= 0
                  ? 'Writes buffered. Finish or release within five seconds.'
                  : s.rolled
                    ? 'Recheck the repaired destination before final promotion.'
                    : 'Never promote a database on copy percentage alone.'}
            </p>
            <h3>Maya · Mentor</h3>
            <p>
              {next < 0
                ? 'Verified. Save your report.'
                : run.mode === 2
                  ? 'Check reverse workers before rollback.'
                  : run.mode
                    ? tasks[next]
                    : s.writer && !s.reverse
                      ? 'Resume reverse CDC in Recovery. Let the source catch up before verifying it.'
                      : hints[next]}
            </p>
            <small>
              Rohan ·{' '}
              {s.gap
                ? num(s.gap) + ' changes have not reached the follower.'
                : 'Write positions match. Validate the records too.'}
            </small>
          </aside>
        )}
      </div>
    </main>
  )
}
