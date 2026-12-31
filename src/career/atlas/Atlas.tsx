import { useEffect, useMemo, useState, useRef } from 'react'
import {
  Globe2,
  Server,
  Cloud,
  FileCheck2,
  Database,
  Users,
  CreditCard,
  ChartColumn,
  Activity,
  FlaskConical,
  FileText,
  Play,
  Pause,
  RotateCcw,
  Expand,
  ArrowLeft,
} from 'lucide-react'
import { begin, type Career } from '../model'
import { simulate as platform, cap, compatible } from '../platform/engine'
import {
  start,
  missions,
  targets,
  regions,
  faults,
  type Design,
  type RunPlan,
  type Atlas,
} from './state'
import {
  advance,
  cases,
  edit,
  gates,
  mystery,
  n,
  schedule,
  simulate,
  stamp,
  timeline,
} from './engine'
import { AtlasMap } from './Map'
import { Panels } from './Panels'
import { Review } from './Review'
import './atlas.css'
type Props = {
  openCommand: () => void
  book: Career
  update: (b: Career) => void
  leave: () => void
  status: string
}
export default function GoingGlobal({ openCommand, book, update, leave, status }: Props) {
  const [initial] = useState(() => {
    const b = book.branches[book.active]
    if (b.atlas) return book
    if (b.platform?.promoted) {
      const p = b.platform,
        c = p.history[4]
      const atlas = start(
        {
          cost: platform(p.base, c, 4).cost,
          quick: false,
          partners: c.partners.map((x) => x.name),
          quotas: c.partners.map(cap),
          debt: p.base.debt,
          compatible: c.partners.every((_, i) => compatible(c, i)),
          receipts: c.d.queue && c.d.ordered,
        },
        c.d.dedupe,
        c.d.breaker,
      )
      return { ...book, branches: book.branches.map((x) => (x === b ? { ...x, atlas } : x)) }
    }
    return {
      ...book,
      active: book.branches.length,
      branches: [
        ...book.branches,
        { ...begin().branches[0], name: 'Atlas ' + book.branches.length, atlas: start() },
      ],
    }
  })
  useEffect(() => {
    if (initial !== book) update(initial)
  }, [])
  const current = book.branches[book.active].atlas ? book : initial
  return (
    <Workspace
      openCommand={openCommand}
      hasCommand={!!current.branches[current.active].command}
      a={current.branches[current.active].atlas!}
      leave={leave}
      status={status}
      save={(atlas) =>
        update({
          ...current,
          branches: current.branches.map((x, i) => (i === current.active ? { ...x, atlas } : x)),
        })
      }
    />
  )
}
const tabs = [
  'World',
  'Regions',
  'Edge & CDN',
  'Data passport',
  'Transactions',
  'Customer Lens',
  'Payments',
  'Economics',
  'Incidents',
  'Chaos Lab',
  'Review',
]
const icons = [
  Globe2,
  Server,
  Cloud,
  FileCheck2,
  Database,
  Users,
  CreditCard,
  ChartColumn,
  Activity,
  FlaskConical,
  FileText,
]
const prompts = [
  'Can a customer in Brazil avoid a round trip to Mumbai?',
  'How long will a German fan see the old ticket price?',
  'Where did Emma’s booking data go?',
  'Can a disconnected shop safely confirm H12?',
  'Can you keep all six markets selling tickets through ONEWORLD 2027?',
]
const hints = [
  'In Regions, deploy regional APIs and replicas and choose nearest routing. Compare two fans in Customer Lens.',
  'Enable all edges, background refresh, origin shielding and checkout verification. Run the local SQL test after changing settings.',
  'Keep restricted copies local, set retention to 30 days or less and process Emma’s request.',
  'Use majority quorum with fencing. Step through the race while the network is cut.',
  'Prepare all standbys, health checks and failover at 00:00. Protect payments and clocks, then arm rollback in Incidents.',
]
function Workspace({
  openCommand,
  hasCommand,
  a,
  save,
  leave,
  status,
}: {
  openCommand: () => void
  hasCommand: boolean
  a: Atlas
  save: (a: Atlas) => void
  leave: () => void
  status: string
}) {
  const stage = a.history.length,
    trial = a.mode !== 0,
    done = !trial && stage === 5,
    i = trial ? 4 : Math.min(stage, 4),
    c = trial ? a.lab : a.live
  const [tab, set] = useState(done ? 10 : 0),
    [id, select] = useState(0),
    [at, seek] = useState(0),
    [play, run] = useState(false),
    [speed, pace] = useState(4),
    [hint, tell] = useState(false),
    [focus, expand] = useState(false),
    [menu, show] = useState(false),
    [pin, keep] = useState<RunPlan>(),
    [code, type] = useState(String(a.seed)),
    [guess, pick] = useState(-1),
    [locked, lock] = useState(false)
  const latest = useRef(a)
  latest.current = a
  const events = useMemo(() => (trial ? a.events : schedule(i)), [i, trial, a.events])
  const r = useMemo(() => simulate(a.origin, c, events), [a.origin, c, events]),
    f = r.frames[at],
    d = f.d
  const ref = useMemo(() => pin && simulate(a.origin, pin, events), [a.origin, pin, events])
  const patch = (q: Partial<Atlas>) => save({ ...a, ...q })
  const checks = gates(a, r)
  function update(q: Partial<RunPlan>) {
    if (done) return
    const b = latest.current,
      k = b.mode ? 'lab' : 'live'
    save({ ...b, [k]: { ...b[k], ...q } })
  }
  function change(x: Partial<Design>) {
    if (!locked) run(false)
    const next = edit(c, Math.min(at, 143), { ...d, ...x })
    if ('writer' in x || 'delay' in x || 'lag' in x || 'partition' in x) next.duel = false
    update(next)
  }
  function jump(j: number) {
    if (locked) return
    run(false)
    seek(j)
  }
  function go(j: number) {
    show(false)
    set(j)
    if (!locked) run(false)
  }
  function reset(j = 0) {
    keep(undefined)
    tell(false)
    pick(-1)
    lock(false)
    run(false)
    seek(0)
    set(j)
    expand(false)
  }
  function mode(m: number, seed = a.seed) {
    reset(!m && stage === 5 ? 10 : m === 1 ? 9 : 0)
    const scenario = mystery(seed)
    patch({
      mode: m,
      seed,
      events: m === 2 ? scenario.events : m === 1 ? schedule(4) : [],
      lab: m === 2 ? scenario.run : structuredClone(a.live),
    })
  }
  useEffect(() => {
    if (!play) return
    const t = setInterval(() => {
      if (!document.hidden) seek((k) => Math.min(144, k + 1))
    }, 1000 / speed)
    return () => clearInterval(t)
  }, [play, speed])
  useEffect(() => {
    if (at === 144) {
      run(false)
      lock(false)
    }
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
  const nav = tabs.map((x, j) => {
    const Icon = icons[j]
    return (
      <button key={x} aria-pressed={j === tab} onClick={() => go(j)}>
        <Icon />
        {x}
      </button>
    )
  })
  const win =
    guess === a.seed % 5 &&
    !r.issues &&
    !r.errors &&
    !r.stale &&
    !r.pending &&
    r.worst < 300 &&
    r.rto < 60
  const worst = r.maxes.indexOf(r.worst)
  return (
    <main className={'wrap ga at' + (play ? ' at-playing' : '')}>
      <div className="ga-row">
        <div>
          <div className="ga-tag">
            <Globe2 /> NEXA / ATLAS
          </div>
          <h1>
            Going Global<span>.</span>
          </h1>
          <small>
            {a.origin.quick ? 'Practice' : 'Platform Studio handoff'} ·{' '}
            {a.promoted ? 'Distinguished' : 'Principal'} Engineer · {status}
          </small>
        </div>
        {a.promoted && (
          <button className="ga-primary" onClick={openCommand}>
            {hasCommand ? 'Resume' : 'Continue to'} Chapter 08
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
      {menu && <div className="ga-row at-card">{nav}</div>}
      <div className="ga-row">
        <div className="ga-row">
          {['Career', 'Sandbox', 'Mystery'].map((x, j) => (
            <button
              key={x}
              disabled={a.mode === j || locked}
              aria-pressed={a.mode === j}
              onClick={() => mode(j)}
            >
              {x}
            </button>
          ))}
        </div>
        <small>
          {trial
            ? 'Practice · switching modes resets experiments'
            : timeline(a) + ' / 180 days planned · ' + stage + ' of 5 releases'}
        </small>
        <select
          aria-label="Guidance"
          value={a.level}
          disabled={locked}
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
      <section className="at-stats">
        {[
          ['Customers', targets[stage] + 'M'],
          ['Regions', d.fleet.filter(Boolean).length + ' / 6'],
          ['Incoming / s', n(f.load * 1000)],
          ['Run success', r.success.toFixed(3) + '%'],
          ['Peak P95', r.p95 + ' ms'],
          ['Peak cost', n(r.cost) + ' cr'],
        ].map(([x, v]) => (
          <div key={x}>
            <small>{x}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </section>
      <div className={'at-grid ' + (focus ? 'at-focus' : '')}>
        {!focus && <nav aria-label="Atlas panels">{nav}</nav>}
        <section className="at-card at-main">
          <div className="ga-row">
            <h2>{tabs[tab]}</h2>
            <button onClick={() => keep(c)}>Pin design</button>
            {focus && <button onClick={() => show(true)}>Panels</button>}
          </div>
          {ref && (
            <div className="at-box">
              Pinned → current · {ref.p95} → {r.p95} ms · {n(ref.errors)} → {n(r.errors)} failures ·{' '}
              {n(ref.cost)} → {n(r.cost)} cr
              <button onClick={() => keep(undefined)}>Clear pin</button>
            </div>
          )}
          {tab === 0 ? (
            <AtlasMap {...{ f, id, select }} open={() => go(1)} />
          ) : tab === 10 ? (
            <Review {...{ a, patch }} />
          ) : (
            <fieldset
              key={a.mode + '-' + stage + '-' + a.seed}
              disabled={done && tab !== 5 && tab !== 7 && tab !== 8}
            >
              <Panels
                {...{
                  tab,
                  id,
                  select,
                  a,
                  c,
                  r,
                  f,
                  d,
                  change,
                  update,
                  events,
                  jump,
                  patch,
                  go,
                  locked,
                }}
              />
            </fieldset>
          )}
          {done && tab !== 10 && (
            <small>Release archived. Open Sandbox to change the design.</small>
          )}
          <div className="at-clock">
            <div className="ga-row">
              <b>{stamp(at)} / 12:00</b>
              <button disabled={locked} onClick={() => jump(0)}>
                <RotateCcw /> Rewind
              </button>
              <button
                className="ga-primary"
                disabled={locked}
                onClick={() => {
                  if (at === 144) seek(0)
                  run(!play)
                }}
              >
                {play ? (
                  <>
                    <Pause /> Pause
                  </>
                ) : (
                  <>
                    <Play /> Simulate
                  </>
                )}
              </button>
              <select
                aria-label="Replay speed"
                disabled={locked}
                value={speed}
                onChange={(e) => pace(+e.target.value)}
              >
                {[1, 2, 4, 8, 12].map((x) => (
                  <option key={x} value={x}>
                    {x}×
                  </option>
                ))}
              </select>
            </div>
            <div className="at-bars" aria-hidden="true">
              {r.frames.map((x, j) => (
                <i
                  key={j}
                  className={
                    j === at
                      ? 'now'
                      : a.level === 2 && j > at
                        ? 'hidden'
                        : x.failures
                          ? 'bad'
                          : x.active.length
                            ? 'hot'
                            : ''
                  }
                  style={{ height: a.level === 2 && j > at ? 4 : 6 + (x.load * 18) / r.peak }}
                />
              ))}
            </div>
            <input
              type="range"
              aria-label="Replay time"
              value={at}
              disabled={locked}
              min={0}
              max={144}
              onChange={(e) => jump(+e.target.value)}
            />
            <small>
              {a.mode === 2 && f.active.length
                ? 'Unknown event'
                : f.active.map((x) => faults[x.id]).join(' · ') || 'Steady traffic'}{' '}
              · {n(f.failures * 1000)} failed/s
            </small>
            <small>
              Changes begin at {stamp(Math.min(143, at))} and replace later edits. Rewind to
              redesign the whole run.
            </small>
            {a.level === 2 && i === 4 && (
              <button
                disabled={locked}
                onClick={() => {
                  seek(0)
                  lock(true)
                  run(true)
                }}
              >
                {locked ? 'Live exercise · no pause' : 'Run uninterrupted'}
              </button>
            )}
          </div>
        </section>
        {!focus && (
          <aside className="at-card">
            <div className="ga-tag">MAYA / {trial ? 'LAB' : Math.min(5, stage + 1) + ' OF 5'}</div>
            {a.mode === 2 ? (
              <>
                <h3>Unknown incident</h3>
                <label>
                  Case number
                  <input
                    type="number"
                    min={1}
                    max={99999}
                    value={code}
                    onChange={(e) => type(e.target.value)}
                  />
                </label>
                <button
                  disabled={locked || !Number.isInteger(+code) || +code < 1 || +code > 99999}
                  onClick={() => mode(2, +code)}
                >
                  Load case
                </button>
                <p>
                  Case {a.seed} · {n(r.errors)} failed · {n(r.stale)} stale · {r.issues} policy
                  alerts · worst {r.worst} ms
                </p>
                <select
                  aria-label="Diagnosis"
                  value={guess}
                  onChange={(e) => pick(+e.target.value)}
                >
                  {['Choose cause', ...cases].map((x, j) => (
                    <option value={j - 1} key={x}>
                      {x}
                    </option>
                  ))}
                </select>
                <button
                  disabled={!win || a.solved.includes(a.seed)}
                  onClick={() => patch({ solved: [...a.solved, a.seed] })}
                >
                  {a.solved.includes(a.seed) ? 'Solved' : 'Verify repair'}
                </button>
              </>
            ) : done ? (
              <>
                <h3>Fifty Million Club</h3>
                <p>
                  {a.promoted ? 'Distinguished Engineer · passed' : 'Defend your design in Review.'}
                </p>
              </>
            ) : (
              <>
                <h3>{trial ? 'Global experiment' : missions[i]}</h3>
                <p>
                  {trial
                    ? 'Create a fault schedule in Chaos Lab. Compare the result against a pinned design.'
                    : prompts[i]}
                </p>
                {!trial && <b>Target · {targets[i + 1]}M customers</b>}
                {a.level === 0 && (
                  <p>
                    {f.failures
                      ? n(f.failures * 1000) + ' requests per second are failing now.'
                      : r.stale
                        ? n(r.stale) + ' requests saw old content.'
                        : regions[worst] + ' has the longest wait at ' + r.worst + ' ms.'}
                  </p>
                )}
                {a.level < 2 && (
                  <button onClick={() => tell(!hint)}>{hint ? 'Hide advice' : 'Ask Maya'}</button>
                )}
                {hint && <p>{hints[i]}</p>}
                {!trial && (
                  <>
                    <div className="ga-tag">RELEASE CHECKS</div>
                    {checks.map(([x, pass, j]) => (
                      <button className="at-check" key={x} onClick={() => go(j)}>
                        {pass ? '✓' : '○'} {x}
                      </button>
                    ))}
                    <button
                      className="ga-primary"
                      disabled={locked || !checks.every((x) => x[1])}
                      onClick={() => {
                        save(advance(a))
                        reset(stage === 4 ? 10 : 0)
                      }}
                    >
                      Launch milestone
                    </button>
                  </>
                )}
              </>
            )}
            <small>Local coaching · modeled network and prices · no live deployments.</small>
          </aside>
        )}
      </div>
    </main>
  )
}
