import { useState, useRef, useEffect } from 'react'
import { screen } from '../../screen'
import { claim, recipe, verify } from './wallet'
import {
  cases,
  exposed,
  levels,
  anomalies,
  seat,
  seatStrategies,
  seatSteps,
  modes,
  matrix,
  tx,
  meta,
  strategies,
  victim,
  ring,
  resources,
  label,
  encode,
  decode,
  type Frame,
  type Puzzle,
} from './locks'
import { type Book } from './state'
const Editor = screen(() => import('../Editor'))
export type Props = { b: Book; change: (x: Partial<Book>) => void }
export function Wallet({ b, change }: Props) {
  const [atomic, set] = useState(b.proof?.atomic ?? false),
    [fail, crash] = useState(b.proof?.fail ?? true),
    [low, limit] = useState(b.proof?.low ?? false)
  const [busy, run] = useState(false),
    [msg, tell] = useState(''),
    [draft, edit] = useState<string | null>(null)
  const task = useRef<AbortController | null>(null)
  useEffect(() => () => task.current?.abort(), [])
  const sql = recipe(atomic, fail)
  function clear() {
    task.current?.abort()
    edit(null)
    tell('')
    change({ proof: null })
  }
  async function execute() {
    const normalize = (x: string) => x.replace(/\s+/g, ' ').trim().toUpperCase()
    const options = [
      [true, true],
      [true, false],
      [false, true],
      [false, false],
    ]
    const pattern = options.find(([a, f]) => normalize(recipe(a, f)) === normalize(draft ?? sql))
    if (!pattern) {
      tell(
        'Use the supported debit and credit statements. Wrap the failed debit in BEGIN and ROLLBACK.',
      )
      return
    }
    const [a, f] = pattern
    set(a)
    crash(f)
    edit(null)
    const x = new AbortController()
    task.current = x
    run(true)
    tell('')
    try {
      const proof = await verify(x.signal, a, f, low)
      if (!x.signal.aborted) change({ proof })
    } catch {
      tell(x.signal.aborted ? 'Cancelled' : 'Database unavailable. Retry this experiment.')
    } finally {
      run(false)
    }
  }
  const r = b.proof
  return (
    <>
      <p>
        Send ₹2,000 from a customer to a merchant. Start with a failure after the debit. Turn on a
        transaction and run again to verify a rollback and a safe retry.
      </p>
      <div className="fg-row">
        <button
          aria-pressed={atomic}
          onClick={() => {
            clear()
            set(!atomic)
          }}
        >
          Use transaction
        </button>
        <button
          aria-pressed={fail}
          onClick={() => {
            clear()
            crash(!fail)
          }}
        >
          Fail after debit
        </button>
        <button
          aria-pressed={low}
          onClick={() => {
            clear()
            limit(!low)
          }}
        >
          Low balance
        </button>
      </div>
      <div className="dl-stats">
        {['Customer', 'Merchant', 'Total'].map((x, i) => {
          const balances = r?.first ?? [low ? 1000 : 10000, 5000]
          return (
            <div key={x}>
              <small>
                {x} · {r ? 'first attempt' : 'start'}
              </small>
              <b>₹{(balances[i] ?? balances[0] + balances[1]).toLocaleString('en-IN')}</b>
            </div>
          )
        })}
      </div>
      <div className="fg-file">wallet.sql · first attempt · guided SQL</div>
      <Editor
        value={draft ?? sql}
        line={0}
        edit={(x) => {
          edit(x === sql ? null : x)
          if (x !== sql) {
            task.current?.abort()
            change({ proof: null })
          }
        }}
      />
      <div className="fg-row">
        {busy ? (
          <button onClick={() => task.current?.abort()}>Cancel</button>
        ) : (
          <button className="fg-main" onClick={execute}>
            Run DuckDB
          </button>
        )}
        <small role="status">{busy ? 'Executing locally…' : msg}</small>
      </div>
      {r && (
        <>
          <pre>{r.events.join('\n')}</pre>
          <p>
            DuckDB {r.engine} · Final balances ₹{r.final.join(' and ₹')} · {r.count} receipt(s)
          </p>
          <b className={r.ok ? 'fg-good' : ''}>
            {r.ok
              ? 'Rollback and retry verified'
              : r.first[0] + r.first[1] < (low ? 6000 : 15000)
                ? '₹2,000 missing after interruption'
                : 'Test a failed debit with sufficient funds and a transaction.'}
          </b>
        </>
      )}
      <details>
        <summary>What does ACID mean?</summary>
        <p>
          Atomicity keeps the transfer together. Consistency preserves rules like nonnegative
          balances. Isolation controls what other transactions observe. Durability keeps committed
          work after a failure in a persistent database. This temporary database tests rollback, not
          crash durability.
        </p>
      </details>
    </>
  )
}
export function Seats({ b, change }: Props) {
  const [held, a] = useState(0),
    [requested, z] = useState(1),
    [cursor, select] = useState(0)
  const order = b.seatOrder,
    result = seat(order, b.approach)
  function move(from: number, to: number) {
    if (!Number.isInteger(from) || to < 0 || to >= 8 || from < 0 || from >= 8) return
    const next = order.slice()
    next.splice(to, 0, next.splice(from, 1)[0])
    change({ seatOrder: next })
    select(to)
  }
  return (
    <>
      <p>
        Anaya and Rohan both want seat A17. Drag a turn or use the arrow buttons. Each person must
        read, check, write and commit in order. Blocked steps resume when the owner finishes.
      </p>
      <div className="dl-grid">
        {order.map((x, i) => (
          <button
            key={i}
            draggable
            onDragStart={(e) => e.dataTransfer.setData('text/plain', String(i))}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => move(Number(e.dataTransfer.getData('text/plain')), i)}
            aria-pressed={cursor === i}
            onClick={() => select(i)}
          >
            {i + 1} · {tx(x)} · {seatSteps[order.slice(0, i).filter((y) => x === y).length]}
          </button>
        ))}
      </div>
      <div className="fg-row">
        <button onClick={() => move(cursor, cursor - 1)}>Earlier</button>
        <button onClick={() => move(cursor, cursor + 1)}>Later</button>
        <button onClick={() => change({ seatOrder: [0, 1, 0, 1, 0, 1, 0, 1] })}>Interleave</button>
      </div>
      <label>
        Booking strategy
        <select value={b.approach} onChange={(e) => change({ approach: +e.target.value })}>
          {seatStrategies.map((s, i) => (
            <option key={s} value={i}>
              {s}
            </option>
          ))}
        </select>
      </label>
      <p>
        {
          [
            'Both readers may act on the same old value.',
            'Lock the seat before reading it.',
            'Reject a claim if the row version changed.',
            'Update the seat only if it is still available.',
            'Allow only one record per seat.',
            'This example gives up as soon as it encounters a busy seat.',
          ][b.approach]
        }
      </p>
      <b>{result.bookings.length} confirmation(s) · 1 seat</b>
      <pre>{result.events.join('\n')}</pre>
      {b.proof?.claims && (
        <details>
          <summary>Check the conditional update in DuckDB</summary>
          <pre>{claim}</pre>
          <p>
            During the wallet check we also ran two sequential attempts on seat A17. Rows changed ·{' '}
            {b.proof.claims.join(' then ')}. Confirm a seat only when one row changed. The
            overlapping turns above are simulated.
          </p>
        </details>
      )}
      <h2>Lock compatibility</h2>
      <p>
        Test two locks on one table. Intention locks announce plans to read or change individual
        rows. A table-wide exclusive lock needs sole access.
      </p>
      <div className="dl-grid">
        {[held, requested].map((v, i) => (
          <label key={i}>
            {i ? 'Requested' : 'Held'}
            <select value={v} onChange={(e) => (i ? z : a)(+e.target.value)}>
              {modes.map((s, i) => (
                <option key={s} value={i}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <p>{matrix[held][requested] ? 'Allowed · compatible modes' : 'Wait · incompatible modes'}</p>
    </>
  )
}
export function Detective({
  b,
  change,
  selected,
  frame,
  apply,
  allowLoad,
}: { selected: number; frame: Frame; apply: (p: Puzzle) => void; allowLoad: boolean } & Props) {
  const [msg, tell] = useState(''),
    [code, paste] = useState(''),
    [at, step] = useState(1)
  const ids = frame.cycles.flat(),
    p = b.puzzle,
    target = victim(ids, b.policy.strategy)
  const hide = b.blind && !b.diagnosed
  function diagnose(x: number) {
    const ok = x === (ids.length ? 2 : frame.edges.some((x) => x.length) ? 1 : 0)
    tell(ok ? 'Diagnosis confirmed' : 'Follow each arrow. Can any owner still finish?')
    if (ok && ids.length) change({ diagnosed: true })
  }
  return (
    <>
      <p>
        Find the dependency that freezes checkout. Inspect the lock registry, submit your diagnosis
        and release a victim’s locks. Leave retry on to finish the sale.
      </p>
      <div className="fg-row">
        <button
          aria-pressed={b.blind}
          onClick={() => change({ blind: !b.blind, diagnosed: false })}
        >
          Blind investigation
        </button>
      </div>
      <div className="fg-row">
        {['No blocking', 'Waiting chain', 'Circular dependency'].map((x, i) => (
          <button key={x} onClick={() => diagnose(i)}>
            {x}
          </button>
        ))}
      </div>
      <p role="status">{msg}</p>
      {!hide && (
        <>
          <details>
            <summary>Trace the graph algorithm</summary>
            <p>
              Depth-first search follows arrows. Tarjan’s algorithm groups transactions that can
              reach each other. Each group with multiple members contains a cycle.
            </p>
            <pre>{frame.trace.slice(0, at).join('\n')}</pre>
            <button onClick={() => step(at >= frame.trace.length ? 1 : at + 1)}>
              Next DFS step
            </button>
          </details>
          <label>
            Victim rule
            <select
              value={b.policy.strategy}
              onChange={(e) =>
                change({ policy: { ...b.policy, strategy: +e.target.value }, ran: false })
              }
            >
              {strategies.map((x, i) => (
                <option key={x} value={i}>
                  {x}
                </option>
              ))}
            </select>
          </label>
          {ids.map((i) => (
            <p key={i}>
              {tx(i)} · {meta[i].age * 100} ms old · {meta[i].rows} rows · priority{' '}
              {meta[i].priority} · {meta[i].work} work units · {meta[i].aborts} prior aborts
            </p>
          ))}
          <div className="fg-row">
            <button aria-pressed={b.retry} onClick={() => change({ retry: !b.retry })}>
              Retry whole transaction
            </button>
            <button
              disabled={!ids.includes(selected) || !b.diagnosed}
              onClick={() => change({ aborted: [...b.aborted, selected] })}
            >
              Abort {tx(selected)}
            </button>
            {ids.length > 0 && (
              <button
                className="fg-main"
                disabled={!b.diagnosed}
                onClick={() => change({ aborted: [...b.aborted, target] })}
              >
                Release recommended · {tx(target)}
              </button>
            )}
          </div>
        </>
      )}
      <h2>Build a puzzle</h2>
      <p>
        Choose two lock requests per transaction. S shares a read. X requires sole access. Add turns
        to run first, then the scheduler takes turns automatically.
      </p>
      <div className="fg-row">
        {[2, 3, 4, 5].map((n) => (
          <button key={n} onClick={() => apply({ ops: ring(n), order: [], ordered: false })}>
            {n} transactions
          </button>
        ))}
      </div>
      {p.ops.map((row, i) => (
        <div key={i} className="dl-grid">
          {row.map((op, j) => (
            <label key={j}>
              {tx(i)} · lock {j + 1}
              <select
                value={op}
                onChange={(e) =>
                  apply({
                    ...p,
                    ops: p.ops.map((r, k) =>
                      k === i ? r.map((x, l) => (l === j ? +e.target.value : x)) : r,
                    ),
                  })
                }
              >
                {[...resources, ...resources].map((_, v) => (
                  <option key={v} value={v}>
                    {label(v)}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      ))}
      <p>First turns · {p.order.map(tx).join(' → ') || 'Automatic'}</p>
      <div className="fg-row">
        {p.ops.map((_, i) => (
          <button
            key={i}
            disabled={p.order.length >= 30}
            onClick={() => apply({ ...p, order: [...p.order, i] })}
          >
            Step {tx(i)}
          </button>
        ))}
        <button onClick={() => apply({ ...p, order: [] })}>Clear turns</button>
        <button aria-pressed={p.ordered} onClick={() => apply({ ...p, ordered: !p.ordered })}>
          Order locks consistently
        </button>
      </div>
      <label>
        Puzzle code
        <input value={encode(p)} readOnly onFocus={(e) => e.target.select()} />
      </label>
      {allowLoad ? (
        <>
          <label>
            Load puzzle
            <input value={code} maxLength={80} onChange={(e) => paste(e.target.value)} />
          </label>
          <button
            onClick={() => {
              const v = decode(code)
              if (v) apply(v)
              tell(v ? 'Puzzle loaded' : 'Invalid puzzle')
            }}
          >
            Import puzzle
          </button>
        </>
      ) : (
        <small>Open Free play to import a DL1 puzzle.</small>
      )}
    </>
  )
}
export function Isolation({ b, change }: Props) {
  const [test, pick] = useState(0),
    [level, set] = useState(1),
    [time, move] = useState(2)
  const a = cases[test]
  return (
    <>
      <p>
        Isolation decides which changes are visible while someone else is working. Explore each
        anomaly and record a level that prevents it.
      </p>
      <div className="fg-row">
        {anomalies.map((s, i) => (
          <button key={s} aria-pressed={test === i} onClick={() => pick(i)}>
            {b.seen.includes(i) ? '✓ ' : ''}
            {s}
          </button>
        ))}
      </div>
      <p>
        {a[0]} → {a[1]}
      </p>
      {levels.map((s, i) => (
        <button className="dl-wide" key={s} aria-pressed={level === i} onClick={() => set(i)}>
          {s} · {a[exposed(test, i) ? 2 : 3]}
        </button>
      ))}
      <button
        className="fg-main"
        disabled={exposed(test, level)}
        onClick={() => change({ seen: [...new Set([...b.seen, test])] })}
      >
        Record protection
      </button>
      <h2>Version vault</h2>
      <p>
        Multi-version concurrency control keeps older copies for readers. A starts at v1. B commits
        v2 and stages v3. Inspect A’s view under the selected teaching model.
      </p>
      <div className="fg-row">
        {['v1 · ₹5,000', 'v2 · ₹7,000', 'v3 · ₹3,000 pending'].map((s, i) => (
          <button key={s} aria-pressed={time === i} onClick={() => move(i)}>
            {s}
          </button>
        ))}
      </div>
      <p>
        A sees{' '}
        {['₹5,000', '₹7,000', '₹3,000'][level >= 2 ? 0 : level === 1 ? Math.min(time, 1) : time]} ·{' '}
        {levels[level]}
      </p>
      <small>
        Illustrative visibility rules. Repeatable read permits phantoms in this exercise. Engines
        may provide stronger guarantees or restart a transaction.
      </small>
    </>
  )
}
