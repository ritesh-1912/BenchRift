import { useState, useEffect, useMemo } from 'react'
import { Database } from 'lucide-react'
import { initial, parse, modes, clock, num, type Run, type Op } from './model'
import { simulate } from './engine'
import { Timeline, Vault, Sandbox, Rescue, Integrity, Rollout, Strategy } from './Lab'
import { Review } from './Review'
import '../migration/migration.css'
import '../live.css'
import './backup.css'
const key = 'benchrift.backup.1'
function read(k: string) {
  try {
    return parse(localStorage.getItem(k) || '')
  } catch {
    return null
  }
}
const tabs = [
  'Time Machine',
  'Backup Vault',
  'Restore Lab',
  'Rescue',
  'Integrity',
  'Rollout',
  'Game Day',
  'Review',
]
const tools = [Timeline, Vault, Sandbox, Rescue, Integrity, Rollout, Strategy]
const tasks = [
  'Contain damage',
  'Trace a broken chain',
  'Find the last good second',
  'Restore a clean copy',
  'Rescue transactions',
  'Verify the ledger',
  'Reopen on time',
  'Prove resilience',
]
const hints = [
  'Isolate production, queue requests and stop replication below the timeline.',
  'Inspect B4 and its missing link, then select the B2 differential.',
  'Choose one second before the first maintenance job. Apply the time before restoring.',
  'Use 8 workers and 4 GB/s. Discard a damaged copy before changing its time.',
  'Exclude maintenance, remove retries, restore parents and check receipts.',
  'Run SQL and verify all eight results.',
  'Move through all five stages before the deadline. Rewind if late.',
  'Try daily full copies and tests, 5 min increments, 5 s logs, 30 days, two regions, immutable and hot standby.',
]
export default function Backup() {
  const [run, set] = useState<Run>(() => read(key) || initial),
    [branch, save] = useState(() => read(key + '.saved')),
    [tab, go] = useState(0),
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
      jump,
      act,
      go,
    }
  return (
    <main className="lo mig bk">
      <div className="lo-row lo-top">
        <div>
          <small className="lo-tag">
            <Database />
            LIVEOPS　/　NEXA　·　INC-1058
          </small>
          <h1>The Backup That Never Worked</h1>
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
          ['Affected', s.closed >= 0 ? '0' : num(s.damaged)],
          ['Queued', num(s.queue)],
          ['RTO', (s.closed >= 0 ? s.closed : t) + ' / ' + s.target + ' s'],
          ['Restore', s.progress + '%'],
          ['Traffic', s.traffic + '%'],
          ['Score', s.score + ' / 1000'],
        ].map(([label, value], i) => (
          <div key={label}>
            <small>{label}</small>
            <strong className={i === 1 && s.queue > 0 ? 'bad' : ''}>{value}</strong>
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
              <button key={x} className="mig-task" onClick={() => go([0, 1, 0, 2, 3, 4, 5, 6][i])}>
                <span className={s.goals[i] ? 'good' : ''}>{s.goals[i] ? '✓' : '0' + (i + 1)}</span>
                {x}
              </button>
            ))}
            <h3>Aisha · Incident lead</h3>
            <p>
              {s.closed >= 0
                ? 'Service restored. Test the next disaster.'
                : s.restored
                  ? 'The copy opened. Are the orders complete?'
                  : 'Replicas inherited the damaged balances.'}
            </p>
            <h3>Maya · Mentor</h3>
            <p>
              {next < 0
                ? 'Verified. Save your report.'
                : run.mode === 2
                  ? 'Follow the transaction history.'
                  : run.mode
                    ? tasks[next]
                    : hints[next]}
            </p>
            <small>Rohan · Financial recovery requires zero missing payments.</small>
          </aside>
        )}
      </div>
    </main>
  )
}
