import { useMemo, useState, useRef, useEffect } from 'react'
import {
  ArrowLeft,
  Lightbulb,
  ChartNoAxesCombined,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Network,
} from 'lucide-react'
import { type Graph, type Load } from './graph'
import { simulate } from './engine'
import { layout, preset, lessons, type Plan } from './placement'
import { script, type Input, type Run, type Request } from './reshuffle'
import { Stage, fmt, ms, pct } from './ReshuffleViews'
import { Settings, Report } from './ReshuffleControls'
import './trace.css'
import './reshuffle.css'

type Props = {
  exit: () => void
  design?: { g: Graph; load: Load; target: string }
  save?: (p: Plan) => void
}
function fromDesign({ g, load, target }: NonNullable<Props['design']>): Input {
  const get = (id: string) => g.parts.find((n) => n.id === id)!
  const hub = get(target)
  const servers = g.wires.filter((w) => w.from === target).map((w) => get(w.to))
  const signals = g.wires
    .filter((w) => w.to === target && w.port === 'control')
    .map((w) => get(w.from).kind)
  const p = { ...(hub.distribution ?? preset(0, hub.kind === 'hash' ? 2 : 0)) }
  if (!hub.distribution && hub.kind !== 'hash') p.method = 'Round robin'
  if (signals.includes('registry')) p.push = true
  if (signals.includes('checker')) p.probe = 100
  const arrivals: number[] = []
  for (const r of simulate(g, load).requests) {
    const v = r.visits.find((v) => v.part === target)
    if (v) arrivals[v.entry - 1] = (arrivals[v.entry - 1] ?? 0) + 1
  }
  return {
    lesson: 0,
    actions: [],
    p,
    design: {
      name: hub.name,
      rates: servers.map((n) => n.rate),
      names: servers.map((n) => n.name),
      arrivals,
    },
  }
}
export default function ReshuffleLab(props: Props) {
  const [lesson, choose] = useState(0)
  const input = useMemo(
    () =>
      props.design
        ? fromDesign(props.design)
        : { lesson, p: preset(lesson), actions: script(lesson) },
    [props.design, lesson],
  )
  if (input.design && !input.design.arrivals.length)
    return (
      <main className="wrap br-studio">
        <button className="btn" onClick={props.exit}>
          Back to design
        </button>
        <p>No requests reached this router. Check upstream connections.</p>
      </main>
    )
  return <Room key={lesson} {...props} initial={input} change={choose} />
}
function Room({
  initial,
  save,
  exit,
  change,
}: Props & { initial: Input; change: (n: number) => void }) {
  const { design, lesson } = initial
  const [runs, store] = useState<(Run | null)[]>([null, null, null]),
    [branch, select] = useState(0)
  const [draft, set] = useState<Input>(() =>
    design ? initial : { ...initial, p: preset(lesson, 1) },
  )
  const [t, move] = useState(0),
    [playing, play] = useState(false),
    [speed, rate] = useState(1),
    [guided, guide] = useState(!design)
  const [router, selectRouter] = useState(0),
    [server, inspect] = useState(0),
    [k, key] = useState(0),
    [person, pick] = useState(0)
  const [tab, view] = useState('Ownership'),
    [report, show] = useState(false)
  const [busy, work] = useState(true),
    [error, fail] = useState('')
  const worker = useRef<Worker | null>(null)
  useEffect(() => {
    const w = new Worker(new URL('./reshuffle.worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    w.onmessage = ({ data }) => {
      work(false)
      if (data.error) {
        fail(data.error)
        return
      }
      const result = data.run as Run
      store((prev) => prev.map((v, i) => (i === data.branch ? result : v)))
      select(data.branch)
      move((old) => Math.min(old, result.frames.at(-1)!.at))
      pick(0)
    }
    w.onerror = () => {
      work(false)
      fail('Routing worker stopped. Reopen the incident to try again.')
    }
    w.postMessage({ branch: 0, input: initial })
    return () => w.terminate()
  }, [initial])
  const run = runs[branch],
    p = run?.input.p ?? initial.p
  const last = run?.frames.at(-1)?.at ?? 10000
  const f = run?.frames[Math.min(t, last) / 100]
  const first = run?.startMask ?? 7
  const mask = f?.routes[router] ?? first
  const now = useMemo(() => layout(p, mask), [p, mask])
  const original = useMemo(() => layout(p, first), [p, first])
  const pause = guided && !run?.input.sandbox ? 3900 : -1
  useEffect(() => {
    if (!playing) return
    const end = t < pause ? pause : last
    const timer = setInterval(() => move((time) => Math.min(end, time + 100)), 100 / speed)
    return () => clearInterval(timer)
  }, [playing, last, pause, speed])
  useEffect(() => {
    if (t === pause || t >= last) play(false)
  }, [t, pause, last])
  const seek = (at: number) => {
    pick(0)
    play(false)
    move(Math.max(0, Math.min(last, at)))
  }
  const toggle = () => {
    if (t === last) move(0)
    pick(0)
    play(!playing)
  }
  const choose = (n: number) => {
    key(n)
    pick(0)
  }
  const open = (s: string) => {
    view(s)
    play(false)
  }
  const follow = (r: Request) => {
    choose(r.k)
    selectRouter(r.router)
    seek(r.at)
    pick(r.id)
    open('Trace')
  }
  const launch = (i: number) => {
    play(false)
    work(true)
    fail('')
    worker.current?.postMessage({ input: draft, branch: i })
  }
  if (!run || !f)
    return (
      <main className="wrap br-studio">
        <button className="btn" onClick={exit}>
          Back
        </button>
        <p role="status">{error || 'Assigning 10,000 products…'}</p>
      </main>
    )
  const stops = [
    ...new Set([0, 3900, 4000, 5000, 6000, 7000, 10000, last, ...run.events.map((e) => e.at)]),
  ]
    .filter((a) => a <= last)
    .sort((a, b) => a - b)
  const free = !!design || run.input.sandbox
  const title = design?.name ?? lessons[lesson][0]
  const stats = run.stats
  const offer = lesson === 0 && t === 3900
  const hint =
    t < 3900
      ? 'Follow SKU-1042. Guided playback pauses just before the incident.'
      : t === 3900 && lesson === 0
        ? 'A fourth server adds 600 requests/s. What will happen to the copies on A, B and C?'
        : lesson === 0 && stats.won
          ? 'Check the trade-off in Compare outcomes. Did fewer keys move, or did the longest queue shrink?'
          : lesson === 0 && p.method === 'Consistent hashing' && p.vnodes === 1
            ? 'D owns fewer keys than its fair share. Try 64 virtual nodes to give each server more positions.'
            : lessons[lesson][2]
  return (
    <main className="wrap br-studio lp tr hm" data-playing={playing}>
      <div className="fl-title">
        <button
          className="icon"
          aria-label={design ? 'Back to design' : 'Back to Studio'}
          onClick={exit}
        >
          <ArrowLeft />
        </button>
        <h1>{title}</h1>
        <span>Routing Lab</span>
        <div className="fl-right">
          {!design && (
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
            {playing ? <Pause /> : <Play />}
            {playing ? 'Pause' : t === last ? 'Replay' : t ? 'Resume' : 'Start incident'}
          </button>
        </div>
      </div>
      <div className="fl-goal">
        <Network />
        {free
          ? 'Simulated traffic · change membership and compare routing decisions.'
          : lessons[lesson][1]}
        <b aria-live="polite">
          {free ? 'Free play' : stats.won ? 'Challenge passed' : 'Investigating'}
        </b>
      </div>
      <div className="st-frame">
        <div className="lp-stats">
          {[
            ['Keys moved', stats.changes === null ? 'Dynamic' : fmt(stats.changes)],
            ['Cache hits', pct((stats.hits * 100) / stats.total)],
            ['DB reads', fmt(stats.queries)],
            ['Peak reads/s', fmt(stats.peak)],
            ['P95 latency', ms(stats.p95)],
            ['Within 500 ms', pct(stats.onTime)],
          ].map(([s, v], i) => (
            <div key={s}>
              <small>{s}</small>
              <b
                className={
                  i === 0
                    ? 'hm-purple'
                    : i === 5
                      ? stats.onTime < 99
                        ? 'lp-red'
                        : 'lp-green'
                      : i === 3 && stats.peak > p.db
                        ? 'lp-red'
                        : ''
                }
              >
                {v}
              </b>
            </div>
          ))}
        </div>
        <div className="lp-layout">
          <section className="lp-stage">
            <div className="lp-row lp-tabs hm-branches">
              {runs.map((r, i) => (
                <button
                  key={i}
                  disabled={!r || busy}
                  aria-pressed={branch === i}
                  onClick={() => {
                    if (r) {
                      play(false)
                      pick(0)
                      select(i)
                      move(Math.min(t, r.frames.at(-1)!.at))
                    }
                  }}
                >
                  {'ABC'[i]} · {r ? (i === 0 ? 'Original' : r.input.p.method) : 'Empty'}
                </button>
              ))}
              <small>Full replay above · {p.method}</small>
            </div>
            <div className="lp-row lp-transport">
              <button
                className="icon"
                aria-label="Previous event"
                disabled={!t}
                onClick={() => seek(stops.filter((n) => n < t).at(-1) ?? 0)}
              >
                <SkipBack />
              </button>
              <button className="icon" aria-label="Play or pause" onClick={toggle}>
                {playing ? <Pause /> : <Play />}
              </button>
              <button
                className="icon"
                aria-label="Next event"
                disabled={t === last}
                onClick={() => seek(stops.find((n) => n > t) ?? last)}
              >
                <SkipForward />
              </button>
              <input
                aria-label="Incident time"
                type="range"
                min="0"
                max={last}
                step={100}
                value={t}
                aria-valuetext={ms(t)}
                onChange={(e) => seek(+e.target.value)}
              />
              <b>{ms(t)}</b>
              <select
                aria-label="Playback speed"
                value={speed}
                onChange={(e) => rate(+e.target.value)}
              >
                {[0.25, 0.5, 1, 2, 5].map((v) => (
                  <option key={v} value={v}>
                    {v}×
                  </option>
                ))}
              </select>
            </div>
            {guided && !free && (
              <div className="lp-guide">
                <div className="lp-row">
                  <Lightbulb />
                  <span>{hint}</span>
                  <button
                    className="btn"
                    onClick={() => seek(offer ? 4000 : run.firstSplit >= 0 ? run.firstSplit : 4000)}
                  >
                    {offer
                      ? 'Add Server D'
                      : run.firstSplit >= 0
                        ? 'Router split'
                        : 'Jump to incident'}
                  </button>
                </div>
              </div>
            )}
            <Stage
              {...{
                run,
                f,
                router,
                selectRouter,
                k,
                choose,
                now,
                original,
                seek,
                tab,
                open,
                server,
                inspect,
                person,
                follow,
              }}
            />
            {(busy || error) && (
              <p className="hm-foot" role="status">
                {error || 'Calculating routes…'}
              </p>
            )}
          </section>
          <Settings
            {...{ run, input: draft, set, server, inspect, busy, launch, save, lesson: change }}
          />
        </div>
      </div>
      <p className="lp-foot">
        Browser simulation · Full-run totals above, live steps below. A stays intact. Export before
        switching challenges or leaving.{' '}
        {design ? 'Saving keeps the draft policy. Ordinary Studio retains fixed membership.' : ''}
      </p>
      {report && <Report runs={runs} k={k} close={() => show(false)} />}
    </main>
  )
}
