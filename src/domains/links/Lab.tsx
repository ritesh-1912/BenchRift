import { useEffect, useState } from 'react'
import { ArrowLeft, Check, Play, Pause, RotateCcw, Bookmark, ArrowRight } from 'lucide-react'
import {
  fmt,
  scenario,
  simulate,
  missions,
  faults,
  type Design,
  type Scenario,
  type Fault,
} from './model'
import { create, recent, isOfficial, save, type Project } from './projects'
import { MapView, Preview } from './Map'
import { Controls, Contract, Proposals } from './Design'
import { Battle, Challenge, Journal, SQL } from './Activities'
import '../../interviews/interview.css'
import '../../interviews/maya/maya.css'
export default function Lab({ id, prompt }: { id?: string; prompt?: string }) {
  const [p, load] = useState(() => (id ? recent().find((v) => v.id === id) : undefined))
  return (
    <main className="wrap ar ac pg lk">
      <a className="ar-link" href="#architect">
        <ArrowLeft />
        Architecture Playground
      </a>
      {p ? (
        <Workspace initial={p} reset={() => load(undefined)} />
      ) : id && id !== 'brief' ? (
        <p>
          This project is unavailable in this browser.{' '}
          <a href="#architect/links">Start a new link service</a>
        </p>
      ) : (
        <Contract
          text={prompt ?? ''}
          begin={(b, d) => {
            const next = create(b, d)
            if (save(next)) location.hash = '#architect/links/' + next.id
            else load(next)
            window.scrollTo(0, 0)
          }}
        />
      )}
    </main>
  )
}
function Workspace({ initial, reset }: { initial: Project; reset: () => void }) {
  const [p, set] = useState(initial),
    [saved, state] = useState(true),
    [page, tab] = useState(0),
    [s, settings] = useState(() => scenario(initial.mission)),
    [playing, play] = useState(false),
    [speed, rate] = useState(1),
    [message, say] = useState('')
  const i = p.mission,
    d = p.design,
    b = p.brief,
    r = simulate(b, d, s)
  const timeline = Array.from({ length: 20 }, (_, second) => simulate(b, d, { ...s, second }))
  function update(v: Partial<Project>) {
    set((old) => ({ ...old, ...v }))
  }
  function change(design: Design) {
    update({
      design,
      proof: design.unique === d.unique && design.retry === d.retry ? p.proof : undefined,
    })
    say('')
  }
  function open(n: number) {
    play(false)
    say('')
    tab(n)
    window.scrollTo(0, 0)
  }
  function go(m: number) {
    open(0)
    settings(scenario(m))
    update({ mission: m })
  }
  function adjust(v: Partial<Scenario>) {
    play(false)
    settings((old) => ({ ...old, ...v }))
  }
  useEffect(() => {
    state(save(p))
  }, [p])
  useEffect(() => {
    if (!playing) return
    if (s.second >= 19) {
      play(false)
      return
    }
    const t = setTimeout(
      () => settings((prev) => ({ ...prev, second: prev.second + 1 })),
      1000 / speed,
    )
    return () => clearTimeout(t)
  }, [playing, s.second, speed])
  function snapshot() {
    const name = missions[i][0] + ' · ' + new Date().toLocaleTimeString()
    update({ changes: [...p.changes, { name, design: d }].slice(-50) })
    say('Version saved to Journal. The latest 50 are kept.')
  }
  return (
    <>
      <div className="ac-row">
        <div>
          <div className="ac-label">URL Shortener · {isOfficial(p) ? 'Guided' : 'Practice'}</div>
          <h1>{isOfficial(p) ? 'The One-Billion-Link Challenge' : 'Custom link service'}</h1>
        </div>
        <div className="ac-actions">
          <small>{saved ? 'Saved locally' : 'Storage unavailable · export before leaving'}</small>
          <button className="btn" onClick={snapshot}>
            <Bookmark />
            Save version
          </button>
          <a
            href="#architect/links"
            className="btn"
            onClick={(e) => {
              if (location.hash === '#architect/links') {
                e.preventDefault()
                reset()
              }
            }}
          >
            New project
          </a>
        </div>
      </div>
      <div className="ar-tabs" role="group" aria-label="Link workspace">
        {['Missions', 'Free play', 'Battle', 'Generate', 'Journal'].map((name, j) => (
          <button key={name} aria-pressed={page === j} onClick={() => open(j)}>
            {name}
          </button>
        ))}
        <span>{p.records.filter(Boolean).length}/5 recorded</span>
      </div>
      {message && (
        <div className="ar-notice" role="status">
          {message}
        </div>
      )}
      {page === 4 ? (
        <Journal
          p={p}
          update={update}
          restore={(design) => {
            change(design)
            open(0)
          }}
        />
      ) : page === 3 ? (
        <>
          <Proposals
            b={b}
            apply={(v) => {
              snapshot()
              change(v)
              open(0)
              say('Applied a generated design. The previous version is in Journal.')
            }}
          />
          <section className="ar-card ar-pad">
            <h2>Workload</h2>
            <p>
              {fmt(b.links)} stored links · {fmt(b.creates)} new links/day · {fmt(b.visits)}{' '}
              visits/day · {fmt(b.peak)} peak redirects/s · {fmt(b.writes)} peak writes/s · P95
              below {b.limit} ms.
            </p>
            <p>
              At an assumed 500 bytes per record, the primary stores {fmt((b.links * 500) / 1e9)} GB
              before indexes. One year of new links adds {fmt((b.creates * 365 * 500) / 1e9)} GB.
            </p>
          </section>
        </>
      ) : (
        <>
          <div className="ac-timeline">
            {missions.map(([name], j) => (
              <button
                key={j}
                aria-pressed={i === j}
                onClick={() => {
                  adjust(scenario(j))
                  update({ mission: j })
                  say('')
                }}
              >
                <span>{p.records[j] ? <Check /> : j + 1}</span>
                {name}
              </button>
            ))}
          </div>
          <div className="lk-stats">
            {[
              [fmt(r.reads) + '/s', 'Redirect demand'],
              [fmt(r.dropped) + '/s', 'Dropped operations'],
              [r.p95 ? r.p95 + ' ms' : '—', 'P95 below ' + b.limit + ' ms'],
              [r.price + ' / ' + b.budget, 'Steady credits'],
            ].map(([v, label], j) => (
              <div className="ar-card" key={j}>
                <small>{label}</small>
                <b
                  className={
                    (j === 1 && r.dropped) ||
                    (j === 2 && r.p95 >= b.limit) ||
                    (j === 3 && r.price > b.budget)
                      ? 'ar-bad'
                      : ''
                  }
                >
                  {v}
                </b>
              </div>
            ))}
          </div>
          <section className="ar-card lk-clock">
            <div className="ac-row">
              <div className="ac-actions">
                <button
                  className="btn"
                  onClick={() => {
                    if (s.second === 19) settings({ ...s, second: 0 })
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
                  aria-label="Rewind simulation"
                  onClick={() => adjust({ second: 0 })}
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
                <b>{s.second} s</b>
              </div>
              <div className="ac-actions">
                <label>
                  Extra fault{' '}
                  <select
                    aria-label="Extra fault"
                    value={s.fault}
                    onChange={(e) => adjust({ fault: e.target.value as Fault, second: 10 })}
                  >
                    {faults.map((f) => (
                      <option key={f}>{f}</option>
                    ))}
                  </select>
                </label>
                <label className="lk-growth">
                  Growth · {s.growth}%
                  <input
                    type="range"
                    min={1}
                    max={300}
                    value={s.growth}
                    onChange={(e) => adjust({ growth: +e.target.value })}
                  />
                </label>
                <button className="ar-link" onClick={() => adjust(scenario(i))}>
                  Reset load
                </button>
              </div>
            </div>
            <div className="lk-bars" aria-hidden="true">
              {timeline.map((v, j) => (
                <i
                  key={j}
                  style={{
                    height: 10 + (90 * v.reads) / Math.max(...timeline.map((t) => t.reads)) + '%',
                    background: v.ok ? 'var(--cache)' : 'var(--scan)',
                    opacity: j === s.second ? 1 : 0.46,
                  }}
                />
              ))}
            </div>
            <input
              className="ar-range"
              type="range"
              aria-label="Simulation second"
              min={0}
              max={19}
              value={s.second}
              onChange={(e) => adjust({ second: +e.target.value })}
            />
            <div className="ac-row">
              <small>0 s · Opening</small>
              <small>Fault window · 5–14 s · orange marks a failed check</small>
              <small>19 s · Recovery</small>
            </div>
          </section>
          {page === 2 ? (
            <Battle p={p} update={update} s={s} />
          ) : (
            <>
              <div className="lk-layout">
                <div className="ac-stack">
                  <MapView r={r} d={d} />
                  <div className="ar-notice" role="status">
                    {r.risks.join(' ') || 'All checks for this second pass.'}
                  </div>
                  <Controls d={d} change={change} />
                </div>
                <div className="ac-stack">
                  <Preview p={p} s={s} r={r} add={(v) => update({ links: [...p.links, v] })} />
                  {page === 0 ? (
                    <Challenge
                      key={i}
                      p={p}
                      update={update}
                      next={() => (i === 4 ? open(4) : go(i + 1))}
                    />
                  ) : (
                    <section className="ar-card ar-pad">
                      <h2>Free play</h2>
                      <p>
                        Choose a workload above and change growth or faults. Try a cache outage,
                        then switch to Battle to test the alternative. Missions record progress only
                        after verification.
                      </p>
                      <button className="btn" onClick={() => open(2)}>
                        Compare designs <ArrowRight />
                      </button>
                    </section>
                  )}
                </div>
              </div>
              {i === 3 && <SQL p={p} update={update} />}
            </>
          )}
          <details className="ar-card ar-pad">
            <summary>How the simulation works</summary>
            <p>
              One bar is a modeled second. A small opening, a fivefold surge for the viral mission
              and a campaign ending at 8 s use aggregate traffic. The first mission uses 10% load.
              Other peak seconds use {fmt(b.peak)} reads/s and {fmt(b.writes)} writes/s, multiplied
              by growth.
            </p>
            <p>
              The API pool admits creates first. A cache hit skips storage. P95 is the time by which
              95% of served reads finish. Dropped operations include both reads and writes. Check
              stale data separately. Costs are fictional. A synchronized standby takes over
              immediately. Only the local SQL race runs a real database.
            </p>
            <p>
              One billion records are represented by a count. The preview stores up to 100 local
              sample destinations. Base62 converts sequential IDs to letters and digits. Code length
              alone cannot prevent two writers from claiming the same code.
            </p>
          </details>
        </>
      )}
    </>
  )
}
