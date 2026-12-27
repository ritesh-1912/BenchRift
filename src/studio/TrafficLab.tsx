import { useEffect, useState, useMemo, useRef } from 'react'
import {
  ArrowLeft,
  Activity,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  ShieldCheck,
  Database,
  Layers,
  Lightbulb,
  ChartNoAxesCombined,
  RotateCcw,
  ShoppingBag,
  Search,
  Bot,
  RefreshCw,
} from 'lucide-react'
import { type Graph, type Load } from './graph'
import { simulate } from './engine'
import { isOrder, open, type Policy } from './admission'
import {
  lessons,
  preset,
  pct,
  type CustomLoad,
  type Frame,
  type Result,
  type Journey,
} from './traffic'
import { Protection, Meters, Shop, Inspector, Report, num, secs, label } from './TrafficPanels'
import './trace.css'
import './traffic.css'

type Props = {
  exit: () => void
  design?: { g: Graph; load: Load; target: string }
  save?: (p: Policy) => void
}
const views = ['Overview', 'Algorithms', 'Queue', 'Storefront', 'Decisions', 'Trace Lab'] as const
type View = (typeof views)[number]
function Network({
  f,
  view,
  policy,
  inspect,
}: {
  f: Frame
  view: (v: View) => void
  policy: Policy
  inspect: (id: number) => void
}) {
  const sources = [
    ['Checkout', f.checkout, ShoppingBag, 'purple'],
    ['Browsing', f.browsing, Search, 'blue'],
    ['Automation', f.automated, Bot, 'scan'],
    ['Retries', f.retried, RefreshCw, 'fl-red'],
  ] as const
  return (
    <div className="tf-map">
      <div className="tf-net">
        <div className="tf-inputs">
          {sources.map(([k, v, Icon, color]) => (
            <button
              key={k}
              onClick={() => (f.samples[k] ? inspect(f.samples[k]) : view('Overview'))}
              style={{ color: 'var(--' + color + ')' }}
            >
              <Icon />
              <span>{k}</span>
              <b>{num(v)}</b>
            </button>
          ))}
        </div>
        <svg
          className="tf-links"
          viewBox="0 0 100 200"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {sources.map(([k, v, , color], i) => (
            <path
              key={k}
              data-active={!!v}
              d={'M0 ' + (25 + 50 * i) + ' C55 ' + (25 + 50 * i) + ' 45 100 100 100'}
              stroke={'var(--' + color + ')'}
            />
          ))}
        </svg>
        <button className="tf-node tf-gate" onClick={() => view('Algorithms')}>
          <ShieldCheck />
          <b>Gateway</b>
          <strong>{num(f.admitted)}/s</strong>
          <small>{label(policy)}</small>
        </button>
        <div className="tf-link" data-active={!!f.admitted} />
        <button className="tf-node" data-hot={f.waiting > 0} onClick={() => view('Queue')}>
          <Layers />
          <b>Queue</b>
          <strong>{num(f.waiting)}</strong>
          <span className="tf-track">
            <i
              style={{ width: Math.min(100, (100 * f.waiting) / Math.max(1, policy.queue)) + '%' }}
            />
          </span>
        </button>
        <div className="tf-link" data-active={!!f.completed} />
        <button className="tf-node" onClick={() => view('Queue')}>
          <Database />
          <b>Service</b>
          <strong>{num(f.completed)}/s</strong>
          <small>of {num(f.capacity)}/s</small>
        </button>
        <button
          className="tf-denied"
          onClick={() => (f.samples.refused ? inspect(f.samples.refused) : view('Overview'))}
        >
          × {num(f.rejected)}/s refused
        </button>
        <div className="tf-signal" data-on={f.pressure}>
          ← {f.pressure ? 'Slow admissions' : policy.adaptive ? 'Feedback ready' : 'Feedback off'}
        </div>
      </div>
    </div>
  )
}
function Timeline({ result, t, seek }: { result: Result; t: number; seek: (t: number) => void }) {
  const [line, set] = useState<'incoming' | 'waiting'>('incoming')
  const frames = result.frames
  const peak = Math.max(
    1,
    ...frames.map((f) => Math.max(f[line], line === 'incoming' ? f.capacity : 0)),
  )
  const point = (i: number, n: number) =>
    (i / Math.max(1, frames.length - 1)) * 1000 + ',' + (70 - (66 * n) / peak)
  const path = (k: keyof Frame) => frames.map((f, i) => point(i, Number(f[k]))).join(' ')
  return (
    <div className="tf-graph">
      <div className="lp-row">
        <button aria-pressed={line === 'incoming'} onClick={() => set('incoming')}>
          Demand / s
        </button>
        <button aria-pressed={line === 'waiting'} onClick={() => set('waiting')}>
          Waiting
        </button>
        {line === 'incoming' && <small>┄ Capacity</small>}
        <small>Peak {num(peak)}</small>
      </div>
      <svg
        viewBox="0 0 1000 72"
        preserveAspectRatio="none"
        aria-label="Traffic timeline"
        role="img"
        onClick={(e) => {
          const b = e.currentTarget.getBoundingClientRect()
          seek(Math.round(((frames.length - 1) * (e.clientX - b.left)) / b.width))
        }}
      >
        <defs>
          <linearGradient id="tfFill" x2="0" y2="1">
            <stop stopColor="var(--purple)" stopOpacity=".4" />
            <stop offset="1" stopColor="var(--purple)" stopOpacity=".04" />
          </linearGradient>
        </defs>
        <polygon points={'0,70 ' + path(line) + ' 1000,70'} fill="url(#tfFill)" />
        <polyline points={path(line)} fill="none" stroke="var(--purple)" strokeWidth="2" />
        {line === 'incoming' && (
          <polyline
            points={path('capacity')}
            fill="none"
            stroke="var(--cache)"
            strokeWidth="2"
            strokeDasharray="6 4"
          />
        )}
        <line
          x1={(t / Math.max(1, frames.length - 1)) * 1000}
          x2={(t / Math.max(1, frames.length - 1)) * 1000}
          y1="0"
          y2="72"
          stroke="var(--text)"
          strokeWidth="2"
        />
      </svg>
    </div>
  )
}
function designLoad({ g, load, target }: NonNullable<Props['design']>): CustomLoad {
  const node = g.parts.find((n) => n.id === target)!
  const run = simulate(
    { ...g, parts: g.parts.map((n) => (n === node ? { ...n, protection: open } : n)) },
    load,
  )
  const arrivals = run.frames.slice(1).map(() => ({ count: 0, orders: 0 }))
  for (const r of run.requests) {
    const v = r.visits.find((v) => v.part === target)
    if (v) {
      arrivals[v.entry - 1].count++
      if (isOrder(r.id)) arrivals[v.entry - 1].orders++
    }
  }
  return { name: node.name, capacity: node.rate, arrivals }
}
export default function TrafficLab(props: Props) {
  const [lesson, change] = useState(0)
  const [custom] = useState(() => (props.design ? designLoad(props.design) : undefined))
  const [initial] = useState(
    () => props.design?.g.parts.find((n) => n.id === props.design!.target)?.protection,
  )
  if (custom && !custom.arrivals.some((a) => a.count))
    return (
      <main className="wrap br-studio">
        <button className="btn" onClick={props.exit}>
          Back to design
        </button>
        <p>No traffic reached this component. Check upstream limits or increase arrivals.</p>
      </main>
    )
  return (
    <ControlRoom
      key={lesson}
      {...props}
      lesson={lesson}
      change={change}
      custom={custom}
      initial={initial}
    />
  )
}

function ControlRoom({
  lesson,
  change,
  custom,
  initial,
  exit,
  save,
}: Props & { lesson: number; change: (n: number) => void; custom?: CustomLoad; initial?: Policy }) {
  const [draft, set] = useState(initial ?? preset(lesson, 1)),
    [runs, update] = useState<(Result | null)[]>([null, null, null]),
    [branch, switchTo] = useState(0)
  const [people, select] = useState<Journey[]>([]),
    [busy, work] = useState(true),
    [error, fail] = useState('')
  const [time, move] = useState(0),
    [speed, rate] = useState(1),
    [playing, play] = useState(false),
    [guided, guide] = useState(!custom)
  const [tab, view] = useState<View>('Overview'),
    [compare, show] = useState(false),
    [pins, pin] = useState<string[]>([])
  const worker = useRef<Worker | null>(null)
  useEffect(() => {
    const w = new Worker(new URL('./traffic.worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    w.onmessage = ({ data }) => {
      if (data.error) {
        fail(data.error)
        return
      }
      if (data.summary) {
        update((old) => old.map((v, i) => (i === data.branch ? data.summary : v)))
        switchTo(data.branch)
      } else {
        select(data.people)
        work(false)
      }
    }
    w.onerror = () => fail('The simulation worker could not start. Reload to retry.')
    w.postMessage({ branch: 0, lesson, custom, policy: initial ?? preset(lesson, 0), id: 0 })
    return () => w.terminate()
  }, [lesson, initial, custom])
  const run = runs[branch],
    person = people[branch]
  const last = (run?.frames.length ?? 1) - 1
  const t = Math.min(time, last)
  const stops = useMemo(
    () =>
      custom
        ? [0, last]
        : [0, 49, lesson === 2 ? 136 : lesson === 1 ? 60 : 51, 59, 60, 130, 139, 200, last]
            .filter((v, i, a) => a.indexOf(v) === i)
            .sort((a, b) => a - b),
    [custom, last, lesson],
  )
  const pauseAt = lesson === 2 ? 136 : lesson === 1 ? 60 : 51
  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => move((prev) => Math.min(prev + 1, last)), 100 / speed)
    return () => clearInterval(timer)
  }, [playing, last, speed])
  const stopAt = useRef(-1)
  useEffect(() => {
    if (playing && (time >= last || time === stopAt.current)) play(false)
  }, [time, playing, last])
  function seek(n: number) {
    play(false)
    move(Math.max(0, Math.min(last, n)))
  }
  function toggle() {
    if (playing) {
      play(false)
      return
    }
    const at = t >= last ? 0 : t
    if (at !== t) move(0)
    stopAt.current = guided && at < pauseAt ? pauseAt : -1
    play(true)
  }
  if (error || !run || !person)
    return (
      <main className="wrap br-studio">
        <button className="btn" onClick={exit}>
          Back
        </button>
        <p role="status">{error || 'Preparing traffic…'}</p>
      </main>
    )
  const f = run.frames[t],
    m = run.stats,
    p = run.policy,
    id = person.id
  const title = custom ? 'Traffic Lab' : lessons[lesson][0]
  function ask(n: number, policy?: Policy, to = branch) {
    play(false)
    work(true)
    worker.current?.postMessage({ branch: to, lesson, custom, id: n, policy })
    if (policy) pin((old) => old.filter((s) => !s.startsWith('ABC'[to] + ' ·')))
  }
  function focus(n: number) {
    if (!n || n > run!.count) return
    ask(n)
    if (tab !== 'Storefront' && tab !== 'Trace Lab') view('Decisions')
  }
  const pinText = 'ABC'[branch] + ' · BR-' + id + ' · '
  const hot = f.waiting > 0 || f.rejected > 0
  return (
    <main className="wrap br-studio lp tr tf" data-playing={playing}>
      <div className="fl-title">
        <button
          className="icon"
          aria-label={custom ? 'Back to design' : 'Back to Studio'}
          onClick={exit}
        >
          <ArrowLeft />
        </button>
        <h1>{title}</h1>
        <span>{custom ? custom.name : 'Traffic Lab'}</span>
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
          <ShieldCheck />
          {lessons[lesson][1]}
          <b aria-live="polite">{m.won ? 'Challenge passed' : 'Investigating'}</b>
        </div>
      )}
      <div className="st-frame">
        <div className="lp-stats">
          {[
            ['Incoming / s', num(f.incoming)],
            ['Served / s', num(f.completed)],
            ['Refused / s', num(f.rejected)],
            ['Waiting', num(f.waiting)],
            ['Checkout · full run', m.orders ? pct(m.checkout) : '—'],
            ['Browsing · full run', custom && !run.firstRead ? '—' : pct(m.browse)],
          ].map(([k, v], i) => (
            <div key={k}>
              <small>{k}</small>
              <b className={i === 1 ? 'lp-green' : i === 2 && f.rejected ? 'lp-red' : ''}>{v}</b>
            </div>
          ))}
        </div>
        <div className="lp-layout">
          <section className="lp-stage">
            <div className="lp-row lp-tabs">
              {runs.map((v, i) => (
                <button
                  key={i}
                  disabled={!v || busy}
                  aria-pressed={branch === i}
                  onClick={() => {
                    if (v) {
                      switchTo(i)
                      seek(t)
                      set(v.policy)
                    }
                  }}
                >
                  {'ABC'[i]} · {i === 0 ? 'Original' : v ? label(v.policy) : 'Empty'}
                </button>
              ))}
              <small className={hot ? 'tf-warn' : 'lp-green'}>
                ●{' '}
                {f.pressure
                  ? 'Backpressure'
                  : f.waiting
                    ? 'Queue building'
                    : f.rejected
                      ? 'Filtering'
                      : 'Flowing'}
              </small>
            </div>
            <Network
              f={f}
              policy={p}
              view={view}
              inspect={(n) => {
                ask(n)
                view('Decisions')
              }}
            />
            <Timeline result={run} t={t} seek={seek} />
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
                disabled={t >= last}
                onClick={() => seek(stops.find((n) => n > t) ?? last)}
              >
                <SkipForward />
              </button>
              <input
                type="range"
                min="0"
                max={last}
                value={t}
                aria-label="Incident time"
                aria-valuetext={secs(t)}
                onChange={(e) => seek(+e.target.value)}
              />
              <b>{secs(t)}</b>
              <select
                aria-label="Playback speed"
                value={speed}
                onChange={(e) => rate(+e.target.value)}
              >
                {[0.25, 0.5, 1, 2, 5, 10].map((v) => (
                  <option key={v} value={v}>
                    {v}×
                  </option>
                ))}
              </select>
            </div>
            {guided && (
              <div className="lp-guide">
                <Lightbulb />
                <span>
                  {t < pauseAt
                    ? 'Start the incident. The clock pauses at the first clue.'
                    : m.won
                      ? 'Compare outcomes and inspect the same shopper across the three policies.'
                      : lessons[lesson][2]}
                </span>
              </div>
            )}
            <div className="lp-row lp-tabs tr-tabs">
              {views.map((v) => (
                <button key={v} aria-pressed={tab === v} onClick={() => view(v)}>
                  {v}
                </button>
              ))}
            </div>
            {tab === 'Overview' ? (
              <div className="tf-pad">
                <div className="lp-row">
                  <h2>
                    <Activity />
                    Traffic at {secs(t)}
                  </h2>
                  <small>100 ms sample · Rates per second</small>
                </div>
                <div className="tf-break">
                  {[
                    ['Checkout', f.checkout, 'purple'],
                    ['Catalog', f.browsing, 'blue'],
                    ['Automated', f.automated, 'scan'],
                    ['Related', f.optional, 'cache'],
                  ].map(([k, v, color]) => (
                    <div key={k}>
                      <small>{k}</small>
                      <div className="tf-track">
                        <i
                          style={{
                            width: (100 * Number(v)) / Math.max(1, f.incoming) + '%',
                            background: 'var(--' + color + ')',
                          }}
                        />
                      </div>
                      <b>{num(+v)}</b>
                    </div>
                  ))}
                </div>
                <p>
                  Retries are included in those rates. Busiest clients in this sample{' '}
                  {f.clients.map(([id, c]) => '#' + id + ' × ' + c).join(' · ') || '—'}
                </p>
                <div className="lp-row">
                  <button
                    className="btn"
                    onClick={() => {
                      seek(person.arrival)
                      view('Storefront')
                    }}
                  >
                    Follow BR-{id}
                  </button>
                  {!custom && (
                    <button className="btn" onClick={() => seek(130)}>
                      Jump to 13 s
                    </button>
                  )}
                </div>
              </div>
            ) : tab === 'Algorithms' ? (
              <Meters run={run} t={t} p={draft} set={set} custom={!!custom} />
            ) : tab === 'Queue' ? (
              <div className="tf-pad">
                <h2>Downstream capacity</h2>
                <p>
                  {num(f.waiting)} of {num(p.queue)} waiting · {num(f.serving)} running ·{' '}
                  {num(f.held)} held by leaky buckets
                </p>
                <div className="tf-slots">
                  {Array.from({ length: 40 }, (_, i) => (
                    <i key={i} data-lit={i < (40 * f.waiting) / Math.max(1, p.queue)} />
                  ))}
                </div>
                <p>
                  {f.pressure
                    ? 'Service is signaling congestion.'
                    : p.adaptive
                      ? 'Watching the queue for congestion.'
                      : 'Automatic slowdown is off.'}{' '}
                  Gateway allowance {f.limit < 0 ? 'unlimited' : num(f.limit) + '/s'}.{' '}
                  {f.degraded ? 'Recommendations paused.' : 'Recommendations available.'}
                </p>
                <p>
                  Full replay · Peak {num(m.peak)} waiting · Feedback active for {secs(m.slowTicks)}{' '}
                  · {m.pressureMiss} late or failed checkouts from 13 s onward.
                </p>
              </div>
            ) : (
              <>
                <div className="tf-pick lp-row">
                  <form
                    className="lp-row"
                    onSubmit={(e) => {
                      e.preventDefault()
                      focus(Number(new FormData(e.currentTarget).get('id')))
                    }}
                  >
                    <input
                      key={id}
                      type="number"
                      name="id"
                      required
                      min={1}
                      max={run.count}
                      defaultValue={id}
                      aria-label="Request ID"
                    />
                    <button disabled={busy} className="btn">
                      Find request
                    </button>
                  </form>
                  {(
                    [
                      ['Checkout', m.orders ? run.anchor : 0],
                      ['Browsing request', run.firstRead],
                      ['First miss', run.firstMiss],
                      ['First retry', run.firstRetry],
                      ['Refused', run.firstBlocked],
                      ['At clock', f.first <= f.last ? f.first : 0],
                    ] as const
                  ).map(([text, n]) =>
                    n ? (
                      <button className="btn" disabled={busy} key={text} onClick={() => focus(n)}>
                        {text}
                      </button>
                    ) : null,
                  )}
                </div>
                {tab === 'Storefront' ? (
                  <Shop r={person} t={t} f={f} inspect={() => view('Decisions')} seek={seek} />
                ) : (
                  <Inspector
                    key={branch + '-' + id}
                    r={person}
                    trace={tab === 'Trace Lab'}
                    t={t}
                    seek={seek}
                    follow={() => view('Trace Lab')}
                    pin={(v) => pin((old) => [...new Set([...old, pinText + v.label])].slice(-10))}
                  />
                )}
                {pins.length > 0 && (
                  <p className="tf-pad" role="status">
                    {pins.length} pinned · {pins.at(-1)}
                  </p>
                )}
              </>
            )}
          </section>
          <Protection
            {...{ lesson, change, custom, save, busy, set }}
            p={draft}
            run={(i) => ask(id, draft, i)}
          />
        </div>
      </div>
      <p className="lp-foot">
        Simulated locally ·{' '}
        {custom
          ? 'Component replay uses Studio arrivals.'
          : 'Ten identical lanes. Request IDs follow one lane.'}{' '}
        Checkout counts replies within 500 ms. Each retry belongs to its original customer.{' '}
        {busy ? 'Updating…' : ''}
      </p>
      {compare && <Report {...{ runs, people, pins, custom }} close={() => show(false)} />}
    </main>
  )
}
