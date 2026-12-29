import { useState, useEffect, useRef } from 'react'
import {
  Activity,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Play,
  Pause,
  RotateCcw,
  ShieldCheck,
  CloudLightning,
  ChartNoAxesCombined,
  Eye,
  GripVertical,
  Download,
  FolderOpen,
  Save,
} from 'lucide-react'
import {
  active,
  allows,
  challenges,
  chaosPlan,
  clock,
  fault,
  fmt,
  imported,
  keys,
  kinds,
  notes,
  policy,
  settings,
  shields,
  strength,
  type Plan,
  type Policy,
  type Fault,
} from './chaosPlan'
import {
  Board,
  Inspect,
  Monitor,
  Signal,
  Timeline,
  Traces,
  design,
  type Result,
} from './ChaosViews'
import { ChaosReport, outcome, predictions, verdict } from './ChaosReport'
import { Range } from './Parts'
import { downloadJSON } from './projects'
import './chaos.css'
type Props = { exit: () => void; custom?: Plan['custom'] }
const views = ['Architecture', 'Blast radius', 'Signals', 'Customers', 'Ghost comparison']
const panels = ['Mission', 'Faults', 'Protect', 'What if']
const library = 'benchrift.chaos.v1'
const badge = (r: Result) =>
  r.input.actions.length
    ? 'Live repair'
    : r.input.free
      ? 'Free play'
      : keys.some((k) => r.input.p[k])
        ? 'Shielded'
        : 'Original'
export default function ChaosLab(props: Props) {
  const [session, start] = useState(() => ({ input: chaosPlan(0, 42, props.custom), v: 0 }))
  return (
    <Experiment
      key={session.v}
      {...props}
      initial={session.input}
      reset={(input) => start({ input, v: session.v + 1 })}
    />
  )
}
function Experiment({
  exit,
  initial,
  custom,
  reset,
}: Props & { initial: Plan; reset: (x: Plan) => void }) {
  const [runs, setRuns] = useState<(Result | null)[]>([null, null, null]),
    [slot, pick] = useState(0),
    [busy, work] = useState(true),
    [error, fail] = useState('')
  const worker = useRef<Worker | null>(null)
  const [at, move] = useState(0),
    [playing, play] = useState(false),
    [speed, rate] = useState(5),
    [guided, guide] = useState(!initial.custom && !initial.free)
  const [draft, set] = useState(initial),
    [view, show] = useState(0),
    [panel, open] = useState(0),
    [idx, index] = useState(initial.faults.length > 1 ? 1 : 0),
    [report, compare] = useState(false),
    [wide, expand] = useState(false)
  const [selection, select] = useState(
    initial.faults[1]?.target ??
      initial.faults[0]?.target ??
      design(initial).parts.find((n) => n.kind === 'client')!.id,
  )
  const [predict, prediction] = useState(0),
    [guess, guessing] = useState(''),
    [diagnosis, reveal] = useState(''),
    [omit, exclude] = useState<number[]>([]),
    [ghost, against] = useState(0)
  const [seed, setSeed] = useState(initial.seed),
    [saved, message] = useState('')
  const { lesson } = initial,
    g = design(initial),
    challenge = challenges[lesson]
  const hidden = lesson === 3 && !diagnosis && !initial.free
  const run = runs[slot],
    stop = guided && !run?.input.free ? challenge[2] : -1
  useEffect(() => {
    const w = new Worker(new URL('./chaos.worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    w.onmessage = ({ data }) => {
      work(false)
      if (data.error) {
        fail(data.error)
        return
      }
      setRuns((prev) => prev.map((item, i) => (i === data.slot ? data.run : item)))
      pick(data.slot)
      move(data.at)
      play(false)
      exclude([])
    }
    w.onerror = () => {
      work(false)
      fail('Simulation stopped. Reload the lab.')
    }
    w.postMessage({ input: initial, slot: 0, at: 0 })
    return () => w.terminate()
  }, [initial])
  useEffect(() => {
    if (!playing) return
    const until = at < stop ? stop : 119
    const timer = setInterval(
      () => move((v) => Math.min(until, v + Math.max(1, speed / 5))),
      1000 / Math.min(5, speed),
    )
    return () => clearInterval(timer)
  }, [playing, speed, stop])
  useEffect(() => {
    if (at === 119 || at === stop) play(false)
  }, [at, stop])
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !report) expand(false)
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [report])
  function launch(i: number, input: Plan, when = at) {
    if (busy) return
    against(i === slot ? 0 : slot)
    work(true)
    play(false)
    fail('')
    worker.current?.postMessage({ slot: i, input, at: when })
  }
  const seek = (t: number) => {
    play(false)
    move(Math.min(119, Math.max(0, t)))
  }
  const toggle = () => {
    if (at === 119) move(0)
    play(!playing)
  }
  if (!run)
    return (
      <main className="wrap cx">
        <button className="btn" onClick={exit}>
          Back
        </button>
        <p>{error || 'Preparing experiment…'}</p>
      </main>
    )
  const { input, stats } = run,
    f = run.frames[at],
    p = draft.p,
    selected = g.parts.find((n) => n.id === selection)!,
    edit = draft.faults[idx]
  const target = (id: string) => g.parts.find((n) => n.id === id)!.name
  const choose = (i: number) => {
    play(false)
    open(1)
    index(i)
    if (draft.faults[i]) select(draft.faults[i].target)
  }
  const update = (i: number, z: Fault) =>
    set((v) => ({ ...v, free: true, faults: v.faults.map((x, j) => (i === j ? z : x)) }))
  const append = (z: Fault) => {
    if (draft.faults.length >= 24) return fail('The timeline supports 24 faults.')
    choose(draft.faults.length)
    select(z.target)
    set({ ...draft, free: true, faults: [...draft.faults, z] })
  }
  const drop = (id: string, k: Fault['kind']) => {
    const n = g.parts.find((n) => n.id === id)!
    if (!kinds.includes(k) || !allows(k, n)) {
      fail('Choose a compatible service for this fault.')
      return
    }
    fail('')
    append(fault(k, id, at))
  }
  const see = (id: string) => {
    select(id)
    play(false)
    if (view === 3) show(1)
  }
  const board = { r: run, at, id: selection, select: see }
  const adjust = (q: Partial<Policy>) => set({ ...draft, p: { ...p, ...q } })
  const slider = (k: keyof typeof settings) => {
    const [min, max, step, label] = settings[k]
    return (
      <Range
        key={k}
        min={min}
        max={max}
        step={step}
        label={initial.custom && k === 'db' ? 'Database scale (400 = 1×)' : label}
        value={p[k]}
        change={(v) => adjust({ [k]: v })}
      />
    )
  }
  const restore = (raw: string) => {
    try {
      const x = imported(raw)
      if (custom && JSON.stringify(x.custom) !== JSON.stringify(custom))
        throw Error('Open this file from the Studio gallery to test its embedded design.')
      reset(x)
    } catch (e) {
      fail(String(e))
    }
  }
  const file = { model: 'benchrift-chaos-1', input: draft }
  const secret = initial.faults[0]?.kind
  const other = runs[ghost] && ghost !== slot ? ghost : runs.findIndex((r, i) => !!r && i !== slot)
  const variant = runs[other]
  const display = at === 119 ? 120 : at
  const current = f.metrics[selection]
  const status = busy
    ? 'Simulating…'
    : hidden
      ? 'Diagnosis pending'
      : at === 119
        ? verdict(run)
        : playing
          ? 'Running'
          : at
            ? 'Paused'
            : 'Ready'
  const repaint = () => {
    select(edit.target)
    show(0)
  }
  const details = (r: Result, i: number) => (
    <div key={i}>
      <b>
        {'ABC'[i]} · {badge(r)}
      </b>
      <Board {...board} mini r={r} />
      <p>
        {r.frames[at].success.toFixed(1)}% attempts successful · {fmt(r.frames[at].pending)} pending
      </p>
      <Signal at={at} series={r.frames.map((z) => z.success)} seek={seek} />
    </div>
  )
  return (
    <main className={'wrap cx' + (wide ? ' cx-wide' : '') + (playing ? ' cx-play' : '')}>
      <div className="cx-head cx-row">
        <button
          className="icon"
          aria-label={custom ? 'Back to design' : 'Back to Studio'}
          onClick={exit}
        >
          <ArrowLeft />
        </button>
        <div>
          <small>
            <CloudLightning /> Chaos Lab
          </small>
          <h1>{initial.custom?.g.name ?? challenge[0]}</h1>
        </div>
        <span className="cx-status" role="status">
          {status}
        </span>
        <button
          className="icon"
          aria-label={wide ? 'Exit fullscreen' : 'Fullscreen'}
          aria-pressed={wide}
          onClick={() => expand(!wide)}
        >
          {wide ? <Minimize2 /> : <Maximize2 />}
        </button>
        <button
          className="btn"
          disabled={hidden || busy}
          onClick={() => {
            play(false)
            compare(true)
          }}
        >
          <ChartNoAxesCombined />
          Report
        </button>
        <button className="btn primary" disabled={busy} onClick={toggle}>
          {playing ? <Pause /> : <Play />}
          {playing ? 'Pause' : at === 119 ? 'Replay' : at ? 'Resume' : 'Run experiment'}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="cx-shell">
        <div className="cx-summary">
          {(['success', 'p95', 'retrying', 'pending', 'failed', 'credits'] as const).map((k, i) => (
            <div key={k}>
              <small>
                {
                  [
                    'Attempt success',
                    'P95 latency',
                    'Retries / s',
                    'Pending',
                    'Failed / s',
                    'Credits',
                  ][i]
                }
              </small>
              <strong>
                {i === 0 ? f[k].toFixed(1) + '%' : fmt(f[k]) + (i === 1 ? ' ms' : '')}
              </strong>
              <Signal series={run.frames.map((v) => v[k])} at={at} seek={seek} />
            </div>
          ))}
        </div>
        <div className="cx-layout">
          <section>
            <div className="cx-row cx-runs">
              {runs.map((r, i) => (
                <button
                  key={i}
                  disabled={!r || busy}
                  aria-pressed={i === slot}
                  onClick={() => {
                    seek(at)
                    pick(i)
                    exclude([])
                  }}
                >
                  {'ABC'[i]} · {r ? (i ? badge(r) : 'Baseline') : 'Empty'}
                </button>
              ))}
              <small>
                Seed {input.seed} · {input.custom ? 'Studio' : fmt(stats.arrived) + ' customers'}
              </small>
            </div>
            <div className="cx-row cx-guide">
              <Activity />
              <span>
                {hidden
                  ? 'Inspect the symptoms. Submit a diagnosis in Mission to unlock the schedule and report.'
                  : at === 119
                    ? outcome(run)
                    : stats.aborted >= 0 && at >= stats.aborted
                      ? 'Safety stop triggered. Remaining faults are disabled.'
                      : initial.custom
                        ? 'Studio routes and capacity · extended to 120 seconds.'
                        : at < stop
                          ? challenge[1] + ' Guided pause at ' + clock(stop) + '.'
                          : lesson === 0
                            ? 'Inspect the database and compare cache misses with retries.'
                            : challenge[1]}
              </span>
              {stop >= 0 && <button onClick={() => seek(stop)}>Decision point</button>}
            </div>
            <div className="cx-row cx-tabs">
              {views.map((v, i) => (
                <button key={v} aria-pressed={i === view} onClick={() => show(i)}>
                  {v}
                </button>
              ))}
            </div>
            {view === 0 ? (
              <>
                <Board {...board} drop={hidden ? undefined : drop} />
                <div className="cx-row cx-inspector">
                  <b>{selected.name}</b>
                  <span>{fmt(current.received)} attempts</span>
                  <span>
                    {current.miss
                      ? fmt(current.miss) + ' cache misses'
                      : fmt(current.errors) + ' errors'}
                  </span>
                  <span>{current.delay} ms extra</span>
                  <button onClick={() => show(1)}>Why did this fail?</button>
                </div>
              </>
            ) : view === 1 ? (
              <Inspect {...board} hidden={hidden} />
            ) : view === 2 ? (
              <Monitor r={run} at={at} seek={seek} hidden={hidden} />
            ) : view === 3 ? (
              <Traces {...board} />
            ) : (
              <div className="cx-pad">
                <div className="cx-row">
                  <h2>Synchronized replay</h2>
                  {variant && (
                    <select
                      value={other}
                      aria-label="Compare against"
                      onChange={(e) => against(+e.target.value)}
                    >
                      {runs.map(
                        (r, i) =>
                          r &&
                          i !== slot && (
                            <option key={i} value={i}>
                              {'ABC'[i]} · {badge(r)}
                            </option>
                          ),
                      )}
                    </select>
                  )}
                </div>
                {variant ? (
                  <>
                    <div className="cx-ghost">
                      {details(variant, other)}
                      {details(run, slot)}
                    </div>
                    <p>
                      At {clock(at)}, {Math.abs(f.totals.failed - variant.frames[at].totals.failed)}{' '}
                      failures separate these runs.{' '}
                      {stats.arrived !== variant.stats.arrived
                        ? 'Arrival counts differ. Compare success rates.'
                        : 'The same clock controls both views.'}
                    </p>
                  </>
                ) : (
                  <p>
                    Run a second design in B to compare the two architectures at the same instant.
                  </p>
                )}
              </div>
            )}
            <div className="cx-row cx-player">
              <button className="icon" aria-label="Rewind" onClick={() => seek(0)}>
                <RotateCcw />
              </button>
              <button className="icon" aria-label="Previous second" onClick={() => seek(at - 1)}>
                <ChevronLeft />
              </button>
              <button className="icon" aria-label="Play or pause" disabled={busy} onClick={toggle}>
                {playing ? <Pause /> : <Play />}
              </button>
              <button className="icon" aria-label="Next second" onClick={() => seek(at + 1)}>
                <ChevronRight />
              </button>
              <b>{clock(display)}</b>
              <input
                type="range"
                aria-label="Experiment time"
                aria-valuetext={clock(display)}
                min={0}
                max={119}
                value={at}
                onChange={(e) => seek(+e.target.value)}
              />
              <button onClick={() => seek(119)}>Finish replay</button>
              <select
                aria-label="Replay speed"
                value={speed}
                onChange={(e) => rate(+e.target.value)}
              >
                {[1, 2, 5, 10, 20].map((v) => (
                  <option key={v} value={v}>
                    {v}×
                  </option>
                ))}
              </select>
            </div>
            {!hidden && (
              <Timeline x={draft} index={idx} at={at} choose={choose} seek={seek} change={update} />
            )}
          </section>
          <aside>
            {!custom && (
              <select
                aria-label="Challenge"
                value={lesson}
                onChange={(e) => reset(chaosPlan(+e.target.value, seed))}
              >
                {challenges.map(([v], i) => (
                  <option key={v} value={i}>
                    {i + 1} · {v}
                  </option>
                ))}
              </select>
            )}
            <div className="cx-row cx-tabs">
              {panels.map((v, i) => (
                <button
                  key={v}
                  aria-pressed={panel === i}
                  disabled={hidden && (i === 1 || i === 3)}
                  onClick={() => open(i)}
                >
                  {v}
                </button>
              ))}
            </div>
            {panel === 0 ? (
              <>
                <h2>
                  <Activity />
                  Predict before you break
                </h2>
                <select
                  aria-label="Prediction"
                  value={predict}
                  disabled={at > 0}
                  onChange={(e) => prediction(+e.target.value)}
                >
                  {predictions.map((v, i) => (
                    <option key={v} value={i}>
                      {v}
                    </option>
                  ))}
                </select>
                <p>
                  Choose a prediction at the start. The report tests it against each complete run.
                </p>
                {hidden ? (
                  <>
                    <h2>What caused the incident?</h2>
                    <select
                      value={guess}
                      aria-label="Suspected fault"
                      onChange={(e) => guessing(e.target.value)}
                    >
                      <option value="">Choose a fault</option>
                      {kinds.map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                    <button
                      className="btn primary"
                      disabled={!guess}
                      onClick={() =>
                        reveal(
                          (guess === secret ? 'Correct' : 'You chose ' + guess) +
                            ' · ' +
                            secret +
                            ' at 24s',
                        )
                      }
                    >
                      Submit diagnosis
                    </button>
                    <button
                      className="btn"
                      onClick={() => reveal('Revealed · ' + secret + ' at 24s')}
                    >
                      <Eye />
                      Reveal incident
                    </button>
                  </>
                ) : (
                  <>
                    {diagnosis && <b>{diagnosis}</b>}
                    <h2>Experiment targets</h2>
                    <div className="cx-goal">
                      {['Success', 'P95 latency', 'Recovery', 'Lost orders', 'Peak cost'].map(
                        (s, i) => (
                          <div key={s}>
                            <span>{s}</span>
                            <b>
                              {
                                [
                                  p.success + '% or higher',
                                  p.latency + ' ms or less',
                                  p.recovery + ' s or less',
                                  'Zero',
                                  p.credits + ' credits',
                                ][i]
                              }
                            </b>
                          </div>
                        ),
                      )}
                    </div>
                    <details>
                      <summary>Targets and safety stop</summary>
                      {(['success', 'latency', 'recovery', 'credits', 'stop'] as const).map(slider)}
                      <p>
                        Zero disables automatic abort. A drop below the attempt success limit clears
                        all faults next second. Guided targets cannot be relaxed.
                      </p>
                    </details>
                    <label className="cx-check">
                      <input
                        type="checkbox"
                        checked={guided}
                        onChange={(e) => guide(e.target.checked)}
                      />
                      Pause at decision point
                    </label>
                    <div className="cx-row">
                      <label>
                        Seed{' '}
                        <input
                          aria-label="Seed"
                          type="number"
                          min="1"
                          max="999999"
                          value={seed}
                          onChange={(e) => setSeed(+e.target.value)}
                        />
                      </label>
                      <button
                        className="btn"
                        disabled={!Number.isInteger(seed) || seed < 1 || seed > 999999}
                        onClick={() => reset(chaosPlan(lesson, seed, custom))}
                      >
                        Restart seed
                      </button>
                    </div>
                    <button
                      className="btn"
                      onClick={() =>
                        reset(chaosPlan(lesson, 1 + Math.floor(Math.random() * 999999), custom))
                      }
                    >
                      Randomize seed
                    </button>
                    {lesson === 4 && (
                      <p>
                        Survival requires passing all three consecutive seeds. See Report for each
                        result.
                      </p>
                    )}
                  </>
                )}
              </>
            ) : panel === 1 ? (
              <>
                <h2>Fault library</h2>
                <p>
                  Drag a fault to a compatible service, or select a service and click a fault to add
                  it.
                </p>
                <label>
                  Selected service
                  <select
                    aria-label="Selected service"
                    value={selection}
                    onChange={(e) => see(e.target.value)}
                  >
                    {g.parts
                      .filter((n) => f.metrics[n.id])
                      .map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.name}
                        </option>
                      ))}
                  </select>
                </label>
                <div className="cx-library">
                  {kinds
                    .filter((k) => g.parts.some((n) => allows(k, n)))
                    .map((k) => (
                      <button
                        key={k}
                        draggable
                        onDragStart={(e) => e.dataTransfer.setData('text/chaos', k)}
                        onClick={() => drop(selection, k)}
                        data-ok={allows(k, selected)}
                      >
                        <GripVertical />
                        {k}
                      </button>
                    ))}
                </div>
                {edit && (
                  <>
                    <div className="cx-row">
                      <b>
                        Fault {idx + 1} · {edit.kind}
                      </b>
                      <button className="cx-link" onClick={repaint}>
                        {target(edit.target)}
                      </button>
                    </div>
                    <select
                      aria-label="Fault target"
                      value={edit.target}
                      onChange={(e) => {
                        update(idx, { ...edit, target: e.target.value })
                        select(e.target.value)
                      }}
                    >
                      {g.parts
                        .filter((n) => allows(edit.kind, n))
                        .map((n) => (
                          <option key={n.id} value={n.id}>
                            {n.name}
                          </option>
                        ))}
                    </select>
                    <label className="cx-check">
                      <input
                        type="checkbox"
                        checked={edit.on}
                        onChange={() => update(idx, { ...edit, on: !edit.on })}
                      />
                      Enabled
                    </label>
                    <Range
                      label="Starts at"
                      min={0}
                      max={120 - edit.duration}
                      unit=" s"
                      value={edit.start}
                      change={(start) => update(idx, { ...edit, start })}
                    />
                    <Range
                      label="Duration"
                      min={1}
                      max={120 - edit.start}
                      unit=" s"
                      value={edit.duration}
                      change={(duration) => update(idx, { ...edit, duration })}
                    />
                    <Range
                      label="Blast radius"
                      min={1}
                      max={100}
                      unit="%"
                      value={edit.radius}
                      change={(radius) => update(idx, { ...edit, radius })}
                    />
                    {strength(edit.kind) && (
                      <Range
                        label={strength(edit.kind)![0]}
                        min={strength(edit.kind)![1]}
                        max={strength(edit.kind)![2]}
                        value={edit.power}
                        change={(power) => update(idx, { ...edit, power })}
                      />
                    )}
                    <div className="cx-row">
                      <button
                        className="btn"
                        disabled={draft.faults.length >= 24}
                        onClick={() => append({ ...edit })}
                      >
                        Duplicate
                      </button>
                      <button
                        className="btn"
                        onClick={() => {
                          set({
                            ...draft,
                            free: true,
                            faults: draft.faults.filter((_, j) => j !== idx),
                          })
                          index(0)
                        }}
                      >
                        Remove
                      </button>
                    </div>
                    <button
                      className="btn"
                      disabled={busy || at >= 119 || input.faults.length >= 24}
                      onClick={() =>
                        launch(
                          2,
                          {
                            ...input,
                            free: true,
                            faults: [
                              ...input.faults,
                              {
                                ...edit,
                                on: true,
                                start: at + 1,
                                duration: Math.min(edit.duration, 119 - at),
                              },
                            ],
                          },
                          at + 1,
                        )
                      }
                    >
                      Inject now in C
                    </button>
                  </>
                )}
                <button
                  className="btn"
                  disabled={busy || at >= 119}
                  onClick={() =>
                    launch(
                      2,
                      {
                        ...input,
                        free: true,
                        faults: input.faults.map((z) =>
                          active(z, at) ? { ...z, duration: at + 1 - z.start } : z,
                        ),
                      },
                      at + 1,
                    )
                  }
                >
                  Clear active faults in C
                </button>
              </>
            ) : panel === 2 ? (
              <>
                <h2>
                  <ShieldCheck />
                  Resilience shield
                </h2>
                <div className="cx-row">
                  {['Original', 'Protected'].map((v, i) => (
                    <button
                      key={v}
                      className="btn"
                      onClick={() =>
                        set({
                          ...draft,
                          p: i
                            ? {
                                ...policy(true),
                                success: p.success,
                                latency: p.latency,
                                credits: p.credits,
                                recovery: p.recovery,
                                stop: p.stop,
                              }
                            : initial.p,
                        })
                      }
                    >
                      {v}
                    </button>
                  ))}
                </div>
                {slider('api')}
                {slider('db')}
                {keys.map((k) => (
                  <div key={k}>
                    <label className="cx-check">
                      <input
                        type="checkbox"
                        checked={p[k]}
                        onChange={() => adjust({ [k]: !p[k] })}
                      />
                      {shields[k]}
                    </label>
                    <p>{notes[k]}</p>
                    {p[k] &&
                      (k === 'budget'
                        ? slider('retry')
                        : k === 'limit'
                          ? slider('rate')
                          : k === 'breaker'
                            ? slider('threshold')
                            : null)}
                  </div>
                ))}
              </>
            ) : (
              <>
                <h2>What if this never happened?</h2>
                <p>
                  Remove one or more faults from the displayed run. Traffic stays the same unless
                  you remove a traffic change.
                </p>
                {input.faults.map(
                  (z, i) =>
                    z.on && (
                      <label className="cx-check" key={i}>
                        <input
                          type="checkbox"
                          checked={omit.includes(i)}
                          onChange={() =>
                            exclude(omit.includes(i) ? omit.filter((x) => x !== i) : [...omit, i])
                          }
                        />
                        {z.kind} · {z.start}s
                      </label>
                    ),
                )}
                <button
                  className="btn"
                  disabled={!omit.length || busy}
                  onClick={() => {
                    const dest = slot === 2 ? 1 : 2
                    launch(dest, {
                      ...input,
                      free: true,
                      faults: input.faults.filter((_, i) => !omit.includes(i)),
                    })
                    show(4)
                  }}
                >
                  Replay without selected
                </button>
                <p>
                  Compare the two runs at the same time. Removing a trigger measures its effect in
                  this particular combination.
                </p>
              </>
            )}
            {!hidden && (
              <div className="cx-draft">
                <b>Experiment draft · {draft.faults.filter((z) => z.on).length} active rules</b>
                <div className="cx-row">
                  {[1, 2].map((i) => (
                    <button
                      key={i}
                      className={'btn' + (i === 1 ? ' primary' : '')}
                      disabled={busy}
                      onClick={() => launch(i, draft)}
                    >
                      Run as {'ABC'[i]}
                    </button>
                  ))}
                </div>
                <button
                  className="btn"
                  disabled={busy || at === 119 || input.actions.length >= 24}
                  onClick={() =>
                    launch(
                      2,
                      {
                        ...input,
                        actions: [...input.actions.filter((a) => a.at <= at), { at: at + 1, p }],
                      },
                      at + 1,
                    )
                  }
                >
                  Apply shield live in C
                </button>
                <p>
                  Runs start from zero and open at this time. Live changes begin next second on the
                  displayed run.
                </p>
                <button
                  className="cx-link"
                  onClick={() => {
                    set(initial)
                    index(0)
                  }}
                >
                  Reset draft
                </button>
              </div>
            )}
            {!hidden && (
              <details>
                <summary>Save or import experiment</summary>
                <p>
                  Save the draft to one local slot, or download it as JSON. For a live repair, copy
                  the displayed run to the draft first.
                </p>
                <button
                  className="btn"
                  onClick={() => {
                    set({ ...input, free: true })
                    index(0)
                    message('Run copied')
                  }}
                >
                  Copy run to draft
                </button>
                <button
                  className="btn"
                  onClick={() => {
                    try {
                      localStorage.setItem(library, JSON.stringify(file))
                      message('Saved on this device')
                    } catch {
                      fail('Storage unavailable. Export JSON instead.')
                    }
                  }}
                >
                  <Save />
                  Save draft
                </button>
                <button
                  className="btn"
                  onClick={() => {
                    try {
                      restore(localStorage.getItem(library) ?? 'null')
                    } catch {
                      fail('Local storage unavailable. Import JSON instead.')
                    }
                  }}
                >
                  <FolderOpen />
                  Load saved draft
                </button>
                <button className="btn" onClick={() => downloadJSON(file, 'benchrift-chaos')}>
                  <Download />
                  Export experiment
                </button>
                <label>
                  Import experiment
                  <input
                    type="file"
                    aria-label="Import experiment"
                    accept=".json"
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      if (file && file.size <= 300000) restore(await file.text())
                      else fail('Choose a file under 300 KB.')
                    }}
                  />
                </label>
                <p role="status">{saved}</p>
              </details>
            )}
          </aside>
        </div>
      </div>
      <p className="cx-foot">
        Local simulation · Rates cover one second. Lines show the full replay. Credits are
        fictional. Export the report before leaving.
      </p>
      {report && (
        <ChaosReport
          runs={runs}
          close={() => compare(false)}
          prediction={predict}
          diagnosis={diagnosis}
        />
      )}
    </main>
  )
}
