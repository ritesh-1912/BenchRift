import { useState, useEffect, useMemo, useRef } from 'react'
import { ArrowLeft, Check, Radio, Sparkles } from 'lucide-react'
import { replay, type Puzzle } from './locks'
import { simulate, original } from './sale'
import { openDB, fresh, restore, badges, questions, type Book } from './state'
import { Universe } from './Universe'
import { Wallet, Seats, Detective, Isolation } from './Labs'
import { Survival } from './Survival'
import '../forge.css'
import './deadlock.css'
const tabs = ['Wallet', 'One seat', 'Detective', 'Isolation', 'Live sale']
const titles = [
  'The disappearing money',
  'One seat, two customers',
  'Deadlock detective',
  'The isolation paradox',
  'Midnight survival',
]
const hints = [
  'A debit and credit belong together. Run once without protection, then enable a transaction with failure after debit.',
  'Two readers can both see the last seat. Try a conditional update so only one person can claim it.',
  'Start at TX A and follow each arrow. If you return to A, everyone in that loop needs help.',
  'Compare the four outcomes. Serializable must match some one-at-a-time execution.',
  'Shorten the time locks are held. Protect each seat and reuse a receipt on payment retries.',
]
const tips = [
  'Rollback discards the unfinished transfer. A saved receipt identifies an already completed payment.',
  'Optimistic checks detect a changed value. Pessimistic locks make other writers wait.',
  'Try consistent ordering in Free play. When everyone takes locks in the same order the loop disappears.',
  'A snapshot is a view of earlier committed versions. Different systems may block writers or restart conflicting work.',
  'Backoff spaces retries out. Jitter varies the delay so clients do not all return together.',
]
export default function Deadlock() {
  const [book, store] = useState(fresh),
    [lab, sandbox] = useState<Book | null>(null),
    [ready, load] = useState(false),
    [offline, fail] = useState(false),
    [saved, commit] = useState<Book | null>(null)
  const db = useRef<IDBDatabase | null>(null)
  const [cursor, seek] = useState(999),
    [selected, pick] = useState(0),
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
  const frames = useMemo(() => replay(b.puzzle, b.aborted, b.retry), [b.puzzle, b.aborted, b.retry])
  const index = Math.min(cursor, frames.length - 1),
    frame = frames[index]
  const s = useMemo(() => simulate(b.policy, b.mode), [b.policy, b.mode])
  const done = useMemo(() => badges(b, s), [b, s])
  const savedSale = useMemo(
    () => (b.fork ? simulate(b.fork.policy, b.mode) : null),
    [b.fork, b.mode],
  )
  function change(x: Partial<Book>) {
    if ('aborted' in x || 'retry' in x) {
      seek(999)
      reset((n) => n + 1)
    }
    if (lab) sandbox((v) => v && { ...v, ...x })
    else store((v) => ({ ...v, ...x }))
  }
  function apply(puzzle: Puzzle) {
    pick(0)
    change({ puzzle, aborted: [], diagnosed: false })
  }
  function go(step: number) {
    mentor(0)
    change({ step })
  }
  const review = done[i]
    ? 'Verified. Move on or save a branch to compare.'
    : i === 2 && frame.cycles.length
      ? 'Release one victim and retry after the other owners finish.'
      : i === 4 && s.duplicates
        ? 'A lost confirmation can lead to a second charge. Use a receipt.'
        : hints[i]
  if (!ready) return <main className="forge">Opening incident…</main>
  return (
    <main className={'forge dl' + (focus ? ' fg-focus' : '')}>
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
              sandbox(lab ? null : { ...book, step: 2 })
              seek(999)
              pick(0)
              mentor(0)
              reset((n) => n + 1)
            }}
          >
            {lab ? 'Return to campaign' : 'Free play'}
          </button>
        </div>
      </div>
      <div className="fg-kicker">
        <Radio /> NEXA / INCIDENT 06 · #4827
      </div>
      <h1>
        The Deadlock at Midnight<span>.</span>
      </h1>
      <p>
        00:00 · Checkout has frozen. Follow the arrows to see who holds each lock, then recover the
        sale without charging anyone twice.
      </p>
      <div className="fg-steps">
        {tabs.map((x, k) => (
          <button key={x} aria-current={i === k ? 'step' : undefined} onClick={() => go(k)}>
            {done[k] ? <Check /> : '0' + (k + 1)} {x}
          </button>
        ))}
      </div>
      <div className="dl-layout">
        <div>
          <Universe
            key={epoch}
            {...{ frames, index, seek, selected, pick }}
            blind={b.blind && !b.diagnosed}
          />
          <section className="fg-panel fg-pad" key={String(!!lab) + i}>
            <div className="fg-kicker">MISSION 0{i + 1} / 05</div>
            <h2>{titles[i]}</h2>
            {i === 0 ? (
              <Wallet {...{ b, change }} />
            ) : i === 1 ? (
              <Seats {...{ b, change }} />
            ) : i === 2 ? (
              <Detective {...{ b, change, selected, frame, apply }} allowLoad={!!lab} />
            ) : i === 3 ? (
              <Isolation {...{ b, change }} />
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
          <section className="fg-panel fg-pad dl-mentor">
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
              {b.blind && !b.diagnosed && i === 2
                ? 'Inspect the registry. Which owners can make progress?'
                : [
                    hints[i],
                    tips[i],
                    review,
                    'Create a five-way cycle in Free play. Can you prevent it by reversing just one lock pair?',
                    questions[i][0],
                  ][role]}
            </p>
            <small>Local guidance · {done.filter(Boolean).length} / 5 verified</small>
          </section>
          <section className="fg-panel fg-pad">
            <div className="fg-kicker">INCIDENT EVIDENCE</div>
            <p>Opening snapshot · simulated</p>
            <div className="dl-stats">
              {['24%', '500', '487'].map((x, k) => (
                <div key={x}>
                  <small>{['CPU', 'Pool used', 'Blocked'][k]}</small>
                  <b>{x}</b>
                </div>
              ))}
            </div>
            <p>
              Lock Universe isolates one dependency group. The wallet, seat and isolation labs
              explain its moving parts.
            </p>
            <details>
              <summary>Incident log</summary>
              <pre>
                00:00:01 Sale opens{'\n'}00:00:03 Waits increase{'\n'}00:00:05 Timeouts{'\n'}
                00:00:08 Rollbacks{'\n'}00:00:12 Payments delayed
              </pre>
            </details>
          </section>
          <section className="fg-panel fg-pad">
            <div className="fg-kicker">TIME MACHINE</div>
            <p>
              Save this lock schedule, replay position and sale policy. Compare your next design
              against it.
            </p>
            <div className="fg-row">
              <button
                onClick={() =>
                  change({
                    fork: {
                      puzzle: b.puzzle,
                      policy: b.policy,
                      index,
                      aborted: b.aborted,
                      retry: b.retry,
                      diagnosed: b.diagnosed,
                    },
                  })
                }
              >
                Save branch
              </button>
              {b.fork && (
                <button
                  onClick={() => {
                    const x = b.fork!
                    pick(0)
                    change({
                      puzzle: x.puzzle,
                      policy: x.policy,
                      aborted: x.aborted,
                      retry: x.retry,
                      diagnosed: x.diagnosed,
                      ran: false,
                    })
                    seek(x.index)
                  }}
                >
                  Restore branch
                </button>
              )}
            </div>
            {b.fork && (
              <p>
                Cycle groups before recovery · {replay(b.fork.puzzle).at(-1)!.cycles.length} saved /{' '}
                {replay(b.puzzle).at(-1)!.cycles.length} current
                <br />
                Sale wait p95 · {savedSale?.p95} ms / {s.p95} ms
              </p>
            )}
            <button
              onClick={() => {
                pick(0)
                change({
                  puzzle: fresh().puzzle,
                  aborted: [],
                  diagnosed: false,
                  policy: original,
                  ran: false,
                })
              }}
            >
              Original incident
            </button>
          </section>
        </div>
      </div>
    </main>
  )
}
