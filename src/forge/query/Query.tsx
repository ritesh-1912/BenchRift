import { useState, useEffect, useRef, useMemo } from 'react'
import { ArrowLeft, Radio, Sparkles, Check } from 'lucide-react'
import { screen } from '../../screen'
import {
  changes,
  decode,
  guidance,
  labs,
  match,
  num,
  simulate,
  sizes,
  sql,
  titles,
  type Config,
} from './model'
import { code, current, key, read, records, verified, type Book } from './state'
import { Evidence, MapView, ms } from './Evidence'
import { Finale } from './Finale'
import '../forge.css'
import './query.css'
const Editor = screen(() => import('../Editor'))
const tabs = ['Investigation', 'Indexes', 'Plans', 'Pagination', 'Live sale']
const hints = [
  'A left join keeps an order even if its customer record is missing. A batch loads all the names at once.',
  'An index is a directory. Every new order must also update that directory. Small tables may still scan faster.',
  'GROUP BY combines each customer’s orders. LIMIT 10 can let DuckDB keep only the best ten as it works.',
  'Offset counts positions. After an insert those positions move. Pair the timestamp with an ID to mark the last item seen.',
  'At 60 seconds the demand doubles. A small delay per call adds up when a single page makes 1,001 calls.',
]
export default function Query() {
  const [book, store] = useState(read),
    [lab, sandbox] = useState<Book | null>(null),
    [offline, fail] = useState(false)
  const [t, seek] = useState(60),
    [playing, play] = useState(false),
    [busy, status] = useState(''),
    [msg, tell] = useState(''),
    [draft, edit] = useState<string | null>(null),
    [clause, inspect] = useState('FROM'),
    [focus, expand] = useState(false),
    [width, resize] = useState(31),
    [hint, reveal] = useState(false),
    [input, paste] = useState('')
  const database = useRef<ReturnType<typeof import('./engine').createLab> | null>(null)
  const task = useRef<AbortController | null>(null)
  const b = lab ?? book,
    i = b.step,
    c = current(b, Math.min(i, 3)),
    text = draft ?? sql(c),
    result = records(b)[i],
    done = verified(b)
  const a = useMemo(
    () => simulate(b.p, b.size, b.mode === 5 && !b.ran ? 0 : b.mode),
    [b.p, b.size, b.mode, b.ran],
  )
  const previous = b.runs.find(
    (x) =>
      x !== result &&
      x.c.lab === i &&
      x.c.size === b.size &&
      (i !== 3 || (x.c.depth === b.depth && x.c.mutation === b.mutation)),
  )
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(book))
    } catch {
      fail(true)
    }
  }, [book])
  useEffect(
    () => () => {
      task.current?.abort()
      database.current?.close()
    },
    [],
  )
  useEffect(() => {
    if (!playing) return
    if (t === 120) {
      play(false)
      return
    }
    const id = setTimeout(() => seek(t + 1), 100)
    return () => clearTimeout(id)
  }, [playing, t])
  function patch(x: Partial<Book>) {
    if (lab) sandbox((v) => v && { ...v, ...x })
    else store((v) => ({ ...v, ...x }))
  }
  function change(x: Partial<Book>) {
    task.current?.abort()
    play(false)
    edit(null)
    tell('')
    reveal(false)
    inspect('FROM')
    patch({ ...x, ran: false })
  }
  function go(step: number) {
    change({ step, ran: b.ran })
  }
  function select(choice: number) {
    change({ p: b.p.map((n, j) => (j === i ? choice : n)) })
  }
  function restore(s: string) {
    const data = decode(s)
    if (data) {
      change(data)
      tell('Design restored. Measurements stay on this device.')
    } else tell('Invalid scenario code.')
  }
  async function run() {
    const choice = match(c, text)
    if (choice < 0) {
      tell('Use a supported pattern above. The editor accepts equivalent spacing and keyword case.')
      return
    }
    const controller = new AbortController()
    task.current = controller
    tell('')
    status('Starting local DuckDB…')
    try {
      const { createLab } = await import('./engine')
      controller.signal.throwIfAborted()
      if (!database.current || database.current.closed) database.current = createLab()
      const { measure } = database.current
      const proof = await measure({ ...c, choice }, controller.signal, (s) => {
        if (!controller.signal.aborted) status(s)
      })
      if (controller.signal.aborted) return
      edit(null)
      const p = b.p.map((n, k) => (k === i ? choice : n))
      const next = { ...b, p, runs: [proof, ...b.runs] }
      const keep = records(next)
      patch({ p, runs: next.runs.filter((x, j) => j < 16 || keep.includes(x)), ran: false })
    } catch (e) {
      if (!controller.signal.aborted)
        tell(e instanceof Error ? e.message : 'Try a smaller dataset.')
    } finally {
      if (task.current === controller) {
        task.current = null
        status('')
      }
    }
  }
  function revisit(v: Config, j: number) {
    const runs = [b.runs[j], ...b.runs.filter((_, k) => k !== j)]
    change({
      runs,
      step: v.lab,
      size: v.size,
      depth: v.depth,
      mutation: v.mutation,
      p: b.p.map((x, j) => (v.lab === j ? v.choice : x)),
    })
  }
  const fork = decode(b.fork)
  return (
    <main className={'forge qu' + (focus ? ' fg-focus' : '')}>
      <div className="fg-top">
        <a className="fg-link" href="#forge">
          <ArrowLeft /> Forge
        </a>
        <div className="fg-row">
          <small>{lab ? 'Temporary copy' : offline ? 'Session only' : 'Local campaign'}</small>
          <button onClick={() => expand(!focus)}>{focus ? 'Exit focus' : 'Focus'}</button>
          <button
            onClick={() => {
              task.current?.abort()
              play(false)
              edit(null)
              tell('')
              paste('')
              sandbox(lab ? null : book)
            }}
          >
            {lab ? 'Return to campaign' : 'Free play'}
          </button>
        </div>
      </div>
      <div className="fg-kicker">
        <Radio /> NEXA / INCIDENT 05 · #4826
      </div>
      <h1>
        The Query That Killed Production<span>.</span>
      </h1>
      <p>
        09:42 · Order history just shipped. The connection pool is full. Find the expensive call and
        keep every customer’s order.
      </p>
      <div className="fg-steps">
        {tabs.map((x, j) => (
          <button key={x} aria-current={i === j ? 'step' : undefined} onClick={() => go(j)}>
            {(j === 4 ? b.ran && a.safe && done.every(Boolean) : done[j]) ? (
              <Check />
            ) : (
              '0' + (j + 1)
            )}{' '}
            {x}
          </button>
        ))}
      </div>
      <div
        className="qu-layout"
        style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(310px,' + width + '%)' }}
      >
        <div>
          <MapView
            {...{ a, t, busy: !!busy || playing }}
            seek={(n) => {
              play(false)
              seek(n)
            }}
          />
          <div className="fg-row">
            <button
              onClick={() => {
                if (t === 120) seek(0)
                play(!playing)
              }}
            >
              {playing ? 'Pause' : 'Play 10×'}
            </button>
            <button
              onClick={() => {
                play(false)
                seek(0)
              }}
            >
              Rewind
            </button>
            <small>
              {a.frames[t].connections} / 500 connections · {num(a.frames[t].backlog)} work units
              waiting
            </small>
          </div>
          {i === 4 ? (
            <Finale {...{ b, a, patch, seek, t }} />
          ) : (
            <section className="fg-panel">
              <div className="fg-pad">
                <div className="fg-kicker">MISSION 0{i + 1} / 05</div>
                <h2>{titles[i]}</h2>
                <p>{guidance[i]}</p>
                {i === 3 && (
                  <>
                    <label>
                      Page depth · {b.depth}%
                      <input
                        type="range"
                        min={1}
                        max={95}
                        value={b.depth}
                        onChange={(e) => change({ depth: +e.target.value })}
                      />
                    </label>
                    <div className="fg-row">
                      {changes.map((s, k) => (
                        <button
                          key={s}
                          aria-pressed={b.mutation === k}
                          onClick={() => change({ mutation: k })}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                <div className="fg-row">
                  {labs[i].map((x, j) => (
                    <button aria-pressed={match(c, text) === j} onClick={() => select(j)} key={x}>
                      {x}
                    </button>
                  ))}
                </div>
              </div>
              <div className="fg-file">
                orders.sql · guided patterns <small>{num(b.size)} orders</small>
              </div>
              <Editor
                value={text}
                edit={(s) => {
                  if (busy && s !== text) task.current?.abort()
                  edit(s === sql(c) ? null : s)
                }}
                line={0}
                inspect={inspect}
              />
              <div className="fg-head qu-bar">
                <small role="status">
                  {busy || 'Edit a supported pattern or choose one above.'}
                </small>
                {busy ? (
                  <button
                    onClick={() => {
                      task.current?.abort()
                      tell('Run cancelled.')
                    }}
                  >
                    Cancel
                  </button>
                ) : (
                  <button className="fg-main" onClick={run}>
                    Run SQL
                  </button>
                )}
              </div>
              {msg && (
                <p className="fg-pad" role="status">
                  {msg}
                </p>
              )}
              {result && !draft && !busy && (
                <Evidence key={i + '-' + result.ms} r={result} before={previous} clause={clause} />
              )}
              {done[i] && !draft && !busy && (
                <div className="fg-pad">
                  <button className="fg-main" onClick={() => go(i + 1)}>
                    Continue to {tabs[i + 1]}
                  </button>
                </div>
              )}
            </section>
          )}
        </div>
        <div>
          <section className="fg-panel fg-pad qu-maya">
            <div className="fg-head">
              <b>
                <Sparkles /> Maya
              </b>
              <small>Local mentor</small>
            </div>
            <p>
              {hint
                ? hints[i]
                : result?.mismatch
                  ? 'The results disagree. Compare the reference before trusting a faster time.'
                  : done[i]
                    ? 'Your repair passed. Compare the previous run or move on.'
                    : guidance[i]}
            </p>
            <button onClick={() => reveal(!hint)}>
              {hint ? 'Back to task' : 'Explain simply'}
            </button>
          </section>
          <section className="fg-panel fg-pad">
            <div className="fg-kicker">DATA SCALE</div>
            <label>
              Orders · {num(b.size)}
              <input
                type="range"
                min={0}
                max={4}
                value={sizes.indexOf(b.size)}
                onChange={(e) => change({ size: sizes[+e.target.value] })}
              />
            </label>
            <small>{num((b.size * 43) / 10)} rows across five tables · generated on Run SQL</small>
            <details>
              <summary>Schema & controls</summary>
              <p>
                Orders · id, stamp, customer_id, status, amount
                <br />
                Customers · id, name
                <br />
                Payments · order_id, amount
                <br />
                Order items · order_id, product_id
                <br />
                Products · id
              </p>
              <label>
                Panel width
                <input
                  type="range"
                  min={26}
                  max={45}
                  value={width}
                  onChange={(e) => resize(+e.target.value)}
                />
              </label>
              <small>
                Use a smaller dataset on low-memory devices. Changing scale requires new checks.
              </small>
            </details>
          </section>
          <section className="fg-panel fg-pad">
            <div className="fg-kicker">TIME MACHINE</div>
            <p>Save a design, change one decision and compare the sale.</p>
            <div className="fg-row">
              <button onClick={() => patch({ fork: code(b) })}>Save branch</button>
              {fork && <button onClick={() => restore(b.fork)}>Restore branch</button>}
            </div>
            {fork && (
              <p>
                Saved vs current · {simulate(fork.p, fork.size, b.mode).p95} vs {a.p95} ms modeled
                p95
              </p>
            )}
            <label>
              Scenario code
              <input readOnly value={code(b)} onFocus={(e) => e.target.select()} />
            </label>
            {lab && (
              <>
                <label>
                  Load settings
                  <input maxLength={70} value={input} onChange={(e) => paste(e.target.value)} />
                </label>
                <button onClick={() => restore(input)}>Load scenario</button>
              </>
            )}
            {i === 4 && msg && <p role="status">{msg}</p>}
            <details open={b.runs.length > 0}>
              <summary>Local runs · {b.runs.length}</summary>
              {b.runs.map((x, j) => (
                <button className="qu-run" key={j} onClick={() => revisit(x.c, j)}>
                  {labs[x.c.lab][x.c.choice]} · {num(x.c.size)} · {ms(x.ms)}
                </button>
              ))}
            </details>
          </section>
        </div>
      </div>
    </main>
  )
}
