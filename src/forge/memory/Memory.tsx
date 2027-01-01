import { useEffect, useState, useRef, useMemo } from 'react'
import { ArrowLeft, Box, Check, Pause, Play, Sparkles } from 'lucide-react'
import {
  checks,
  clock,
  colors,
  day,
  districts,
  events,
  maya,
  missions,
  original,
  parse,
  policies,
  reference,
  simulate,
  structures,
  validProof,
  type Config,
  type Frame,
} from './model'
import { database, fresh, qualify, questions, read, type Book } from './state'
import { City, Chart, Graph, label, n, objects } from './City'
import { Arena, Cache, Repair, Slider } from './Tasks'
import { Report } from './Report'
import '../forge.css'
import './memory.css'
const focus = [1, 5, 2, 3, 0]
const modes = ['Detective', 'Mentor', 'Reviewer', 'Challenger', 'Interviewer']
const baseline = simulate(original),
  rival = simulate(maya)[day]
function Inspector({ f, index, select }: { f: Frame; index: number; select: (i: number) => void }) {
  const [group, setGroup] = useState(1),
    [item, setItem] = useState(1)
  const count = objects(f)[index]
  const block = Math.min(group, Math.max(1, Math.ceil(count / 100)))
  const id = Math.min(count, (block - 1) * 100 + item)
  return (
    <>
      <div className="mm-between">
        <h2>Heap explorer</h2>
        <small>Modeled objects</small>
      </div>
      <table>
        <thead>
          <tr>
            <th>District</th>
            <th>Units</th>
            <th>MB</th>
          </tr>
        </thead>
        <tbody>
          {districts.map((x, i) => (
            <tr key={i}>
              <td>
                <button
                  aria-pressed={i === index}
                  onClick={() => {
                    select(i)
                    setGroup(1)
                    setItem(1)
                  }}
                >
                  {x}
                </button>
              </td>
              <td>
                {n(objects(f)[i])} {label[i]}
              </td>
              <td>{f.mb[i]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {count > 0 && (
        <>
          <Slider
            name="Building"
            value={block}
            min={1}
            max={Math.max(1, Math.ceil(count / 100))}
            step={1}
            unit={' of ' + n(Math.ceil(count / 100))}
            update={(v) => {
              setGroup(v)
              setItem(1)
            }}
          />
          <Slider
            name="Object"
            value={id - (block - 1) * 100}
            min={1}
            max={Math.min(100, count - (block - 1) * 100)}
            step={1}
            unit=" in this group"
            update={setItem}
          />
          <small>
            Representative #{n(id)} · {districts[index]} · approximately{' '}
            {((f.mb[index] * 1024) / count).toFixed(1)} KB per unit. Explorer groups contain up to
            100 units.
          </small>
        </>
      )}
      <Graph f={f} index={index} />
      <p>
        {
          [
            'Login adds a profile to the session map. Active profiles should remain reachable.',
            'In logout(), reading an ID leaves the profile attached. Delete its key to release the last reference.',
            'The product index holds bundles until expiry, eviction or a catalog refresh. Each bundle represents 2 MB.',
            'A dashboard handler captures its data. Detach that handler in closeDashboard() to break the path.',
            'Finished requests leave short-lived buffers. Collect can release them without deleting live profiles.',
            'The service needs a runtime and a customer index even when traffic stops.',
          ][index]
        }
      </p>
    </>
  )
}
function Snapshots({ b, update }: { b: Book; update: (x: Partial<Book>) => void }) {
  const [a, left] = useState(0),
    [z, right] = useState(Math.max(0, b.snaps.length - 1))
  const pick = (v: number) => b.snaps[Math.min(v, b.snaps.length - 1)]?.frame
  const first = pick(a),
    last = pick(z)
  return (
    <>
      <h2>Memory Time Machine</h2>
      <p>
        Save two moments to see what grew. Snapshots keep the design that produced them. The seventh
        replaces the oldest.
      </p>
      {first && last && (
        <>
          <div className="mm-row">
            {[a, z].map((v, i) => (
              <label key={i}>
                Snapshot {i ? 'B' : 'A'}
                <select
                  value={Math.min(v, b.snaps.length - 1)}
                  onChange={(e) => (i ? right : left)(+e.target.value)}
                >
                  {b.snaps.map((s, j) => (
                    <option key={j} value={j}>
                      #{j + 1} · {clock(s.frame.t)} · {s.frame.used} MB
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <table>
            <thead>
              <tr>
                <th>Modeled MB</th>
                <th>A</th>
                <th>B</th>
                <th>Change</th>
              </tr>
            </thead>
            <tbody>
              {[...districts, 'Total', 'Expired IDs', 'Active IDs'].map((name, i) => {
                const get = (f: Frame) => [...f.mb, f.used, f.expired, f.live][i]
                const delta = get(last) - get(first)
                return (
                  <tr key={name}>
                    <td>{name}</td>
                    <td>{n(get(first))}</td>
                    <td>{n(get(last))}</td>
                    <td>
                      {delta > 0 ? '+' : ''}
                      {n(delta)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <button onClick={() => update({ snaps: [], passed: false })}>Clear snapshots</button>
        </>
      )}
    </>
  )
}
export default function Memory() {
  const [campaign, store] = useState(fresh),
    [lab, sandbox] = useState<Book | null>(null)
  const [ready, loaded] = useState(false),
    [local, offline] = useState(false)
  const [committed, commit] = useState(false)
  const db = useRef<IDBDatabase | null>(null)
  useEffect(() => {
    let closed = false
    database()
      .then(async (x) => {
        if (closed) {
          x.close()
          return
        }
        db.current = x
        const saved = await read(x)
        if (!closed) store(saved)
      })
      .catch(() => offline(true))
      .finally(() => loaded(true))
    return () => {
      closed = true
      db.current?.close()
    }
  }, [])
  useEffect(() => {
    if (!campaign.passed) commit(false)
    if (!ready || !db.current) return
    try {
      const tx = db.current.transaction('books', 'readwrite')
      tx.onabort = () => offline(true)
      tx.oncomplete = () => commit(campaign.passed)
      tx.objectStore('books').put(campaign, 'campaign')
    } catch {
      offline(true)
    }
  }, [campaign, ready])
  const b = lab ?? campaign,
    { config: d, t } = b
  const [step, choose] = useState(0),
    [running, play] = useState(false),
    [speed, pace] = useState(4),
    [panel, open] = useState(0),
    [idx, pick] = useState(1),
    [coach, mode] = useState(0),
    [msg, tell] = useState('')
  useEffect(() => {
    if (ready) {
      choose(campaign.level)
      pick(focus[campaign.level])
    }
  }, [ready])
  const update = (x: Partial<Book>) => {
    if (lab) sandbox({ ...lab, ...x })
    else store((prev) => ({ ...prev, ...x }))
  }
  const frames = useMemo(() => simulate(d), [d])
  const f = frames[t],
    end = frames[day]
  useEffect(() => {
    if (!running) return
    if (t === day) {
      play(false)
      return
    }
    const id = setTimeout(() => {
      const next = Math.min(t + speed, day)
      if (lab) sandbox((prev) => prev && { ...prev, t: next })
      else store((prev) => ({ ...prev, t: next }))
    }, 120)
    return () => clearTimeout(id)
  }, [running, t, speed, !!lab])
  const seek = (v: number) => {
    play(false)
    update({ t: Math.min(day, Math.max(0, v)) })
  }
  const change = (x: Partial<Config>) => {
    play(false)
    tell('')
    const config = { ...d, ...x }
    update({ config, passed: false })
  }
  const valid = [
    parse(d.code[0], 0) === true && b.snaps.length >= 2,
    validProof(b.proof) && d.structure !== 0,
    [1, 2, 3, 5].includes(d.policy) && end.hit >= 80,
    parse(d.code[1], 1) === true,
    qualify(b, end),
  ]
  const select = (i: number) => {
    choose(i)
    pick(focus[i])
    open(0)
    tell('')
    mode(i === 4 ? 4 : 0)
    play(false)
  }
  const mark = (k: 'gc' | 'restart') => {
    if (!t) return
    change({ [k]: [...new Set([...d[k], t])].sort((a, b) => a - b) })
    tell(
      k === 'gc'
        ? 'Collection scheduled here. Only unreachable buffers can be freed.'
        : 'Restart scheduled here. New traffic can fill the heap again.',
    )
  }
  const adviser = [
    [
      f.expired
        ? n(f.expired) + ' expired IDs are reachable. Compare 00:00 with 07:05.'
        : 'No expired IDs at this moment. Compare later snapshots.',
      'Arrays scan IDs one by one. Look at the 100k batch.',
      n(f.entries) + ' cache entries are consuming ' + f.mb[2] + ' MB. Try a hard limit.',
      n(f.views) + ' closed dashboards are still attached. Inspect the listener path.',
      end.crashes
        ? 'The first crash occurs at ' + clock(frames.find((x) => x.crashed)!.t) + '.'
        : 'No crashes. Check the busiest interval at ' +
          clock(frames.find((x) => x.p95 === end.worst)!.t) +
          '.',
    ][step],
    [
      'Collection follows references. A live map keeps even an inactive user alive.',
      'A quick lookup may cost more to build. How many lookups will you need?',
      'LRU keeps recent items. A time limit alone cannot stop a sudden burst.',
      'A closure remembers dashboard data. Remove the exact registered handler.',
      'P95 estimates how long 95% of requests take or less. Check the worst interval.',
    ][step],
    valid[step]
      ? 'This check passes. Try explaining the cost of your choice.'
      : [
          'Capture two distinct moments and delete the session ID on logout.',
          'Run the benchmark and choose an indexed structure.',
          'Keep at least 80% hits with a bounded policy. Try LRU at 256 MB.',
          'Detach render on close with removeEventListener.',
          'Finish the day with all checks green and complete the interview.',
        ][step],
    'My design uses Set and Hybrid, 192 MB, 120 min. ' +
      rival.peak +
      ' MB peak and ' +
      rival.hit.toFixed(1) +
      '% hits. Yours uses ' +
      end.peak +
      ' MB and hits ' +
      end.hit.toFixed(1) +
      '%. ' +
      (checks(d, end).every((x) => x[1]) && end.peak <= rival.peak && end.hit > rival.hit
        ? 'You beat my hit rate within budget!'
        : 'Can you beat my hit rate without a higher peak?'),
    questions[step][0],
  ]
  if (!ready) return <main className="forge">Restoring Memory Lab…</main>
  return (
    <main className="forge mm">
      <div className="mm-screen">
        <div className="fg-top">
          <div>
            <div className="fg-kicker">
              <Box /> FORGE / INCIDENT 02 · #4823
            </div>
            <h1>
              The Memory Monster<span>.</span>
            </h1>
          </div>
          <div className="mm-row">
            <a href="#forge">
              <ArrowLeft /> SQL incident
            </a>
            <small>{lab ? 'Unsaved sandbox' : local ? 'Session only' : 'Local autosave'}</small>
            <button
              onClick={() => {
                select(lab ? campaign.level : 0)
                sandbox(lab ? null : { ...campaign, passed: false })
              }}
            >
              {lab ? 'Return to campaign' : 'Free play'}
            </button>
          </div>
        </div>
        <div className="fg-steps">
          {['Sessions', 'Collections', 'Cache', 'References', 'Survival'].map((s, i) => (
            <button
              key={s}
              disabled={!lab && i > b.level}
              aria-current={step === i ? 'step' : undefined}
              onClick={() => select(i)}
            >
              {valid[i] ? <Check /> : '0' + (i + 1)} {s}
            </button>
          ))}
        </div>
        <div className="mm-metrics">
          {[
            ['Heap · modeled', n(f.used) + ' MB'],
            ['Expired IDs', n(f.expired)],
            ['Collection', f.gcMs + ' ms'],
            ['P95 estimate', f.p95 + ' ms'],
            ['Crashes', f.crashes],
          ].map(([k, v], i) => (
            <div key={k}>
              <small>{k}</small>
              <strong
                className={(i === 0 && f.used > 3500) || (i === 4 && f.crashes) ? 'mm-warn' : ''}
              >
                {v}
              </strong>
            </div>
          ))}
        </div>
        <div className="mm-grid">
          <div>
            <section className="fg-panel fg-pad">
              <div className="mm-between">
                <div className="mm-row">
                  {['Memory City', 'Heap', 'Snapshots'].map((x, i) => (
                    <button key={i} aria-pressed={panel === i} onClick={() => open(i)}>
                      {x}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => {
                    if (
                      b.snaps.some(
                        (s) => s.frame.t === t && JSON.stringify(s.config) === JSON.stringify(d),
                      )
                    ) {
                      tell('Already saved. Seek another time or change the design.')
                      return
                    }
                    play(false)
                    update({ snaps: [...b.snaps.slice(-5), { config: d, frame: f }] })
                    tell('Captured ' + clock(t) + ' · ' + f.used + ' MB')
                  }}
                >
                  Snapshot · {b.snaps.length}/6
                </button>
              </div>
              <div role="status" className="mm-msg">
                {msg}
              </div>
              {panel === 0 ? (
                <>
                  <City f={f} selected={idx} onSelect={pick} />
                  <div className="mm-between">
                    <b>
                      {districts[idx]} · {n(objects(f)[idx])} {label[idx]}
                    </b>
                    <button onClick={() => open(1)}>Inspect path</button>
                  </div>
                  <div className="mm-meter">
                    {f.mb.map((v, i) => (
                      <span
                        key={i}
                        style={{
                          background: colors[i],
                          width: (v / Math.max(f.used, 4096)) * 100 + '%',
                        }}
                      />
                    ))}
                  </div>
                  <small>
                    4,096 MB budget ·{' '}
                    {f.crashed
                      ? 'Out of memory · auto restart next step'
                      : n(4096 - f.used) + ' MB free'}{' '}
                    · {f.freed} MB reclaimed. Towers show relative size.
                  </small>
                </>
              ) : panel === 1 ? (
                <Inspector f={f} index={idx} select={pick} />
              ) : (
                <Snapshots key={b.snaps.length} b={b} update={update} />
              )}
            </section>
            <section className="fg-panel fg-pad">
              <div className="mm-between">
                <b className="mm-clock">{clock(t)}</b>
                <select
                  aria-label="Jump to event"
                  value={events.filter((e) => e[0] * 12 <= t).at(-1)![0]}
                  onChange={(e) => seek(+e.target.value * 12)}
                >
                  {events.map(([h, s]) => (
                    <option key={h} value={h}>
                      {clock(h * 12)} · {s}
                    </option>
                  ))}
                </select>
              </div>
              <Chart frames={frames} t={t} onSeek={seek} />
              <div className="mm-row">
                <button
                  className="fg-main"
                  onClick={() => {
                    if (t === day) update({ t: 0 })
                    play(!running)
                  }}
                >
                  {running ? <Pause /> : <Play />}
                  {running ? 'Pause' : 'Play'}
                </button>
                <select
                  aria-label="Playback speed"
                  value={speed}
                  onChange={(e) => pace(+e.target.value)}
                >
                  {[1, 4, 12].map((x) => (
                    <option key={x} value={x}>
                      {x}×
                    </option>
                  ))}
                </select>
                <button onClick={() => seek(0)}>Rewind</button>
                <button onClick={() => seek(day)}>End of day</button>
                <button disabled={!t} onClick={() => mark('gc')}>
                  Collect
                </button>
                <button disabled={!t} onClick={() => mark('restart')}>
                  Restart
                </button>
              </div>
              <small>
                Full-day forecast · 5 min per step · dashed limit · orange dots mark crashes.
                Collection runs every 20 min. Edits replay the day from midnight. Manual actions
                start at the selected step.
              </small>
              <details open={lab ? true : undefined}>
                <summary>Workload and recovery</summary>
                <Slider
                  name="Traffic"
                  value={d.traffic}
                  min={50}
                  max={200}
                  step={10}
                  unit="%"
                  update={(traffic) => change({ traffic })}
                />
                <Slider
                  name="Repeated keys"
                  value={d.repeat}
                  min={20}
                  max={100}
                  step={5}
                  unit="%"
                  update={(repeat) => change({ repeat })}
                />
                <Slider
                  name="Logouts per 100 logins"
                  value={d.logout}
                  min={50}
                  max={125}
                  step={5}
                  unit=""
                  update={(logout) => change({ logout })}
                />
                <p>
                  Active IDs {n(f.live)} · Manual collections {d.gc.length} · Restarts{' '}
                  {d.restart.length}
                </p>
              </details>
              {!reference(d) && (
                <button
                  onClick={() =>
                    change({ traffic: 100, repeat: 90, logout: 100, gc: [], restart: [] })
                  }
                >
                  Restore reference workload
                </button>
              )}
            </section>
          </div>
          <div>
            <section className="fg-panel fg-pad">
              <div className="fg-kicker">
                {lab ? 'FREE PLAY' : 'MISSION 0' + (step + 1) + ' / 05'}
              </div>
              <h2>{missions[step]}</h2>
              {step === 0 && (
                <p>
                  Save a snapshot at 07:05, rewind and capture 00:00. Compare both in Snapshots. Why
                  did memory grow while active users stayed flat?
                </p>
              )}
              {(step === 0 || step === 3) && (
                <Repair d={d} i={step === 0 ? 0 : 1} change={change} />
              )}
              {step === 1 && (
                <Arena
                  d={d}
                  change={change}
                  proof={b.proof}
                  save={(proof) => update({ proof, passed: false })}
                />
              )}
              {step === 2 && (
                <>
                  <Cache d={d} change={change} />
                  <p>
                    Full day · {end.hit.toFixed(2)}% hits · {n(end.evictions)} evictions ·{' '}
                    {n(end.reads - end.hits)} sampled database reads
                  </p>
                </>
              )}
              {step === 4 && (
                <>
                  <p>
                    Play or seek to 24:00. Verify the day, then defend your choices. Peak {end.peak}{' '}
                    MB · {end.success.toFixed(4)}% success · worst P95 {end.worst} ms ·{' '}
                    {end.hit.toFixed(1)}% hits.
                  </p>
                  {checks(d, end).map(([x, pass]) => (
                    <div className={pass ? 'mm-good' : 'mm-warn'} key={x}>
                      {pass ? '✓' : '○'} {x}
                    </div>
                  ))}
                  {!valid.slice(0, 4).every(Boolean) && (
                    <p>Revisit earlier missions without a check mark.</p>
                  )}
                  <h3>Interview · {b.answers.filter((v, i) => v === i % 2).length}/5</h3>
                  {questions.map(([q, x, y, why], i) => (
                    <label key={q}>
                      {q}
                      <select
                        value={b.answers[i]}
                        onChange={(e) =>
                          update({
                            answers: b.answers.map((v, j) => (j === i ? +e.target.value : v)),
                            passed: false,
                          })
                        }
                      >
                        <option value={-1}>Choose an answer</option>
                        <option value={0}>{x}</option>
                        <option value={1}>{y}</option>
                      </select>
                      {b.answers[i] !== -1 && (
                        <small>
                          {b.answers[i] === i % 2 ? 'Correct. ' : 'Try again. '}
                          {why}
                        </small>
                      )}
                    </label>
                  ))}
                  <label>
                    Trade-off and monitoring plan · 40 characters minimum
                    <textarea
                      maxLength={1600}
                      value={b.notes}
                      onChange={(e) => update({ notes: e.target.value, passed: false })}
                    />
                  </label>
                  <small>
                    Self-reviewed. Finish all five missions on the reference day to export.
                  </small>
                </>
              )}
              {step < 4 ? (
                <button
                  className="fg-main"
                  disabled={!valid[step]}
                  onClick={() => {
                    update({ level: Math.max(b.level, step + 1), t: 85 })
                    select(step + 1)
                  }}
                >
                  Continue to {['Collections', 'Cache', 'References', 'Survival'][step]}
                </button>
              ) : lab ? (
                <p>Return to the campaign to certify a run.</p>
              ) : (
                <button
                  className="fg-main"
                  disabled={!valid.every(Boolean) || b.passed}
                  onClick={() => update({ passed: true })}
                >
                  {b.passed ? 'Resolved · case study below' : 'Resolve incident'}
                </button>
              )}
            </section>
            <section className="fg-panel fg-pad">
              <div className="mm-between">
                <b>
                  <Sparkles /> Maya
                </b>
                <select
                  aria-label="Maya mode"
                  value={coach}
                  onChange={(e) => mode(+e.target.value)}
                >
                  {modes.map((x, i) => (
                    <option key={x} value={i}>
                      {x}
                    </option>
                  ))}
                </select>
              </div>
              <p>{adviser[coach]}</p>
              <small>
                Local guidance · {structures[d.structure]} · {policies[d.policy]}
              </small>
            </section>
          </div>
        </div>
      </div>
      {b.passed && !lab && (committed || local) && (
        <Report b={b} old={baseline[day]} end={end} baseline={baseline[85]} />
      )}
    </main>
  )
}
