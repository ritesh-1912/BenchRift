import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  ArrowLeft,
  ChartNoAxesColumn,
  Clock3,
  Download,
  GitFork,
  Pause,
  Play,
  Power,
  RotateCcw,
  Route,
  StepForward,
  Target,
  Zap,
} from 'lucide-react'
import { Diagram } from './Diagram'
import { Modal } from '../Details'
import { type Graph, type Load, processing, traffic } from './graph'
import { frameAt, simulate, saleEnd, type Incident, type Run } from './engine'
import { events, faults, modes, normal, phase, recover, summarize, time } from './incidents'
import { downloadJSON } from './projects'
import './failure.css'

const labels = { outage: 'Offline', slow: 'Half speed', bypass: 'Bypassed', overflow: 'Limit 1' }
type Props = { graph: Graph; load: Load; guided?: boolean; exit: () => void }
const choices = Array.from({ length: 10 }, (_, i) => i)
const duration = (p: Incident) => (p.end === null ? null : p.end - p.start)
const auto = (start: number, length: number | null) => (length === null ? null : start + length)
const isDown = (p: Incident) => p.mode === 'outage'
export function FailureLab({ graph: g, load, guided = false, exit }: Props) {
  const targets = g.parts.filter((n) => modes(n).length)
  const db = targets.find((n) => n.kind === 'db')
  const initial = db ?? targets[0]
  const [schedule, setPlan] = useState<Incident>({
    target: initial.id,
    mode: modes(initial)[0],
    start: 4,
    end: 7,
  })
  const [fork, setFork] = useState<Incident | null>(null)
  const [viewFork, switchFork] = useState(false)
  const [tick, setTick] = useState(0)
  const [running, play] = useState(false)
  const [speed, setSpeed] = useState(0.2)
  const [report, showReport] = useState(false)
  const [trace, track] = useState(0)
  const [notice, notify] = useState('')
  const [goal, challenge] = useState(false)
  const [guidedPause, setPause] = useState(guided)
  const plan = viewFork && fork ? fork : schedule
  const target = targets.find((n) => n.id === plan.target)!
  const base = useMemo(() => normal(g, load), [g, load])
  const original = useMemo(() => simulate(g, load, schedule), [g, load, schedule])
  const alternate = useMemo(() => (fork ? simulate(g, load, fork) : null), [g, load, fork])
  const run = viewFork && alternate ? alternate : original
  const frame = frameAt(run, tick),
    ref = frameAt(base, tick)
  const state = phase(plan, run, tick)
  const active = state === 'Active'
  const end = run.frames.length - 1
  const stops = useMemo(() => events(plan, run, base), [run, plan, base])
  const ready = active && tick > plan.start
  const finished = tick === end
  const tutorial = guided && plan.target === db?.id && isDown(plan) && plan.start === 4
  const peak = Math.max(...run.frames.slice(0, tick + 1).map((f) => f.waiting))
  const held = finished && plan.end === null
  const deficit = ref.complete - frame.complete
  useEffect(() => {
    if (!running) return
    if (tick >= end) {
      play(false)
      return
    }
    const id = setTimeout(() => {
      const t = tick + 1
      setTick(t)
      if (t === end || (guidedPause && t === 6 && plan.start === 4 && plan.end === 7)) {
        play(false)
        setPause(false)
      }
    }, 100 / speed)
    return () => clearTimeout(id)
  }, [running, tick, end, speed, plan, guidedPause])
  function seek(t: number) {
    play(false)
    setTick(Math.min(t, end))
    notify('')
  }
  function reset(next: Incident, from = 0, start = false) {
    setPlan(next)
    setFork(null)
    switchFork(false)
    setTick(from)
    play(start)
    notify('')
    setPause(
      guided &&
        next.target === db?.id &&
        isDown(next) &&
        next.start === 4 &&
        next.end === 7 &&
        !start,
    )
  }
  function inspect(id: string) {
    const picked = targets.find((n) => n.id === id)
    if (!picked) {
      notify('Choose a server, database, worker, cache or queue to simulate a failure.')
      return
    }
    if (id === target.id) {
      notify('')
      return
    }
    reset({ ...schedule, target: id, mode: modes(picked)[0] }, tick < plan.start ? tick : 0)
  }
  function inject() {
    const start = tick >= saleEnd || state !== 'Scheduled' ? 0 : tick
    reset({ ...schedule, start, end: auto(start, duration(schedule)) }, start, true)
  }
  function restore(boost: boolean) {
    setFork(recover(plan, tick, boost))
    switchFork(true)
    setPause(false)
    notify('')
    play(true)
  }
  function branch(value: boolean) {
    switchFork(value)
    play(false)
    setTick(Math.min(tick, (value ? alternate! : original).frames.length - 1))
  }
  function toggle() {
    if (finished) {
      setTick(0)
      setPause(tutorial && plan.end === 7)
    }
    play(!running)
    notify('')
  }
  const guide = held
    ? 'Traffic has stopped. Restore the component to finish the experiment.'
    : active
      ? ready
        ? tutorial
          ? plan.end === null
            ? 'Compare #41 and #42, then restore the database manually.'
            : 'Compare #41 and #42. Only one needed the database. Restore now or let the scheduled repair run.'
          : 'Restore now to try a different recovery. The original run stays available for comparison.'
        : 'New requests will reflect the failure in the next 100 ms step.'
      : state === 'Scheduled'
        ? tutorial
          ? 'Run the incident. At 400 ms the database will stop. Watch which shoppers still get a reply.'
          : 'Run the scheduled failure, or inject it immediately. Select a component to change the target.'
        : state === 'Catching up'
          ? 'Service is back. Requests already in line still need processing.'
          : finished
            ? 'Check the report to see how many requests slowed down, even if the line is now empty.'
            : 'Service is back and the waiting line is empty.'
  return (
    <main className="br-studio st-editor fl-lab" data-phase={state}>
      <div className="fl-title">
        <button
          className="icon"
          aria-label={guided ? 'Back to Studio' : 'Back to design'}
          onClick={exit}
        >
          <ArrowLeft />
        </button>
        <h1>Failure Lab</h1>
        <span className="fl-divider">/</span>
        <span>{guided ? 'Database Down' : g.name}</span>
        {guided && <small className="badge">Guided incident</small>}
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
              showReport(true)
            }}
          >
            <ChartNoAxesColumn />
            Incident report
          </button>
        </div>
      </div>
      <div className="st-frame">
        <div className="fl-note">
          <button className="btn primary" onClick={toggle}>
            {running ? <Pause /> : finished ? <RotateCcw /> : <Play />}
            {running ? 'Pause' : finished ? 'Replay' : tick ? 'Resume' : 'Run incident'}
          </button>
          <Activity />
          <span>{guide}</span>
          {fork && (
            <div className="fl-switch">
              <button aria-pressed={!viewFork} onClick={() => branch(false)}>
                A · Original
              </button>
              <button aria-pressed={viewFork} onClick={() => branch(true)}>
                B · Recovery
              </button>
            </div>
          )}
        </div>
        {goal && (
          <div className="fl-goal">
            <Target />
            <strong>Database Down</strong>
            {tutorial
              ? 'Keep the peak at 7 waiting or fewer and finish 100 requests by 1 s.'
              : 'Use the Database outage starting at 400 ms to play.'}
            {tutorial && (
              <b>
                Peak {peak} ·{' '}
                {peak > 7
                  ? 'Try earlier recovery'
                  : tick < saleEnd
                    ? 'In progress'
                    : frameAt(run, saleEnd).complete === 100 &&
                        plan.end !== null &&
                        plan.end <= saleEnd
                      ? 'Challenge passed'
                      : 'Try again'}
              </b>
            )}
          </div>
        )}
        <div className="fl-metrics">
          {(
            [
              ['Arrived', frame.arrived, traffic[load.pattern] + ' · ' + load.count + ' requests'],
              [
                'Completed',
                frame.complete,
                deficit === 0
                  ? 'On par with normal'
                  : Math.abs(deficit) + (deficit > 0 ? ' fewer' : ' more') + ' than normal',
              ],
              ['Waiting', frame.waiting, 'Normal · ' + ref.waiting],
              ['Dropped', frame.dropped, 'Normal · ' + ref.dropped],
            ] as const
          ).map(([name, value, hint]) => (
            <div key={name}>
              <span>{name}</span>
              <b>{value}</b>
              <small>{hint}</small>
            </div>
          ))}
        </div>
        <div className="fl-grid">
          <div className="fl-stage">
            <Diagram
              g={g}
              issues={[]}
              tick={tick}
              playing={running}
              frame={frame}
              trace={run.requests[trace - 1]}
              lab={{
                target: target.id,
                select: inspect,
                state,
                fault: labels[plan.mode],
                boost: !!plan.boost,
              }}
            />
            <TraceView {...{ run, base, g, trace, track, tick }} quick={tutorial} />
          </div>
          <div className="fl-settings">
            <h2>
              <Zap />
              Failure controls
            </h2>
            <label>
              Component
              <select value={target.id} onChange={(e) => inspect(e.target.value)}>
                {targets.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Failure
              <select
                value={schedule.mode}
                onChange={(e) => reset({ ...schedule, mode: e.target.value as Incident['mode'] })}
              >
                {modes(target).map((m) => (
                  <option key={m} value={m}>
                    {faults[m][0]}
                  </option>
                ))}
              </select>
            </label>
            <p>{faults[plan.mode][1]}</p>
            <div className="fl-pair">
              <label>
                {fork ? 'A · Start at' : 'Start at'}
                <select
                  value={schedule.start}
                  onChange={(e) => {
                    const start = Number(e.target.value)
                    reset({ ...schedule, start, end: auto(start, duration(schedule)) })
                  }}
                >
                  {choices.map((t) => (
                    <option key={t} value={t}>
                      {time(t)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {fork ? 'A · Restore after' : 'Restore after'}
                <select
                  value={duration(schedule) ?? 'hold'}
                  onChange={(e) =>
                    reset({
                      ...schedule,
                      end: auto(
                        schedule.start,
                        e.target.value === 'hold' ? null : Number(e.target.value),
                      ),
                    })
                  }
                >
                  {choices.map((t) => (
                    <option key={t} value={t + 1}>
                      {time(t + 1)}
                    </option>
                  ))}
                  <option value="hold">Manual</option>
                </select>
              </label>
            </div>
            <button className="btn fl-inject" disabled={active} onClick={inject}>
              <Zap />
              {tick >= saleEnd || state === 'Restored' || state === 'Catching up'
                ? 'Restart & inject'
                : 'Inject now'}
            </button>
            <div className="fl-fix">
              <button className="btn" disabled={!ready} onClick={() => restore(false)}>
                <Power />
                Restore now
              </button>
              {processing(target.kind) && (
                <button className="btn" disabled={!ready} onClick={() => restore(true)}>
                  <GitFork />
                  Fork & restore at 2×
                </button>
              )}
            </div>
            <p role="status">
              {notice ||
                (fork
                  ? 'A keeps the original schedule. B keeps your latest recovery. Changing the setup resets both.'
                  : active && !ready
                    ? 'Advance one step to restore.'
                    : processing(target.kind)
                      ? 'Restore during a failure to fork the run. The 2× option doubles processing capacity after repair.'
                      : 'Restore during a failure to fork the run and compare the results.')}
            </p>
          </div>
        </div>
        <div className="fl-console">
          <div className="fl-play">
            <button className="icon" aria-label="Toggle timeline playback" onClick={toggle}>
              {running ? <Pause /> : <Play />}
            </button>
            <button className="icon" aria-label="Rewind incident" onClick={() => seek(0)}>
              <RotateCcw />
            </button>
            <button
              className="icon"
              aria-label="Next 100 ms"
              disabled={finished}
              onClick={() => seek(tick + 1)}
            >
              <StepForward />
            </button>
            <strong>
              {time(tick)} <small>/ {time(end)}</small>
            </strong>
            <select
              aria-label="Incident speed"
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
            >
              {[0.1, 0.2, 0.5, 1, 2].map((s) => (
                <option value={s} key={s}>
                  {s}×
                </option>
              ))}
            </select>
            <div className="fl-key">
              <span>Waiting · peak {Math.max(...run.frames.map((f) => f.waiting))}</span>
              <span>Normal</span>
              <span>Failure</span>
            </div>
          </div>
          <History run={run} base={base} plan={plan} tick={tick} seek={seek} />
          <div className="fl-events">
            {stops.map((e) => (
              <button
                key={e.label}
                aria-current={tick === e.tick ? 'step' : undefined}
                onClick={() => seek(e.tick)}
              >
                <Clock3 />
                {time(e.tick)} <span>{e.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <p className="fl-caption">
        Local simulation · One incident per run. Lab settings are temporary.{' '}
        {g.parts.some((n) => n.outage) && 'Studio pauses are ignored here.'}
      </p>
      {report && (
        <Modal wide title="Incident report" close={() => showReport(false)}>
          <Report {...{ g, load, schedule, original, base, fork, alternate }} />
        </Modal>
      )}
    </main>
  )
}

function TraceView({
  run,
  base,
  g,
  trace,
  track,
  tick,
  quick,
}: {
  run: Run
  base: Run
  g: Graph
  trace: number
  track: (n: number) => void
  tick: number
  quick: boolean
}) {
  const req = run.requests[trace - 1]
  const normal = base.requests[trace - 1]
  const path = req?.visits
    .filter((v) => v.entry <= tick)
    .map((v) => g.parts.find((n) => n.id === v.part)?.name)
    .join(' → ')
  return (
    <div className="fl-traces">
      <div>
        <Route />
        <select
          aria-label="Inspect request"
          value={trace}
          onChange={(e) => track(Number(e.target.value))}
        >
          <option value={0}>Trace a request</option>
          {run.requests.map((r) => (
            <option key={r.id} value={r.id}>
              Request #{r.id}
            </option>
          ))}
        </select>
        {quick &&
          [41, 42].map((id) => (
            <button
              key={id}
              className="btn"
              aria-pressed={trace === id}
              onClick={() => track(trace === id ? 0 : id)}
            >
              #{id}
            </button>
          ))}
        {!trace && (
          <span>
            {quick
              ? 'Compare two shoppers who arrived together.'
              : 'Follow one request through the system.'}
          </span>
        )}
      </div>
      {req && (
        <div className="fl-path">
          {path || 'Awaiting arrival'}{' '}
          <b>
            {req.finish && req.finish <= tick
              ? time(req.finish - req.arrival)
              : req.dropped && req.dropped <= tick
                ? 'Dropped'
                : req.arrival < tick
                  ? 'Waiting · ' + time(tick - req.arrival)
                  : time(req.arrival)}
          </b>
          {normal.finish && normal.finish <= tick && (
            <span>Normal · {time(normal.finish - normal.arrival)}</span>
          )}
        </div>
      )}
    </div>
  )
}
function History({
  run,
  base,
  plan,
  tick,
  seek,
}: {
  run: Run
  base: Run
  plan: Incident
  tick: number
  seek: (n: number) => void
}) {
  const end = run.frames.length - 1
  const peak = Math.max(
    1,
    ...run.frames.map((f, i) => Math.max(f.waiting, frameAt(base, i).waiting)),
  )
  const x = (i: number) => (1000 * i) / end
  const line = (r: Run) =>
    run.frames.map((_, i) => x(i) + ',' + (55 - (50 * frameAt(r, i).waiting) / peak)).join(' ')
  return (
    <div className="fl-history">
      <svg
        viewBox="0 0 1000 60"
        preserveAspectRatio="none"
        role="img"
        aria-label={
          'Waiting requests over the full replay. Peak of ' +
          Math.max(...run.frames.map((f) => f.waiting))
        }
      >
        <rect x={x(plan.start)} y="0" height="60" width={x((plan.end ?? end) - plan.start)} />
        <polyline
          points={line(base)}
          fill="none"
          stroke="var(--sub)"
          strokeDasharray="5 5"
          vectorEffect="non-scaling-stroke"
        />
        <polyline
          points={line(run)}
          fill="none"
          stroke="var(--purple)"
          strokeWidth={2.5}
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1={x(tick)}
          x2={x(tick)}
          y1="0"
          y2="60"
          stroke="var(--text)"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <input
        type="range"
        min={0}
        max={end}
        value={tick}
        aria-label="Incident time"
        aria-valuetext={time(tick)}
        onChange={(e) => seek(e.target.valueAsNumber)}
      />
    </div>
  )
}

function Report({
  g,
  load,
  schedule,
  original,
  base,
  fork,
  alternate,
}: {
  g: Graph
  load: Load
  schedule: Incident
  original: Run
  base: Run
  fork: Incident | null
  alternate: Run | null
}) {
  const target = g.parts.find((n) => n.id === schedule.target)!
  const runs = [
    { name: 'Normal', plan: null, metrics: summarize(base, base) },
    { name: 'A · Original', plan: schedule, metrics: summarize(original, base, schedule) },
    ...(fork && alternate
      ? [{ name: 'B · Recovery', plan: fork, metrics: summarize(alternate, base, fork) }]
      : []),
  ]
  const rows = runs.map(({ name, plan, metrics: m }) => {
    const open = plan?.end === null
    return {
      name,
      values: [
        plan ? (open ? 'Manual' : time(plan.end!)) : '—',
        open || !processing(target.kind) ? '—' : plan?.boost ? '2×' : '1×',
        m.completed,
        m.waiting,
        m.peak,
        m.dropped,
        open ? 'Pending' : m.delayed,
        open || m.p95 === null ? '—' : m.p95 + ' ms',
        m.clear === null ? '—' : time(m.clear),
      ],
    }
  })
  const a = runs[1].metrics,
    b = runs[2]?.metrics
  const comparison = b
    ? [
        b.completed === a.completed
          ? 'Both runs completed ' + a.completed + ' requests by one second.'
          : 'B completed ' +
            Math.abs(b.completed - a.completed) +
            (b.completed > a.completed ? ' more' : ' fewer') +
            ' requests by one second than A.',
        b.peak !== a.peak ? 'Peak waiting changed from ' + a.peak + ' to ' + b.peak + '.' : '',
        b.clear !== null && a.clear !== null && b.clear < a.clear
          ? 'The queue cleared ' + time(a.clear - b.clear) + ' earlier in B.'
          : '',
      ]
        .filter(Boolean)
        .join(' ')
    : ''
  const advice =
    a.dropped > runs[0].metrics.dropped
      ? 'Check the queue limit. Dropped requests cannot be recovered by restarting a service.'
      : schedule.mode === 'bypass'
        ? 'Check the miss path. Every lookup bypassed the cache during this interval.'
        : a.peak > runs[0].metrics.peak
          ? 'Try restoring earlier. Extra capacity after repair helps with work already waiting.'
          : 'Try moving the failure closer to the traffic peak to see whether the impact changes.'
  return (
    <div className="fl-report">
      <p>
        <strong>{target.name}</strong> · {faults[schedule.mode][0]} at {time(schedule.start)} ·{' '}
        {load.count} requests · {traffic[load.pattern]}
      </p>
      <p>
        Full simulated outcomes for the same traffic. Restoration brings the component back online.
        Queue clear marks the first moment after repair when nobody is waiting.
      </p>
      <table>
        <thead>
          <tr>
            <th>Measure</th>
            {rows.map((r) => (
              <th key={r.name}>{r.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[
            'Restored at',
            'Capacity after repair',
            'Completed by 1 s',
            'Waiting at 1 s',
            'Peak waiting',
            'Dropped',
            'Slower than normal',
            'P95 response',
            'Queue clear',
          ].map((label, i) => (
            <tr key={label}>
              <th>{label}</th>
              {rows.map((r) => (
                <td key={r.name}>{r.values[i]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        {schedule.end === null
          ? 'A is held offline or impaired through 1 second. Its final response times are pending. '
          : ''}
        {comparison || advice}
      </p>
      <p>
        P95 is the time within which 95% of successful requests finished. Slower requests are
        counted against the same request in the normal run.
      </p>
      <button
        className="btn primary"
        onClick={() =>
          downloadJSON(
            {
              version: 1,
              timing: { tickMs: 100, planAndEventUnit: 'ticks', clearUnit: 'ticks', p95Unit: 'ms' },
              ignoresStudioPauses: true,
              load,
              graph: g,
              runs,
              events: events(schedule, original, base),
              recoveryEvents: fork && alternate ? events(fork, alternate, base) : [],
            },
            'benchrift-incident',
          )
        }
      >
        <Download />
        Export report
      </button>
    </div>
  )
}
