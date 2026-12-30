import { useEffect, useState, useRef } from 'react'
import { Orbit, Pause, Play, RotateCcw, Share2, Sparkles, ArrowRight } from 'lucide-react'
import { domains } from '../domains/catalog'
import { City, icons } from './Map'
import { Customers } from './Customers'
import {
  clock,
  fmt,
  compact,
  initial,
  start,
  recommended,
  uses,
  names,
  resources,
  routes,
  simulate,
  valid,
  events,
  type Experiment,
  type Run,
  type Design,
} from './model'
import './universe.css'

const missions = [
  [
    'The First Connection',
    'At 20:20, follow the highlight to the store. Keep shares, video plays, link clicks and purchases flowing.',
    'Inspect Ripple and Short Links. In Architecture, adjust the conversion percentages.',
    'Why can a small change in click rate overload a store?',
  ],
  [
    'The Shared Bottleneck',
    'Keep NovaCart and Dash on time throughout the 20:30 sale.',
    'Prioritize purchases or give confirmations their own broker lane.',
    'Why can adding payment capacity alone fail?',
  ],
  [
    'The Domino Chain',
    'Protect Drift through the outage and clear the broker queue by 22:20.',
    'Try two payment units and reserve the lane. Limit retries if the queue keeps growing.',
    'Which dependency would you isolate first?',
  ],
  [
    'The Customer Who Paid Twice',
    'Aarav paid ₹900 but lost his receipt. Prevent a second charge.',
    'Open Customer at 20:30. Enable a unique payment key before the first charge.',
    'How does the second request find the original receipt?',
  ],
  [
    'The Night Everything Connected',
    'Pass all missions with 99% on time, no final queues and at most 10,000 credits. Keep every conversion at least at baseline.',
    'Start with Protected in Architecture. Reduce capacity one step at a time and compare the full night.',
    'What did you sacrifice to save credits?',
  ],
]
const when = [140, 150, 245, 150, 225]
const tabs = ['Universe', 'Architecture', 'Customer', 'Incidents', 'Report']
const store = 'benchrift.universe.1'
type Proof = { sql: string; result: string; version: string }
type RecordRow = {
  proof: Proof
  experiment: Experiment
  answer: string
  credits: number
  ontime: number
}
type Session = { x: Experiment; records: (RecordRow | null)[]; notes: string }
function restore(route: string): Session {
  const blank = { x: start, records: Array(5).fill(null), notes: '' }
  try {
    if (route.includes('?')) {
      const x = JSON.parse(new URLSearchParams(route.split('?')[1]).get('run') || '')
      return valid(x) ? { ...blank, x } : blank
    }
    const s = JSON.parse(localStorage.getItem(store) || 'null')
    if (
      valid(s?.x) &&
      Array.isArray(s.records) &&
      s.records.length === 5 &&
      s.records.every(
        (r: RecordRow | null) =>
          !r ||
          (valid(r.experiment) &&
            typeof r.proof?.result === 'string' &&
            typeof r.answer === 'string'),
      ) &&
      typeof s.notes === 'string'
    )
      return s
  } catch {
    /* Missing storage or malformed link */
  }
  return blank
}
const baseline = simulate(start)
const patch = (a: number[], i: number, n: number) => a.map((v, k) => (k === i ? n : v))
function Range({
  label,
  n,
  max,
  change,
  min = 0,
}: {
  label: string
  n: number
  max: number
  min?: number
  change: (n: number) => void
}) {
  return (
    <label className="nx-range">
      {label}
      <b>{n}</b>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        value={n}
        onChange={(e) => change(+e.target.value)}
      />
    </label>
  )
}
export default function Universe({ route }: { route: string }) {
  const [s, save] = useState(() => restore(route)),
    [t, time] = useState(140),
    [playing, play] = useState(false),
    [speed, rate] = useState(60),
    [tab, open] = useState(0),
    [selected, choose] = useState(7),
    [person, setPerson] = useState(0),
    [m, mission] = useState(0),
    [coach, role] = useState(0),
    [free, mode] = useState(false),
    [msg, tell] = useState(''),
    [answer, write] = useState(''),
    [busy, working] = useState(false),
    [saved, status] = useState(true),
    [solved, diagnose] = useState(false)
  const x = s.x,
    d = x.design
  const [result, set] = useState(() => ({ x, run: x === start ? baseline : simulate(x) }))
  const pending = result.x !== x,
    run = result.run,
    f = run.frames[t]
  const abort = useRef<AbortController | null>(null)
  useEffect(() => () => abort.current?.abort(), [])
  useEffect(() => {
    if (!pending) return
    let w: Worker | undefined
    const timer = setTimeout(() => {
      const fallback = () => set({ x, run: simulate(x) })
      try {
        w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
        w.onmessage = (e) => set({ x, run: e.data })
        w.onerror = fallback
        w.postMessage(x)
      } catch {
        fallback()
      }
    }, 60)
    return () => {
      clearTimeout(timer)
      w?.terminate()
    }
  }, [x, pending])
  useEffect(() => {
    if (route.includes('?')) return
    const flush = () => {
      try {
        localStorage.setItem(store, JSON.stringify(s))
        status(true)
      } catch {
        status(false)
      }
    }
    flush()
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
    }
  }, [s, route])
  useEffect(() => {
    if (!playing) return
    const id = setInterval(() => time((n) => Math.min(270, n + 1)), 60000 / speed)
    return () => clearInterval(id)
  }, [playing, speed])
  useEffect(() => {
    if (t === 270) play(false)
  }, [t])
  function jump(n: number) {
    play(false)
    time(n)
  }
  function change(next: Experiment) {
    abort.current?.abort()
    tell('')
    play(false)
    save({ ...s, x: next })
  }
  function edit(changeSet: Partial<Design>) {
    change({ ...x, design: { ...d, ...changeSet } })
  }
  function pick(i: number) {
    mission(i)
    if (i === 3) setPerson(0)
    jump(when[i])
    write('')
    tell('')
    open(0)
  }
  async function verify() {
    const control = new AbortController()
    abort.current = control
    working(true)
    tell('')
    try {
      const proof = await (await import('./sql')).evidence(run, m, control.signal)
      if (control.signal.aborted) return
      const ok = run.checks[m] && (m !== 4 || (run.pass && s.records.slice(0, 4).every(Boolean)))
      if (ok)
        save((prev) => ({
          ...prev,
          records: prev.records.map((v, i) =>
            i === m
              ? { experiment: x, answer, credits: run.credits, ontime: run.ontime, proof }
              : v,
          ),
        }))
      tell(
        'DuckDB · ' +
          proof.result +
          ' · ' +
          (ok
            ? 'Mission recorded'
            : m === 4
              ? 'Finish the four records and pass every check.'
              : 'Try another design.'),
      )
    } catch {
      if (!control.signal.aborted) tell('SQL unavailable. Retry to verify this replay.')
    } finally {
      working(false)
    }
  }
  const link =
    location.href.split('#')[0] + '#universe?run=' + encodeURIComponent(JSON.stringify(x))
  const Icon = icons[selected]
  const active = f.stats.map((q, i) => ({ q, i })).filter(({ q }) => q.backlog || q.fault)
  const isHidden = (j: number) => x.hidden === j && !solved
  const proof = s.records[m]
  const totals = (r: Run) => [
    fmt(r.end.total),
    fmt(r.end.missed),
    r.ontime.toFixed(2) + '%',
    fmt(r.peak),
    String(r.end.duplicates),
    '₹' + fmt(r.end.lost),
    fmt(r.credits),
  ]
  const story = [
    'Workload',
    'Late requests',
    'On time',
    'Peak broker queue',
    'Extra charges',
    'Order value at risk',
    'Credits',
  ]
  function download(json: boolean) {
    const data = {
      ...s,
      simulation: true,
      summary: Object.fromEntries(story.map((k, i) => [k, totals(run)[i]])),
      checks: run.checks,
      link,
    }
    const text = json
      ? JSON.stringify(data, null, 2)
      : [
          '# Nexa engineering report',
          'Simulated results · ' + link,
          ...story.map((k, i) => k + ' · ' + totals(baseline)[i] + ' → ' + totals(run)[i]),
          ...s.records.map(
            (r, i) =>
              '## ' +
              missions[i][0] +
              '\n' +
              (r
                ? r.answer +
                  '\n' +
                  r.proof.sql +
                  ' → ' +
                  r.proof.result +
                  ' · DuckDB ' +
                  r.proof.version
                : 'Pending'),
          ),
          s.notes,
        ].join('\n\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([text], { type: json ? 'application/json' : 'text/markdown' }),
    )
    a.download = 'Nexa-report.' + (json ? 'json' : 'md')
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  return (
    <main className="wrap nx">
      <div className="nx-row">
        <div>
          <div className="nx-tag">
            <Orbit /> BENCHRIFT UNIVERSE &nbsp; / &nbsp; NEXA
          </div>
          <h1>The Night Everything Connected</h1>
        </div>
        <button onClick={() => mode(!free)}>{free ? 'Guided missions' : 'Free play'}</button>
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link)
              tell('Design link copied')
            } catch {
              tell('Copy the design link in Report.')
            }
          }}
        >
          <Share2 />
          Share design
        </button>
      </div>
      <div className="nx-row nx-tabs">
        {tabs.map((name, i) => (
          <button key={name} aria-pressed={i === tab} onClick={() => open(i)}>
            {name}
          </button>
        ))}
        <small>
          {route.includes('?')
            ? 'Shared sandbox · export before leaving'
            : saved
              ? 'Local replay'
              : 'Storage unavailable'}{' '}
          · {s.records.filter(Boolean).length}/5 recorded
        </small>
      </div>
      <div className="nx-kpis">
        {[
          ['Requests / min', fmt(f.count)],
          ['On time now', (100 * (1 - f.bad / f.count)).toFixed(1) + '%'],
          ['Broker queue', compact(f.pending)],
          ['Credits / 10k', fmt(run.credits)],
        ].map(([a, b]) => (
          <div key={a}>
            <small>{a}</small>
            <strong style={a === 'On time now' && f.bad ? { color: 'var(--scan)' } : undefined}>
              {b}
            </strong>
          </div>
        ))}
      </div>
      <div className="nx-line">
        <b>
          {clock(t)} · {events.filter(([n]) => n <= t).at(-1)?.[1]}
        </b>
        <button
          onClick={() => {
            if (t === 270) time(0)
            play(!playing)
          }}
        >
          {playing ? <Pause /> : <Play />}
          {playing ? 'Pause' : 'Play'}
        </button>
        <button aria-label="Rewind night" onClick={() => jump(0)}>
          <RotateCcw />
        </button>
        <select aria-label="Replay speed" value={speed} onChange={(e) => rate(+e.target.value)}>
          {[60, 300, 600].map((n) => (
            <option key={n} value={n}>
              {n}×
            </option>
          ))}
        </select>
        <input
          aria-label="Night timeline"
          type="range"
          min="0"
          max="270"
          value={t}
          onChange={(e) => jump(+e.target.value)}
        />
      </div>
      <div className="nx-row nx-events">
        {events.map(([n, label]) => (
          <button key={n} aria-pressed={n === t} onClick={() => jump(n)}>
            {label}
          </button>
        ))}
      </div>
      <div role="status">{pending ? 'Updating replay…' : msg}</div>
      {x.before && (
        <p>
          Fork at {clock(x.at)} ·{' '}
          {t < x.at ? 'Earlier settings still apply here.' : 'Changes active.'}{' '}
          <button onClick={() => change({ ...x, before: undefined, at: 0 })}>
            Apply to whole night
          </button>
        </p>
      )}
      {tab === 0 && (
        <div className="nx-grid">
          <section className="nx-map">
            <City f={f} selected={selected} choose={choose} moving={playing} />
            <div className="nx-line">
              <Icon />
              <h2>{names[selected]}</h2>
              <b>{fmt(f.late[selected])} late</b>
              <a href={'#architect/' + domains[selected].id}>
                Open lab <ArrowRight />
              </a>
            </div>
            <div className="nx-row">
              {uses[selected].map((j) => (
                <button key={j} onClick={() => open(1)}>
                  {resources[j]} ·{' '}
                  {f.stats[j].served[selected] < f.stats[j].tasks[selected] ? 'Delayed' : 'OK'}
                </button>
              ))}
            </div>
            <p>
              {f.cause[selected] < 0
                ? 'All dependencies met demand.'
                : 'Limited by ' + resources[f.cause[selected]] + '.'}{' '}
              White paths follow the selected product. Orange paths show delays.
            </p>
            {routes.map(([a, b], i) =>
              a === selected || b === selected ? (
                <div key={i} className="nx-line">
                  <button onClick={() => choose(a === selected ? b : a)}>
                    {names[a]} → {names[b]}
                  </button>
                  <b>{fmt(f.flow[i])} / min</b>
                </div>
              ) : null,
            )}
          </section>
          <section>
            <div className="nx-line">
              <div className="nx-tag">
                <Sparkles /> MAYA
              </div>
              <select aria-label="Maya role" value={coach} onChange={(e) => role(+e.target.value)}>
                {['Mentor', 'Commander', 'Interviewer'].map((a, i) => (
                  <option key={a} value={i}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
            {!free && (
              <>
                <div className="nx-row">
                  {missions.map(([title], i) => (
                    <button
                      key={i}
                      disabled={busy}
                      title={title}
                      aria-label={'Mission 0' + (i + 1)}
                      aria-pressed={m === i}
                      onClick={() => pick(i)}
                    >
                      {s.records[i] ? '✓ ' : ''}0{i + 1}
                    </button>
                  ))}
                </div>
                <h2>{missions[m][0]}</h2>
                <p>{missions[m][1]}</p>
              </>
            )}
            <div className="nx-note">
              {coach === 2
                ? missions[m][3]
                : coach === 1
                  ? active.length
                    ? active.length + ' affected services. Inspect queues and restore capacity.'
                    : 'No active infrastructure alerts. Check the victory surge.'
                  : free
                    ? 'Select any building. Change capacities or inject a fault and replay the consequences.'
                    : missions[m][2]}
            </div>
            <div className="nx-row">
              <button onClick={() => open(1)}>Tune design</button>
              <button onClick={() => open(3)}>Alerts · {active.length}</button>
            </div>
            {!free && (
              <>
                <label>
                  Your prediction
                  <textarea
                    value={answer}
                    placeholder="What changes, and why?"
                    onChange={(e) => write(e.target.value)}
                  />
                </label>
                <button
                  className="nx-primary"
                  disabled={pending || busy || !answer.trim()}
                  onClick={verify}
                >
                  {busy ? 'Running DuckDB…' : 'Verify with SQL'}
                </button>
                {proof && (
                  <>
                    <p>Recorded · {fmt(proof.credits)} credits</p>
                    <code>
                      {proof.proof.sql} → {proof.proof.result}
                    </code>
                    <button onClick={() => (m === 4 ? open(4) : pick(m + 1))}>
                      {m === 4 ? 'Defend design' : 'Next mission'} →
                    </button>
                  </>
                )}
              </>
            )}
          </section>
        </div>
      )}
      {tab === 1 && (
        <div className="nx-pair">
          <section>
            <h2>Shared infrastructure</h2>
            <p>
              One unit costs 180 credits. Each row shows requests per minute against capacity.
              Earlier work can consume capacity too.
            </p>
            <div className="nx-row">
              <button onClick={() => edit(initial)}>Economy</button>
              <button onClick={() => edit(recommended)}>Protected</button>
              <button onClick={() => edit({ ...recommended, units: [4, 2, 4, 5, 5, 6] })}>
                Lean
              </button>
              <button disabled={!!x.before} onClick={() => change({ ...x, before: d, at: t })}>
                Fork here
              </button>
            </div>
            {resources.map((name, j) => (
              <div key={j}>
                <Range
                  label={name}
                  min={1}
                  max={12}
                  n={d.units[j]}
                  change={(n) => edit({ units: patch(d.units, j, n) })}
                />
                <div className="nx-meter" aria-hidden="true">
                  <div
                    style={{
                      width: Math.min(100, (100 * f.stats[j].load) / f.stats[j].cap) + '%',
                      background: f.stats[j].backlog ? 'var(--scan)' : 'var(--cache)',
                    }}
                  />
                </div>
                <small>
                  {fmt(f.stats[j].load)} / {fmt(f.stats[j].cap)} ·{' '}
                  {uses
                    .map((v, i) => (v.includes(j) ? names[i] : ''))
                    .filter(Boolean)
                    .join(', ')}
                </small>
              </div>
            ))}
            {(['reserve', 'priority', 'key'] as const).map((k, i) => (
              <label key={k}>
                <input type="checkbox" checked={d[k]} onChange={() => edit({ [k]: !d[k] })} />{' '}
                {
                  [
                    'Separate broker lane for orders · 60k/min · +600',
                    'Prioritize purchases and bookings · +150',
                    'Unique payment key · +80',
                  ][i]
                }
              </label>
            ))}
            <Range
              label="Orbit retries per late message"
              n={d.retry}
              max={4}
              change={(retry) => edit({ retry })}
            />
          </section>
          <section>
            <h2>Event routes</h2>
            <p>
              Set the percentage passed along each route. Zero disconnects a route. Order
              confirmations arrive after shares to prevent a loop.
            </p>
            {routes.map(([a, b], i) => (
              <Range
                key={i}
                label={names[a] + ' → ' + names[b] + ' (%)'}
                max={100}
                n={d.rates[i]}
                change={(n) => edit({ rates: patch(d.rates, i, n) })}
              />
            ))}
            <button onClick={() => open(0)}>Back to network</button>
          </section>
        </div>
      )}
      {tab === 2 && <Customers person={person} set={setPerson} run={run} t={t} jump={jump} />}
      {tab === 3 && (
        <div className="nx-pair">
          <section>
            <h2>Incident console</h2>
            <p>
              Combine capacity cuts from 20:15 to 22:18. The scheduled broker outage still runs at
              22:05. Faults apply to both sides of a design fork.
            </p>
            <div className="nx-row">
              {resources.map((a, j) => (
                <button
                  key={j}
                  aria-pressed={x.faults.includes(j)}
                  onClick={() =>
                    change({
                      ...x,
                      faults: x.faults.includes(j)
                        ? x.faults.filter((k) => k !== j)
                        : [...x.faults, j],
                    })
                  }
                >
                  {a}
                </button>
              ))}
            </div>
            <button
              onClick={() => {
                diagnose(false)
                jump(150)
                change({ ...x, hidden: Math.floor(Math.random() * 6), faults: [] })
              }}
            >
              Mystery incident
            </button>
            {x.hidden >= 0 && (
              <>
                <p>One service has 40% capacity. Compare with Architecture and identify it.</p>
                <div className="nx-row">
                  {resources.map((a, j) => (
                    <button
                      key={j}
                      onClick={() => {
                        diagnose(j === x.hidden)
                        tell(
                          j === x.hidden
                            ? 'Correct · ' + a
                            : 'Try comparing capacity with the original minute.',
                        )
                      }}
                    >
                      Guess {a}
                    </button>
                  ))}
                </div>
              </>
            )}
            <button onClick={() => change({ ...x, faults: [], hidden: -1 })}>
              Clear practice faults
            </button>
          </section>
          <section>
            <h2>Dependency trace</h2>
            <p>{fmt(f.retries)} Orbit retries next minute. The largest queue may be a symptom.</p>
            {resources.map((a, j) => (
              <div key={j}>
                <div className="nx-line">
                  <b>{a}</b>
                  {f.stats[j].fault && !isHidden(j) ? 'Reduced capacity' : ''}
                </div>
                <p>
                  {fmt(f.stats[j].backlog)} queued · {fmt(f.stats[j].cap)} capacity · originally{' '}
                  {fmt(baseline.frames[t].stats[j].cap)}
                </p>
              </div>
            ))}
          </section>
        </div>
      )}
      {tab === 4 && (
        <div className="nx-pair">
          <section>
            <h2>Whole night · original → current</h2>
            <DelayChart run={run} t={t} jump={jump} />
            {story.map((k, i) => (
              <div className="nx-line" key={k}>
                {k}
                <b>
                  {totals(baseline)[i]} → {totals(run)[i]}
                </b>
              </div>
            ))}
            <p>
              Order value at risk counts delayed shop, meal and ride requests at ₹900, ₹350 and
              ₹220. Actual revenue loss is unknown.
            </p>
            <details>
              <summary>How the simulation works</summary>
              <p>
                Each minute, events first create demand. Each request needs all its dependencies.
                The slowest sets its completion rate. A late task can occupy capacity for one more
                minute. Only Orbit retries, at most 150,000 times per minute. A fork keeps the
                higher plan cost.
              </p>
            </details>
            <label>
              Decision notes
              <textarea value={s.notes} onChange={(e) => save({ ...s, notes: e.target.value })} />
            </label>
            <div className="nx-row">
              <button disabled={pending} onClick={() => download(false)}>
                Download report
              </button>
              <button disabled={pending} onClick={() => download(true)}>
                Export JSON
              </button>
            </div>
            <label>
              Design link · excludes notes and answers
              <input readOnly value={link} onFocus={(e) => e.target.select()} />
            </label>
          </section>
          <section>
            <h2>{run.pass ? 'All targets met' : 'Design review'}</h2>
            {missions.map(([a, , , q], i) => (
              <div key={a}>
                <button onClick={() => pick(i)}>
                  {run.checks[i] ? 'Pass' : 'Review'} · {a}
                </button>
                <p>{q}</p>
              </div>
            ))}
            <button onClick={() => change(start)}>Restore original design</button>
          </section>
        </div>
      )}
      <small>
        Fictional grouped traffic · Local simulation · SQL runs on your replay · Standard Maya uses
        local rules
      </small>
    </main>
  )
}

function DelayChart({ run, t, jump }: { run: Run; t: number; jump: (n: number) => void }) {
  const peak = run.frames.reduce((a, f) => (f.bad > a.bad ? f : a), run.frames[0])
  const high = Math.max(peak.bad, ...baseline.frames.map((f) => f.bad))
  return (
    <div className="nx-history">
      <div className="nx-line">
        <b>Late requests per minute</b>
        <small>Up to {compact(high)}</small>
      </div>
      <svg
        viewBox="0 0 540 133"
        role="img"
        aria-label={
          'Original and current delays, current peak ' + fmt(peak.bad) + ' at ' + clock(peak.t)
        }
      >
        {[10, 66, 122].map((y) => (
          <path key={y} d={'M0 ' + y + 'H540'} stroke="var(--edge)" />
        ))}
        {[baseline, run].map((r, i) => (
          <polyline
            key={i}
            points={r.frames.map((f) => f.t * 2 + ',' + (122 - (112 * f.bad) / high)).join(' ')}
            fill="none"
            stroke={i ? 'var(--cache)' : 'var(--scan)'}
            strokeWidth={i ? 3 : 5}
            strokeDasharray={i ? '' : '6 4'}
          />
        ))}
        <path d={'M' + 2 * t + ' 0v130'} stroke="var(--purple)" strokeWidth="2" />
      </svg>
      <div className="nx-line">
        <span style={{ color: 'var(--scan)' }}>Original · dashed</span>
        <span style={{ color: 'var(--cache)' }}>Current · solid</span>
      </div>
      <div className="nx-line">
        <small>
          {clock(t)} · {fmt(run.frames[t].bad)} late
        </small>
        {peak.bad > 0 && <button onClick={() => jump(peak.t)}>Peak · {clock(peak.t)}</button>}
      </div>
    </div>
  )
}
