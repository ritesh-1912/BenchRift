import { useState, useEffect, useMemo } from 'react'
import { RadioTower } from 'lucide-react'
import { initial, parse, modes, clock, num, type Run, type Op } from './model'
import { simulate } from './engine'
import { MapView, Xray, Flags, Delivery, Journey, Release, Safety } from './Lab'
import { Play } from './Play'
import { Review } from './Review'
import '../migration/migration.css'
import '../live.css'
import './config.css'
const key = 'benchrift.config.1'
function read(k: string) {
  try {
    return parse(localStorage.getItem(k) || '')
  } catch {
    return null
  }
}
const tabs = [
  'Blast radius',
  'X-Ray',
  'Flags',
  'Delivery',
  'Journey',
  'Release',
  'Game Day',
  'Playground',
  'Review',
]
const tools = [MapView, Xray, Flags, Delivery, Journey, Release, Safety, Play]
const tasks = [
  'Investigate a region',
  'Identify three changes',
  'Trace a customer',
  'Limit exposure',
  'Resolve drift',
  'Verify recovery',
  'Release safely',
  'Prove safeguards',
]
const hints = [
  'Select a region on the map.',
  'In X-Ray select the timeout, new checkout and rollout edits.',
  'Record a trace in Journey. Compare the deadline with the payment time.',
  'Reduce v43 exposure to 1% in Flags or activate the edge kill switch.',
  'Roll back in Delivery. Advance 30 seconds, clear local settings, repair clients and refresh pending regions.',
  'Lift the kill switch and verify all regions in Journey.',
  'Start with employees. Observe a full window before each step and after 100%.',
  'Turn on protections in Game Day and run all ten drills.',
]
export default function Config() {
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
    <main className="lo mig cf">
      <div className="lo-row lo-top">
        <div>
          <small className="lo-tag">
            <RadioTower />
            LIVEOPS　/　NEXA　·　INC-1059
          </small>
          <h1>The Configuration Catastrophe</h1>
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
          ['Success', (100 - s.failed / 100000).toFixed(2) + '%'],
          ['Affected', num(s.failed)],
          ['Exposed', num(s.exposed)],
          ['Drift', num(s.drift) + ' / ' + num(s.total)],
          ['Value at risk', '₹' + num(Math.round(s.failed * 5))],
          ['Score', s.score + ' / 1000'],
        ].map(([label, value], i) => (
          <div key={label}>
            <small>{label}</small>
            <strong className={i === 1 && s.failed > 0 ? 'bad' : ''}>{value}</strong>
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
            Local estimates · Changing difficulty restarts the shift. Acting after rewind replaces
            later actions. Save a comparison in Review first.
          </small>
        </div>
        {!focus && (
          <aside className="lo-card">
            <small className="lo-tag">MISSIONS　/　{s.goals.filter(Boolean).length} OF 8</small>
            {tasks.map((x, i) => (
              <button key={x} className="mig-task" onClick={() => go([0, 1, 4, 2, 3, 4, 5, 6][i])}>
                <span className={s.goals[i] ? 'good' : ''}>{s.goals[i] ? '✓' : '0' + (i + 1)}</span>
                {x}
              </button>
            ))}
            <h3>Aisha · Incident lead</h3>
            <p>
              {s.synced
                ? 'All servers on v42. Verify customer outcomes.'
                : s.rollback
                  ? 'The control plane accepted v42. Which servers still disagree?'
                  : 'Check what changed just before 18:42.'}
            </p>
            <h3>Maya · Mentor</h3>
            <p>
              {next < 0
                ? 'Verified. Save your report.'
                : run.mode === 2
                  ? 'Compare intended and effective settings.'
                  : run.mode
                    ? tasks[next]
                    : hints[next]}
            </p>
            <small>Rohan · Value at risk assumes ₹5 per affected user.</small>
          </aside>
        )}
      </div>
    </main>
  )
}
