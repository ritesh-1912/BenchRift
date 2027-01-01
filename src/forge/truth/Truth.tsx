import { useState, useEffect, useRef, useMemo } from 'react'
import { ArrowLeft, Radio, Sparkles, Check } from 'lucide-react'
import { trace, units, original, champion, metrics, interventions, type Design } from './model'
import { festival, missions } from './festival'
import {
  fresh,
  openDB,
  read,
  verified,
  eligible,
  questions,
  scenario,
  decode,
  type Book,
} from './state'
import { Explore, Compare } from './Map'
import { Festival, Delivery, Repair, Decisions } from './Tools'
import { Report } from './Report'
import '../forge.css'
import './truth.css'
const tabs = ['Ghost ticket', 'Race', 'Delivery', 'Five screens', 'Festival']
const coaches = ['Detective', 'Teacher', 'Reviewer', 'Challenger', 'Interviewer']
const guidance = [
  'Anaya cancelled her ₹4,999 ticket. Her phone still shows Active. Delete the old copy and let her read her own change.',
  'A reply can arrive after deletion. Fork Read A returns, then prevent an older version from replacing a newer one.',
  'Test a lost message. Enable all five protections, then prove a duplicate cancellation cannot change the ticket twice.',
  'Open Five screens. Protect payments, make admission atomic and decide how valid fans get in during a disconnection.',
  'Balance speed and correctness. Finish the reference festival and explain why your gate policy is safe.',
]
const tips = [
  'A cache stores a copy. TTL sets its lifetime. An owner read can bypass a copy after a change.',
  'Remember v43 even while the cache is empty. Compare the reply with that floor in the same operation as the write.',
  'An outbox records the intent to publish in the same transaction as the change. Reconciliation later checks for gaps.',
  'An atomic claim lets just one gate consume a ticket. Waiting and manual review protect offline entry differently.',
  'A public description can lag briefly. A charge or entry decision needs stronger verification.',
]
const against = festival(champion)[180]
const rowIds = ['read3', 'fill', 'audit', 'read4', 'audit']
export default function Truth() {
  const [campaign, store] = useState(fresh),
    [lab, sandbox] = useState<Book | null>(null)
  const [ready, loaded] = useState(false),
    [local, offline] = useState(false),
    [saved, commit] = useState(false)
  const db = useRef<IDBDatabase | null>(null)
  const [step, choose] = useState(0),
    [cursor, setCursor] = useState('read3'),
    [minute, move] = useState(0),
    [playing, play] = useState(false),
    [paused, pause] = useState(false),
    [mode, coach] = useState(0),
    [code, paste] = useState(''),
    [msg, tell] = useState('')
  useEffect(() => {
    let closed = false
    openDB()
      .then(async (x) => {
        if (closed) {
          x.close()
          return
        }
        db.current = x
        const v = await read(x)
        if (!closed) {
          store(v)
          choose(v.level)
          setCursor(rowIds[v.level])
          if (v.ran) move(180)
        }
      })
      .catch(() => offline(true))
      .finally(() => loaded(true))
    return () => {
      closed = true
      db.current?.close()
    }
  }, [])
  useEffect(() => {
    if (!campaign.finished) commit(false)
    if (!ready || !db.current) return
    try {
      const tx = db.current.transaction('lab', 'readwrite')
      tx.onabort = () => offline(true)
      tx.oncomplete = () => commit(campaign.finished)
      tx.objectStore('lab').put(campaign, 'incident')
    } catch {
      offline(true)
    }
  }, [campaign, ready])
  const b = lab ?? campaign,
    d = b.d
  function update(v: Partial<Book>, message?: string) {
    const apply = (old: Book) => ({
      ...old,
      ...v,
      history: message ? [...old.history, message].slice(-40) : (v.history ?? old.history),
    })
    if (lab) sandbox((x) => x && apply(x))
    else store(apply)
  }
  function change(v: Partial<Design>, message?: string) {
    play(false)
    move(0)
    pause(false)
    tell('')
    const next = { ...d, ...v }
    update(
      { d: next, finished: false, ran: false, proof: verified({ ...b, d: next }) ? b.proof : null },
      message ??
        (v.code
          ? 'Edited repair'
          : Object.keys(v).join(', ') + ' · ' + Object.values(v).join(', ')),
    )
  }
  const frames = useMemo(() => festival(d), [d]),
    r = useMemo(() => trace(d), [d])
  const index = Math.max(
    0,
    r.findIndex((x) => x.id === cursor),
  )
  const status = useMemo(() => missions(d), [d])
  const ok = [
    status[0],
    status[1] && !!b.fork,
    status[2] && verified(b),
    status[3],
    status[4] && b.ran,
  ]
  const f = r[index],
    summary = metrics(r)
  const props = { b, update, change }
  const select = (i: number) => {
    choose(i)
    pause(false)
    setCursor(rowIds[i])
    play(false)
    coach(0)
    tell('')
  }
  const seek = (i: number) => setCursor(r[i].id)
  useEffect(() => {
    if (!playing) return
    if (minute >= 180) {
      play(false)
      update({ ran: true }, 'Festival finished')
      return
    }
    const timer = setTimeout(() => move(minute + 1), 40)
    return () => clearTimeout(timer)
  }, [minute, playing])
  const advice = [
    r.find((x) => x.error)
      ? 'First wrong result · ' +
        r.find((x) => x.error)!.time +
        ' ms. Compare the reply version with the committed version.'
      : 'No wrong result in this trace. Try a disconnection or an earlier reply.',
    tips[step],
    ok[step]
      ? 'This mission passes. Explain the cost of the repair.'
      : [
          'Delete the API entry and verify Anaya’s next read.',
          'Fork a point in the race and use the version-aware write.',
          'Inject a fault, protect delivery and run the guarded SQL proof. Recheck it after timing edits.',
          'Verify online decisions, use one atomic claim and preserve access for legitimate offline fans.',
          'Use the 100% reference workload. Start the festival and let it reach 20:00. Check the forecast for failures.',
        ][step],
    'My reference uses a 30 s public TTL and waits to recheck. Peak load ' +
      against.high +
      ' reads/s versus your ' +
      frames[180].high +
      '. Can you reduce it without unsafe admissions?',
    questions[step][0] +
      ' ' +
      (b.answers[step] < 0 ? 'Answer in the final review.' : questions[step][3]),
  ]
  if (!ready) return <main className="forge">Restoring the incident…</main>
  return (
    <main className="forge ct">
      <div className="ct-work">
        <div className="fg-top">
          <div>
            <div className="fg-kicker">
              <Radio /> FORGE / INCIDENT 03 · #4824
            </div>
            <h1>
              The Cache That Lied<span>.</span>
            </h1>
          </div>
          <div className="ct-row">
            <a href="#forge">
              <ArrowLeft /> Forge
            </a>
            <small>{lab ? 'Temporary sandbox' : local ? 'Session only' : 'Local autosave'}</small>
            <button
              onClick={() => {
                select(lab ? campaign.level : 0)
                sandbox(lab ? null : { ...campaign, finished: false })
                move(campaign.ran ? 180 : 0)
                paste('')
              }}
            >
              {lab ? 'Return to campaign' : 'Free play'}
            </button>
          </div>
        </div>
        <div className="fg-steps">
          {tabs.map((s, i) => (
            <button
              key={i}
              aria-current={step === i ? 'step' : undefined}
              disabled={!lab && i > b.level}
              onClick={() => select(i)}
            >
              {ok[i] ? <Check /> : '0' + (i + 1)} {s}
            </button>
          ))}
        </div>
        <div className="ct-grid">
          <div>
            <section className="fg-panel fg-pad">
              {step === 4 ? (
                <Festival
                  {...props}
                  frames={frames}
                  minute={minute}
                  move={(m) => {
                    play(false)
                    pause(false)
                    move(m)
                  }}
                  playing={playing}
                  run={() => {
                    if (!playing && !paused) {
                      move(0)
                      update({ ran: false, finished: false })
                    }
                    pause(playing)
                    play(!playing)
                  }}
                />
              ) : (
                <>
                  <div className="ct-line">
                    <b>NX-4824 · Anaya</b>
                    <small>Simulated · {f.time} ms</small>
                  </div>
                  <Explore
                    {...{ r, index, seek, d }}
                    fork={(action) =>
                      update(
                        { fork: { d, action } },
                        'Forked ' + action.at + ' · ' + interventions[action.kind],
                      )
                    }
                  />
                  {b.fork && <Compare d={b.fork.d} a={b.fork.action} />}
                </>
              )}
            </section>
            {step < 4 && (
              <section className="ct-stats">
                {Object.entries({
                  'Completed trace': '5 screens',
                  'Cache hits': summary.hit + ' / 5',
                  'Stale reads': summary.stale,
                  'Unsafe entries': summary.invalid,
                }).map(([x, y]) => (
                  <div key={x}>
                    <small>{x}</small>
                    <strong>{y}</strong>
                  </div>
                ))}
              </section>
            )}
            <section className="fg-panel fg-pad">
              <div className="ct-line">
                <b>
                  <Sparkles /> Maya
                </b>
                <select
                  aria-label="Maya mode"
                  value={mode}
                  onChange={(e) => coach(+e.target.value)}
                >
                  {coaches.map((x, i) => (
                    <option key={x} value={i}>
                      {x}
                    </option>
                  ))}
                </select>
              </div>
              <p>{advice[mode]}</p>
              <small>Local feedback · {tips[step]}</small>
            </section>
          </div>
          <div>
            <section className="fg-panel fg-pad">
              <div className="fg-kicker">
                {lab ? 'FREE PLAY' : 'MISSION 0' + (step + 1) + ' / 05'}
              </div>
              <h2>{units[step]}</h2>
              <p>{guidance[step]}</p>
              {step === 2 && <Delivery {...props} />}
              {step < 3 && <Repair key={step} i={step} {...props} />}
              {step === 3 && <Decisions {...props} />}
              {step === 4 && (
                <>
                  {!ok.slice(0, 4).every(Boolean) && (
                    <p className="ct-bad">Revisit earlier missions without a check mark.</p>
                  )}
                  <h3>Architecture defense · {b.answers.filter((v, i) => v === i % 2).length}/5</h3>
                  {questions.map(([q, x, y, why], i) => (
                    <label key={q}>
                      {q}
                      <select
                        value={b.answers[i]}
                        onChange={(e) =>
                          update({
                            answers: b.answers.map((a, j) => (i === j ? +e.target.value : a)),
                            finished: false,
                          })
                        }
                      >
                        <option value={-1}>Choose an answer</option>
                        <option value={0}>{x}</option>
                        <option value={1}>{y}</option>
                      </select>
                      {b.answers[i] >= 0 && (
                        <small>
                          {b.answers[i] === i % 2 ? 'Correct. ' : 'Try again. '}
                          {why}
                        </small>
                      )}
                    </label>
                  ))}
                  <label>
                    Explain one trade-off and a metric to monitor
                    <textarea
                      value={b.notes}
                      maxLength={1400}
                      onChange={(e) => update({ notes: e.target.value, finished: false })}
                    />
                  </label>
                  <small>Self-reviewed · at least 40 characters.</small>
                </>
              )}
              {step < 4 ? (
                <button
                  className="fg-main"
                  disabled={!ok[step]}
                  onClick={() => {
                    update({ level: Math.max(b.level, step + 1) }, units[step] + ' passed')
                    select(step + 1)
                  }}
                >
                  Continue to {tabs[step + 1]}
                </button>
              ) : lab ? (
                <p>Return to the campaign to certify a repair.</p>
              ) : (
                <button
                  className="fg-main"
                  disabled={!ok.every(Boolean) || !eligible(b) || b.finished || playing}
                  onClick={() => update({ finished: true }, 'Incident resolved')}
                >
                  {b.finished ? 'Resolved · case study below' : 'Resolve incident'}
                </button>
              )}
            </section>
            <section className="fg-panel fg-pad">
              <details open={lab ? true : undefined}>
                <summary>Scenario code and history</summary>
                <p>
                  CT1 reproduces the design, timing and injected faults. Benchmarks, progress and
                  notes stay private.
                </p>
                <button
                  onClick={() => {
                    paste(scenario(d))
                    tell('Code ready to copy.')
                  }}
                >
                  Generate code
                </button>
                <textarea
                  aria-label="Scenario code"
                  maxLength={15000}
                  value={code}
                  onChange={(e) => paste(e.target.value)}
                />
                {lab ? (
                  <button
                    onClick={() => {
                      try {
                        const imported = decode(code.trim())
                        sandbox({ ...fresh(), d: imported })
                        select(0)
                        move(0)
                        tell('Scenario loaded.')
                      } catch {
                        tell('Invalid CT1 scenario.')
                      }
                    }}
                  >
                    Load scenario
                  </button>
                ) : (
                  <small>Load codes in Free play.</small>
                )}
                <div role="status">{msg}</div>
                <h3>Recent changes</h3>
                {b.history
                  .slice(-8)
                  .reverse()
                  .map((x, i) => (
                    <p key={i}>{x}</p>
                  ))}
                {lab && (
                  <button
                    onClick={() => {
                      sandbox({ ...fresh(), d: original })
                      select(0)
                      move(0)
                    }}
                  >
                    Reset sandbox
                  </button>
                )}
              </details>
            </section>
          </div>
        </div>
      </div>
      {b.finished && !lab && (saved || local) && <Report b={b} />}
    </main>
  )
}
