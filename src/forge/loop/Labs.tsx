import { useEffect, useRef, useState } from 'react'
import {
  names,
  letter,
  presets,
  parse,
  source,
  trace,
  nativeOrder,
  encode,
  decode,
  strategies,
  services,
  schedule,
  repairs,
  starvation,
  type Flow,
} from './runtime'
import type { Props } from './state'
import { createPool, settings, type Settings } from './bench'
import { workloads } from './work'
import { num } from './sale'
export function Predict({
  b,
  change,
  apply,
  seek,
  free,
}: { apply: (ops: number[]) => void; seek: (n: number) => void; free: boolean } & Props) {
  const [draft, edit] = useState<string | null>(null),
    [msg, tell] = useState(''),
    [busy, run] = useState(false),
    [code, paste] = useState(''),
    [slot, select] = useState(0)
  const { ops, prediction, observed } = b
  const generation = useRef(0)
  useEffect(
    () => () => {
      generation.current++
    },
    [ops],
  )
  function load(x: number[]) {
    apply(x)
    tell('')
    edit(null)
    select(0)
  }
  function move(from: number, to: number) {
    if (!Number.isInteger(from) || from < 0 || from >= ops.length || to < 0 || to >= ops.length)
      return
    const next = ops.slice()
    next.splice(to, 0, next.splice(from, 1)[0])
    load(next)
    select(to)
  }
  async function check() {
    run(true)
    const token = generation.current
    const results = await Promise.all([...presets, ops].map(nativeOrder))
    if (token !== generation.current) return
    const verified = presets.filter(
      (x, j) => trace(x).at(-1)!.output.join('') === results[j].output.join(''),
    ).length
    change({ observed: { ...results.at(-1)!, verified } })
    run(false)
    seek(999)
  }
  const wrong = observed?.output.findIndex((x, i) => x !== prediction[i])
  return (
    <>
      <p>
        Predict which letters will print. Include a timer and a microtask. Then check your order
        against the browser and all eight reference programs.
      </p>
      <fieldset disabled={busy}>
        <label>
          Exercise
          <select
            value={presets.findIndex((x) => encode(x) === encode(ops))}
            onChange={(e) => load(presets[+e.target.value])}
          >
            <option value="-1" disabled>
              Custom puzzle
            </option>
            {[
              'Synchronous',
              'Function calls',
              'Two timers',
              'Promise vs timer',
              'Nested reaction',
              'Await',
              'Mixed callbacks',
              'Final challenge',
            ].map((x, i) => (
              <option value={i} key={x}>
                {i + 1} · {x}
              </option>
            ))}
          </select>
        </label>
        <div className="fg-file">checkout.js · guided JavaScript</div>
        <textarea
          className="ev-code"
          aria-label="JavaScript patterns"
          rows={Math.max(5, ops.length + 1)}
          value={draft ?? source(ops)}
          maxLength={1200}
          onChange={(e) => edit(e.target.value)}
        />
        {draft !== null && (
          <div className="fg-row">
            <button
              onClick={() => {
                const v = parse(draft)
                if (v) load(v)
                else tell('Use a supported pattern per line with letters A through H in sequence.')
              }}
            >
              Apply code
            </button>
            <button
              onClick={() => {
                edit(null)
                tell('')
              }}
            >
              Discard edits
            </button>
          </div>
        )}
        <div className="fg-row">
          {ops.map((_, i) => (
            <button
              key={i}
              disabled={prediction.includes(letter(i))}
              onClick={() => change({ prediction: [...prediction, letter(i)], observed: null })}
            >
              {letter(i)}
            </button>
          ))}
          <button onClick={() => change({ prediction: [], observed: null })}>
            Clear prediction
          </button>
        </div>
        <p>Your order · {prediction.join(' → ') || 'Choose letters above'}</p>
        <button
          className="fg-main"
          disabled={draft !== null || prediction.length !== ops.length}
          onClick={check}
        >
          {busy ? 'Checking…' : 'Check prediction'}
        </button>
        {observed && (
          <>
            <p role="status">
              Browser · {observed.output.join(' → ')} · {observed.verified}/8 reference checks
              passed
            </p>
            <p>
              {wrong === -1
                ? ops.includes(1) && ops.some((k) => [2, 3, 4, 5, 7].includes(k))
                  ? 'Correct. Microtasks ran before the next timer.'
                  : 'Correct order. Include both a plain timer and a microtask to finish.'
                : 'First difference at position ' +
                  (wrong! + 1) +
                  '. ' +
                  observed.output[wrong!] +
                  ' ran here. Follow that letter in the execution passport.'}
            </p>
            <small>Observed times · {observed.times.map((n) => n.toFixed(2)).join(' / ')} ms</small>
          </>
        )}
        <details>
          <summary>Build an execution puzzle</summary>
          <p>
            Drag a line to reorder it or use the move controls. The label follows its position. Only
            these patterns can run.
          </p>
          {ops.map((k, i) => (
            <label
              key={i}
              draggable
              onDragStart={(e) => e.dataTransfer.setData('text/plain', String(i))}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => move(Number(e.dataTransfer.getData('text/plain')), i)}
            >
              Line {letter(i)}
              <select
                value={k}
                onChange={(e) => load(ops.map((x, j) => (i === j ? +e.target.value : x)))}
              >
                {names.map((x, j) => (
                  <option key={x} value={j}>
                    {x}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <div className="fg-row">
            <select aria-label="Move line" value={slot} onChange={(e) => select(+e.target.value)}>
              {ops.map((_, i) => (
                <option key={i} value={i}>
                  {letter(i)}
                </option>
              ))}
            </select>
            <button onClick={() => move(slot, slot - 1)}>Earlier</button>
            <button onClick={() => move(slot, slot + 1)}>Later</button>
            <button disabled={ops.length >= 8} onClick={() => load([...ops, 0])}>
              Add line
            </button>
            <button
              disabled={ops.length <= 2}
              onClick={() => load(ops.filter((_, i) => i !== slot))}
            >
              Remove line
            </button>
          </div>
          <label>
            Puzzle code
            <input readOnly value={encode(ops)} onFocus={(e) => e.target.select()} />
          </label>
          {free ? (
            <>
              <label>
                Load puzzle
                <input maxLength={20} value={code} onChange={(e) => paste(e.target.value)} />
              </label>
              <button
                onClick={() => {
                  const x = decode(code)
                  if (x) load(x)
                  tell(x ? 'Puzzle loaded' : 'Invalid puzzle')
                }}
              >
                Import puzzle
              </button>
            </>
          ) : (
            <small>Use Free play to import an EL1 puzzle.</small>
          )}
        </details>
        <p role="status">{msg}</p>
      </fieldset>
    </>
  )
}
export function Promises({ b, change }: Props) {
  const f = b.flow,
    s = schedule(f)
  const [cursor, move] = useState(9999),
    [inspect, pick] = useState(3)
  function update(v: Partial<Flow>) {
    change({ flow: { ...f, ...v } })
    move(9999)
  }
  const time = Math.min(cursor, s.all),
    job = s.jobs[inspect]
  function status(i: number) {
    const j = s.jobs[i]
    if (f.cancel && j.end > s.time && time >= s.time) return 'Cancelled'
    if (f.strategy === 0 && j.start >= s.time && j.end > s.time) return 'Skipped'
    return time < j.start
      ? 'Waiting'
      : time < j.end
        ? 'Pending'
        : j.failed
          ? 'Rejected'
          : 'Fulfilled'
  }
  return (
    <>
      <p>
        Let the optional discount fail. Keep the other three results and finish within 1,000 ms
        using allSettled or bounded concurrency.
      </p>
      <div className="ev-grid">
        <label>
          Promise strategy
          <select value={f.strategy} onChange={(e) => update({ strategy: +e.target.value })}>
            {strategies.map((x, i) => (
              <option key={x} value={i}>
                {x}
              </option>
            ))}
          </select>
        </label>
        <label>
          Fail service
          <select value={f.fail} onChange={(e) => update({ fail: +e.target.value })}>
            <option value="-1">None</option>
            {services.map((x, i) => (
              <option key={x} value={i}>
                {x}
              </option>
            ))}
          </select>
        </label>
      </div>
      <h2>Promise Constellation</h2>
      <p>
        Checkout →{' '}
        {f.depends ? 'Customer + (Products → Discount) + Delivery' : 'Four independent operations'}
      </p>
      {s.jobs.map((j, i) => (
        <button key={i} className="ev-wide" aria-pressed={inspect === i} onClick={() => pick(i)}>
          {services[i]} · {j.start}–{j.end} ms · {status(i)}
          <span className="ev-bar">
            <i
              style={{
                marginLeft: (j.start / s.all) * 100 + '%',
                width: ((j.end - j.start) / s.all) * 100 + '%',
                background: j.failed ? 'var(--scan)' : 'var(--cache)',
              }}
            />
          </span>
        </button>
      ))}
      <label>
        Inspect time · {time} ms
        <input
          type="range"
          min="0"
          max={s.all}
          value={time}
          onChange={(e) => move(+e.target.value)}
        />
      </label>
      <p>
        {services[inspect]} · {status(inspect)} · {job.end - job.start} ms scheduled
      </p>
      <b>
        Aggregate · {s.time} ms · {s.complete ? 'Checkout ready' : 'Incomplete checkout'}
      </b>
      <p>
        {
          [
            'Each request starts after the previous success.',
            'The first rejection ends the aggregate.',
            'Inspect every outcome and keep required results.',
            'The first result wins, even if it rejects.',
            'One fulfilled result is insufficient for checkout.',
            'A fixed number of slots limits simultaneous jobs.',
          ][f.strategy]
        }{' '}
        {s.remaining > 0 &&
          s.remaining +
            ' other operation(s) ' +
            (f.cancel ? 'signalled to stop.' : 'can continue.')}
      </p>
      <div className="fg-row">
        <button aria-pressed={f.depends} onClick={() => update({ depends: !f.depends })}>
          Discount needs products
        </button>
        <button aria-pressed={f.cancel} onClick={() => update({ cancel: !f.cancel })}>
          Signal cancellation
        </button>
      </div>
      <details>
        <summary>Delays, timeout and concurrency</summary>
        {services.map((x, i) => (
          <label key={x}>
            {x} · {f.delay[i]} ms
            <input
              type="range"
              min={100}
              max={1200}
              step={100}
              value={f.delay[i]}
              onChange={(e) =>
                update({ delay: f.delay.map((d, k) => (i === k ? +e.target.value : d)) })
              }
            />
          </label>
        ))}
        <label>
          Per-operation timeout · {f.timeout} ms
          <input
            type="range"
            min={100}
            max={1200}
            step={100}
            value={f.timeout}
            onChange={(e) => update({ timeout: +e.target.value })}
          />
        </label>
        <label>
          Bounded slots · {f.limit}
          <input
            type="range"
            min={1}
            max={4}
            value={f.limit}
            onChange={(e) => update({ limit: +e.target.value })}
          />
        </label>
      </details>
      <small>
        Local timing model. A timeout rejects the wrapper. Stopping underlying work requires support
        from the service.
      </small>
    </>
  )
}
export function Chamber({ b, change }: Props) {
  const s = starvation(b.repair, b.slice)
  const [cart, add] = useState(0),
    [query, search] = useState(''),
    [active, start] = useState(false)
  const blocked = active && s.blocked
  return (
    <>
      <p>
        The database is idle. One microtask keeps adding another. Identify the problem and reduce
        the longest uninterrupted work interval to 16 ms or less.
      </p>
      <pre>
        {
          'function again() {\n  Promise.resolve().then(again)\n}\nagain()\nsetTimeout(confirmPayment, 100)'
        }
      </pre>
      <div className="ev-grid">
        <label>
          Root cause
          <select value={b.diagnosis} onChange={(e) => change({ diagnosis: +e.target.value })}>
            <option value="-1">Choose diagnosis</option>
            <option value="0">Slow database</option>
            <option value="1">Microtask starvation</option>
            <option value="2">Network outage</option>
          </select>
        </label>
        <label>
          Repair
          <select
            value={b.repair}
            onChange={(e) => {
              start(false)
              change({ repair: +e.target.value })
            }}
          >
            {repairs.map((x, i) => (
              <option key={x} value={i}>
                {x}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Adaptive budget · {b.slice} ms
        <input
          type="range"
          min={1}
          max={32}
          value={b.slice}
          onChange={(e) => change({ slice: +e.target.value })}
        />
      </label>
      <div className="ev-stats">
        {[s.depth, s.started === null ? 'Waiting' : s.started + ' ms', s.missed].map((x, i) => (
          <div key={i}>
            <small>{['Queue depth', 'Payment starts', 'Missed frames¹'][i]}</small>
            <b>{x}</b>
          </div>
        ))}
      </div>
      <p>
        {s.blocked
          ? '250,000 steps in 10 simulated seconds. The timer never gets a turn.'
          : s.delay +
            ' ms scheduling delay after eligibility. The repair gives other tasks a turn.'}
      </p>
      <small>
        ¹ Estimated during one uninterrupted interval at 60 Hz. Recursive code is displayed only.
      </small>
      <section className="ev-store">
        <div className="fg-head">
          <b>Nexa store</b>
          <span>Cart · {cart}</span>
        </div>
        <label>
          Search the store
          <input value={query} onChange={(e) => search(e.target.value)} />
        </label>
        {['Headphones', 'Keyboard']
          .filter((x) => x.toLowerCase().includes(query.toLowerCase()))
          .map((x) => (
            <button
              className="ev-wide"
              key={x}
              disabled={blocked}
              onClick={() => add((n) => n + 1)}
            >
              {x} · Add to cart +
            </button>
          ))}
        <div className="fg-row">
          <button onClick={() => start(!active)}>
            {active ? 'Stop demo' : 'Generate recommendations'}
          </button>
        </div>
        <small>
          {blocked
            ? 'Simulated freeze · cart cannot process clicks'
            : active
              ? 'Cart responsive · modeled input wait up to ' + s.input + ' ms'
              : 'Try adding a product while recommendations run.'}
        </small>
      </section>
    </>
  )
}
export function Factory({ b, change }: Props) {
  const [config, set] = useState<Settings>(b.proof?.config ?? settings),
    [busy, run] = useState(false),
    [msg, tell] = useState('')
  const pool = useRef(createPool()),
    task = useRef<AbortController | null>(null)
  useEffect(
    () => () => {
      task.current?.abort()
      pool.current.close()
    },
    [],
  )
  function update(x: Partial<Settings>) {
    set({ ...config, ...x })
    change({ proof: null })
    tell('')
  }
  async function execute() {
    const c = new AbortController()
    task.current = c
    run(true)
    tell('Measuring small samples…')
    try {
      const proof = await pool.current.measure(config, c.signal, tell)
      if (!c.signal.aborted) change({ proof })
      tell(proof.ok ? 'Checksums verified' : 'Results differ')
    } catch {
      tell(c.signal.aborted ? 'Cancelled' : 'Worker unavailable. Try fewer workers.')
    } finally {
      run(false)
    }
  }
  const proof = b.proof
  return (
    <>
      <p>
        Compare sync, async and yielding samples. Then run the same full dataset with workers and
        verify that every strategy returns the same checksum within its group.
      </p>
      <fieldset disabled={busy}>
        <div className="ev-grid">
          <label>
            Workload
            <select value={config.kind} onChange={(e) => update({ kind: +e.target.value })}>
              {workloads.map((x, i) => (
                <option key={x} value={i}>
                  {x}
                </option>
              ))}
            </select>
          </label>
          <label>
            Dataset
            <select value={config.size} onChange={(e) => update({ size: +e.target.value })}>
              {[32768, 65536, 262144, 524288].map((n) => (
                <option key={n} value={n}>
                  {num(n)} values
                </option>
              ))}
            </select>
          </label>
          <label>
            Workers · {config.workers}
            <input
              type="range"
              min={1}
              max={8}
              value={config.workers}
              onChange={(e) => update({ workers: +e.target.value })}
            />
          </label>
          <label>
            Chunk size
            <select value={config.chunk} onChange={(e) => update({ chunk: +e.target.value })}>
              {[2048, 4096, 8192, 16384].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          {config.kind === 0 && (
            <label>
              Scoring rounds · {config.rounds}
              <input
                type="range"
                min={8}
                max={96}
                step={8}
                value={config.rounds}
                onChange={(e) => update({ rounds: +e.target.value })}
              />
            </label>
          )}
        </div>
        <div className="fg-row">
          <button aria-pressed={config.reuse} onClick={() => update({ reuse: !config.reuse })}>
            Reuse workers
          </button>
          <button aria-pressed={config.fail} onClick={() => update({ fail: !config.fail })}>
            Interrupt worker 1
          </button>
        </div>
      </fieldset>
      <div className="fg-row">
        {busy ? (
          <button onClick={() => task.current?.abort()}>Cancel</button>
        ) : (
          <button className="fg-main" onClick={execute}>
            Run benchmarks
          </button>
        )}
        <small role="status">{msg}</small>
      </div>
      {proof && (
        <>
          <p>
            Samples · 8,192 values. Workers · {num(config.size)} values. Timing includes dispatch
            and any startup. Repeat to compare warm runs.
          </p>
          {proof.trials.map((x, i) => (
            <div key={i} className="ev-trial">
              <b>
                {x.name} · {x.ms.toFixed(2)} ms
              </b>
              <small>
                Sum {x.sum}
                {i > 2 ? ' · chunks per worker ' + x.jobs.join(' / ') : ''}
              </small>
            </div>
          ))}
          <p>
            {proof.lost ? 'Worker 1 restarted before its transfer job. ' : ''}Transfer hands
            ownership of each chunk to a worker. Its sender buffer was detached. Cloning keeps both
            copies.
          </p>
        </>
      )}
    </>
  )
}
