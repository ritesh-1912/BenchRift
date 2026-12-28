import { useMemo, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Lightbulb,
  ChartNoAxesCombined,
  Play,
  Pause,
  RotateCcw,
  SkipBack,
  SkipForward,
  Layers3,
} from 'lucide-react'
import { type Graph, type Load } from './graph'
import { simulate } from './engine'
import { cases, cachePreset, type CachePolicy } from './cachePolicy'
import {
  cacheSnapshot,
  pct,
  sku,
  type Action,
  type CacheRun,
  type CustomCache,
  type Input,
} from './cacheModel'
import { CacheControls, CacheReport, fmt, mb } from './CacheControls'
import {
  Path,
  Memory,
  Track,
  DatabaseView,
  Shopper,
  Trend,
  views,
  type View,
  type Context,
} from './CacheViews'
import { ms } from './tracing'
import './trace.css'
import './cache.css'

type Props = {
  exit: () => void
  design?: { g: Graph; load: Load; target: string }
  save?: (p: CachePolicy) => void
}
function fromDesign({ g, load, target }: NonNullable<Props['design']>) {
  const node = g.parts.find((n) => n.id === target)!
  const controls = g.wires
    .filter((w) => w.port === 'control' && w.to === target)
    .map((w) => g.parts.find((n) => n.id === w.from)!.kind)
  const p = { ...(node.caching ?? cachePreset(0)) }
  if (!node.caching && node.kind === 'local')
    p.topology = g.wires.some(
      (w) => w.from === target && g.parts.some((n) => n.id === w.to && n.kind === 'shared'),
    )
      ? 'Local + shared'
      : 'Local'
  if (controls.includes('channel')) p.invalidate = 'Event channel'
  if (controls.includes('coordinator')) p.coordinate = true
  const at = simulate(g, load)
    .requests.flatMap((r) =>
      r.visits.filter((v) => v.part === target).map((v) => (v.entry - 1) * 100),
    )
    .sort((a, b) => a - b)
  return { initial: p, custom: { name: node.name, at, hits: node.hits, capacity: node.rate } }
}
export default function CacheLab(props: Props) {
  const [lesson, change] = useState(0)
  const [setup] = useState(() => (props.design ? fromDesign(props.design) : undefined))
  if (setup && !setup.custom.at.length)
    return (
      <main className="wrap br-studio">
        <button className="btn" onClick={props.exit}>
          Back to design
        </button>
        <p>No requests reached this cache. Check the upstream route and hit rates.</p>
      </main>
    )
  return <Room {...props} key={lesson} lesson={lesson} change={change} {...setup} />
}
function Room({
  exit,
  save,
  custom,
  initial,
  lesson,
  change,
}: Props & {
  lesson: number
  change: (i: number) => void
  custom?: CustomCache
  initial?: CachePolicy
}) {
  const [runs, update] = useState<(CacheRun | null)[]>([null, null, null]),
    [branch, switchTo] = useState(0),
    [draft, set] = useState(initial ?? cachePreset(lesson, 1))
  const [t, move] = useState(0),
    [playing, play] = useState(false),
    [speed, rate] = useState(0.5),
    [guided, guide] = useState(!custom)
  const [k, choose] = useState(0),
    [layer, setLayer] = useState(0),
    [tab, view] = useState<View>('Memory'),
    [id, select] = useState(0)
  const [busy, work] = useState(true),
    [error, fail] = useState(''),
    [compare, show] = useState(false),
    [pins, mark] = useState<string[]>([])
  const [manual, option] = useState<Action['type']>('Expire'),
    [notice, say] = useState('')
  const worker = useRef<Worker | null>(null)
  useEffect(() => {
    const w = new Worker(new URL('./cache.worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    w.onmessage = ({ data }) => {
      work(false)
      if (data.error) {
        fail(data.error)
        return
      }
      const result = data.run as CacheRun
      update((old) => old.map((v, i) => (i === data.branch ? result : v)))
      switchTo(data.branch)
      move((time) => Math.min(time, result.end))
      if (data.branch === 0)
        select(
          !custom && lesson === 0
            ? 2000
            : (result.visits.find((r) => r.k === 0 && r.at >= 2000)?.id ?? 1),
        )
    }
    w.onerror = () => {
      work(false)
      fail('The cache worker stopped. Reopen the incident to try again.')
    }
    w.postMessage({
      branch: 0,
      input: { lesson, custom, p: initial ?? cachePreset(lesson), actions: [] },
    })
    return () => w.terminate()
  }, [custom, initial, lesson])
  const run = runs[branch],
    s = useMemo(() => (run ? cacheSnapshot(run, t) : undefined), [run, t])
  const last = run?.end ?? 6000
  const pauseAt = lesson === 2 ? 3000 : lesson === 3 ? 2050 : 1990
  const stops = [0, 1000, 1990, 2000, 2050, 2060, 2100, 2300, 2500, 3000, 4000, 6000, last]
  useEffect(() => {
    if (!playing) return
    const stop = guided && t < pauseAt ? pauseAt : last
    const timer = setInterval(
      () => move((old) => Math.min(stop, old + Math.max(1, 50 * speed))),
      50,
    )
    return () => clearInterval(timer)
  }, [playing, guided, speed, last, pauseAt])
  useEffect(() => {
    if (t >= last || (guided && t === pauseAt)) play(false)
  }, [t, last, guided, pauseAt])
  function toggle() {
    if (t >= last) move(0)
    play(!playing)
  }
  function seek(v: number) {
    play(false)
    move(Math.min(last, Math.max(0, v)))
  }
  function launch(i: number, input: Input) {
    play(false)
    work(true)
    fail('')
    mark((old) => old.filter((p) => !p.startsWith('ABC'[i] + ' ·')))
    worker.current?.postMessage({ branch: i, input })
  }
  if (!run || !s)
    return (
      <main className="wrap br-studio">
        <button className="btn" onClick={exit}>
          Back
        </button>
        <p role="status">{error || 'Filling cache memory…'}</p>
      </main>
    )
  const m = run.stats,
    p = run.input.p
  const node = run.layers.includes(layer) ? layer : run.layers[0]
  const current = run.visits[id - 1] ?? run.visits[0]
  function experiment(i: number) {
    launch(i, { lesson, custom, p: draft, actions: [] })
    say('Run ' + 'ABC'[i] + ' uses the draft from the start.')
  }
  function act(type: Action['type']) {
    if (!run) return
    const i = branch || 1
    launch(i, {
      ...run.input,
      actions: [...run.input.actions.filter((a) => a.at <= t), { k, at: t, type }],
    })
    say(type + ' · ' + sku(k) + ' at ' + ms(t) + ' in ' + 'ABC'[i] + '. Earlier actions kept.')
    set(run.input.p)
  }
  const ctx: Context = {
    run,
    s,
    t,
    k,
    node,
    choose,
    layer: setLayer,
    view,
    seek,
    act,
    pin: (txt) => mark((old) => [...new Set([...old, 'ABC'[branch] + ' · ' + txt])].slice(-8)),
    person: current,
    follow: (v) => {
      select(v.id)
      choose(v.k)
      setLayer(v.node)
      seek(v.end)
    },
    busy,
  }
  const selectedHint =
    t < pauseAt
      ? 'Start the incident. Guided playback pauses before the key decision.'
      : m.won
        ? 'Challenge passed. Compare outcomes and review freshness alongside speed.'
        : cases[lesson][2]
  return (
    <main className="wrap br-studio lp tr ca" data-playing={playing}>
      <div className="fl-title">
        <button
          className="icon"
          aria-label={custom ? 'Back to design' : 'Back to Studio'}
          onClick={exit}
        >
          <ArrowLeft />
        </button>
        <h1>{custom ? 'Cache Lab' : cases[lesson][0]}</h1>
        <span>{custom ? custom.name : 'Cache Lab'}</span>
        <div className="fl-right">
          {!custom && (
            <button className="btn" aria-pressed={guided} onClick={() => guide(!guided)}>
              <Lightbulb />
              Guided
            </button>
          )}
          <button
            className="btn"
            disabled={busy}
            onClick={() => {
              play(false)
              show(true)
            }}
          >
            <ChartNoAxesCombined />
            Compare outcomes
          </button>
          <button className="btn primary" onClick={toggle}>
            {playing ? <Pause /> : t >= last ? <RotateCcw /> : <Play />}
            {playing ? 'Pause' : t >= last ? 'Replay' : t ? 'Resume' : 'Start incident'}
          </button>
        </div>
      </div>
      {!custom && (
        <div className="fl-goal">
          <Layers3 />
          {cases[lesson][1]}
          <b aria-live="polite">{m.won ? 'Challenge passed' : 'Investigating'}</b>
        </div>
      )}
      <div className="st-frame">
        <div className="lp-stats">
          {[
            ['Fresh · replies', s.replies ? pct((s.hits / s.replies) * 100) : '—'],
            ['DB starts', fmt(s.started)],
            ['DB waiting', fmt(s.waiting)],
            ['Stale replies', fmt(s.stale)],
            ['Memory', mb(s.used)],
            ['P95 · full run', ms(m.p95)],
          ].map(([name, val], i) => (
            <div key={name}>
              <small>{name}</small>
              <b
                className={
                  i === 0
                    ? 'lp-green'
                    : (i === 2 && s.waiting) || (i === 3 && s.stale)
                      ? 'lp-red'
                      : ''
                }
              >
                {val}
              </b>
            </div>
          ))}
        </div>
        <div className="lp-layout">
          <section className="lp-stage">
            <div className="lp-row lp-tabs">
              {runs.map((r, i) => (
                <button
                  key={i}
                  disabled={!r || busy}
                  aria-pressed={branch === i}
                  onClick={() => {
                    if (r) {
                      switchTo(i)
                      seek(Math.min(t, r.end))
                      set(r.input.p)
                      say('')
                    }
                  }}
                >
                  {'ABC'[i]} ·{' '}
                  {i === 0
                    ? 'Original'
                    : !r
                      ? 'Empty'
                      : r.input.p.coordinate
                        ? 'Coordinated'
                        : r.input.p.share
                          ? 'Shared read'
                          : 'Independent'}
                </button>
              ))}
              <small>
                {p.eviction} · {p.memory} MB · {ms(p.ttl)} TTL
              </small>
            </div>
            <Path ctx={ctx} />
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
                min={0}
                max={last}
                step={1}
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
                {[0.1, 0.25, 0.5, 1, 2, 5].map((v) => (
                  <option key={v} value={v}>
                    {v}×
                  </option>
                ))}
              </select>
            </div>
            {guided && (
              <div className="lp-guide">
                <div className="lp-row">
                  <Lightbulb />
                  <span>{selectedHint}</span>
                  <button className="btn" onClick={() => seek(2000)}>
                    Midnight
                  </button>
                </div>
              </div>
            )}

            <div className="lp-row lp-tabs tr-tabs">
              {views.map((v) => (
                <button key={v} aria-pressed={tab === v} onClick={() => view(v)}>
                  {v}
                </button>
              ))}
            </div>
            {tab === 'Memory' ? (
              <Memory ctx={ctx} />
            ) : tab === 'Follow this key' ? (
              <Track ctx={ctx} key={branch + '-' + k} />
            ) : tab === 'Database' ? (
              <DatabaseView ctx={ctx} key={branch + '-' + k} />
            ) : (
              <Shopper ctx={ctx} key={branch + '-' + current.id} trace={tab === 'Trace Lab'} />
            )}
            <div className="lp-row ca-act">
              <small>
                {sku(k)} · {ms(t)}
              </small>
              <select
                aria-label="Manual action"
                value={manual}
                onChange={(e) => option(e.target.value as Action['type'])}
              >
                {['Expire', 'Remove', 'Refresh', 'Change price', 'Flush', 'Crash writer'].map(
                  (a) => (
                    <option key={a}>{a}</option>
                  ),
                )}
              </select>
              <button className="btn" disabled={busy} onClick={() => act(manual)}>
                Apply in {'ABC'[branch || 1]}
              </button>
              <small>
                {run.input.actions.length} {run.input.actions.length === 1 ? 'action' : 'actions'}
              </small>
            </div>
            <Trend ctx={ctx} />
            <div className="ca-pad ca-info">
              <p role="status">
                {error || (busy ? 'Calculating…' : notice)}{' '}
                {pins.length > 0 && pins.length + ' pinned · ' + pins.at(-1)}
              </p>
              <p>
                {lesson === 2 && <>After demand shifts · {pct(m.after)} fresh hits. </>}Full replay
                · {pct(m.onTime)} within 500 ms · {fmt(m.queries)} database reads ·{' '}
                {pct(m.duplicates)} duplicate · {fmt(m.stale)} outdated replies · {fmt(m.evicted)}{' '}
                evictions
              </p>
              <p>
                {p.timing ? 'Device inputs' : 'Simulated'} · {ms(run.service)} per database read ·{' '}
                {ms(run.hit)} per memory hit. Every entry has its own clock.
              </p>
            </div>
          </section>
          <CacheControls
            {...{ busy, save, custom, lesson, change, set }}
            p={draft}
            run={experiment}
          />
        </div>
      </div>
      <p className="lp-foot">
        Browser simulation · A stays unchanged. Manual actions use the selected run’s rules. Run as
        B or C replaces that experiment. Export before leaving or changing challenges.
      </p>
      {compare && <CacheReport runs={runs} k={k} pins={pins} close={() => show(false)} />}
    </main>
  )
}
