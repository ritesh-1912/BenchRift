import { useState, useEffect, useMemo } from 'react'
import { ArrowLeft, Bookmark, Pause, Play, RotateCcw, Activity, ShoppingBag } from 'lucide-react'
import { Contract, Controls, Plans } from './Design'
import { MapView, Storefront } from './Store'
import { Business, Mission, Battle, Race, Journal } from './Activities'
import { type Project, create, save, recent } from './projects'
import {
  guided,
  fmt,
  compact,
  missions,
  clock,
  faults,
  times,
  replay,
  type Fault,
  type Design,
} from './model'
import '../../interviews/interview.css'
import '../../interviews/maya/maya.css'
import './store.css'

export default function Lab({ id, prompt }: { id?: string; prompt?: string }) {
  const [initial, set] = useState(() => (id ? recent().find((p) => p.id === id) : undefined))
  return (
    <main className="wrap ar ac pg nc">
      <a className="ar-link" href="#architect">
        <ArrowLeft />
        Architecture Playground
      </a>
      {initial ? (
        <Workspace initial={initial} reset={() => set(undefined)} />
      ) : id && id !== 'brief' ? (
        <p>
          This sale is unavailable here. <a href="#architect/store">Create a new sale</a>
        </p>
      ) : (
        <Contract
          prompt={prompt ?? ''}
          begin={(b, d) => {
            const p = create(b, d)
            if (save(p)) location.hash = '#architect/store/' + p.id
            else set(p)
            window.scrollTo(0, 0)
          }}
        />
      )}
    </main>
  )
}
const tabs = [
  'Architecture',
  'Storefront',
  'Business',
  'Incidents',
  'Battle',
  'Generate',
  'Journal',
]
const events: [number, string, number][] = [
  [0, 'Sale opens', 0],
  [15, 'Traffic climbs', 2],
  [30, 'Celebrity post', 3],
  [45, 'Cache offline', 3],
  [60, 'Bank slows and drops replies', 7],
  [75, 'Competing stock claims', 6],
  [90, 'Primary database fails', 11],
  [105, 'Delivery stalls', 9],
  [125, 'Workers recover', 10],
  [150, 'Sales close · drain jobs', 8],
  [180, 'Reconcile results', 8],
]
function Workspace({ initial, reset }: { initial: Project; reset: () => void }) {
  const [p, set] = useState(initial),
    [page, tab] = useState(0),
    [node, pick] = useState(3),
    [t, seek] = useState(times[initial.mission]),
    [growth, grow] = useState(100),
    [fault, inject] = useState<Fault>('Scheduled'),
    [speed, rate] = useState(5),
    [playing, play] = useState(false),
    [saved, status] = useState(true),
    [message, tell] = useState('')
  const { brief: b, design: d, mission: i } = p
  const timeline = useMemo(() => replay(b, d, i, growth, fault), [b, d, i, growth, fault])
  const r = timeline[t]
  useEffect(() => status(save(p)), [p])
  useEffect(() => {
    if (!playing) return
    if (t === 180) {
      play(false)
      return
    }
    const id = setTimeout(() => seek(t + 1), 1000 / speed)
    return () => clearTimeout(id)
  }, [playing, t, speed])
  function update(data: Partial<Project>) {
    set((v) => ({ ...v, ...data }))
  }
  function open(n: number) {
    tab(n)
    play(false)
    tell('')
    window.scrollTo(0, 0)
  }
  function go(n: number) {
    update({ mission: n })
    open(0)
    seek(times[n])
    grow(100)
    inject('Scheduled')
    pick([3, 6, 7, 9, 11][n])
  }
  function change(design: Design) {
    update({ design, proof: design.atomic === d.atomic ? p.proof : undefined })
    tell('')
  }
  function snapshot() {
    update({
      history: [
        ...p.history,
        { name: missions[i][0] + ' · ' + new Date().toLocaleTimeString(), design: d },
      ].slice(-50),
    })
    tell('Design saved in Journal.')
  }
  function apply(v: Design) {
    snapshot()
    change(v)
    open(0)
    tell('Design applied. Your previous version is in Journal.')
  }
  function inspect(n: number) {
    pick(n)
    open(0)
    requestAnimationFrame(() =>
      document.querySelector('.nc-map')?.scrollIntoView({ block: 'center' }),
    )
  }
  const props = { p, update }
  const active = events.filter(
    ([start]) =>
      start <= t &&
      (i === 4 ||
        [0, 15, 30, 150, 180].includes(start) ||
        [0, 75, 60, 105][i] === start ||
        (i === 3 && start === 125)),
  )
  const signals = [
    r.cold ? 'Cache down' : '',
    r.slow ? 'Slow bank' : '',
    r.down ? 'Writer down' : '',
    r.race ? 'Stock contention' : '',
    r.paused ? 'Delivery paused' : '',
  ].filter(Boolean)
  return (
    <>
      <div className="ac-row">
        <div>
          <div className="ac-label">
            <ShoppingBag />
            NovaCart · {guided(b) ? 'Guided' : 'Practice'}
          </div>
          <h1>{p.name}</h1>
        </div>
        <div className="ac-actions">
          <small>{saved ? 'Saved locally' : 'Storage unavailable · export before leaving'}</small>
          <button className="btn" onClick={snapshot}>
            <Bookmark />
            Save version
          </button>
          <a
            className="btn"
            href="#architect/store"
            onClick={(e) => {
              if (location.hash === '#architect/store') {
                e.preventDefault()
                reset()
              }
            }}
          >
            New sale
          </a>
        </div>
      </div>
      <div className="ar-tabs" role="group" aria-label="NovaCart workspace">
        {tabs.map((v, j) => (
          <button key={v} aria-pressed={j === page} onClick={() => open(j)}>
            {v}
          </button>
        ))}
        <span>{p.records.filter(Boolean).length}/5 recorded</span>
      </div>
      {message && (
        <div className="ar-notice" role="status">
          {message}
        </div>
      )}
      {page === 6 ? (
        <Journal {...props} apply={apply} />
      ) : page === 5 ? (
        <Plans b={b} apply={apply} />
      ) : (
        <>
          <div className="ac-timeline">
            {missions.map(([name], j) => (
              <button aria-pressed={i === j} key={j} onClick={() => go(j)}>
                <span>{p.records[j] ? '✓' : j + 1}</span>
                {name}
              </button>
            ))}
          </div>
          {page !== 4 && (
            <div className="nc-stats">
              {[
                [compact(r.net), 'Net sales', false],
                [fmt(r.orders), 'Confirmed orders', false],
                [fmt(r.success) + '%', 'Invited success', r.success < 95],
                [r.page ? r.page + ' ms' : '—', 'Page P95', r.page >= b.page],
                [r.pay ? r.pay + ' ms' : '—', 'Checkout P95', r.pay >= b.pay || r.offline],
                [r.credits + ' / ' + b.budget, 'Credits', r.credits > b.budget],
              ].map(([v, label, bad]) => (
                <div className="ar-card" key={String(label)}>
                  <small>{label}</small>
                  <b className={bad ? 'ar-bad' : ''}>{v}</b>
                </div>
              ))}
            </div>
          )}
          <section className="ar-card lk-clock">
            <div className="ac-row">
              <div className="ac-actions">
                {page !== 4 ? (
                  <>
                    <button
                      className="btn"
                      onClick={() => {
                        if (t === 180) seek(0)
                        play(!playing)
                      }}
                    >
                      {playing ? (
                        <>
                          <Pause />
                          Pause
                        </>
                      ) : (
                        <>
                          <Play />
                          Play
                        </>
                      )}
                    </button>
                    <button
                      className="icon"
                      aria-label="Rewind sale"
                      onClick={() => {
                        play(false)
                        seek(0)
                      }}
                    >
                      <RotateCcw />
                    </button>
                    <select
                      aria-label="Playback speed"
                      value={speed}
                      onChange={(e) => rate(+e.target.value)}
                    >
                      {[1, 5, 10].map((n) => (
                        <option key={n} value={n}>
                          {n}×
                        </option>
                      ))}
                    </select>
                    <b>{clock(t)}</b>
                    <small>{signals.join(' · ') || active.at(-1)?.[1]}</small>
                  </>
                ) : (
                  <b>Full sale · 00:00 – 03:00</b>
                )}
              </div>
              <div className="ac-actions">
                <label>
                  Extra fault{' '}
                  <select
                    aria-label="Extra fault"
                    value={fault}
                    onChange={(e) => {
                      play(false)
                      inject(e.target.value as Fault)
                      seek(78)
                    }}
                  >
                    {faults.map((f) => (
                      <option key={f}>{f}</option>
                    ))}
                  </select>
                </label>
                <label className="lk-growth">
                  Load · {growth}%
                  <input
                    type="range"
                    aria-label="Traffic growth"
                    min="50"
                    max="200"
                    step="5"
                    value={growth}
                    onChange={(e) => grow(+e.target.value)}
                  />
                </label>
                <button
                  className="ar-link"
                  onClick={() => {
                    grow(100)
                    inject('Scheduled')
                    play(false)
                    seek(times[i])
                  }}
                >
                  Reset load
                </button>
              </div>
            </div>
            {page !== 4 && (
              <>
                <div className="lk-bars" aria-hidden="true">
                  {timeline
                    .filter((v) => v.t % 3 === 0)
                    .map((v) => (
                      <i
                        key={v.t}
                        style={{
                          height: 10 + (85 * v.reads) / Math.max(1, (b.reads * growth) / 100) + '%',
                          background: v.risks.length ? 'var(--scan)' : 'var(--cache)',
                          opacity: v.t <= t ? 1 : 0.4,
                        }}
                      />
                    ))}
                </div>
                <input
                  type="range"
                  className="ar-range"
                  aria-label="Sale second"
                  value={t}
                  min={0}
                  max={180}
                  onChange={(e) => {
                    play(false)
                    seek(+e.target.value)
                  }}
                />
                <div className="ac-row">
                  <small>00:00 · Open</small>
                  <small>Orange · risk or backlog · {fmt(r.users)} active</small>
                  <small>03:00 · Reconcile</small>
                </div>
              </>
            )}
          </section>
          {page === 0 ? (
            <div className="nc-layout">
              <div className="ac-stack">
                <MapView r={r} d={d} node={node} pick={pick} />
                <div className="ar-notice">
                  <b>{r.risks.join(' · ') || 'No active warnings at this second.'}</b>
                </div>
                <Controls d={d} change={change} />
              </div>
              <div className="ac-stack">
                <Mission key={i} {...props} next={() => (i === 4 ? open(6) : go(i + 1))} />
                {i === 1 && <Race {...props} />}
                <section className="ar-card ar-pad">
                  <h2>
                    <Activity />
                    Live incidents
                  </h2>
                  <p>{signals.join(' · ') || 'Normal service conditions'}</p>
                  <small>
                    {fmt(r.extra)} conflicting claims · {fmt(r.duplicate)} duplicate charges ·{' '}
                    {fmt(r.unknown)} uncertain payments · {fmt(r.lost)} lost jobs
                  </small>
                  <button className="ar-link" onClick={() => open(3)}>
                    Inspect events →
                  </button>
                </section>
              </div>
            </div>
          ) : page === 1 ? (
            <Storefront {...props} r={r} inspect={inspect} />
          ) : page === 2 ? (
            <Business {...props} r={r} />
          ) : page === 3 ? (
            <section className="ar-card ar-pad">
              <h2>Incident timeline</h2>
              <p>
                Jump into the full meltdown to inspect a service at the moment of failure. Each jump
                resets practice settings.
              </p>
              {events.map(([start, label, n]) => (
                <button
                  key={start}
                  className="nc-step"
                  onClick={() => {
                    go(4)
                    seek(start)
                    pick(n)
                  }}
                >
                  <b>
                    {clock(start)} · {label}
                  </b>
                  <span>
                    {i === 4
                      ? timeline[start].risks.join(' · ') || 'No warning'
                      : 'Inspect in Meltdown'}
                  </span>
                </button>
              ))}
            </section>
          ) : (
            <Battle key={growth + fault} {...props} growth={growth} fault={fault} apply={apply} />
          )}
          <details className="ar-card ar-pad">
            <summary>How this simulation works</summary>
            <p>
              {fmt(b.visitors)} visitors · {fmt(b.concurrent)} peak users · {fmt(b.reads)} reads/s ·{' '}
              {fmt(b.checkouts)} checkout attempts/s · {fmt(b.units)} units. Product P95 below{' '}
              {b.page} ms and checkout P95 below {b.pay} ms. P95 estimates how long 95% of requests
              take to complete.
            </p>
            <p>
              One step represents a second. Load changes peak rates. Extra faults last from second
              35 through 134. Stock invitations are spread over 150 seconds. The sale closes at
              02:30. Workers get 30 more seconds to finish.
            </p>
            <p>
              Changing the design reruns the entire scenario. Revenue, timing and failures are
              estimates. Only the two-connection stock test runs real SQL. All purchases stay on
              this device.
            </p>
          </details>
        </>
      )}
    </>
  )
}
