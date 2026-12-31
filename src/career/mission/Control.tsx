import { useEffect, useMemo, useState } from 'react'
import {
  Radio,
  Play,
  Pause,
  Rewind,
  ArrowLeft,
  Expand,
  Activity,
  ChartLine,
  Route,
  ShieldCheck,
  Ticket,
  Globe,
  MessagesSquare,
  FlaskConical,
  GitCompare,
  FileText,
} from 'lucide-react'
import type { Career } from '../model'
import { tabs, titles, goals, fresh, type Mission, type Policy, type Case } from './state'
import {
  schedule,
  mystery,
  stamp,
  simulate,
  revise,
  n,
  gates,
  close,
  routes,
  hasEvidence,
} from './engine'
import { Panels, hints } from './Panels'
import { Review, download } from './Review'
import './mission.css'
const icons = [
  Activity,
  ChartLine,
  Route,
  ShieldCheck,
  Ticket,
  Globe,
  MessagesSquare,
  FlaskConical,
  GitCompare,
  FileText,
]
const repairs = [
  'Use P99 in Observatory. Pin the payment event in Traces and select Payment delay.',
  'Set retries to 1, enable backoff, spread retries, open the breaker and reserve 20% for login.',
  'Use an atomic update, expire holds, reuse keys and enable the durable outbox.',
  'Try active-passive, 350k/s, synchronous copy, fencing, reconciliation and buffering.',
  'Protect the cache in Resilience. Declare SEV-1 in War Room, assign three leads, freeze, roll back and write an update.',
]
export default function Control({
  openPlatform,
  book,
  update,
  status,
  leave,
}: {
  openPlatform: () => void
  book: Career
  update: (b: Career) => void
  status: string
  leave: () => void
}) {
  const b = book.branches[book.active],
    m = b.mission!,
    i = m.stage,
    trial = m.mode > 0,
    done = !trial && i === 5,
    c = trial ? m.lab : m.live
  const [at, set] = useState(0),
    [play, run] = useState(false),
    [speed, rate] = useState(2),
    [focus, expand] = useState(false),
    [menu, show] = useState(false),
    [hint, step] = useState(0),
    [width, size] = useState(300),
    [seed, type] = useState(m.seed)
  const events = useMemo(
    () => (m.mode === 1 ? m.custom : m.mode === 2 ? [mystery(m.seed)] : schedule(i)),
    [m.mode, m.custom, m.seed, i],
  )
  const r = useMemo(
    () => simulate(m.origin, events, c.edits, c.seat),
    [m.origin, events, c.edits, c.seat],
  )
  const f = r.frames[at],
    d = f.d,
    checks = gates(m, r),
    ready = checks.every((x) => x[1])
  function patch(q: Partial<Mission>) {
    update({
      ...book,
      branches: book.branches.map((v, j) =>
        j === book.active ? { ...v, mission: { ...m, ...q } } : v,
      ),
    })
  }
  function save(x: Partial<Case>) {
    patch(trial ? { lab: { ...c, ...x } } : { live: { ...c, ...x } })
  }
  function seek(t: number) {
    run(false)
    set(t)
  }
  function edit(x: Partial<Policy>) {
    run(false)
    save({ edits: revise(c.edits, at, { ...d, ...x }) })
  }
  function go(tab: number) {
    show(false)
    patch({ tab })
    window.scrollTo(0, 0)
  }
  function switchMode(mode: number) {
    seek(0)
    step(0)
    patch({
      mode,
      tab: mode === 1 ? 7 : mode === 2 ? 2 : i === 5 ? 9 : 0,
      lab: mode !== m.mode ? fresh() : m.lab,
    })
  }
  useEffect(() => {
    if (!play) return
    const id = setInterval(() => set((t) => Math.min(t + 1, 96)), 1000 / speed)
    return () => clearInterval(id)
  }, [play, speed])
  useEffect(() => {
    if (at === 96) run(false)
  }, [at])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        show((x) => !x)
      } else if (e.key === 'Escape') show(false)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  const nav = tabs.map((x, j) => {
    const Icon = icons[j]
    return (
      <button key={x} aria-pressed={j === m.tab} onClick={() => go(j)}>
        <Icon />
        {x}
      </button>
    )
  })
  const solution = mystery(m.seed)
  const solved = m.solved.includes(m.seed)
  const protection = c.edits.filter((x) => x.at <= solution.at).at(-1)!.d
  const protectedBy = [
    protection.capacity >= 250,
    protection.degrade,
    protection.breaker,
    protection.retries <= 1 && protection.backoff && protection.jitter,
    protection.sync,
    !!protection.lock && protection.keys,
    protection.region >= 3 && protection.fence && protection.pressure,
    protection.outbox,
    protection.rollback,
    protection.reserve >= 20,
    protection.reconcile,
    protection.timeout >= 2600,
  ][solution.id]
  const canSolve = c.answer === solution.id && hasEvidence(c, solution) && protectedBy
  const peak = Math.max(...r.frames.map((x) => x.load))
  const summary = [
    ['Registered', n(goals[i - 1] ?? 1000000)],
    ['Requests / s', n(f.load)],
    ['Payment P99', n(f.tail) + ' ms'],
    ['Run availability', r.availability.toFixed(3) + '%'],
    ['Peak credits', n(r.cost)],
  ]
  return (
    <main className={'wrap ga mc ' + (play ? 'mc-playing' : '')}>
      <div className="ga-row">
        <div>
          <div className="ga-tag">
            <Radio /> NEXA / MISSION CONTROL
          </div>
          <h1>
            The Breaking Point<span>.</span>
          </h1>
          <small>
            {m.origin.quick ? 'Practice' : b.name} · {status} ·{' '}
            {m.promoted ? 'Staff Engineer' : 'Tech Lead'}
          </small>
        </div>
        {m.promoted && (
          <button className="ga-primary" onClick={openPlatform}>
            {b.platform ? 'Resume' : 'Continue to'} Chapter 06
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
      {menu && (
        <div className="mc-menu" role="dialog" aria-label="Jump to workspace">
          <button onClick={() => show(false)}>Close</button>
          {nav}
        </div>
      )}
      <div className="ga-row mc-modes">
        <div className="ga-row">
          {['Career', 'Sandbox', 'Mystery'].map((x, j) => (
            <button
              key={x}
              aria-pressed={j === m.mode}
              disabled={j === 2 && i < 5}
              onClick={() => switchMode(j)}
            >
              {x}
            </button>
          ))}
        </div>
        <select
          aria-label="Assistance"
          value={m.level}
          onChange={(e) => {
            step(0)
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
      {!done && (
        <div className="mc-stats">
          {summary.map(([k, v]) => (
            <div key={k}>
              <small>{k}</small>
              <strong>{v}</strong>
            </div>
          ))}
        </div>
      )}
      {!done && (
        <section className="mc-clock">
          <div className="ga-row">
            <div>
              <b>
                {stamp(at)} / 08:00 ·{' '}
                {f.errors ? 'Degraded' : f.active.length ? 'Investigating' : 'Stable'}
              </b>
              <small>
                {m.mode === 2 ? 'Unknown incident' : m.mode === 1 ? 'Custom experiment' : titles[i]}
              </small>
            </div>
            <button onClick={() => seek(0)}>
              <Rewind /> Rewind
            </button>
            <button
              className="ga-primary"
              onClick={() => {
                if (at === 96) set(0)
                run(!play)
              }}
            >
              {play ? (
                <>
                  <Pause /> Pause
                </>
              ) : (
                <>
                  <Play /> Play
                </>
              )}
            </button>
            <select aria-label="Replay speed" value={speed} onChange={(e) => rate(+e.target.value)}>
              {[1, 2, 5, 10].map((x) => (
                <option key={x} value={x}>
                  {x}×
                </option>
              ))}
            </select>
          </div>
          <div className="mc-bars">
            {r.frames.map((x) => (
              <button
                aria-label={'Inspect ' + stamp(x.i)}
                key={x.i}
                title={stamp(x.i) + ' · ' + n(x.load) + '/s · ' + n(x.errors) + ' failures/s'}
                aria-pressed={x.i === at}
                style={{
                  height: 10 + (x.load / peak) * 86 + '%',
                  background:
                    m.level > 0 && x.i > at
                      ? 'var(--edge)'
                      : x.errors
                        ? 'var(--scan)'
                        : x.active.length
                          ? 'var(--purple)'
                          : 'var(--cache)',
                }}
                onClick={() => seek(x.i)}
              />
            ))}
          </div>
          <input
            type="range"
            min={0}
            max={96}
            aria-label="Replay time"
            value={at}
            onChange={(e) => seek(+e.target.value)}
          />
          <small>
            Each tick spans five seconds. Edits start at {stamp(at)} and replace later edits. Rewind
            before repairing earlier failures.
          </small>
        </section>
      )}
      <div
        className={'mc-grid ' + (focus ? 'wide' : '')}
        style={{ gridTemplateColumns: focus ? '1fr' : '164px minmax(0,1fr) ' + width + 'px' }}
      >
        {!focus && <nav aria-label="Mission panels">{nav}</nav>}
        <section className="mc-stack mc-main">
          <h2>{tabs[m.tab]}</h2>
          {m.tab === 9 ? (
            <Review m={m} patch={patch} />
          ) : done ? (
            <>
              <p>
                Five incidents resolved. Complete the Staff Engineer review or practice with a
                mystery seed.
              </p>
              <button onClick={() => go(9)}>View postmortem</button>
            </>
          ) : (
            <Panels {...{ m, c, f, r, save, patch, edit, go, seek, events }} />
          )}
        </section>
        {!focus && (
          <aside className="mc-stack">
            <div className="ga-row">
              <b>{trial ? 'Experiment' : 'Maya · ' + Math.min(i + 1, 5) + ' / 5'}</b>
              <input
                type="range"
                min={260}
                max={355}
                aria-label="Inspector width"
                value={width}
                onChange={(e) => size(+e.target.value)}
              />
            </div>
            {done ? (
              <>
                <h2>Five Million Club</h2>
                <p>
                  Your incident archive is ready. Complete your postmortem to earn the Staff
                  Engineer promotion.
                </p>
                <button onClick={() => switchMode(2)}>Investigate a mystery</button>
              </>
            ) : trial ? (
              <>
                <h2>{m.mode === 1 ? 'Chaos Lab' : 'Unknown incident'}</h2>
                {m.mode === 1 ? (
                  <>
                    <p>
                      {events.length} scheduled faults. Switching modes resets test repairs but
                      keeps the fault schedule.
                    </p>
                    <button onClick={() => go(7)}>Edit experiment</button>
                  </>
                ) : (
                  <>
                    <input
                      aria-label="Incident seed"
                      value={seed}
                      maxLength={32}
                      onChange={(e) => type(e.target.value)}
                    />
                    <button
                      disabled={!seed.trim()}
                      onClick={() => {
                        seek(0)
                        step(0)
                        patch({ seed: seed.trim().toUpperCase(), lab: fresh(), tab: 2 })
                      }}
                    >
                      Load seed
                    </button>
                    <small>
                      Active · {m.seed} · {m.solved.length} solved
                    </small>
                    <p>
                      Pin a log and trace from the same time. Identify the cause, rewind and apply a
                      matching protection.
                    </p>
                    <button onClick={() => step((hint + 1) % 3)}>Hint</button>
                    {hint > 0 && (
                      <small>
                        {hint === 1
                          ? 'Investigate ' + stamp(solution.at)
                          : [
                              'Provision standby capacity at 250k/s.',
                              'Serve a cached catalog.',
                              'Open a breaker.',
                              'Use at most one retry, backoff and jitter.',
                              'Replicate synchronously.',
                              'Protect commits and reuse payment keys.',
                              'Fence, buffer and use active-passive.',
                              'Save an outbox.',
                              'Roll back the release.',
                              'Reserve 20% for login.',
                              'Enable reconciliation.',
                              'Set timeout to 2600 ms.',
                            ][solution.id]}
                      </small>
                    )}
                    <button
                      disabled={solved || !canSolve}
                      onClick={() => patch({ solved: [...m.solved, m.seed] })}
                    >
                      {solved ? 'Solved' : 'Verify diagnosis'}
                    </button>
                  </>
                )}
                <button
                  onClick={() =>
                    download(
                      'json',
                      JSON.stringify({ events, edits: c.edits, origin: m.origin }, null, 2),
                    )
                  }
                >
                  Export experiment
                </button>
              </>
            ) : (
              <>
                <h2>{titles[i]}</h2>
                <div className="mc-card">
                  <small>
                    {r.failed + r.buffered > r.budget
                      ? 'Budget exhausted · investigate before releasing.'
                      : r.duplicates
                        ? 'Requests succeeded, but the ledger contains repeats.'
                        : r.lag || r.split
                          ? 'Do not restore writes until the replicas agree.'
                          : r.queue
                            ? 'Confirmations are still queued.'
                            : 'Check customer receipts alongside request success.'}
                  </small>
                </div>
                <small>Next · {n(goals[i])} registrations</small>
                {m.level === 0 && <p>{hints[i]}</p>}
                {m.level !== 2 && <button onClick={() => step((hint + 1) % 3)}>Next hint</button>}
                {hint > 0 && <div className="mc-card">{hint === 1 ? hints[i] : repairs[i]}</div>}
                <button onClick={() => go(routes[i])}>Open assignment</button>
                <div className="mc-card">
                  <small>FULL REPLAY CHECKS</small>
                  {checks.map(([label, ok, t]) => (
                    <button key={label} onClick={() => go(t)}>
                      {ok ? '✓' : '○'} {label}
                    </button>
                  ))}
                </div>
                <button
                  className="ga-primary"
                  disabled={!ready}
                  onClick={() => {
                    seek(0)
                    step(0)
                    patch(close(m))
                    window.scrollTo(0, 0)
                  }}
                >
                  Resolve incident
                </button>
              </>
            )}
            <small>
              Local simulation. SQL timings are measured. No real alerts, payments or deployments.
            </small>
          </aside>
        )}
      </div>
    </main>
  )
}
