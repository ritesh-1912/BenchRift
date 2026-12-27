import { useState, useEffect, useMemo, useRef } from 'react'
import {
  ArrowLeft,
  Network,
  CheckCheck,
  Server,
  Play,
  Pause,
  SkipForward,
  RotateCcw,
  Target,
  GitFork,
  ChartNoAxesCombined,
  MoonStar,
  Download,
  X,
  Timer,
  SlidersHorizontal,
  Plus,
  Minus,
  Clock3,
} from 'lucide-react'
import {
  base,
  sale,
  scheduled,
  simulateScaling,
  policies,
  passed,
  clock,
  close,
  midnight,
  milestones,
  sec,
  difference,
  type Frame,
  type Plan,
  type Action,
  type Scenario,
  type Group,
  type ScalingRun,
} from './scaling'
import { downloadJSON } from './projects'
import './scaling.css'

const serverName = (id: number) => 'Server ' + (id <= 26 ? String.fromCharCode(64 + id) : id)
const number = (n: number) => n.toFixed(1)
const percent = (n: number, d: number) => (d ? number((100 * n) / d) + '%' : '—')
const options = (n: number) => Array.from({ length: n }, (_, i) => i + 1)

function Fleet({
  f,
  running,
  select,
  id,
}: {
  f: Frame
  running: boolean
  select: (id: number) => void
  id: number
}) {
  const h = Math.max(234, f.units.length * 49 + 20)
  const position = (i: number) =>
    h / 2 + (i - (f.units.length - 1) / 2) * Math.min(68, (h - 18) / f.units.length)
  return (
    <div className={'md-map' + (running ? ' moving' : '')} style={{ height: h }}>
      <svg
        className="md-wires"
        aria-hidden="true"
        viewBox={'0 0 1000 ' + h}
        preserveAspectRatio="none"
      >
        {f.units.map((u, i) => {
          const y = position(i),
            d =
              'M150 ' +
              h / 2 +
              ' C300 ' +
              h / 2 +
              ' 260 ' +
              y +
              ' 480 ' +
              y +
              ' H530 C750 ' +
              y +
              ' 700 ' +
              h / 2 +
              ' 850 ' +
              h / 2
          return (
            <g key={u.id}>
              <path d={d} className={u.ready > f.t ? 'pending' : ''} />
              {u.load > 0 && <path d={d} className="pulse" />}
            </g>
          )
        })}
      </svg>
      <div className="md-end">
        <Network />
        <b>Balancer</b>
        <span>{f.demand}/s</span>
      </div>
      {f.units.map((u, i) => {
        const pending = u.ready > f.t && u.stop === undefined
        return (
          <button
            key={u.id}
            className={'md-unit ' + u.state}
            style={{ top: position(i) }}
            onClick={() => select(u.id)}
            aria-pressed={id === u.id}
          >
            {pending ? (
              <i
                style={{
                  background:
                    'conic-gradient(var(--tone) ' +
                    (100 * (f.t - u.born)) / (u.ready - u.born) +
                    '%,var(--rail) 0)',
                }}
              />
            ) : (
              <Server />
            )}
            <span>
              <b>{serverName(u.id)}</b>
              <small>{u.state}</small>
            </span>
            <em>{pending ? sec(u.ready - f.t) : u.load + '%'}</em>
            {!pending && <strong style={{ width: u.load + '%' }} />}
          </button>
        )
      })}
      <div className="md-end">
        <CheckCheck />
        <b>Replies</b>
        <span>{f.served}</span>
      </div>
    </div>
  )
}

function Curve({ run, t, seek }: { run: ScalingRun; t: number; seek: (n: number) => void }) {
  const frames = run.frames,
    end = frames.length - 1,
    max = Math.max(100, ...frames.flatMap((f) => [f.capacity, f.demand]))
  const x = (n: number) => (1000 * n) / end
  function path(key: 'capacity' | 'demand') {
    return frames
      .map((v, i) => (i ? 'H' + x(i) + 'V' : 'M0 ') + (100 - (94 * v[key]) / max))
      .join('')
  }
  return (
    <div className="md-chart">
      <div className="md-row">
        <b>Requests / s</b>
        <span>Incoming</span>
        <span>Ready capacity</span>
      </div>
      <div className="md-plot">
        <svg viewBox="0 0 1000 102" preserveAspectRatio="none" aria-hidden="true">
          <path d={path('demand') + 'V100 H0 Z'} fill="var(--tint)" />
          <path
            d={path('demand')}
            fill="none"
            stroke="var(--purple)"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={path('capacity')}
            fill="none"
            stroke="var(--cache)"
            strokeDasharray="5 3"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
          <rect x={x(t)} width={1000 - x(t)} height="102" fill="var(--panel)" opacity=".5" />
          <path d={'M' + x(t) + ' 0V102'} stroke="var(--text)" vectorEffect="non-scaling-stroke" />
        </svg>
        <input
          type="range"
          min="0"
          max={end}
          value={t}
          aria-label="Sale time"
          aria-valuetext={clock(t)}
          onChange={(e) => seek(e.target.valueAsNumber)}
        />
      </div>
      <div className="md-axis">
        {[0, 30, 60, end].map((v) => (
          <button key={v} style={{ left: x(v) / 10 + '%' }} onClick={() => seek(v)}>
            {v === 30 ? 'Midnight' : v === end ? 'End' : v === 0 ? '−3 s' : '+3 s'}
          </button>
        ))}
      </div>
    </div>
  )
}

function Range({
  label,
  n,
  min,
  max,
  step = 1,
  unit = '',
  change,
}: {
  label: string
  n: number
  min: number
  max: number
  step?: number
  unit?: string
  change: (x: number) => void
}) {
  return (
    <label className="md-field">
      <span>
        {label}
        <b>{unit === 's' ? sec(n) : n + unit}</b>
      </span>
      <input
        aria-label={label}
        aria-valuetext={unit === 's' ? sec(n) : n + unit}
        type="range"
        value={n}
        min={min}
        max={max}
        step={step}
        onChange={(e) => change(e.target.valueAsNumber)}
      />
    </label>
  )
}

function Controls({
  draft: p,
  edit,
  scenario,
  reset,
  save,
}: {
  draft: Plan
  edit: (p: Plan) => void
  scenario: Scenario
  reset: (s: Scenario) => void
  save?: () => void
}) {
  const [setup, set] = useState(scenario)
  useEffect(() => set(scenario), [scenario])
  const automatic = p.policy !== 'fixed' && p.policy !== 'schedule'
  function range(label: string, key: keyof Plan, min: number, max: number, unit = '', step = 1) {
    return (
      <Range
        {...{ label, min, max, unit, step }}
        n={Number(p[key])}
        change={(x) => {
          const next = { ...p, [key]: x }
          next.warm = Math.min(next.max, Math.max(next.min, next.warm))
          edit(next)
        }}
      />
    )
  }
  return (
    <>
      <label className="md-field">
        Scaling policy
        <select
          value={p.policy}
          onChange={(e) => edit({ ...p, policy: e.target.value as Plan['policy'] })}
        >
          {Object.entries(policies).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      {p.policy === 'target' && range('Target utilization', 'target', 40, 100, '%')}
      {p.policy === 'threshold' && (
        <>
          {range('Scale out above', 'high', Math.max(40, p.low + 1), 100, '%')}
          {range('Scale in below', 'low', 10, p.high - 1, '%')}
        </>
      )}
      {p.policy === 'queue' && range('Waiting shoppers', 'limit', 1, 100)}
      {(p.policy === 'queue' || p.policy === 'threshold') &&
        range('Servers per increase', 'batch', 1, 4)}
      {automatic && (
        <label className="md-check">
          <input
            type="checkbox"
            checked={p.prewarm}
            onChange={() => edit({ ...p, prewarm: !p.prewarm })}
          />
          Pre-warm for the drop
        </label>
      )}
      {(p.policy === 'schedule' || (automatic && p.prewarm)) && (
        <>
          {range('Start before midnight', 'lead', 0, 30, 's')}
          {range('Scheduled servers', 'warm', p.min, p.max)}
          <p>
            Keep at least {p.warm} servers from {clock(midnight - p.lead)} until 00:00:05.0. Then
            allow scale-in.
          </p>
        </>
      )}
      {p.policy === 'fixed' && range('Fixed servers', 'min', 1, p.max)}
      <details>
        <summary>Capacity & timing</summary>
        {p.policy !== 'fixed' && range('Minimum servers', 'min', 1, p.max)}
        {range('Maximum servers', 'max', p.min, 8)}
        {range('Startup delay', 'startup', 1, 40, 's')}
        {range('Scale-in cooldown', 'cooldown', 0, 40, 's')}
        {range('Waiting room', 'buffer', 0, 500)}
        <p>
          Zero waiting room rejects excess work immediately. A cooldown requires steady lower demand
          before removing servers.
        </p>
      </details>
      <details>
        <summary>Traffic & budget</summary>
        {(
          [
            ['Peak requests / s', 'peak', 0, 500, 10],
            ['Second wave / s', 'second', 0, 500, 10],
            ['Per server / s', 'rate', 10, 1000, 10],
            ['Budget in credits', 'budget', 1, 100, 1],
          ] as const
        ).map(([label, key, min, max, step]) => (
          <Range
            key={key}
            {...{ label, min, max, step }}
            n={setup[key]}
            change={(v) => set({ ...setup, [key]: v })}
          />
        ))}
        <p>
          Changing the workload clears the comparison. One server costs one credit per second,
          including startup and draining.
        </p>
        <button className="btn" onClick={() => reset(setup)}>
          Restart with settings
        </button>
      </details>
      {save && (
        <button className="btn" onClick={save}>
          Save policy to design
        </button>
      )}
    </>
  )
}

function Report({
  runs,
  delta,
  inspect,
  exit,
  name,
}: {
  runs: ScalingRun[]
  delta: number
  inspect: (t: number) => void
  exit: () => void
  name: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = dialog.current!
    d.showModal()
    return () => d.close()
  }, [])
  const metrics = [
    ['Served within 500 ms', 'served'],
    ['Missed deadline or refused', 'missed'],
    ['Of which limited by queue', 'limited'],
    ['Peak waiting', 'peak'],
    ['Peak servers', 'maximum'],
    ['Final ready servers', 'final'],
    ['Lost on shutdown', 'lost'],
    ['Seconds over capacity', 'shortage'],
    ['Unused request slots', 'spare'],
    ['Startup credits', 'starting'],
    ['Ready credits', 'ready'],
    ['Draining credits', 'draining'],
    ['Total credits', 'cost'],
    ['Credits / 1,000 served', 'perThousand'],
  ] as const
  return (
    <dialog ref={dialog} aria-labelledby="md-report-title" onCancel={exit} className="md-report">
      <div className="md-row">
        <h2 id="md-report-title">Sale report</h2>
        <button className="icon" onClick={exit} aria-label="Close report">
          <X />
        </button>
      </div>
      <p>
        Full simulation · {runs[0].metrics.arrived} shoppers · Budget{' '}
        {runs[0].group.scenario.budget} credits
      </p>
      {runs.length === 2 && (
        <p className="md-summary">
          B served{' '}
          <b>
            {Math.abs(runs[1].metrics.served - runs[0].metrics.served)}{' '}
            {runs[1].metrics.served >= runs[0].metrics.served ? 'more' : 'fewer'}
          </b>{' '}
          shoppers on time and used{' '}
          <b>
            {number(Math.abs(runs[1].metrics.cost - runs[0].metrics.cost))}{' '}
            {runs[1].metrics.cost >= runs[0].metrics.cost ? 'more' : 'fewer'}
          </b>{' '}
          credits.
        </p>
      )}
      <table>
        <thead>
          <tr>
            <th>Outcome</th>
            {runs.map((r, i) => (
              <th key={i}>
                {i ? 'B' : 'A'} · {policies[r.frames.at(-1)!.plan.policy]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {metrics.map(([title, k]) => (
            <tr key={k}>
              <td>{title}</td>
              {runs.map((r, i) => (
                <td key={i}>{r.metrics[k] ?? '—'}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {runs.length === 1 ? (
        <p>Fork a policy to compare the same shoppers in A and B.</p>
      ) : delta >= 0 ? (
        <button className="btn" onClick={() => inspect(delta)}>
          First difference · {clock(delta)}
        </button>
      ) : (
        <p>Both runs made the same capacity decisions.</p>
      )}
      <button
        className="btn primary"
        onClick={() =>
          downloadJSON(
            {
              model: 'benchrift-scaling-1',
              name,
              simulated: true,
              firstDifference: delta < 0 ? null : delta,
              runs,
            },
            'benchrift-scaling',
          )
        }
      >
        <Download />
        Export report
      </button>
    </dialog>
  )
}

type Props = { initial?: Group; name?: string; exit: () => void; save?: (value: Group) => void }
export function ScalingLab({
  initial = { plan: base, scenario: sale },
  name = 'The Midnight Drop',
  exit,
  save,
}: Props) {
  const guided = !save
  const [group, setGroup] = useState(initial)
  const [draft, edit] = useState(guided ? scheduled : initial.plan)
  const [actions, update] = useState<Action[]>([]),
    [branch, switchTo] = useState(false)
  const [tick, setTick] = useState(0),
    [running, play] = useState(false),
    [speed, rate] = useState(0.5)
  const [goal, challenge] = useState(false),
    [report, show] = useState(false)
  const [id, select] = useState(0),
    [request, trace] = useState(0)
  const [view, tab] = useState('Timeline')
  const a = useMemo(() => simulateScaling(group), [group])
  const b = useMemo(
    () => (actions.length ? simulateScaling(group, actions) : null),
    [actions, group],
  )
  const run = branch && b ? b : a,
    end = run.frames.length - 1,
    t = Math.min(tick, end),
    f = run.frames[t]
  const delta = b ? difference(a, b) : -1
  const done = t === end
  const s = group.scenario,
    standard = Object.entries(sale).every(([k, v]) => s[k as keyof Scenario] === v)
  const unit = run.history.find((u) => u.id === id && u.born <= t)
  const job = run.jobs[request - 1]
  const headcount = f.ready + f.starting
  function seek(n: number) {
    play(false)
    setTick(n)
  }
  function reset(scenario: Scenario) {
    seek(0)
    setGroup({ ...group, scenario })
    switchTo(false)
    update([])
    select(0)
    trace(0)
  }
  function fork(at: number, plan: Plan, manual?: number) {
    const prior = branch ? actions.filter((v) => v.at < at) : []
    update([...prior, { at, plan, manual }])
    switchTo(true)
    seek(at)
    select(0)
  }
  function toggle() {
    if (done) setTick(0)
    play(!running)
  }
  useEffect(() => {
    if (!running) return
    const timer = setTimeout(() => {
      const next = t + 1
      setTick(next)
      if (
        next >= end ||
        (guided && ((!branch && next === midnight) || (branch && next === delta) || next === 60))
      )
        play(false)
    }, 100 / speed)
    return () => clearTimeout(timer)
  }, [t, end, running, speed, guided, branch, delta])
  const note = done
    ? 'Sale complete. Compare the full runs, including the last replies.'
    : t === midnight && !branch && guided
      ? 'Demand just jumped. A new server takes 2 s to start. Try ordering four before midnight.'
      : t === 60
        ? 'A brief lull. Would you remove servers now or keep them through a second wave?'
        : t === delta && branch
          ? 'First difference. A chose “' +
            a.frames[t].decision +
            '”. B chose “' +
            f.decision +
            '”.'
          : t < midnight
            ? sec(midnight - t) +
              ' to midnight. Each ready server handles ' +
              s.rate +
              ' requests/s.'
            : f.demand > f.capacity
              ? 'Demand exceeds ready capacity by ' + (f.demand - f.capacity) + ' requests/s.'
              : 'The line holds up to ' +
                f.plan.buffer +
                ' shoppers. Each reply has a 500 ms deadline.'
  const manual = (value: number) =>
    fork(
      t,
      {
        ...f.plan,
        min: f.plan.policy === 'fixed' ? value : f.plan.min,
        warm: f.plan.policy === 'fixed' ? Math.max(f.plan.warm, value) : f.plan.warm,
      },
      value,
    )
  const firstMiss = run.jobs.find((j) => j.outcome !== 'served')
  return (
    <main className="wrap br-studio md-lab">
      <div className="fl-title">
        <button
          className="icon"
          onClick={exit}
          aria-label={guided ? 'Back to Studio' : 'Back to design'}
        >
          <ArrowLeft />
        </button>
        <h1>{guided ? name : 'Auto Scaling Group'}</h1>
        <div className="fl-right">
          {guided && (
            <button className="btn" aria-pressed={goal} onClick={() => challenge(!goal)}>
              <Target />
              Challenge
            </button>
          )}
          <button
            className="btn"
            onClick={() => {
              play(false)
              show(true)
            }}
          >
            <ChartNoAxesCombined />
            Compare outcomes
          </button>
          <button className="btn primary" onClick={toggle}>
            {running ? <Pause /> : done ? <RotateCcw /> : <Play />}
            {running ? 'Pause' : done ? 'Replay' : t ? 'Resume' : 'Start drop'}
          </button>
        </div>
      </div>
      {goal && (
        <div className="fl-goal">
          <Target />
          Serve 98% in 500 ms · Spend ≤56 credits · Peak ≤8 servers · Finish with two · Lose none on
          shutdown
          <b aria-live="polite">
            {!standard
              ? 'Custom workload'
              : !done
                ? 'In progress'
                : passed(run)
                  ? 'Challenge passed'
                  : 'Try another policy'}
          </b>
          {standard && done && (
            <div className="md-awards">
              {milestones(run).map((label) => (
                <span key={label}>{label}</span>
              ))}
            </div>
          )}
          {!standard && (
            <button className="btn" onClick={() => reset(sale)}>
              Restore drop
            </button>
          )}
        </div>
      )}
      <div className="st-frame">
        <div className="md-stats">
          <div>
            <span>
              <MoonStar /> Sale clock
            </span>
            <b>{clock(t)}</b>
          </div>
          <div>
            <span>Incoming / s</span>
            <b>{f.demand}</b>
          </div>
          <div>
            <span>Capacity / s</span>
            <b>{f.capacity}</b>
          </div>
          <div>
            <span>Waiting</span>
            <b className={f.waiting ? 'warn' : ''}>{f.waiting}</b>
          </div>
          <div>
            <span>On time · resolved</span>
            <b>{percent(f.served, f.served + f.missed)}</b>
          </div>
          <div>
            <span>Credits used</span>
            <b className={f.cost > s.budget ? 'warn' : ''}>
              {number(f.cost)} <small>/ {s.budget}</small>
            </b>
          </div>
        </div>
        <div className="md-layout">
          <section className="md-stage">
            <div className="md-row md-switch">
              <button
                aria-pressed={!branch}
                onClick={() => {
                  switchTo(false)
                  seek(t)
                  select(0)
                }}
              >
                A · Original
              </button>
              <button
                disabled={!b}
                aria-pressed={branch}
                onClick={() => {
                  switchTo(true)
                  seek(t)
                  select(0)
                }}
              >
                B · Intervention
              </button>
              <span>
                {policies[f.plan.policy]} · {f.ready} ready · {f.starting} starting
              </span>
            </div>
            <Fleet
              {...{ f, running, id }}
              select={(v) => {
                play(false)
                select(v === id ? 0 : v)
              }}
            />
            {unit && (
              <div className="md-info">
                <b>{serverName(id)}</b> · Ordered {clock(unit.born)} ·{' '}
                {unit.stop !== undefined && unit.stop <= t
                  ? 'Draining from ' + clock(unit.stop)
                  : 'Ready ' + clock(unit.ready)}{' '}
                ·{' '}
                {unit.end !== undefined && unit.end <= t
                  ? 'Removed ' + clock(unit.end)
                  : 'In group'}{' '}
                · {number((Math.min(t, unit.end ?? t) - unit.born) / 10)} credits so far
              </div>
            )}
            <div className="md-info md-hint">
              <Clock3 />
              <span>{note}</span>
              {guided && !branch && t >= midnight && (
                <button
                  className="btn"
                  onClick={() => {
                    edit(scheduled)
                    fork(midnight - scheduled.lead, scheduled)
                  }}
                >
                  Rewind & pre-warm
                </button>
              )}
            </div>
            <Curve {...{ run, t, seek }} />
            <div className="md-row md-play">
              <button className="icon" onClick={() => seek(0)} aria-label="Rewind">
                <RotateCcw />
              </button>
              <button
                className="icon"
                onClick={toggle}
                aria-label={running ? 'Pause timeline' : 'Play timeline'}
              >
                {running ? <Pause /> : <Play />}
              </button>
              <button
                className="icon"
                onClick={() => seek(t + 1)}
                disabled={done}
                aria-label="Next 100 ms"
              >
                <SkipForward />
              </button>
              <select
                aria-label="Playback speed"
                value={speed}
                onChange={(e) => rate(+e.target.value)}
              >
                {[0.25, 0.5, 1, 2].map((x) => (
                  <option key={x} value={x}>
                    {x}×
                  </option>
                ))}
              </select>
              {delta >= 0 && (
                <button
                  className="md-link"
                  onClick={() => {
                    switchTo(true)
                    seek(delta)
                  }}
                >
                  First difference
                </button>
              )}
              <span>
                {f.served} served · {f.missed} missed
              </span>
            </div>
            <div className="md-why">
              <h2>
                <SlidersHorizontal /> Why did we scale?
              </h2>
              <p>
                <b>{f.decision} · </b>
                {f.reason}
              </p>
              <small>
                Target {f.desired} · {f.ready} ready · {f.starting} starting ·{' '}
                {f.units.length - headcount} draining
              </small>
            </div>
          </section>
          <aside className="md-controls">
            <h2>
              <Timer />
              Plan a change
            </h2>
            {!guided && (
              <p>
                {name} · Isolated group of identical servers. The rest of the design is outside this
                replay.
              </p>
            )}
            <Controls
              {...{ draft, edit, scenario: s, reset }}
              save={
                save
                  ? () => {
                      save({ scenario: s, plan: draft })
                      exit()
                    }
                  : undefined
              }
            />
            <button className="btn primary" disabled={t >= close} onClick={() => fork(t, draft)}>
              <GitFork />
              Fork here · {clock(t)}
            </button>
            <button className="btn" onClick={() => fork(0, draft)}>
              Apply from start
            </button>
            <small>Changes replace B from the chosen time. A stays unchanged.</small>
            <div className="md-row md-manual">
              <b>Manual</b>
              <button
                className="icon"
                aria-label="Remove server"
                disabled={t >= close || headcount <= (f.plan.policy === 'fixed' ? 1 : f.plan.min)}
                onClick={() => manual(headcount - 1)}
              >
                <Minus />
              </button>
              <span>{headcount}</span>
              <button
                className="icon"
                aria-label="Add server"
                disabled={t >= close || headcount >= f.plan.max || f.units.length >= 8}
                onClick={() => manual(headcount + 1)}
              >
                <Plus />
              </button>
            </div>
            <small>Manual changes fork immediately. Automatic policies resume after 100 ms.</small>
          </aside>
        </div>
        <div className="md-bottom">
          <div className="md-row md-tabs">
            {['Timeline', 'Server history', 'Shoppers', 'Cost'].map((v) => (
              <button key={v} aria-pressed={view === v} onClick={() => tab(v)}>
                {v}
              </button>
            ))}
          </div>
          {view === 'Timeline' && (
            <div className="md-events">
              {run.events.map((e, i) => (
                <button
                  key={i}
                  aria-current={e.at === t ? 'time' : undefined}
                  onClick={() => seek(e.at)}
                  title={e.reason}
                >
                  <span>{clock(e.at)}</span>
                  {e.title}
                </button>
              ))}
            </div>
          )}
          {view === 'Server history' && (
            <div className="md-events">
              {run.history.map((u) => (
                <button
                  key={u.id}
                  onClick={() => {
                    select(u.id)
                    seek(u.end ?? end)
                  }}
                >
                  <span>
                    {serverName(u.id)} · {u.served} served
                  </span>
                  {clock(u.born)} – {clock(u.end ?? end)} · {number(((u.end ?? end) - u.born) / 10)}{' '}
                  cr
                </button>
              ))}
            </div>
          )}
          {view === 'Shoppers' && (
            <div className="md-row">
              <select
                aria-label="Trace shopper"
                value={request}
                onChange={(e) => {
                  const v = +e.target.value
                  trace(v)
                  if (v) seek(run.jobs[v - 1].arrived)
                }}
              >
                <option value={0}>Choose shopper</option>
                {run.jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    Shopper #{j.id}
                  </option>
                ))}
              </select>
              {firstMiss && (
                <button
                  className="btn"
                  onClick={() => {
                    trace(firstMiss.id)
                    seek(firstMiss.arrived)
                  }}
                >
                  First miss
                </button>
              )}
              {job && (
                <p>
                  Arrived {clock(job.arrived)} ·{' '}
                  {job.server
                    ? serverName(job.server) +
                      ' accepted at ' +
                      clock(job.start!) +
                      ' · Reply in ' +
                      (job.end! - job.arrived) * 100 +
                      ' ms'
                    : job.outcome === 'limited'
                      ? 'Waiting room full'
                      : 'Too late for a 500 ms reply'}
                </p>
              )}
            </div>
          )}
          {view === 'Cost' && (
            <p>
              Full replay · {run.metrics.starting} starting + {run.metrics.ready} ready +{' '}
              {run.metrics.draining} draining = {run.metrics.cost} credits ·{' '}
              {run.metrics.perThousand ?? '—'} per 1,000 served. One credit buys one server-second.
            </p>
          )}
        </div>
      </div>
      <p className="md-foot">
        Browser simulation · {s.rate} requests/s per server · Two 100 ms steps per reply · Simulated
        credits only. Export before leaving.
      </p>
      {report && (
        <Report
          name={name}
          runs={b ? [a, b] : [a]}
          delta={delta}
          exit={() => show(false)}
          inspect={(n) => {
            show(false)
            switchTo(true)
            seek(n)
          }}
        />
      )}
    </main>
  )
}
