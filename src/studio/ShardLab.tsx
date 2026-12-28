import { useState, useEffect, useMemo, useRef } from 'react'
import {
  ArrowLeft,
  Database,
  ChartNoAxesCombined,
  Lightbulb,
  Play,
  Pause,
  SkipBack,
  SkipForward,
} from 'lucide-react'
import { type Graph, type Load } from './graph'
import { simulate } from './engine'
import { initial, investigations, type Config, type Mission } from './shardPlan'
import { duration, type Migration } from './migration'
import { ShardView } from './ShardViews'
import { fmt, ms, Panel, ShardReport, normalize } from './ShardControls'
import { ShardSQLLab } from './ShardSQLLab'
import './trace.css'
import './shard.css'
type Props = {
  design?: { g: Graph; load: Load; target: string }
  exit: () => void
  save?: (p: Config) => void
}
function fromDesign({ g, load, target }: NonNullable<Props['design']>) {
  const node = g.parts.find((n) => n.id === target)!
  const input = initial(0)
  const signals = g.wires
    .filter((w) => w.to === target && w.port === 'control')
    .map((w) => g.parts.find((n) => n.id === w.from)?.kind)
  const p = { ...(node.partitioning ?? input.p) }
  if (signals.includes('cdc')) {
    p.mode = 'Live CDC'
    p.verify = true
    p.fence = true
  }
  if (signals.includes('mover')) {
    p.checkpoint = true
    p.workers = 2
  }
  const counts = Array<number>(10).fill(0)
  for (const r of simulate(g, load).requests) {
    const v = r.visits.find((v) => v.part === target)
    if (v) counts[(v.entry - 1) % 10]++
  }
  return normalize({ ...input, p, custom: { name: node.name, load: counts } })
}
export default function ShardLab(props: Props) {
  const [lesson, change] = useState(0)
  const start = useMemo(
    () => (props.design ? fromDesign(props.design) : initial(lesson)),
    [lesson, props.design],
  )
  if (start.custom && !start.custom.load.some(Boolean))
    return (
      <main className="wrap br-studio">
        <button className="btn" onClick={props.exit}>
          Back to design
        </button>
        <p>No requests reached this component. Check the upstream route.</p>
      </main>
    )
  return <Room key={lesson} {...props} start={start} change={change} />
}
function Room({
  start,
  exit,
  save,
  change,
}: Props & { start: Mission; change: (n: number) => void }) {
  const [runs, store] = useState<(Migration | null)[]>([null, null, null]),
    [slot, select] = useState(0)
  const [draft, set] = useState(start)
  const [busy, work] = useState(true),
    [error, fail] = useState('')
  const [t, move] = useState(0),
    [playing, play] = useState(false),
    [speed, rate] = useState(1),
    [guided, guide] = useState(!start.custom)
  const [tab, view] = useState('Data map'),
    [report, show] = useState(false)
  const worker = useRef<Worker | null>(null)
  useEffect(() => {
    const w = new Worker(new URL('./migration.worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    w.onmessage = ({ data }) => {
      work(false)
      if (data.error) {
        fail(data.error)
        return
      }
      store((old) => old.map((v, i) => (i === data.branch ? data.run : v)))
      select(data.branch)
    }
    w.onerror = () => {
      work(false)
      fail('The migration worker stopped. Reopen the incident.')
    }
    w.postMessage({ input: start, branch: 0 })
    return () => w.terminate()
  }, [start])
  const run = runs[slot]
  const atRisk = run?.stats.cut ?? -1
  const pause = guided && !run?.input.free ? (atRisk > 0 ? atRisk - 100 : 3000) : -1
  useEffect(() => {
    if (!playing) return
    const limit = t < pause ? pause : duration
    const id = setInterval(() => move((time) => Math.min(limit, time + 100)), 100 / speed)
    return () => clearInterval(id)
  }, [playing, speed, pause])
  useEffect(() => {
    if (t === duration || t === pause) play(false)
  }, [t, pause])
  const toggle = () => {
    if (t === duration) move(0)
    play(!playing)
  }
  const seek = (time: number) => {
    play(false)
    move(Math.min(duration, Math.max(0, time)))
  }
  const open = (name: string) => {
    play(false)
    view(name)
  }
  function launch(branch: number) {
    play(false)
    work(true)
    fail('')
    worker.current?.postMessage({ input: draft, branch })
  }
  if (!run)
    return (
      <main className="wrap br-studio">
        <button className="btn" onClick={exit}>
          Back
        </button>
        <p role="status">{error || 'Building customer records…'}</p>
      </main>
    )
  const { lesson, custom } = start
  const s = run.stats,
    f = run.frames[t / 100]
  const stops = [
    ...new Set([0, 1000, 1600, 3000, 5000, 10000, duration, pause, ...run.events.map((e) => e.at)]),
  ]
    .filter((v) => v >= 0)
    .sort((a, b) => a - b)
  const free = custom || run.input.free
  const explanation = [
    'Open Orders and step through the switch. Can Asha still find her receipt?',
    'A promotion concentrates traffic by city. Try Hybrid with City + ID.',
    'More customers are writing. Compare the write pause with Live CDC.',
    'Every report contacts every shard. Try Targeted and compare the queue.',
    'Inspect the worker outage, stale routing and duplicate delivery. Try Live with checkpoints.',
  ][lesson]
  const aid =
    lesson === 0 && t < pause
      ? 'Follow group 42. Guided playback stops just before the directory switches.'
      : explanation
  return (
    <main className="wrap br-studio lp tr sd" data-playing={playing}>
      <div className="fl-title">
        <button
          className="icon"
          aria-label={custom ? 'Back to design' : 'Back to Studio'}
          onClick={exit}
        >
          <ArrowLeft />
        </button>
        <h1>{custom?.name ?? investigations[lesson][0]}</h1>
        <span>Shard Lab</span>
        <div className="fl-right">
          {!custom && (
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
            {playing ? 'Pause' : t === duration ? 'Replay' : t ? 'Resume' : 'Start incident'}
          </button>
        </div>
      </div>
      <div className="fl-goal">
        <Database />
        {free
          ? 'Explore placement, contention and live changes with custom settings.'
          : investigations[lesson][1]}
        <b aria-live="polite">
          {free ? 'Free play' : s.won ? 'Challenge passed' : 'Investigating'}
        </b>
      </div>
      <div className="st-frame">
        <div className="lp-stats">
          {[
            ['Requests', fmt(s.requests)],
            ['P95 · replies', ms(s.overall)],
            ['Data copied', s.transferred + ' MB'],
            ['Write pause', ms(s.paused)],
            ['Writes missing', fmt(s.lost)],
            ['Duplicates', fmt(s.duplicates)],
          ].map(([label, value], i) => (
            <div key={label}>
              <small>{label}</small>
              <b
                className={
                  i >= 4 ? (value === '0' ? 'lp-green' : 'lp-red') : i === 2 ? 'sd-violet' : ''
                }
              >
                {value}
              </b>
            </div>
          ))}
        </div>
        <div className="lp-layout">
          <section className="lp-stage">
            <div className="lp-row lp-tabs sd-run">
              {runs.map((r, i) => (
                <button
                  key={i}
                  aria-pressed={i === slot}
                  disabled={!r || busy}
                  onClick={() => {
                    select(i)
                    play(false)
                  }}
                >
                  {'ABC'[i]} ·{' '}
                  {!r
                    ? 'Empty'
                    : !i
                      ? 'Original'
                      : lesson === 1
                        ? r.input.p.scheme
                        : lesson === 3
                          ? r.input.p.prune
                            ? 'Targeted'
                            : 'Scan all'
                          : r.input.p.mode}
                </button>
              ))}
              <small>Full replay above · {run.input.p.scheme}</small>
            </div>
            <div className="lp-row lp-transport">
              <button
                className="icon"
                aria-label="Previous event"
                disabled={!t}
                onClick={() => seek(stops.filter((v) => v < t).at(-1) ?? 0)}
              >
                <SkipBack />
              </button>
              <button className="icon" aria-label="Play or pause" onClick={toggle}>
                {playing ? <Pause /> : <Play />}
              </button>
              <button
                className="icon"
                aria-label="Next event"
                disabled={t === duration}
                onClick={() => seek(stops.find((v) => v > t) ?? duration)}
              >
                <SkipForward />
              </button>
              <input
                type="range"
                min={0}
                max={duration}
                step={100}
                value={t}
                aria-label="Incident time"
                aria-valuetext={ms(t)}
                onChange={(e) => seek(+e.target.value)}
              />
              <b>{ms(t)}</b>
              <select
                aria-label="Playback speed"
                value={speed}
                onChange={(e) => rate(+e.target.value)}
              >
                {[0.25, 0.5, 1, 2, 5, 10].map((v) => (
                  <option value={v} key={v}>
                    {v}×
                  </option>
                ))}
              </select>
            </div>
            {guided && !free && (
              <div className="lp-guide">
                <div className="lp-row">
                  <Lightbulb />
                  <span>{aid}</span>
                  {s.cut >= 0 ? (
                    <button className="btn" onClick={() => seek(s.cut)}>
                      Jump to switch
                    </button>
                  ) : (
                    <button className="btn" onClick={() => seek(10000)}>
                      Inspect load
                    </button>
                  )}
                </div>
              </div>
            )}
            <div className="lp-row lp-tabs sd-tabs">
              {['Data map', 'Migration', 'Orders', 'SQL Lab'].map((s) => (
                <button key={s} aria-pressed={tab === s} onClick={() => open(s)}>
                  {s}
                </button>
              ))}
            </div>
            {tab === 'SQL Lab' ? (
              <ShardSQLLab />
            ) : (
              <ShardView {...{ tab, run, f, draft, set, seek, open, pause: () => play(false) }} />
            )}
            {(busy || error) && <p role="status">{error || 'Replaying customer traffic…'}</p>}
          </section>
          <Panel {...{ run, input: draft, set, at: t, busy, launch, lesson: change, save }} />
        </div>
      </div>
      <p className="lp-foot">
        Simulation · A stays unchanged. Plans replay from the beginning. Export before leaving. SQL
        Lab measures local tables separately.
      </p>
      {report && <ShardReport runs={runs} close={() => show(false)} />}
    </main>
  )
}
