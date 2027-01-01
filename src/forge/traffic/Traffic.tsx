import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Radio, Sparkles, Check } from 'lucide-react'
import { maya, initial, replay, scenario, decode, type Policy } from './model'
import { Universe } from './Universe'
import { Code, Flood, Gates, Jam, Servers, Range, Select, titles, goals } from './Missions'
import { fresh, openDB, loadBook, badges, quiz, answers, score, battles, type Book } from './state'
import { Report } from './Report'
import '../forge.css'
import './traffic.css'
const tabs = ['The flood', 'Algorithms', 'Quotas', 'Traffic jam', 'Final sale']
const roles = ['Detective', 'Teacher', 'Reviewer', 'Challenger', 'Interviewer']
const tips = [
  'A fixed window forgets the previous second. Move the burst a few milliseconds.',
  'Clamp elapsed time and refill, spend one permit and key the bucket by customer.',
  'A lease is a small bundle of permits set aside before a disconnection.',
  'Backpressure asks senders to slow down. A waiting room holds their place.',
  'Payment p95 tells you how long 95 in 100 completed payments took.',
]
export default function Traffic() {
  const [book, store] = useState(fresh),
    [lab, sandbox] = useState<Book | null>(null),
    [ready, load] = useState(false),
    [saved, commit] = useState<Book | null>(null),
    [offline, fail] = useState(false)
  const db = useRef<IDBDatabase | null>(null)
  const [t, seek] = useState(41),
    [playing, play] = useState(false),
    [role, coach] = useState(0),
    [code, paste] = useState(''),
    [msg, tell] = useState(''),
    [focus, expand] = useState(false)
  useEffect(() => {
    let closed = false
    openDB()
      .then((x) => {
        if (closed) {
          x.close()
          return
        }
        db.current = x
        const req = x.transaction('runs').objectStore('runs').get('campaign')
        req.onsuccess = () => {
          if (!closed) {
            const v = loadBook(req.result)
            store(v)
            if (v.ran) seek(600)
            load(true)
          }
        }
        req.onerror = () => {
          fail(true)
          load(true)
        }
      })
      .catch(() => {
        fail(true)
        load(true)
      })
    return () => {
      closed = true
      db.current?.close()
    }
  }, [])
  useEffect(() => {
    if (!ready || !db.current) return
    try {
      const tx = db.current.transaction('runs', 'readwrite')
      tx.oncomplete = () => commit(book)
      tx.onabort = () => fail(true)
      tx.objectStore('runs').put(book, 'campaign')
    } catch {
      fail(true)
    }
  }, [book, ready])
  const b = lab ?? book,
    { step, p } = b
  const variant = b.battle === 5 && b.ran ? 1 : 0
  const frames = useMemo(() => replay(p, variant), [p, variant])
  const rival = useMemo(() => replay(maya, variant)[599], [variant])
  const fork = useMemo(() => (b.fork ? replay(b.fork, variant)[599] : undefined), [b.fork, variant])
  const f = frames[599],
    done = badges(b, f)
  function update(v: Partial<Book>) {
    if (lab) sandbox((old) => old && { ...old, ...v })
    else store((old) => ({ ...old, ...v }))
  }
  function stop() {
    play(false)
    tell('')
  }
  function change(patch: Partial<Policy>) {
    stop()
    if (t === 600) seek(41)
    update({
      p: { ...p, ...patch },
      ran: false,
      ...((patch.route ?? p.route) !== p.route || (patch.outage ?? p.outage) !== p.outage
        ? { tested: false, down: false }
        : {}),
      ...((patch.limit ?? p.limit) !== p.limit || (patch.burst ?? p.burst) !== p.burst
        ? { proof: [] }
        : {}),
    })
  }
  function go(step: number) {
    stop()
    coach(0)
    update({ step })
  }
  const settings = { p, change }
  const review = !p.shield
    ? 'Automation is competing with fans. Block excessive requests at the gateway.'
    : f.peak > p.queue
      ? 'The queue exceeded its ceiling. Slow intake before the database fills.'
      : f.onTime < 49950
        ? 'Protect payments first and reduce the queue.'
        : f.jain < 0.95
          ? 'Compare each group’s progress at 20 s. Try weighted fair scheduling.'
          : f.safe
            ? 'The sale meets its targets. Can you reduce retries?'
            : 'Look for unfinished work at 60 seconds.'
  if (!ready) return <main className="forge">Opening the incident…</main>
  return (
    <main className={'forge rush' + (focus ? ' fg-focus' : '')}>
      <div className="fg-top">
        <a className="fg-link" href="#forge">
          <ArrowLeft /> Forge
        </a>
        <div className="fg-row">
          <small>
            {lab
              ? 'Temporary copy'
              : offline
                ? 'Session only'
                : saved === book
                  ? 'Saved locally'
                  : 'Saving…'}
          </small>
          <button onClick={() => expand(!focus)}>{focus ? 'Exit focus' : 'Focus'}</button>
          <button
            onClick={() => {
              stop()
              sandbox(lab ? null : { ...book })
              seek(41)
              paste('')
            }}
          >
            {lab ? 'Return to campaign' : 'Free play'}
          </button>
        </div>
      </div>
      <div className="fg-kicker">
        <Radio /> NEXA / INCIDENT 04 · #4825
      </div>
      <h1>
        The Million Request Challenge<span>.</span>
      </h1>
      <p>
        20:00 · 100,000 concert tickets. One million requests in ten seconds. Keep payments moving
        as the database slows.
      </p>
      <div className="fg-steps">
        {tabs.map((x, i) => (
          <button key={x} aria-current={step === i ? 'step' : undefined} onClick={() => go(i)}>
            {done[i] ? <Check /> : '0' + (i + 1)} {x}
          </button>
        ))}
      </div>
      <div className="rush-layout">
        <div>
          <Universe {...{ frames, p, t, seek, playing, play }} />
          <section className="fg-panel fg-pad">
            <div className="fg-kicker">MISSION 0{step + 1} / 05</div>
            <h2>{titles[step]}</h2>
            <p>{goals[step]}</p>
            {step === 0 && <Flood pass={() => update({ flood: true })} />}
            {step === 1 && (
              <Code
                key={lab ? 'copy' : 'campaign'}
                {...{ p, code: b.code, results: b.proof }}
                edit={(code) => update({ code, proof: [] })}
                save={(proof) => update({ proof })}
              />
            )}
            {step === 2 && (
              <Servers
                p={p}
                atomic={b.atomic}
                down={b.down}
                toggle={() => update({ atomic: !b.atomic })}
                test={() => update({ down: !b.down, tested: true })}
              />
            )}
            {step === 3 && <Jam p={p} />}
            {step === 4 && (
              <>
                <p>
                  Each original has one place in line, even on retry. Payment confirmations are
                  counted once. Only automation may be dropped.
                </p>
                <div className="fg-row">
                  <label>
                    Battle
                    <select
                      value={b.battle}
                      onChange={(e) => {
                        stop()
                        seek(1)
                        update({ battle: +e.target.value, ran: false })
                      }}
                    >
                      {battles.map((s, i) => (
                        <option value={i} key={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    className="fg-main"
                    onClick={() => {
                      stop()
                      seek(600)
                      update({ ran: true })
                    }}
                  >
                    Run million requests
                  </button>
                </div>
                {b.ran && (
                  <>
                    <h2>{f.safe ? 'Sale protected' : 'Targets missed'}</h2>
                    <p>
                      {variant
                        ? 'Blind replay moved each peak three seconds forward, wrapping at ten. '
                        : ''}
                      You {score(f, b.battle)} · Maya {score(rival, b.battle)}{' '}
                      {fork && ' · Fork ' + score(fork, b.battle)} · Unsafe runs score zero.
                    </p>
                    <Gates f={f} p={p} />
                    <p>
                      {review} Payment p95 · {f.p95} ms. Fairness is sampled at 20 seconds.
                    </p>
                    <h2>Maya’s interview</h2>
                    {quiz.map(([q, a, c, why], i) => (
                      <div key={q}>
                        <p>{q}</p>
                        <div className="fg-row">
                          {[a, c].map((s, j) => (
                            <button
                              key={s}
                              aria-pressed={b.answers[i] === j}
                              onClick={() =>
                                update({ answers: b.answers.map((x, k) => (i === k ? j : x)) })
                              }
                            >
                              {s}
                            </button>
                          ))}
                        </div>
                        {b.answers[i] >= 0 && (
                          <small>
                            {b.answers[i] === answers[i] ? 'Correct. ' : 'Try again. '}
                            {why}
                          </small>
                        )}
                      </div>
                    ))}
                    <label>
                      Explain a trade-off in your design (12+ characters)
                      <textarea
                        rows={3}
                        maxLength={1500}
                        value={b.note}
                        onChange={(e) => update({ note: e.target.value })}
                      />
                    </label>
                    {done.every(Boolean) && !lab && !offline && saved !== book ? (
                      <p role="status">Saving case study…</p>
                    ) : done.every(Boolean) ? (
                      <Report {...{ b, f, rival, fork }} />
                    ) : (
                      <p>Case study requires · {tabs.filter((_, i) => !done[i]).join(' · ')}</p>
                    )}
                  </>
                )}
              </>
            )}
            {step < 4 && done[step] && (
              <div className="fg-row">
                <button className="fg-main" onClick={() => go(step + 1)}>
                  Continue to {tabs[step + 1]}
                </button>
              </div>
            )}
          </section>
        </div>
        <div>
          <section className="fg-panel fg-pad r-coach">
            <div className="fg-head">
              <b>
                <Sparkles /> Maya
              </b>
              <select aria-label="Maya role" value={role} onChange={(e) => coach(+e.target.value)}>
                {roles.map((x, i) => (
                  <option key={x} value={i}>
                    {x}
                  </option>
                ))}
              </select>
            </div>
            <p>
              {
                [
                  done[step]
                    ? 'Mission complete. Compare a different policy or continue.'
                    : goals[step],
                  tips[step],
                  review,
                  'Save a fork. Can you beat Maya’s ' +
                    rival.finish +
                    ' s without missing a payment?',
                  quiz[step][0],
                ][role]
              }
            </p>
            <small>Local guidance · {done.filter(Boolean).length} / 5 complete</small>
          </section>
          <section className="fg-panel fg-pad">
            <div className="fg-kicker">CONTROL DESK</div>
            {(step === 1 || step === 4) && (
              <>
                <Range field="limit" {...settings} />
                <Range field="burst" {...settings} />
                <small>
                  Worker settings also shape the automation cap. Changes require a fresh benchmark.
                </small>
              </>
            )}
            {(step === 2 || step === 4) && (
              <>
                <Select field="route" {...settings} />
                <Select field="outage" {...settings} />
              </>
            )}
            {(step === 0 || step >= 3) && (
              <>
                <Select field="pressure" {...settings} />
                <Range field="queue" {...settings} />
                {step >= 3 && (
                  <>
                    <Select field="schedule" {...settings} />
                    <Select field="retry" {...settings} />
                    <Range field="budget" {...settings} />
                  </>
                )}
                <div className="fg-row">
                  <button aria-pressed={p.shield} onClick={() => change({ shield: !p.shield })}>
                    Block automation
                  </button>
                  <button aria-pressed={p.reserve} onClick={() => change({ reserve: !p.reserve })}>
                    Reserve payments
                  </button>
                </div>
              </>
            )}
            <details open={!!lab}>
              <summary>Fork & compare</summary>
              <div className="fg-row">
                <button onClick={() => update({ fork: p })}>Save fork</button>
                {b.fork && <button onClick={() => change(b.fork!)}>Restore fork</button>}
                <button onClick={() => change(initial)}>Baseline</button>
                <button onClick={() => change(maya)}>Maya’s policy</button>
              </div>
              {fork && (
                <p>
                  Peak inside · fork {fork.peak} / current {f.peak}. Payment p95 · {fork.p95} /{' '}
                  {f.p95} ms.
                </p>
              )}
              <label>
                Scenario code
                <input readOnly value={scenario(p)} onFocus={(e) => e.target.select()} />
              </label>
              {lab ? (
                <>
                  <label>
                    Load settings
                    <input value={code} maxLength={90} onChange={(e) => paste(e.target.value)} />
                  </label>
                  <button
                    onClick={() => {
                      const v = decode(code)
                      if (v) change(v)
                      tell(v ? 'Settings loaded' : 'Invalid scenario')
                    }}
                  >
                    Load scenario
                  </button>
                  <p role="status">{msg}</p>
                </>
              ) : (
                <small>Open Free play to load a scenario.</small>
              )}
            </details>
          </section>
        </div>
      </div>
    </main>
  )
}
