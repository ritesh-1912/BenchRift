import { useState, useMemo, useEffect, useRef } from 'react'
import {
  ArrowLeft,
  Expand,
  Layers,
  Calculator,
  Database,
  Wallet,
  Users,
  Radio,
  Ticket,
  History,
  Swords,
  FileText,
  Infinity as Loop,
  Play,
  Pause,
  RotateCcw,
} from 'lucide-react'
import { begin, type Career } from '../model'
import { origin } from './history'
import { start, missions, events, last, type Command, type Design, type Plan } from './state'
import { checks, change, days, launch, n, scenario, simulate, stamp, type Result } from './engine'
import { Panels } from './Panels'
import { Defense } from './Defense'
import './command.css'
const tabs = [
  'Architecture',
  'Capacity',
  'Data',
  'FinOps',
  'Teams',
  'War Room',
  'Anaya',
  'Time Machine',
  'Battle',
  'Defense',
  'Nexa Infinite',
]
const icons = [
  Layers,
  Calculator,
  Database,
  Wallet,
  Users,
  Radio,
  Ticket,
  History,
  Swords,
  FileText,
  Loop,
]
const hints = [
  'Plan for 100M. Divide peak traffic by the usable capacity of one server. Try 300 base servers and elastic scaling.',
  'Run the benchmark. Spread event writes across 24 shards, enable the durable queue and provision 40 workers.',
  'Try 70% archiving, 94% cache hits, two replicas, 30 log days and reserved capacity. Keep backups.',
  'Move two Search engineers to Reliability. Assign owners, add contracts, automate delivery and cover on-call. Fund six cleanup sprints. Rehearse Friday and roll back.',
  'Before the rush, arm all War Room safeguards. Check the 19:00 trace and follow Anaya. Rewind if earlier requests were lost.',
]
type Props = { book: Career; update: (book: Career) => void; status: string; leave: () => void }
export type Tools = {
  a: Command
  patch: (q: Partial<Command>) => void
  p: Plan
  d: Design
  r: Result
  t: number
  tab: number
  go: (j: number) => void
  edit: (x: Partial<Design>) => void
  jump: (t: number) => void
  replace: (p: Plan) => void
  s: ReturnType<typeof scenario>
  stage: number
}
export default function CommandCenter({ book, update, status, leave }: Props) {
  const [initial] = useState(() => {
    const b = book.branches[book.active]
    if (b.command) return book
    if (b.atlas?.promoted)
      return {
        ...book,
        branches: book.branches.map((x) => (x === b ? { ...x, command: start(origin(b)) } : x)),
      }
    return {
      ...book,
      active: book.branches.length,
      branches: [
        ...book.branches,
        {
          ...begin().branches[0],
          name: 'Centurion ' + book.branches.length,
          command: start(origin()),
        },
      ],
    }
  })
  useEffect(() => {
    if (initial !== book) update(initial)
  }, [])
  const current = book.branches[book.active].command ? book : initial
  const a = current.branches[current.active].command!
  function save(next: Command) {
    update({
      ...current,
      branches: current.branches.map((b, j) =>
        j === current.active ? { ...b, command: next } : b,
      ),
    })
  }
  return <Workspace {...{ a, save, status, leave }} />
}
function Workspace({
  a,
  save,
  status,
  leave,
}: {
  a: Command
  save: (x: Command) => void
  status: string
  leave: () => void
}) {
  const count = a.history.length,
    done = count === 5,
    lab = !!a.mode,
    stage = lab ? 4 : Math.min(count, 4)
  const [tab, set] = useState(lab ? 10 : done ? 9 : count ? 0 : 7),
    [t, seek] = useState(0),
    [speed, pace] = useState(8),
    [playing, play] = useState(false),
    [advice, ask] = useState(false),
    [focus, expand] = useState(false),
    [menu, show] = useState(false),
    [guide, teach] = useState(0)
  const latest = useRef(a)
  latest.current = a
  function patch(q: Partial<Command>) {
    save({ ...latest.current, ...q })
  }
  const p = lab ? a.lab : a.live,
    s = useMemo(() => scenario(a), [count, a.forecast, a.scenario, lab])
  const r = useMemo(() => simulate(a.origin, p, s, stage), [p, a.origin, s, stage])
  const f = r.frames[t],
    d = f.d
  const gates = checks(a, r)
  function jump(x: number) {
    play(false)
    seek(x)
  }
  function go(j: number) {
    play(false)
    set(j)
    show(false)
  }
  function replace(q: Plan) {
    if (!lab && done) return
    play(false)
    patch(lab ? { lab: q, pins: a.pins } : { live: q, step: 0, answers: [] })
  }
  function edit(x: Partial<Design>) {
    replace(change(p, Math.min(239, t), { ...d, ...x }))
  }
  function switchMode() {
    patch({ mode: lab ? 0 : 1, pins: [] })
    jump(0)
    go(lab ? 9 : 10)
    expand(false)
  }
  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => {
      if (!document.hidden) seek((x) => Math.min(x + 1, 240))
    }, 1000 / speed)
    return () => clearInterval(timer)
  }, [playing, speed])
  useEffect(() => {
    if (t === 240) play(false)
  }, [t])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        show((v) => !v)
      }
      if (e.key === 'Escape') {
        show(false)
        expand(false)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  const nav = tabs.map((x, j) => {
    const Icon = icons[j]
    return (
      <button key={x} aria-pressed={j === tab} onClick={() => go(j)}>
        <Icon />
        {x}
      </button>
    )
  })
  const tools = { a, patch, p, d, r, t, tab, go, edit, jump, replace, s, stage }
  return (
    <main className={'wrap ga nc' + (playing ? ' nc-playing' : '')}>
      <div className="ga-row">
        <div>
          <div className="ga-tag">
            <Layers /> NEXA COMMAND / 08
          </div>
          <h1>
            The Hundred Million Club<span>.</span>
          </h1>
          <small>
            {a.origin.quick ? 'Practice' : 'Atlas handoff'} ·{' '}
            {a.promoted ? 'Chief Architect' : 'Distinguished Engineer'} · {status}
          </small>
        </div>
        <button onClick={leave}>
          <ArrowLeft /> Garage
        </button>
        <button onClick={() => show(!menu)}>Jump ⌘ K</button>
        <button aria-pressed={focus} onClick={() => expand(!focus)}>
          <Expand /> Focus
        </button>
      </div>
      {menu && <div className="nc-card ga-row">{nav}</div>}
      <div className="ga-row">
        <div className="ga-row">
          <b>{lab ? 'Infinite · CX-' + s.seed : done ? 'CENTURION 2027' : missions[stage]}</b>
          <small>
            {lab
              ? 'Practice only'
              : days(last(p), stage) + ' / 365 days · ' + count + ' of 5 releases'}
          </small>
        </div>
        {a.promoted && (
          <button onClick={switchMode}>{lab ? 'Return to career' : 'Open Infinite'}</button>
        )}
        <select
          aria-label="Coaching"
          value={guide}
          onChange={(e) => {
            teach(+e.target.value)
            ask(false)
          }}
        >
          <option value={0}>Guided</option>
          <option value={1}>Professional</option>
          <option value={2}>Expert</option>
        </select>
      </div>
      <div className="nc-stats">
        {[
          ['Registered', lab ? s.customers + 'M' : 50 + count * 10 + 'M'],
          ['Requests / s', n(f.input * 1000)],
          ['Run success', r.success.toFixed(3) + '%'],
          ['Peak P95', r.p95 + ' ms'],
          ['Peak cost', n(r.cost) + ' cr'],
          ['Debt', r.team.debt + '%'],
        ].map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <div className={'nc-grid ' + (focus ? 'nc-focus' : '')}>
        {!focus && <nav aria-label="Command panels">{nav}</nav>}
        <section className="nc-card nc-main">
          <div className="ga-row">
            <h2>{tabs[tab]}</h2>
            {focus && <button onClick={() => show(true)}>Panels</button>}
            <button disabled={a.pins.length >= 3} onClick={() => patch({ pins: [...a.pins, p] })}>
              Pin design · {a.pins.length}/3
            </button>
          </div>
          {tab === 9 ? <Defense {...tools} /> : <Panels key={count + '-' + a.mode} {...tools} />}
          {done && !lab && tab !== 9 && (
            <small>Final release saved. Experiment in Infinite after promotion.</small>
          )}
          <div className="nc-clock">
            <div className="ga-row">
              <b>
                {stamp(t)} / 20:00 · {stage === 4 ? events[Math.floor(t / 12)] : 'Load test'}
              </b>
              <button onClick={() => jump(0)}>
                <RotateCcw /> Rewind
              </button>
              <button
                className="ga-primary"
                onClick={() => {
                  if (t === 240) seek(0)
                  play(!playing)
                }}
              >
                {playing ? (
                  <>
                    <Pause /> Pause
                  </>
                ) : (
                  <>
                    <Play /> Simulate
                  </>
                )}
              </button>
              <select aria-label="Speed" value={speed} onChange={(e) => pace(+e.target.value)}>
                {[1, 4, 8, 16, 24].map((x) => (
                  <option key={x} value={x}>
                    {x}×
                  </option>
                ))}
              </select>
            </div>
            <div className="nc-bars" aria-hidden="true">
              {r.frames.map((x, j) => (
                <i
                  key={j}
                  className={
                    j === t ? 'now' : x.dropped ? 'red' : x.queued || x.waiting ? 'gold' : ''
                  }
                  style={{ height: 4 + (30 * x.input) / s.peak }}
                />
              ))}
            </div>
            <input
              type="range"
              aria-label="Simulation time"
              value={t}
              min="0"
              max="240"
              onChange={(e) => jump(+e.target.value)}
            />
            <small>
              Each tick covers five seconds. Changes start at {stamp(Math.min(239, t))} and replace
              later edits. Rewind to change the whole run.
            </small>
          </div>
        </section>
        {!focus && (
          <aside className="nc-card">
            <div className="ga-tag">
              MAYA / {lab ? 'INFINITE' : done ? 'BOARD' : '0' + (stage + 1)}
            </div>
            <h3>
              {lab
                ? 'Open experiment'
                : done
                  ? a.promoted
                    ? 'Chief Architect'
                    : 'Final defense'
                  : 60 + 10 * stage + 'M customers'}
            </h3>
            {guide === 0 && (
              <p>
                {r.failed
                  ? n(r.failed) + ' eligible requests failed. Inspect the first red interval.'
                  : r.maxPending
                    ? 'The waiting room peaked at ' +
                      n(r.maxPending) +
                      ' requests. Compare extra capacity.'
                    : r.cost > s.budget
                      ? 'Over budget. Check compute and storage.'
                      : 'Compare the cost of spare capacity with the risk of losing a region.'}
              </p>
            )}
            {!done && guide < 2 && (
              <button onClick={() => ask(!advice)}>{advice ? 'Hide hint' : 'Ask Maya'}</button>
            )}
            {advice && <p>{hints[stage]}</p>}
            {done ? (
              <>
                <button onClick={() => go(9)}>Career report</button>
                <button onClick={() => go(8)}>Face Maya</button>
                {a.promoted && (
                  <button onClick={switchMode}>{lab ? 'Exit sandbox' : 'Start free play'}</button>
                )}
              </>
            ) : (
              <>
                <div className="ga-tag">RELEASE CHECKS</div>
                {gates.map(([x, pass, j]) => (
                  <button className="nc-check" key={x} onClick={() => go(j)}>
                    {pass ? '✓' : '○'} {x}
                  </button>
                ))}
                <button
                  className="ga-primary"
                  disabled={!gates.every((x) => x[1])}
                  onClick={() => {
                    save(launch(a))
                    ask(false)
                    jump(0)
                    go(count === 4 ? 9 : 0)
                  }}
                >
                  {count === 4 ? 'Welcome customer 100M' : 'Launch milestone'}
                </button>
              </>
            )}
            <small>Local rules · fictional credits and traffic. SQL runs on your device.</small>
          </aside>
        )}
      </div>
    </main>
  )
}
