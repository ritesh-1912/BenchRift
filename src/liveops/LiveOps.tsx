import { useState, useEffect, useMemo } from 'react'
import {
  Activity,
  Clock3,
  Radio,
  TerminalSquare,
  GitBranch,
  MessageSquare,
  ScanLine,
  Database,
  ChartLine,
  BookOpen,
  Play,
  Pause,
  Command,
} from 'lucide-react'
import {
  alarm,
  clock,
  end,
  fmt,
  fresh,
  labels,
  modes,
  parse,
  review,
  simulate,
  tools,
  type Plan,
} from './engine.ts'
import { Charts, Metrics, MapView, Evidence, Terminal, Team, type Context } from './Panels'
import './live.css'
const key = 'benchrift.liveops.1'
const icons = [
  Activity,
  ChartLine,
  ScanLine,
  GitBranch,
  Radio,
  Database,
  TerminalSquare,
  MessageSquare,
  Clock3,
  BookOpen,
]
function read() {
  try {
    const s = JSON.parse(localStorage.getItem(key) || 'null')
    const p = parse(JSON.stringify(s.p))
    if (p && Array.isArray(s.branches) && Number.isInteger(s.t) && s.t >= 0 && s.t <= end)
      return {
        p,
        t: s.t as number,
        branches: s.branches
          .slice(0, 4)
          .map((x: unknown) => parse(JSON.stringify(x)))
          .filter(Boolean) as Plan[],
      }
  } catch {}
  return { p: fresh(), t: 0, branches: [] as Plan[] }
}
function download(name: string, text: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
  a.download = 'Nexa-1050-' + name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
function report(p: Plan, t: number) {
  const f = simulate(p)[t],
    r = review(f, p)
  return [
    '# Nexa · The Silent Outage',
    'Local simulation · ' + modes[p.mode] + ' · seed ' + p.seed + ' · ' + clock(t),
    r.solved ? 'Verified · ' + r.score + '/1000 · recovered in ' + r.recovery + ' s' : 'Unresolved',
    fmt(f.lost) + ' failed orders · ₹' + fmt(f.lost * 250) + ' modeled lost sales',
    ...r.marks.map(([x, n]) => x + ' · ' + n),
    '## Decisions',
    ...r.events.map(
      (e) =>
        clock(e.t) +
        ' ' +
        labels[e.k] +
        ' ' +
        e.msg
          .replace(/[\r\n]/g, ' ')
          .replaceAll('<', '&lt;')
          .replaceAll('[', '&#91;'),
    ),
    '## Cause and prevention',
    'The provider slowed beyond the v4.8.2 deadline. Retrying held database connections. Test against slow responses and alert on checkout success.',
    '## Recovery runbook',
    'Check the timeline. Limit retries. Restore a compatible payment deadline. Close the breaker when ready. Verify the pool and checkout for 20 seconds.',
    '## Interview',
    'Why did pod health miss the outage? What does a retry cost? When is rollback safer than a patch?',
  ].join('\n')
}
function diagram(p: Plan) {
  const f = simulate({ ...p, events: [] })[alarm]
  const steps = [
    'Provider slows to ' + f.provider + ' ms',
    '800 ms deadline expires',
    'Three retries per failed payment',
    'Connections stay busy',
    'More orders fail as the pool fills',
  ]
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="540" height="490"><rect width="540" height="490" fill="#11121c"/><g font-family="sans-serif" text-anchor="middle" fill="#fdfcff"><text x="270" y="42">NEXA · INC-1050 · ORIGINAL FAILURE PATH</text><path d="M270 100V420" stroke="#a88ef2" stroke-width="3"/>' +
    steps
      .map(
        (x, i) =>
          '<g transform="translate(50 ' +
          (72 + i * 80) +
          ')"><rect width="440" height="54" rx="10" fill="#282638" stroke="#a88ef2"/><text x="220" y="34">' +
          x +
          '</text></g>',
      )
      .join('') +
    '</g></svg>'
  )
}
function Results({
  c,
  branches,
  save,
  restore,
}: {
  c: Context
  branches: Plan[]
  save: () => void
  restore: (p: Plan) => void
}) {
  const { p, f } = c,
    r = review(f, p),
    [answer, set] = useState(false)
  return (
    <>
      <h2>{r.solved ? r.score + ' / 1000 · Recovery verified' : 'Recovery pending'}</h2>
      <p>
        {fmt(f.lost)} failed orders · ₹{fmt(f.lost * 250)} lost sales · {f.cost} extra credits ·{' '}
        {r.ack === undefined ? 'Unacknowledged' : 'Acknowledged after ' + (r.ack - alarm) + ' s'} ·{' '}
        {r.recovery === null ? '20 healthy seconds required' : 'Recovered in ' + r.recovery + ' s'}
      </p>
      <div className="lo-grid">
        {r.marks.map(([name, n], i) => (
          <div key={name}>
            {name}{' '}
            <b>
              {n} / {[100, 200, 200, 250, 150, 100][i]}
            </b>
          </div>
        ))}
      </div>
      <p>
        <b>Maya · </b>
        {!r.solved
          ? 'Watch failed orders and drain the pool below 85%.'
          : r.diagnosis?.k !== 9
            ? 'Review the provider latency and deadline. Record a diagnosis before closing.'
            : !r.events.some((e) => e.k === 6)
              ? 'You restored checkout. Now explain the customer impact to the team.'
              : 'Compare a quick patch with rollback at the same second. Which did less harm?'}
      </p>
      <div className="lo-row">
        <button className="lo-primary" onClick={save}>
          Save branch
        </button>
        <button onClick={() => download('replay.json', JSON.stringify(p))}>Export replay</button>
        <button disabled={!r.solved} onClick={() => download('postmortem.md', report(p, f.t))}>
          Postmortem + runbook
        </button>
      </div>
      <div className="lo-row">
        <button disabled={!r.solved} onClick={() => download('cause.svg', diagram(p))}>
          Root cause diagram
        </button>
        <button onClick={() => download('timeline.json', JSON.stringify(r.events, null, 2))}>
          Decision timeline
        </button>
      </div>
      <h3>Same sale · full six-minute projections</h3>
      <p>
        Save before rewinding. Each new action replaces later decisions on the active timeline. The
        four most recent saves stay here.
      </p>
      {[p, ...branches].map((b, i) => {
        const x = simulate(b)[end],
          a = review(x, b)
        return (
          <div className="lo-line" key={i}>
            <b>{i ? 'Branch ' + i : 'Current'}</b>
            <span>
              {a.solved ? a.recovery + ' s' : 'Unresolved'} · {fmt(x.lost)} failed · {x.cost}{' '}
              credits · {a.score} pts
            </span>
            {i > 0 && <button onClick={() => restore(b)}>Restore {i}</button>}
          </div>
        )
      })}
      <h3>Interview practice</h3>
      <p>Why did passing health checks miss the incident? How could retries make it worse?</p>
      <button onClick={() => set(!answer)}>Maya’s explanation</button>
      {answer && (
        <p>
          A running process can still abandon a slow request. Each retry adds work to the database.
          Monitor completed purchases and test the deadline against slow responses.
        </p>
      )}
    </>
  )
}
export default function LiveOps() {
  const [start] = useState(read)
  const [p, plan] = useState(start.p),
    [t, time] = useState(start.t),
    [branches, branch] = useState(start.branches),
    [tab, view] = useState(0),
    [playing, play] = useState(false),
    [speed, rate] = useState(1),
    [trace, setTrace] = useState<number | null>(null),
    [pins, pin] = useState([0, 1, 2, 3]),
    [palette, show] = useState(false),
    [info, tell] = useState(''),
    [width, resize] = useState(260),
    [wide, expand] = useState(false)
  const frames = useMemo(() => simulate(p), [p]),
    f = frames[t],
    r = review(f, p),
    active = t >= alarm
  const go = (n: number) => {
    view(n)
    show(false)
    tell('')
    if (n === 3) setTrace(null)
    if (n === 9 || n === 8) play(false)
  }
  const seek = (n: number) => {
    time(n)
    play(false)
    setTrace(null)
    tell('')
  }
  const act = (k: number, msg = '') => {
    if (!active) {
      tell('Wait for the alert at 03:42:16.')
      return
    }
    const past = p.events.filter((e) => e.t <= t)
    if (past.length >= 120) {
      tell('Timeline full. Rewind or start another shift.')
      return
    }
    plan({ ...p, events: [...past, { t, k, msg }] })
    tell(clock(t) + ' · ' + labels[k] + ' recorded')
  }
  const c = { p, f, frames, act, go, seek }
  function restore(b: Plan, at = end) {
    plan(b)
    seek(at)
    view(0)
  }
  function save() {
    branch([p, ...branches].slice(0, 4))
    tell('Saved as branch 1')
  }
  useEffect(() => {
    if (!playing) return
    if (t === end || f.streak === 20) {
      play(false)
      return
    }
    const id = setTimeout(() => {
      time(t + 1)
      if (t + 1 === alarm && p.mode === 0) play(false)
    }, 1000 / speed)
    return () => clearTimeout(id)
  }, [playing, speed, t, p.mode, f.streak])
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify({ p, t, branches }))
    } catch {
      tell('Local saving unavailable. Export the replay.')
    }
  }, [p, t, branches])
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (e.key === 'Escape') show(false)
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        show((x) => !x)
      }
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  }, [])
  const [seed, change] = useState(String(p.seed)),
    [mode, difficulty] = useState(p.mode)
  const begin = () => {
    const value = Number(seed)
    if (!Number.isInteger(value) || value < 1 || value > 999999) {
      tell('Use a seed from 1 to 999999.')
      return
    }
    if (
      (t || branches.length || p.events.length) &&
      !confirm(
        value !== p.seed || mode !== p.mode
          ? 'Change scenario and clear saved branches?'
          : 'Replace your current timeline? Saved branches stay available.',
      )
    )
      return
    if (value !== p.seed || mode !== p.mode) branch([])
    restore({ seed: value, mode, events: [] }, 0)
    play(true)
  }
  const paused = !playing && t === 0 && !p.events.length
  return (
    <main className="lo">
      <div className="lo-row lo-top">
        <div>
          <small className="lo-tag">
            <Radio /> LIVEOPS　/　NEXA　·　APAC
          </small>
          <h1>The Silent Outage</h1>
        </div>
        <div className="lo-row">
          <a className="lo-primary" href="#liveops/black-box">
            02 · The Black Box →
          </a>
          <a className="lo-primary" href="#liveops/storage">
            03 · The Database Is Full →
          </a>
          <a className="lo-primary" href="#liveops/tls">
            04 · The Expired Certificate →
          </a>
          <a className="lo-primary" href="#liveops/time">
            05 · The Day Time Broke →
          </a>
          <a className="lo-primary" href="#liveops/meltdown">
            06 · The Third-Party Meltdown →
          </a>
          <a className="lo-primary" href="#liveops/finops">
            07 · The Runaway Cloud Bill →
          </a>
          <a className="lo-primary" href="#liveops/migration">
            08 · The Great Migration →
          </a>
          <a className="lo-primary" href="#liveops/backup">
            09 · The Backup That Never Worked →
          </a>
          <a className="lo-primary" href="#liveops/config">
            10 · The Configuration Catastrophe →
          </a>
          <button onClick={() => show(!palette)}>
            <Command /> Tools
          </button>
          <button onClick={() => expand(!wide)}>{wide ? 'Show team' : 'Focus'}</button>
          <button onClick={() => go(8)}>Shift settings</button>
        </div>
      </div>
      {palette && (
        <div className="lo-card lo-row">
          {tools.map((x, i) => (
            <button key={x} onClick={() => go(i)}>
              {x}
            </button>
          ))}
        </div>
      )}
      {(paused || tab === 8) && (
        <section className="lo-card">
          <h2>Primary on call · 03:42</h2>
          <p>
            Keep Nexa’s checkout running through a six-minute sale. You have 2.41M shoppers online.
            Investigate any alert and hold a healthy checkout for 20 seconds. All actions are
            simulated.
          </p>
          <div className="lo-row">
            <select
              aria-label="Difficulty"
              value={mode}
              onChange={(e) => difficulty(+e.target.value)}
            >
              {modes.map((m, i) => (
                <option key={m} value={i}>
                  {m}
                </option>
              ))}
            </select>
            <label>
              Seed{' '}
              <input
                type="number"
                min={1}
                max={999999}
                value={seed}
                onChange={(e) => change(e.target.value)}
              />
            </label>
            <button className="lo-primary" onClick={begin}>
              {paused ? 'Begin shift' : 'New shift'}
            </button>
            <label className="lo-import">
              Import replay
              <input
                type="file"
                accept=".json"
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  if (!file) return
                  const b = file.size <= 150000 ? parse(await file.text()) : null
                  if (!b) {
                    tell('Invalid replay')
                    return
                  }
                  if (
                    (t || branches.length || p.events.length) &&
                    !confirm(
                      b.seed !== p.seed || b.mode !== p.mode
                        ? 'Import a different scenario and clear saved branches?'
                        : 'Replace the current timeline with this replay?',
                    )
                  )
                    return
                  if (b.seed !== p.seed || b.mode !== p.mode) branch([])
                  change(String(b.seed))
                  difficulty(b.mode)
                  restore(b)
                }}
              />
            </label>
          </div>
          <p>
            Guided pauses at the alert. Independent removes prompts. Nightmare adds a slower
            provider. A new seed or difficulty clears comparisons.
          </p>
        </section>
      )}
      <div className={'lo-card lo-row lo-banner ' + (active && !r.solved ? 'incident' : '')}>
        <b role="status">
          {!active
            ? '● Monitoring'
            : r.solved
              ? '✓ Recovery verified'
              : f.healthy
                ? 'Verifying · ' + f.streak + '/20 s'
                : 'SEV 1　/　Checkout degradation'}
        </b>
        <small>
          INC-1050 · {modes[p.mode]} · seed {p.seed}
        </small>
        {active && r.ack === undefined && <button onClick={() => act(0)}>Acknowledge</button>}
        <button onClick={() => go(r.solved ? 9 : 2)}>
          {r.solved ? 'Open review' : 'Investigate'}
        </button>
      </div>
      <div className="lo-row lo-clock">
        <button
          aria-label={playing ? 'Pause' : 'Play'}
          onClick={() => {
            if (f.streak === 20 && t < end) time(t + 1)
            play(!playing)
          }}
          disabled={t === end}
        >
          {playing ? <Pause /> : <Play />}
        </button>
        <b>{clock(t)}</b>
        <select aria-label="Speed" value={speed} onChange={(e) => rate(+e.target.value)}>
          {[1, 2, 5, 10].map((x) => (
            <option key={x} value={x}>
              {x}×
            </option>
          ))}
        </select>
        <input
          type="range"
          aria-label="Shift second"
          min="0"
          max={end}
          value={t}
          onChange={(e) => seek(+e.target.value)}
        />
        <button onClick={() => seek(alarm)}>Alert</button>
        <button onClick={() => seek(Math.min(end, t + 20))}>+20 s</button>
        <button onClick={save}>Save branch</button>
      </div>
      {info && <p role="status">{info}</p>}
      <div
        className={'lo-shell ' + (wide ? 'wide' : '')}
        style={{ '--side': width + 'px' } as React.CSSProperties}
      >
        <div className="lo-tabs">
          {tools.map((x, i) => {
            const Icon = icons[i]
            return (
              <button key={x} aria-pressed={tab === i} onClick={() => go(i)}>
                <Icon />
                {x}
              </button>
            )
          })}
        </div>
        <div className="lo-center">
          <Charts c={c} pins={pins} toggle={() => go(1)} />
          <section className="lo-card">
            {tab === 0 ? (
              <MapView c={c} />
            ) : tab === 1 ? (
              <Metrics pins={pins} set={pin} />
            ) : tab <= 5 ? (
              <Evidence
                c={c}
                tab={tab}
                trace={trace}
                inspect={(a) => {
                  go(3)
                  setTrace(a)
                  play(false)
                }}
              />
            ) : tab === 6 ? (
              <Terminal c={c} />
            ) : tab === 7 ? (
              <Team c={c} />
            ) : tab === 8 ? (
              <>
                <h2>Decision log</h2>
                <p>Jump back to a decision. Save a branch first to preserve its future.</p>
                {r.events.map((e, i) => (
                  <div key={i} className="lo-line">
                    <button onClick={() => seek(e.t)}>{clock(e.t)}</button>
                    {labels[e.k]} {e.msg}
                  </div>
                ))}
                <button onClick={() => seek(end)}>Replay to end</button>
              </>
            ) : (
              <Results c={c} branches={branches} save={save} restore={(b) => restore(b)} />
            )}
          </section>
          {active && (
            <section className="lo-card">
              <h2>Working diagnosis</h2>
              <p>What triggered the incident? Record your hypothesis for review.</p>
              <div className="lo-row">
                {[9, 10, 11].map((k) => (
                  <button key={k} aria-pressed={r.diagnosis?.k === k} onClick={() => act(k)}>
                    {labels[k]}
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
        {!wide && (
          <aside className="lo-card">
            <h2>
              <MessageSquare /> Incident room
            </h2>
            <small># incident-1050</small>
            <p>
              <b>Nina · Support</b>
              <br />
              {!active
                ? 'No reports from shoppers.'
                : f.errors
                  ? 'Checkout complaints from APAC. Some customers are trying again.'
                  : 'New purchases look healthy.'}
            </p>
            <p>
              <b>Zara · Reliability</b>
              <br />
              {f.offline
                ? 'Payment pods are restarting.'
                : f.rollback >= 0
                  ? 'Rollback in ' + (f.rollback - t) + ' s.'
                  : f.used >= f.pool * 0.85
                    ? 'Database pressure is high.'
                    : 'All pod checks pass.'}
            </p>
            {p.mode === 0 && (
              <p>
                <b>Maya · Staff engineer</b>
                <br />
                {!active
                  ? 'Watch how normal traffic looks.'
                  : r.solved
                    ? 'Review your decisions.'
                    : !r.events.some((e) => e.k === 7)
                      ? 'Open Logs and follow an affected order. Record its trace.'
                      : !r.events.some((e) => e.k === 8)
                        ? 'Compare the trace with Deploys.'
                        : 'Use Terminal to test a fix. Advance the clock to verify it.'}
              </p>
            )}
            <button onClick={() => go(7)}>Open channel</button>
            <hr />
            <small>CUSTOMER IMPACT</small>
            <h2>₹{fmt(f.lost * 250)}</h2>
            <p>
              {fmt(f.lost)} failed orders · ₹250 per order · {f.cost} extra credits
            </p>
            <label>
              Panel width
              <input
                type="range"
                min="220"
                max="320"
                value={width}
                onChange={(e) => resize(+e.target.value)}
              />
            </label>
          </aside>
        )}
      </div>
    </main>
  )
}
