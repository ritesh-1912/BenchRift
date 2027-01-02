import { useState, useEffect, useMemo } from 'react'
import { ChartNoAxesCombined } from 'lucide-react'
import { currencies, money } from './cost'
import { initial, parse, modes, clock, simulate, type Run, type Op } from './engine'
import { Overview, Detective, Resources } from './Explore'
import { Optimize, Xray, Autopilot, CFO } from './Studio'
import { Console, Review } from './Tools'
import '../live.css'
import './finops.css'
const key = 'benchrift.finops.1'
function read(k: string) {
  try {
    return parse(localStorage.getItem(k) || '')
  } catch {
    return null
  }
}
const tabs = [
  'Overview',
  'Detective',
  'Resources',
  'Optimize',
  'Cost X-Ray',
  'Autopilot',
  'CFO Review',
  'Console',
  'Review',
]
const tools = [Overview, Detective, Resources, Optimize, Xray, Autopilot, CFO, Console]
const tasks = [
  'Flag the increase',
  'Trace six drivers',
  'Assign ownership',
  'Contain runaway jobs',
  'Right-size Nexa',
  'Compare unit costs',
  'Defend the budget',
  'Survive the year',
]
const hints = [
  'Acknowledge the anomaly in Overview.',
  'Open Detective. Attach a finding for every category.',
  'Inspect a resource and fill missing tags from the directory.',
  'Reduce debug sampling and send failed jobs to a dead-letter queue.',
  'Use a balanced draft. Run both tests, apply and advance 30 seconds.',
  'Select an architecture component. Stay under budget while preserving redundancy.',
  'Defend the plan using the tested capacity and recovery evidence.',
  'Enable safe policies in Autopilot and run 365 days.',
]
export default function FinOps() {
  const [currency, denom] = useState(0),
    [run, set] = useState<Run>(() => read(key) || initial),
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
      currency,
      fmt: (n: number, d = 0) => money(n, currency, d),
    }
  return (
    <main className="lo fin">
      <div className="lo-row lo-top">
        <div>
          <small className="lo-tag">
            <ChartNoAxesCombined />
            LIVEOPS　/　NEXA　·　INC-1056
          </small>
          <h1>The Runaway Cloud Bill</h1>
        </div>
        <div className="lo-row">
          <a href="#liveops">← LiveOps</a>
          <select
            aria-label="Display currency"
            value={currency}
            onChange={(e) => denom(+e.target.value)}
          >
            {currencies.map((x, i) => (
              <option key={x} value={i}>
                {x}
              </option>
            ))}
          </select>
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
      <div className="fin-metrics">
        {[
          ['30-day forecast', ctx.fmt(s.live.total)],
          ['Budget', ctx.fmt(s.budget)],
          ['Hourly burn', ctx.fmt(s.live.total / 720)],
          ['Cost / order', ctx.fmt(s.live.total / s.live.orders, currency ? 4 : 3)],
          ['Actual to date', ctx.fmt(s.spent)],
          ['Score', s.score + ' / 1000'],
        ].map(([label, value], i) => (
          <div key={label}>
            <small>{label}</small>
            <strong className={i === 0 && s.live.total > s.budget ? 'bad' : ''}>{value}</strong>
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
      <div className={'fin-layout ' + (focus ? 'wide' : '')}>
        <div className="lo-center">
          <div role="status" className="lo-card lo-banner">
            {run.actions.length >= 600
              ? 'Action limit reached. Export or rewind.'
              : notice ||
                (s.remaining ? 'Rolling out · ' + s.remaining + 's to full rollout' : s.message)}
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
            Illustrative FX · USD 1 = ₹85 · EUR 1 = ₹92. Local simulation · Changing difficulty
            restarts the shift. Acting after rewind replaces later actions. Save a comparison in
            Review first.
          </small>
        </div>
        {!focus && (
          <aside className="lo-card">
            <small className="lo-tag">MISSIONS　/　{s.goals.filter(Boolean).length} OF 8</small>
            {tasks.map((x, i) => (
              <button key={x} className="fin-task" onClick={() => go([0, 1, 2, 3, 3, 4, 6, 5][i])}>
                <span className={s.goals[i] ? 'good' : ''}>{s.goals[i] ? '✓' : '0' + (i + 1)}</span>
                {x}
              </button>
            ))}
            <h3>Aisha · Incident lead</h3>
            <p>
              {s.damage
                ? 'Protected data was put at risk. Rewind before the rollout.'
                : s.live.total > s.budget
                  ? 'Follow the money before cutting capacity.'
                  : 'Check peak capacity and backup coverage before closing.'}
            </p>
            <h3>Maya · Mentor</h3>
            <p>
              {next < 0
                ? 'Verified. Save your report.'
                : run.mode === 2
                  ? 'Billing can lag by two minutes. Inspect operational usage.'
                  : run.mode
                    ? tasks[next]
                    : hints[next]}
            </p>
            <small>
              Meera ·{' '}
              {s.goals[6]
                ? 'Budget approved. Keep monitoring monthly spend.'
                : s.goals[3]
                  ? 'Show me why we still need a standby.'
                  : 'The forecast is 24 times the usual spend.'}
            </small>
          </aside>
        )}
      </div>
    </main>
  )
}
