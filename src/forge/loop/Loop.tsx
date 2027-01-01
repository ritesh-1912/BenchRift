import { useEffect, useRef, useState, useMemo } from 'react'
import { ArrowLeft, Check, Radio, Sparkles } from 'lucide-react'
import { trace, encode, starvation, schedule } from './runtime'
import { sale, num } from './sale'
import { openDB, fresh, restore, badges, questions, type Book } from './state'
import { Universe } from './Universe'
import { Predict, Promises, Chamber, Factory } from './Labs'
import { Survival } from './Survival'
import '../forge.css'
import './loop.css'
const tabs = ['Runtime', 'Promises', 'Starvation', 'Workers', 'Live sale']
const titles = [
  'The execution mystery',
  'Promise Island',
  'The microtask monster',
  'Worker Factory',
  'The infinite event loop',
]
const hints = [
  'Which letters print before the script returns? Look at the microtask queue before choosing the timer.',
  'Disconnect Discount. Can checkout keep three valid results when the fourth fails?',
  'The timer is ready but the microtask keeps replacing itself. Give the browser another task turn.',
  'Compare one worker with a pool. Startup and copying can cost more than the calculation.',
  'Protect payments, yield regularly and leave excess requests outside a bounded queue.',
]
const tips = [
  'The stack is last in, first out. Microtasks run in queue order when the current work returns.',
  'Promise.allSettled reports successes and failures. Your application decides which results are required.',
  'An await on an already fulfilled Promise schedules a microtask, which can keep timers waiting.',
  'Workers can calculate in parallel. An async function still executes synchronous code on its calling thread.',
  'Backpressure slows intake. A retry creates more work for the same original request.',
]
export default function Loop() {
  const [book, store] = useState(fresh),
    [lab, sandbox] = useState<Book | null>(null),
    [ready, load] = useState(false),
    [offline, fail] = useState(false),
    [saved, commit] = useState<Book | null>(null)
  const db = useRef<IDBDatabase | null>(null)
  const [cursor, seek] = useState(3),
    [role, mentor] = useState(0),
    [focus, expand] = useState(false),
    [epoch, reset] = useState(0)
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
            store(restore(req.result))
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
    i = b.step

  const frames = useMemo(() => trace(b.ops), [b.ops])
  const index = Math.min(cursor, frames.length - 1)
  const s = useMemo(() => sale(b.p, b.mode), [b.p, b.mode])
  const ref = useMemo(() => (b.fork ? sale(b.fork.p, b.mode) : null), [b.fork, b.mode])
  const done = useMemo(() => badges(b, s), [b, s])
  function change(x: Partial<Book>) {
    if (lab) sandbox((v) => v && { ...v, ...x })
    else store((v) => ({ ...v, ...x }))
  }
  function apply(ops: number[]) {
    seek(0)
    reset((n) => n + 1)
    change({ ops, prediction: [], observed: null })
  }
  function go(step: number) {
    mentor(0)
    change({ step })
  }
  const review = done[i]
    ? 'Verified. Save a branch to compare another design.'
    : i === 1 && !schedule(b.flow).complete
      ? 'Inspect the rejected service. Is it required?'
      : i === 2 && starvation(b.repair, b.slice).blocked
        ? 'Timers cannot run until the microtask queue drains.'
        : i === 4 && s.starved
          ? 'The callback loop is still starving payments. Try an adaptive yield.'
          : hints[i]
  if (!ready) return <main className="forge">Opening incident…</main>
  return (
    <main className={'forge ev' + (focus ? ' fg-focus' : '')}>
      <div className="fg-top">
        <a className="fg-link" href="#forge">
          <ArrowLeft /> Forge
        </a>
        <div className="fg-row">
          <small>
            {lab
              ? 'Temporary experiment'
              : offline
                ? 'Session only'
                : saved === book
                  ? 'Saved locally'
                  : 'Saving…'}
          </small>
          <button onClick={() => expand(!focus)}>{focus ? 'Exit focus' : 'Focus'}</button>
          <button
            onClick={() => {
              sandbox(lab ? null : { ...book, step: 0 })
              seek(0)

              mentor(0)
              reset((n) => n + 1)
            }}
          >
            {lab ? 'Return to campaign' : 'Free play'}
          </button>
        </div>
      </div>
      <div className="fg-kicker">
        <Radio /> NEXA / INCIDENT 07 · #4828
      </div>

      <h1>
        The Infinite Event Loop<span>.</span>
      </h1>
      <p>
        21:00 · Nexa’s checkout is frozen. The database is healthy. Find out why a payment callback
        started 8,420 ms after creation.
      </p>
      <div className="fg-steps">
        {tabs.map((x, k) => (
          <button key={x} aria-current={i === k ? 'step' : undefined} onClick={() => go(k)}>
            {done[k] ? <Check /> : '0' + (k + 1)} {x}
          </button>
        ))}
      </div>
      <div className="ev-layout">
        <div>
          <Universe key={epoch} {...{ frames, index, seek }} ops={b.ops} />
          <section className="fg-panel fg-pad" key={String(!!lab) + i}>
            <div className="fg-kicker">MISSION 0{i + 1} / 05</div>
            <h2>{titles[i]}</h2>
            {i === 0 ? (
              <Predict {...{ b, change, apply, seek }} free={!!lab} />
            ) : i === 1 ? (
              <Promises {...{ b, change }} />
            ) : i === 2 ? (
              <Chamber {...{ b, change }} />
            ) : i === 3 ? (
              <Factory {...{ b, change }} />
            ) : (
              <Survival
                {...{ b, change, s }}
                complete={done.every(Boolean) && (!!lab || offline || saved === book)}
              />
            )}
            {i < 4 && done[i] && (
              <div className="fg-row">
                <button className="fg-main" onClick={() => go(i + 1)}>
                  Continue to {tabs[i + 1]}
                </button>
              </div>
            )}
          </section>
        </div>
        <div>
          <section className="fg-panel fg-pad ev-mentor">
            <div className="fg-head">
              <b>
                <Sparkles /> Maya
              </b>
              <select
                aria-label="Mentor role"
                value={role}
                onChange={(e) => mentor(+e.target.value)}
              >
                {['Detective', 'Teacher', 'Reviewer', 'Challenger', 'Interviewer'].map((x, j) => (
                  <option key={x} value={j}>
                    {x}
                  </option>
                ))}
              </select>
            </div>

            <p>
              {
                [
                  hints[i],
                  tips[i],
                  review,
                  'Create a puzzle where the first Promise prints after the second. Can a nested job explain it?',
                  questions[i][0],
                ][role]
              }
            </p>
            <small>Local guidance · {done.filter(Boolean).length} / 5 verified</small>
          </section>
          <section className="fg-panel fg-pad">
            <div className="fg-kicker">RUNTIME DETECTIVE</div>
            <p>Opening snapshot · simulated</p>
            <div className="ev-stats">
              {['100%', '12%', '38%'].map((x, k) => (
                <div key={k}>
                  <small>{['CPU', 'Database', 'Memory'][k]}</small>
                  <b>{x}</b>
                </div>
              ))}
            </div>
            <details open>
              <summary>Payment passport · JS-847291</summary>
              <pre>
                0 ms Created{'\n'}100 ms Eligible{'\n'}8,420 ms Started{'\n'}8,424 ms Finished
              </pre>
              <small>
                8,320 ms waiting · 4 ms executing. Inspect the runtime to separate slow code from
                delayed scheduling.
              </small>
            </details>
            <details>
              <summary>Worker monitor</summary>
              <p>
                Opening state · 0 workers. Recommendations run on the main thread.{' '}
                {b.proof
                  ? 'Latest benchmark · ' + b.proof.config.workers + ' worker(s).'
                  : 'Run Worker Factory for local results.'}
              </p>
            </details>
          </section>
          <section className="fg-panel fg-pad">
            <div className="fg-kicker">TIME MACHINE</div>
            <p>
              Save a puzzle, its current step and your traffic policy. Compare both designs with the
              same traffic.
            </p>
            <div className="fg-row">
              <button onClick={() => change({ fork: { p: b.p, ops: b.ops, index } })}>
                Save branch
              </button>
              {b.fork && (
                <button
                  onClick={() => {
                    const x = b.fork!
                    if (encode(x.ops) !== encode(b.ops)) apply(x.ops)
                    seek(x.index)
                    reset((n) => n + 1)
                    change({ p: x.p, ran: false })
                  }}
                >
                  Restore branch
                </button>
              )}
            </div>
            {ref && (
              <p>
                Saved vs current · {ref.p95} / {s.p95} ms p95 · {num(ref.completed)} /{' '}
                {num(s.completed)} completed.
              </p>
            )}
            <small>Free play keeps experiments separate from your campaign.</small>
          </section>
        </div>
      </div>
    </main>
  )
}
