import { useState, useEffect, useMemo, useRef } from 'react'
import {
  Network,
  Building2,
  Terminal,
  SlidersHorizontal,
  Database,
  Webhook,
  GitCompare,
  ChartColumn,
  FileText,
  Layers,
  ArrowLeft,
  Expand,
  Play,
  Pause,
  RotateCcw,
} from 'lucide-react'
import { begin, type Career } from '../model'
import { simulate as previous, schedule } from '../mission/engine'
import { start, type Platform, type Design, type Partner } from './state'
import { checks, close, events, incident, missions, n, simulate, stamp, times } from './engine'
import { Panels } from './Panels'
import { Review } from './Review'
import './platform.css'
const labels = [
  'Overview',
  'Partners',
  'API Studio',
  'Traffic',
  'Tenants',
  'Webhooks',
  'Versions',
  'Economics',
  'Review',
]
const icons = [
  Network,
  Building2,
  Terminal,
  SlidersHorizontal,
  Database,
  Webhook,
  GitCompare,
  ChartColumn,
  FileText,
]
const guide = [
  'Publish the gateway. Issue Wanderly a key, allow event reads and bookings, then send a POST.',
  'Reserve 20% or more for login. Enable fair sharing. Give Ripple a custom quota, increase capacity and verify tenant boundaries.',
  'Store receipts, verify the sender and handle duplicates and ordering. Retry through the outage or replay the failed batch.',
  'Test a small v2 rollout first. Migrate legacy clients or translate their prices before sending all traffic to v2.',
  'Give Pulse a custom plan. Try 550k/s with payment, retry and shard protection. Check the margin before launch.',
]
const questions = [
  'Can Wanderly book a ticket without seeing payment history?',
  'Who loses access when Ripple triples its traffic?',
  'What happens when a partner is offline for 90 seconds?',
  'Which partners depend on the old price field?',
  'Can all eight partners survive the final ticket drop?',
]
type Props = {
  openAtlas: () => void
  book: Career
  update: (b: Career) => void
  leave: () => void
  status: string
}
export default function Studio({ openAtlas, book, update, leave, status }: Props) {
  const branch = book.branches[book.active]
  const [initial] = useState(() => {
    if (branch.platform) return book
    if (branch.mission?.promoted) {
      const m = branch.mission,
        f = m.records[4]
      const platform = start(m, previous(m.origin, schedule(4), f.edits, f.seat).cost)
      return {
        ...book,
        branches: book.branches.map((x) => (x === branch ? { ...x, platform } : x)),
      }
    }
    return {
      ...book,
      active: book.branches.length,
      branches: [
        ...book.branches,
        { ...begin().branches[0], name: 'Platform ' + book.branches.length, platform: start() },
      ],
    }
  })
  useEffect(() => {
    if (!branch.platform) update(initial)
  }, [])
  const current = branch.platform ? book : initial,
    p = current.branches[current.active].platform!
  return (
    <Workspace
      openAtlas={openAtlas}
      p={p}
      leave={leave}
      status={status}
      save={(q) =>
        update({
          ...current,
          branches: current.branches.map((b, i) =>
            i === current.active ? { ...b, platform: q } : b,
          ),
        })
      }
    />
  )
}
function Workspace({
  openAtlas,
  p,
  save,
  leave,
  status,
}: {
  openAtlas: () => void
  p: Platform
  save: (q: Platform) => void
  leave: () => void
  status: string
}) {
  const stage = p.history.length,
    trial = p.mode !== 0,
    i = trial ? 4 : Math.min(stage, 4),
    a = trial ? p.lab : p.live,
    done = !trial && stage === 5
  const [tab, set] = useState(done ? 8 : 0),
    [at, seek] = useState(0),
    [playing, play] = useState(false),
    [speed, pace] = useState(2),
    [id, select] = useState(0),
    [hint, tell] = useState(false),
    [focus, expand] = useState(false),
    [menu, show] = useState(false),
    [width, size] = useState(275),
    [guess, pick] = useState(-1),
    [code, type] = useState(String(p.seed)),
    [pin, keep] = useState<Design>()
  const latest = useRef(p)
  latest.current = p
  const patch = (q: Partial<Platform>) => save({ ...p, ...q })
  const r = useMemo(() => simulate(p.base, a, i), [p.base, a, i]),
    f = r.frames[at]
  const previousRun = useMemo(() => pin && simulate(p.base, pin, i), [p.base, pin, i])
  const list = checks(a, i, r)
  function go(j: number) {
    set(j)
    show(false)
    play(false)
  }
  function jump(t: number) {
    seek(t)
    play(false)
  }
  function edit(change: Partial<Design>) {
    if (done) return
    play(false)
    const b = latest.current
    save({ ...b, [b.mode ? 'lab' : 'live']: { ...(b.mode ? b.lab : b.live), ...change } })
  }
  function partner(change: Partial<Partner>, j = id) {
    edit({
      partners: a.partners.map((x, k) => (k === j ? { ...x, ...change } : x)),
      ...(j === 0 && ('key' in change || 'access' in change) ? { api: false } : {}),
    })
  }
  function reset() {
    select(0)
    keep(undefined)
    jump(0)
    tell(false)
    pick(-1)
    expand(false)
  }
  function mode(j: number, seed = p.seed) {
    reset()
    go(!j && stage === 5 ? 8 : 0)
    patch({
      mode: j,
      seed,
      lab: j === 1 ? structuredClone(p.live) : j === 2 ? incident(seed) : p.lab,
    })
  }
  useEffect(() => {
    if (!playing || at === 96) return
    const t = setInterval(() => seek((v) => Math.min(96, v + 1)), 1000 / speed)
    return () => clearInterval(t)
  }, [playing, speed, at === 96])
  useEffect(() => {
    if (at === 96) play(false)
  }, [at])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        show((x) => !x)
      }
      if (e.key === 'Escape') {
        show(false)
        expand(false)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  const nav = labels.map((x, j) => {
    const Icon = icons[j]
    return (
      <button key={x} aria-pressed={tab === j} onClick={() => go(j)}>
        <Icon />
        {x}
      </button>
    )
  })
  const badges = [
    'Gatekeeper · Access Architect',
    'Fair Scheduler',
    'Delivery Master',
    'Compatibility Champion',
    'Ecosystem Builder · Platform Strategist · Ten Million Club',
  ]
  const ready =
    guess === p.seed % 5 &&
    r.success >= 99.95 &&
    r.coverage >= 99 &&
    !r.hooks.lost &&
    r.hooks.timely === 100 &&
    a.partners.every((_, j) => r.frames[90].rows[j].errors < 0.01)
  return (
    <main className={playing ? 'wrap ga ps ps-playing' : 'wrap ga ps'}>
      <div className="ga-row">
        <div>
          <div className="ga-tag">
            <Layers /> NEXA / PLATFORM STUDIO
          </div>
          <h1>
            Building an Ecosystem<span>.</span>
          </h1>
          <small>
            {p.base.quick ? 'Practice' : 'Chapter 05 handoff'} ·{' '}
            {p.promoted ? 'Principal' : 'Staff'} Engineer · {status}
          </small>
        </div>
        {p.promoted && (
          <button className="ga-primary" onClick={openAtlas}>
            {'Continue to Chapter 07'}
          </button>
        )}
        <button onClick={leave}>
          <ArrowLeft /> Garage
        </button>
        <button onClick={() => show(!menu)}>Jump ⌘ K</button>
        <button aria-pressed={focus} onClick={() => expand(!focus)}>
          <Expand /> Focus
        </button>
      </div>
      {menu && <div className="ps-card ga-row">{nav}</div>}
      <div className="ga-row">
        <div className="ga-row">
          {['Career', 'Sandbox', 'Mystery'].map((x, j) => (
            <button
              key={x}
              aria-pressed={p.mode === j}
              disabled={j === p.mode}
              onClick={() => mode(j)}
            >
              {x}
            </button>
          ))}
        </div>
        <small>
          {trial
            ? 'Experiment · separate from career'
            : 'Day ' + Math.min(90, stage * 18 + 1) + ' / 90 · ' + stage + ' of 5 launches'}
        </small>
        <select
          aria-label="Guidance"
          value={p.level}
          onChange={(e) => {
            tell(false)
            patch({ level: +e.target.value })
          }}
        >
          {['Guided', 'Professional', 'Expert'].map((x, j) => (
            <option key={x} value={j}>
              {x}
            </option>
          ))}
        </select>
      </div>
      <section className="ps-stats">
        {[
          ['Customers', n((5 + stage) * 1e6)],
          ['Active partners', f.rows.length],
          ['Incoming / s', n(f.demand * 1000)],
          ['Eligible success', r.success.toFixed(3) + '%'],
          ['Peak P95', r.p95 + ' ms'],
          ['Monthly cost', n(r.cost) + ' cr'],
        ].map(([x, v]) => (
          <div key={x}>
            <small>{x}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </section>
      <div className="ps-card ps-clock">
        <div className="ga-row">
          <b>
            {stamp(at * 5)} / 08:00 ·{' '}
            {i === 4 ? events[times.filter((t) => t <= at * 5).length - 1] : missions[i]}
          </b>
          <button onClick={() => jump(0)}>
            <RotateCcw /> Rewind
          </button>
          <button
            className="ga-primary"
            onClick={() => {
              if (at === 96) seek(0)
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
            {[1, 2, 4, 8].map((x) => (
              <option value={x} key={x}>
                {x}×
              </option>
            ))}
          </select>
        </div>
        <div className="ps-bars" aria-hidden="true">
          {r.frames.map((v, j) => (
            <i
              key={j}
              className={
                j === at
                  ? 'now'
                  : p.level === 2 && j > at
                    ? 'future'
                    : v.errors > 0.001
                      ? 'bad'
                      : v.rows.some((x) => x.blocked)
                        ? 'limit'
                        : ''
              }
              style={{ height: p.level === 2 && j > at ? 5 : 8 + (25 * v.demand) / r.peak }}
            />
          ))}
        </div>
        <input
          aria-label="Replay time"
          type="range"
          min="0"
          max="96"
          value={at}
          onChange={(e) => jump(+e.target.value)}
        />
        <small>
          Five seconds per tick · Coral shows failures, gold shows quota limits. Edits rerun the
          entire design.
        </small>
      </div>
      <div
        className={'ps-grid ' + (focus ? 'ps-focus' : '')}
        style={{ gridTemplateColumns: focus ? '1fr' : '155px minmax(0,1fr) ' + width + 'px' }}
      >
        {!focus && <nav aria-label="Platform panels">{nav}</nav>}
        <section className="ps-card ps-main">
          <div className="ga-row">
            <h2>{labels[tab]}</h2>
            {focus && <button onClick={() => show(true)}>Switch panel</button>}
            <button onClick={() => keep(a)}>Pin design</button>
          </div>
          {previousRun && (
            <div className="ps-box">
              Pinned → current · quota blocks {n(previousRun.rejected)} → {n(r.rejected)} ·{' '}
              {previousRun.success.toFixed(3)}% → {r.success.toFixed(3)}% · {n(previousRun.cost)} →{' '}
              {n(r.cost)} cr <button onClick={() => keep(undefined)}>Clear pin</button>
            </div>
          )}
          {tab === 8 ? (
            <Review p={p} patch={patch} badges={badges} />
          ) : (
            <fieldset disabled={done} key={p.mode + '-' + p.seed + '-' + stage}>
              <Panels
                tab={tab}
                {...{ a, r, f, edit, partner, id, select, go, jump, stage: i, mode: p.mode }}
              />
            </fieldset>
          )}
          {done && tab !== 8 && (
            <p>Career complete. Open Sandbox to experiment with this release.</p>
          )}
        </section>
        {!focus && (
          <aside className="ps-card">
            <div className="ga-row">
              <b>Maya · {trial ? 'Lab' : Math.min(5, stage + 1) + '/5'}</b>
              <input
                aria-label="Inspector width"
                type="range"
                min="240"
                max="340"
                value={width}
                onChange={(e) => size(+e.target.value)}
              />
            </div>
            {p.mode === 2 ? (
              <>
                <h3>Unknown regression</h3>
                <small>
                  Full replay · {n(r.rejected)} quota blocks · {n(r.failed)} internal failures ·{' '}
                  {n(r.hooks.lost)} missing receipts
                </small>
                <label>
                  Case number
                  <input
                    type="number"
                    min="1"
                    max="99999"
                    value={code}
                    onChange={(e) => type(e.target.value)}
                  />
                </label>
                <button
                  disabled={!Number.isInteger(+code) || +code < 1 || +code > 99999}
                  onClick={() => mode(2, +code)}
                >
                  Load case
                </button>
                <p>Case {p.seed} · Find the cause and repair the design.</p>
                <select
                  aria-label="Diagnosis"
                  value={guess}
                  onChange={(e) => pick(+e.target.value)}
                >
                  {[
                    'Choose cause',
                    'Old contract',
                    'Partner quota',
                    'Lost event',
                    'Hot shard',
                    'Login starvation',
                  ].map((x, j) => (
                    <option key={x} value={j - 1}>
                      {x}
                    </option>
                  ))}
                </select>
                <button
                  disabled={!ready || p.solved.includes(p.seed)}
                  onClick={() => patch({ solved: [...p.solved, p.seed] })}
                >
                  {p.solved.includes(p.seed) ? 'Solved' : 'Verify repair'}
                </button>
              </>
            ) : done ? (
              <>
                <h3>Ten Million Club</h3>
                <p>
                  {p.promoted
                    ? 'Principal Engineer · Review passed'
                    : 'Defend your design in Review.'}
                </p>
                {badges.map((x) => (
                  <small key={x}>✓ {x}</small>
                ))}
              </>
            ) : (
              <>
                <h3>{trial ? 'Partner sandbox' : missions[i]}</h3>
                <p>
                  {trial
                    ? 'Add a partner in Partners. Switching modes discards experiments.'
                    : questions[i]}
                </p>
                {!trial && (
                  <small>
                    Day {(i + 1) * 18} target · {i + 6}M customers
                  </small>
                )}
                {p.level === 0 && (
                  <p>
                    {r.rejected
                      ? n(r.rejected) +
                        ' requests hit plan limits. Compare the incoming rate with each quota.'
                      : r.failed
                        ? n(r.failed) + ' eligible requests failed. Inspect the first coral tick.'
                        : 'Which protection could you remove without harming a customer?'}
                  </p>
                )}
                {p.level < 2 && (
                  <button onClick={() => tell(!hint)}>{hint ? 'Hide advice' : 'Ask Maya'}</button>
                )}
                {hint && <p>{guide[i]}</p>}
                <div className="ga-tag">FULL REPLAY</div>
                {list.map(([x, pass, j]) => (
                  <button className="ps-check" key={x} onClick={() => go(j)}>
                    {pass ? '✓' : '○'} {x}
                  </button>
                ))}
                {!trial && (
                  <button
                    className="ga-primary"
                    disabled={!list.every((x) => x[1])}
                    onClick={() => {
                      save(close(p))
                      reset()
                      go(stage === 4 ? 8 : 0)
                    }}
                  >
                    Launch milestone
                  </button>
                )}
              </>
            )}
            <small>Local rules · Fictional credits and traffic. No live keys or payments.</small>
          </aside>
        )}
      </div>
      <small>
        Inherited · {p.base.servers} servers · {p.base.shards} shards · {p.base.debt} debt ·{' '}
        {n(p.base.cost)} credits
      </small>
    </main>
  )
}
