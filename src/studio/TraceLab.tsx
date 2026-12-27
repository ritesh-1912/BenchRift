import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ChartNoAxesCombined,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Waypoints,
} from 'lucide-react'
import {
  achieved,
  basic,
  baseline,
  causes,
  coverage,
  diagnose,
  duration,
  incidents,
  ms,
  observed,
  replay,
  stats,
  studioRun,
  type Case,
  type Custom,
  type Lens,
  type Plan,
  type Pin,
  type Run,
} from './tracing'
import type { Graph } from './graph'
import type { Incident } from './engine'
import { ServiceMap, Metrics, LogView, Waterfall, Pool, type Scope } from './TraceViews'
import {
  BoardControls,
  FixControls,
  LensControls,
  Instrument,
  empty,
  type Board,
} from './TraceControls'
import { TraceReport } from './TraceReport'
import './trace.css'

type Props = { exit: () => void; design?: Custom; save?: (g: Graph) => void }
type Panel = 'Lens' | 'Board' | 'Repair' | 'Design'
const tabs = ['Waterfall', 'Logs', 'Metrics', 'Connections', 'Requests'] as const
const key = (s: string) => 'benchrift.trace.board.1.' + s
function savedBoard(name: string): Board {
  try {
    const b = JSON.parse(localStorage.getItem(key(name)) ?? 'null') as Board
    if (
      b &&
      typeof b.notes === 'string' &&
      Array.isArray(b.pins) &&
      b.pins.length <= 24 &&
      b.pins.every(
        (p) => p && typeof p.label === 'string' && Number.isInteger(p.id) && Number.isInteger(p.at),
      ) &&
      Array.isArray(b.choices) &&
      b.choices.every((v) => typeof v === 'string' && Object.hasOwn(causes, v))
    )
      return { ...b, tested: false }
  } catch {
    /* Storage may be disabled. */
  }
  return empty
}
function Requests({ run, lens, choose }: { run: Run; lens: Lens; choose: (id: number) => void }) {
  const [filter, set] = useState('Slowest'),
    [query, search] = useState(''),
    [offset, move] = useState(0)
  const rows = useMemo(
    () =>
      run.traces
        .filter(
          (r) =>
            ('br-' + r.id).includes(query.toLowerCase()) &&
            (filter === 'Errors'
              ? r.error
              : filter === 'Captured'
                ? observed(r, lens).length > 0
                : filter === 'Slow only'
                  ? duration(r) >= 1000
                  : true),
        )
        .sort((a, b) => (filter === 'Arrival' ? a.start - b.start : duration(b) - duration(a))),
    [run, lens, filter, query],
  )
  const start = Math.min(offset, Math.max(0, Math.floor((rows.length - 1) / 40) * 40))
  return (
    <div className="tr-pane">
      <div className="lp-row tr-filter">
        <input
          aria-label="Find request"
          placeholder="Trace ID"
          value={query}
          onChange={(e) => {
            search(e.target.value)
            move(0)
          }}
        />
        <select
          aria-label="Request filter"
          value={filter}
          onChange={(e) => {
            set(e.target.value)
            move(0)
          }}
        >
          {['Slowest', 'Arrival', 'Captured', 'Slow only', 'Errors'].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <small>{rows.length} matches</small>
        <button className="btn" disabled={!start} onClick={() => move(start - 40)}>
          Previous
        </button>
        <button
          className="btn"
          disabled={start + 40 >= rows.length}
          onClick={() => move(start + 40)}
        >
          Next
        </button>
      </div>
      <div className="tr-events">
        {rows.slice(start, start + 40).map((r) => (
          <button className="tr-request" key={r.id} onClick={() => choose(r.id)}>
            <b>BR-{r.id}</b>
            <small>Start {ms(r.start)}</small>
            <span>
              {r.error ? 'Error' : 'Success'} · {ms(duration(r))}
            </span>
            <small>{observed(r, lens).length ? 'Captured' : 'Skipped'}</small>
          </button>
        ))}
      </div>
    </div>
  )
}
export default function TraceLab(props: Props) {
  const [kind, change] = useState<Case>('pool')
  return <Workspace key={kind} {...props} kind={kind} change={change} />
}
const faultFor = (target: string): Incident => ({ target, mode: 'outage', start: 0, end: 5 })
function Workspace({
  exit,
  design,
  save,
  kind,
  change,
}: Props & { kind: Case; change: (k: Case) => void }) {
  const [g, graph] = useState(design?.g)
  const [target, targetNode] = useState(design?.target ?? '')
  const node = g?.parts.find((n) => n.id === target)
  const [fault, inject] = useState(() => faultFor(target))
  const [faults, record] = useState<(Incident | null)[]>([null, null, null])
  const [tab, view] = useState<(typeof tabs)[number]>('Waterfall')
  const [panel, open] = useState<Panel>(g ? 'Design' : 'Lens')
  const [lens, setLens] = useState<Lens>(basic)
  const [draft, edit] = useState<Plan>(baseline)
  const [guided, guide] = useState(true)
  const [report, show] = useState(false)
  const boardKey = design?.target ?? kind
  const [board, update] = useState(() => savedBoard(boardKey))
  const [saved, status] = useState('')
  const [branch, switchTo] = useState(0)
  const [id, focus] = useState(g ? 1 : 1042)
  const [selected, select] = useState('inv')
  const [t, time] = useState(0)
  const [playing, play] = useState(false)
  const [speed, pace] = useState(kind === 'sale' ? 10 : 2)
  const a = useMemo(() => (design ? studioRun(design) : replay(kind)), [design, kind])
  const [runs, setRuns] = useState<(Run | null)[]>([a, null, null])
  const run = runs[branch]!
  const r = run.traces.find((v) => v.id === id) ?? run.traces[0]
  const list = useMemo(() => observed(r, lens, g), [r, lens, g])
  const metrics = useMemo(() => stats(run.traces), [run])
  const counts = useMemo(() => coverage(run, lens, g), [run, lens, g])
  const original = useMemo(
    () => (run === a ? counts : coverage(a, lens, g)),
    [run, a, lens, g, counts],
  )
  const correct = !g && board.tested && diagnose(board.pins, board.choices, kind, original.evidence)
  const won = useMemo(
    () =>
      correct && branch !== 0 && achieved(kind, run, Math.max(counts.credits, original.credits)),
    [correct, branch, kind, run, counts, original],
  )
  const done = t >= run.end
  const pauseAt =
    guided && !branch && !g ? Math.min(r.start + Math.floor(duration(r) / 2), r.end) : 0
  const eventTimes = useMemo(
    () =>
      [...new Set([0, run.end, r.start, r.end, ...list.flatMap((s) => [s.start, s.end])])].sort(
        (x, y) => x - y,
      ),
    [run, r, list],
  )
  useEffect(() => {
    if (!playing) return
    const next = Math.min(run.end, t + 50 * speed, pauseAt > t ? pauseAt : Infinity)
    const timer = setTimeout(() => {
      time(next)
      if (next === pauseAt || next === run.end) play(false)
    }, 50)
    return () => clearTimeout(timer)
  }, [run, t, playing, speed, pauseAt])
  function seek(n: number) {
    play(false)
    time(Math.max(0, Math.min(run.end, n)))
  }
  function toggle() {
    if (done) time(0)
    play(!playing)
  }
  function jump(id: number, k = 'root', at?: number) {
    const trace = run.traces.find((x) => x.id === id)
    if (!trace) return
    focus(id)
    seek(at ?? trace.start)
    select(k)
    view('Waterfall')
  }
  function set(b: Board) {
    update(b)
    status('')
  }
  function pin(p: Pin) {
    play(false)
    open('Board')
    if (board.pins.some((v) => v.id === p.id && v.label === 'ABC'[branch] + ' · ' + p.label)) return
    set({
      ...board,
      pins: [
        ...board.pins.slice(-23),
        { ...p, label: 'ABC'[branch] + ' · ' + p.label, cause: branch ? undefined : p.cause },
      ],
      tested: false,
    })
  }
  function apply(k: 1 | 2) {
    const incident = { ...fault, boost: k === 2 }
    const result = design ? studioRun({ ...design, incident }) : replay(kind, draft)
    record(faults.map((v, i) => (i === k ? incident : v)))
    setRuns(runs.map((v, i) => (i === k ? result : v)))
    switchTo(k)
    time(0)
    play(true)
    view('Waterfall')
    select('root')
  }
  const scope: Scope = {
    run,
    r,
    list,
    lens,
    t,
    seek,
    selected,
    pick: (s) => {
      select(s.key)
      view('Waterfall')
      seek(s.start)
    },
    pin,
    g,
  }
  const title = g ? 'Trace Lab' : incidents[kind].title
  const sections: Panel[] = g ? ['Design', 'Lens', 'Board'] : ['Lens', 'Board', 'Repair']
  const hint = won
    ? 'Investigation solved. Compare outcomes to review the evidence and print your postmortem.'
    : branch
      ? correct
        ? 'Check the targets. Compare latency, errors, monitoring cost and export completion.'
        : 'Return to A to pin evidence and test your hypothesis.'
      : !lens.detail
        ? 'Enable internal service spans in the lens.'
        : !list.length
          ? 'This trace was skipped. Select a captured request or change sampling.'
          : kind === 'pool' && lens.pool
            ? 'Open Connections during the wait. Inspect who holds a slot, then pin the owner.'
            : incidents[kind].hint
  return (
    <main className="wrap br-studio lp tr" data-playing={playing}>
      <div className="fl-title">
        <button
          className="icon"
          aria-label={g ? 'Back to design' : 'Back to Studio'}
          onClick={exit}
        >
          <ArrowLeft />
        </button>
        <h1>{title}</h1>
        <span>{g ? g.name : 'Trace Lab'}</span>
        <div className="fl-right">
          {!g && (
            <button className="btn" aria-pressed={guided} onClick={() => guide(!guided)}>
              <Lightbulb />
              Guided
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
            {playing ? <Pause /> : done ? <RotateCcw /> : <Play />}
            {playing ? 'Pause' : done ? 'Replay' : t ? 'Resume' : 'Start incident'}
          </button>
        </div>
      </div>
      {!g && (
        <div className="fl-goal">
          <Waypoints />
          {incidents[kind].goal}
          <b aria-live="polite">
            {won ? 'Challenge passed' : correct ? 'Diagnosis supported' : 'Investigating'}
          </b>
        </div>
      )}
      <div className="st-frame">
        <div className="lp-stats">
          <div className="lp-product">
            <span>
              <strong>
                BR-{r.id} · {ms(duration(r))}
              </strong>
              <small>{metrics.requests.toLocaleString('en-US')} requests · Full replay</small>
            </span>
          </div>
          {(
            [
              ['P50', metrics.p50],
              ['P95', metrics.p95],
              ['P99', metrics.p99],
              ['Maximum', metrics.max],
            ] as const
          ).map(([k, v]) => (
            <div key={k}>
              <small>{k}</small>
              <b>{lens.metrics ? ms(v) : '—'}</b>
            </div>
          ))}
          <div>
            <small>Error rate</small>
            <b>{lens.metrics ? +metrics.errorRate.toFixed(2) + '%' : '—'}</b>
          </div>
        </div>
        <div className="lp-layout">
          <section className="lp-stage">
            <div className="lp-row lp-tabs">
              {runs.map((v, i) => (
                <button
                  key={i}
                  aria-pressed={branch === i}
                  disabled={!v}
                  onClick={() => {
                    if (v) {
                      switchTo(i)
                      seek(Math.min(t, v.end))
                      select('root')
                    }
                  }}
                >
                  {['A · Original', 'B · Test', 'C · Test'][i]}
                </button>
              ))}
              <small>
                {counts.captured} captured · {counts.credits} credits
                {branch > 0 && kind === 'sale' && !g
                  ? ' · A budget ' + original.credits + '/100'
                  : ''}
              </small>
              <button
                onClick={() => {
                  play(false)
                  view('Requests')
                }}
              >
                Find trace
              </button>
            </div>
            <ServiceMap
              scope={scope}
              open={() => {
                play(false)
                view('Connections')
              }}
            />
            <div className="lp-row lp-transport">
              <button
                className="icon"
                aria-label="Previous event"
                disabled={!t}
                onClick={() => seek(eventTimes.filter((n) => n < t).at(-1) ?? 0)}
              >
                <SkipBack />
              </button>
              <button
                className="icon"
                aria-label={playing ? 'Pause timeline' : 'Play timeline'}
                onClick={toggle}
              >
                {playing ? <Pause /> : <Play />}
              </button>
              <button
                className="icon"
                aria-label="Next event"
                disabled={done}
                onClick={() => seek(eventTimes.find((n) => n > t) ?? run.end)}
              >
                <SkipForward />
              </button>
              <input
                type="range"
                aria-label="Incident time"
                min="0"
                max={run.end}
                value={t}
                aria-valuetext={ms(t)}
                onChange={(e) => seek(e.target.valueAsNumber)}
              />
              <b>{ms(t)}</b>
              <select
                aria-label="Playback speed"
                value={speed}
                onChange={(e) => pace(Number(e.target.value))}
              >
                {[0.25, 0.5, 1, 2, 5, 10, 20, 50].map((v) => (
                  <option key={v} value={v}>
                    {v}×
                  </option>
                ))}
              </select>
            </div>
            <div className="lp-row lp-tabs tr-tabs">
              {tabs
                .filter((k) => !g || k !== 'Connections')
                .map((k) => (
                  <button
                    key={k}
                    aria-pressed={tab === k}
                    onClick={() => {
                      play(false)
                      view(k)
                    }}
                  >
                    {k}
                  </button>
                ))}
            </div>
            {tab === 'Waterfall' ? (
              <Waterfall scope={scope} />
            ) : tab === 'Connections' ? (
              <Pool scope={scope} />
            ) : tab === 'Metrics' ? (
              <Metrics scope={scope} />
            ) : tab === 'Logs' ? (
              <LogView scope={scope} jump={jump} />
            ) : (
              <Requests run={run} lens={lens} choose={jump} />
            )}
            {guided && !g && (
              <div className="lp-guide">
                <div className="lp-row">
                  <Lightbulb />
                  <span>{hint}</span>
                </div>
              </div>
            )}
          </section>
          <aside className="lp-controls">
            {!g && (
              <label className="lp-field">
                Experiment
                <select value={kind} onChange={(e) => change(e.target.value as Case)}>
                  {Object.entries(incidents).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="lp-row lp-tabs">
              {sections.map((k) => (
                <button
                  key={k}
                  aria-pressed={panel === k}
                  onClick={() => {
                    play(false)
                    open(k)
                  }}
                >
                  {k}
                </button>
              ))}
            </div>
            {panel === 'Lens' ? (
              <LensControls {...{ lens, run, g }} set={setLens} count={counts} />
            ) : panel === 'Board' ? (
              <BoardControls
                {...{ kind, board, set, correct, guided, saved }}
                custom={!!g}
                save={() => {
                  try {
                    localStorage.setItem(key(boardKey), JSON.stringify(board))
                    status('Investigation saved')
                  } catch {
                    status('Storage unavailable. Export a report to keep this investigation.')
                  }
                }}
                go={(p) => {
                  const i = 'ABC'.indexOf(p.label[0])
                  const target = runs[i] ? i : 0
                  switchTo(target)
                  focus(p.id)
                  play(false)
                  time(Math.min(p.at, runs[target]!.end))
                  view(p.cause === 'hold' ? 'Connections' : 'Waterfall')
                }}
              />
            ) : panel === 'Repair' ? (
              <FixControls {...{ kind, draft, apply }} set={edit} />
            ) : g && node && save ? (
              <Instrument
                {...{ g, node, apply, fault }}
                choose={(id) => {
                  targetNode(id)
                  inject(faultFor(id))
                }}
                setFault={inject}
                save={() => {
                  save(g)
                  exit()
                }}
                update={(m) =>
                  graph({
                    ...g,
                    parts: g.parts.map((p) => (p === node ? { ...p, monitor: m } : p)),
                  })
                }
              />
            ) : null}
          </aside>
        </div>
      </div>
      <p className="lp-foot">
        Browser simulation · Trace times are relative to request start. The playhead and logs use
        incident time. Changing the lens reprocesses the full run.
      </p>
      {report && (
        <TraceReport
          {...{ scope, kind, board, runs, correct, faults, load: design?.load }}
          close={() => show(false)}
        />
      )}
    </main>
  )
}
