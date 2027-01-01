import { useState, useEffect, useRef, type CSSProperties } from 'react'
import {
  Activity,
  ArrowRight,
  Check,
  Database,
  FileCode2,
  GitBranch,
  GitFork,
  Maximize2,
  Minimize2,
  Play,
  Radio,
  Server,
  Sparkles,
  Terminal,
  Workflow,
  Zap,
  Download,
  ChartNoAxesColumn,
  RotateCcw,
} from 'lucide-react'
import { screen } from '../screen'
import {
  deployed,
  expected,
  hints,
  loadTest,
  median,
  modes,
  report,
  solution,
  starter,
  type Proof,
} from './model'
import './forge.css'

const Editor = screen(() => import('./Editor'))
const key = 'benchrift.forge.v1'
const pages = ['Investigate', 'Repair', 'Benchmark', 'Stress test', 'Deploy']
const icons = [Activity, FileCode2, ChartNoAxesColumn, Zap, GitBranch]
const names = ['Patch A', 'Patch B']
type Draft = {
  sql: string
  proof?: Proof
  tested?: boolean
  rate: number
  mode: number
  stress?: boolean
  memo: string
  lesson: string
  released?: boolean
}
const fresh = (): Draft => ({ sql: starter, rate: 100, mode: 3, memo: '', lesson: '' })
function restore() {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (
      data &&
      typeof data.seen === 'boolean' &&
      [0, 1].includes(data.active) &&
      Array.isArray(data.branches) &&
      data.branches.length === 2 &&
      data.branches.every(
        (d: Draft) =>
          d &&
          typeof d.sql === 'string' &&
          typeof d.memo === 'string' &&
          typeof d.lesson === 'string' &&
          [d.tested, d.stress, d.released].every(
            (x) => x === undefined || typeof x === 'boolean',
          ) &&
          (!d.released ||
            (data.seen &&
              d.stress &&
              d.memo.trim().length >= 40 &&
              d.lesson.trim().length >= 20)) &&
          (!d.stress || (d.proof && d.mode === 3 && !loadTest(3, d.rate, 1, 32).backlog)) &&
          Number.isInteger(d.mode) &&
          modes[d.mode] &&
          Number.isInteger(d.rate) &&
          d.rate >= 10 &&
          d.rate <= 600 &&
          (!d.proof ||
            (d.tested &&
              typeof d.proof.timestamp === 'string' &&
              typeof d.proof.engine === 'string' &&
              d.proof.sql === d.sql &&
              d.proof.samples.length === 3 &&
              d.proof.large.length === 2 &&
              [...d.proof.samples, ...d.proof.large].every(
                (s) =>
                  Array.isArray(s) &&
                  s.length === 3 &&
                  s.every((t) => Number.isFinite(t) && t >= 0),
              ))),
      )
    )
      return data as { branches: Draft[]; active: number; seen: boolean }
  } catch {}
  return { branches: [fresh(), fresh()], active: 0, seen: false }
}
function download(data: ReturnType<typeof report>, json: boolean) {
  const md = [
    '# ' + data.title,
    data.branch + ' · DuckDB ' + data.engine + ' · ' + data.timestamp,
    '## Architecture',
    data.architecture,
    '## Original',
    '~~~js\n' + data.deployed + '\n~~~',
    '## Repair',
    '~~~sql\n' + data.sql + '\n~~~',
    '## Local evidence',
    data.measured.checks,
    data.measured.small + ' — ' + data.measured.ms.map((t) => t.toFixed(2)).join(' / '),
    data.measured.scale + ' — ' + data.measured.scaleMs.map((t) => t.toFixed(2)).join(' / '),
    '32 orders · 33 calls → 1 call. Medians of three warm runs including result transfer.',
    '## Modeled load (requests per second, ms, backlog after 60 seconds)',
    '~~~json\n' + JSON.stringify(data.simulation, null, 2) + '\n~~~',
    '## Trade-off',
    data.tradeoff,
    '## Lesson',
    data.lesson,
  ].join('\n\n')
  const url = URL.createObjectURL(
    new Blob([json ? JSON.stringify(data, null, 2) : md], {
      type: json ? 'application/json' : 'text/markdown',
    }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = 'forge-3am.' + (json ? 'json' : 'md')
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}
export default function Forge() {
  const [book, save] = useState(restore),
    { branches, active, seen } = book,
    d = branches[active],
    proof = d.proof
  const [page, go] = useState(d.released ? 4 : seen ? 1 : 0),
    [focus, expand] = useState(false),
    [hint, ask] = useState(0),
    [silent, mute] = useState(false),
    [line, jump] = useState(0),
    [order, inspect] = useState(8),
    [node, selectNode] = useState(2),
    [busy, setBusy] = useState(false),
    [notice, say] = useState(''),
    [error, fail] = useState(''),
    [offline, warn] = useState(false),
    [width, resize] = useState(268),
    [compare, show] = useState(false)
  const task = useRef<AbortController | null>(null)
  useEffect(() => () => task.current?.abort(), [])
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(book))
    } catch {
      warn(true)
    }
  }, [book])
  const patch = (v: Partial<Draft>) =>
    save((b) => ({
      ...b,
      branches: b.branches.map((x, i) => (i === b.active ? { ...x, ...v } : x)),
    }))
  const clear = () => {
    fail('')
    say('')
    jump(0)
  }
  const visit = (i: number) => {
    if (page === 0 && i !== 0 && !seen) save((b) => ({ ...b, seen: true }))
    go(i)
    jump(0)
  }
  const edit = (sql: string) => {
    if (task.current) {
      task.current.abort()
      task.current = null
      setBusy(false)
    }
    clear()
    patch({ sql, proof: undefined, tested: false, stress: false, released: false })
  }
  const choose = (i: number) => {
    clear()
    save({ ...book, active: i })
    visit(1)
  }
  async function run(bench: boolean) {
    if (task.current) return
    const c = new AbortController()
    task.current = c
    const timer = setTimeout(() => c.abort(new Error('Time limit reached. Try again.')), 30000)
    clear()
    setBusy(true)
    say('Opening local DuckDB…')
    visit(bench ? 2 : 1)
    try {
      const { execute } = await import('./runner')
      const result = await execute(d.sql, bench, c.signal, (s) => {
        if (task.current === c) say(s)
      })
      if (task.current !== c) return
      patch(
        bench ? { tested: true, proof: result, stress: false, released: false } : { tested: true },
      )
      say('Passed · 32 and 10,000 orders verified')
    } catch (e) {
      if (task.current !== c) return
      say('')
      fail(
        c.signal.aborted
          ? c.signal.reason?.name === 'AbortError'
            ? 'Run cancelled.'
            : c.signal.reason.message
          : String(e instanceof Error ? e.message : e),
      )
    } finally {
      clearTimeout(timer)
      if (task.current === c) {
        setBusy(false)
        task.current = null
      }
    }
  }
  const before = loadTest(d.mode, d.rate, 33, 32),
    after = loadTest(d.mode, d.rate, 1, 32)
  const ready =
    seen && !!proof && d.stress && d.memo.trim().length >= 40 && d.lesson.trim().length >= 20
  const done = [seen, d.tested, !!proof, d.stress, d.released]
  const trace = expected(order)
  const goJoin = () => {
    visit(1)
    jump(Math.max(1, d.sql.split('\n').findIndex((x) => /join/i.test(x)) + 1))
  }
  const nextHint = error.includes('missing')
    ? 'The database found orders without a customer. Keep the order and allow a NULL name.'
    : error.includes('key')
      ? 'Match customer_id on the order to id on the customer.'
      : error
        ? 'Check the field names against the schema. The guide shows the supported query shape.'
        : proof
          ? 'Both fixtures passed. Compare your larger run with Maya’s ordered join. Is sorting worth its cost?'
          : d.tested
            ? 'The output is correct. Benchmark the cost of the 32 extra trips to the database.'
            : 'The order list slowed down after release #4821. Follow one order through the service.'
  return (
    <main
      className={'forge' + (focus ? ' fg-focus' : '')}
      style={{ '--side': width + 'px' } as CSSProperties}
      onKeyDownCapture={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && page === 1) {
          e.preventDefault()
          e.stopPropagation()
          void run(false)
        }
        if (e.key === 'Escape') expand(false)
      }}
    >
      <div className="fg-top">
        <div>
          <div className="fg-kicker">
            <Radio /> BENCHRIFT FORGE <span>/</span> INCIDENT 01
          </div>
          <h1>
            The 3 AM Deployment<span>.</span>
          </h1>
        </div>
        <div className="fg-row">
          <a className="fg-link" href="#forge/memory">
            02 · The Memory Monster <ArrowRight />
          </a>
          <a className="fg-link" href="#forge/truth">
            03 · The Cache That Lied <ArrowRight />
          </a>
          <a className="fg-link" href="#forge/traffic">
            04 · The Million Request Challenge <ArrowRight />
          </a>
          <a className="fg-link" href="#forge/query">
            05 · The Query That Killed Production <ArrowRight />
          </a>
          <a className="fg-link" href="#forge/deadlock">
            06 · The Deadlock at Midnight <ArrowRight />
          </a>
          <a className="fg-link" href="#forge/loop">
            07 · The Infinite Event Loop <ArrowRight />
          </a>
          <a className="fg-link" href="#forge/pool">
            08 · The Connection Pool Crisis <ArrowRight />
          </a>
          <a className="fg-link" href="#forge/ghost">
            09 · The Ghost Bug <ArrowRight />
          </a>
          <a className="fg-link" href="#forge/release">
            10 · The Deployment That Broke Everything <ArrowRight />
          </a>
          <span className="fg-save">{offline ? 'Storage unavailable' : 'Local draft'}</span>
          <button onClick={() => expand(!focus)}>
            {focus ? <Minimize2 /> : <Maximize2 />}
            {focus ? 'Exit focus' : 'Focus'}
          </button>
          {busy ? (
            <button className="fg-main" onClick={() => task.current?.abort()}>
              Cancel
            </button>
          ) : (
            <button
              className="fg-main"
              disabled={
                (page === 3 && !!proof && (!!after.backlog || d.mode !== 3)) ||
                (page === 4 && !ready && done.slice(0, 4).every(Boolean))
              }
              onClick={() => {
                if (page === 0) {
                  visit(1)
                } else if (page === 1) void run(false)
                else if (page === 2) void run(true)
                else if (page === 3) {
                  if (proof && !after.backlog && d.mode === 3) {
                    patch({ stress: true })
                    visit(4)
                  } else visit(2)
                } else if (ready) patch({ released: !d.released })
                else visit(done.findIndex((x) => !x))
              }}
            >
              <Play />
              {
                [
                  'Open repair',
                  'Run tests',
                  'Run benchmark',
                  proof ? 'Accept rehearsal' : 'Review benchmark',
                  d.released ? 'Roll back' : ready ? 'Simulate deploy' : 'Finish checks',
                ][page]
              }
            </button>
          )}
        </div>
      </div>
      <div className="fg-steps">
        {pages.map((label, i) => {
          const Icon = done[i] ? Check : icons[i]
          return (
            <button
              key={i}
              aria-current={page === i ? 'step' : undefined}
              className={done[i] ? 'fg-done' : ''}
              onClick={() => visit(i)}
              disabled={busy}
            >
              <Icon />
              {label}
            </button>
          )
        })}
      </div>
      <div className="fg-layout">
        <div className="fg-center">
          <section className="fg-panel">
            <div className="fg-head">
              <div className="fg-row">
                <GitBranch />
                {names.map((name, i) => (
                  <button
                    key={name}
                    aria-pressed={active === i}
                    disabled={busy}
                    onClick={() => choose(i)}
                  >
                    {name}
                  </button>
                ))}
              </div>
              <div className="fg-row">
                <button
                  disabled={busy}
                  onClick={() => {
                    if (
                      branches[1 - active].sql !== starter &&
                      !confirm('Replace the other patch with this SQL?')
                    )
                      return
                    const other = 1 - active
                    save({
                      ...book,
                      active: other,
                      branches: branches.map((v, i) =>
                        i === other ? { ...fresh(), sql: d.sql } : v,
                      ),
                    })
                    clear()
                    visit(1)
                  }}
                >
                  <GitFork />
                  Fork
                </button>
                <button aria-pressed={compare} onClick={() => show(!compare)}>
                  Compare
                </button>
              </div>
            </div>
            {compare && (
              <div className="fg-split">
                {branches.map((b, i) => (
                  <div key={i}>
                    <b>
                      {names[i]} ·{' '}
                      {b.proof ? median(b.proof.large[0]).toFixed(2) + ' ms / 10k' : 'Unmeasured'}
                    </b>
                    <pre>{b.sql}</pre>
                  </div>
                ))}
              </div>
            )}
            {page === 0 && (
              <>
                <div className="fg-pad">
                  <div className="fg-kicker fg-warn">03:07 AM · SEV 2 · SIMULATION</div>
                  <h2>Why is the orders page stalling?</h2>
                  <p>
                    Seven minutes after release #4821, loading 32 orders takes 33 database calls.
                    Follow the highlighted lookup and find out why.
                  </p>
                </div>
                <div className="fg-file">
                  <FileCode2 />
                  booking.js <small>Deployed · read-only</small>
                </div>
                <div className="fg-src">
                  {deployed.split('\n').map((x, i) => (
                    <div
                      key={i}
                      className={
                        [i <= 2, i === 3 || i === 8, i >= 4 && i <= 7][node] ? 'fg-hot' : ''
                      }
                    >
                      <span>{i + 1}</span>
                      <code>{x}</code>
                    </div>
                  ))}
                </div>
                <div className="fg-pad">
                  <div className="fg-row">
                    <Workflow /> Request trace{' '}
                    <label>
                      Order{' '}
                      <select value={order} onChange={(e) => inspect(+e.target.value)}>
                        {Array.from({ length: 32 }, (_, i) => (
                          <option key={i} value={i + 1}>
                            #{i + 1}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="fg-flow">
                    <button aria-pressed={node === 0} onClick={() => selectNode(0)}>
                      <Server />
                      Orders API
                    </button>
                    <ArrowRight />
                    <button aria-pressed={node === 1} onClick={() => selectNode(1)}>
                      <FileCode2 />
                      Booking
                    </button>
                    <ArrowRight />
                    <button aria-pressed={node === 2} onClick={() => selectNode(2)}>
                      <Database />
                      DuckDB
                    </button>
                  </div>
                  <p>
                    <b>
                      {
                        [
                          'Orders API · Read all 32 orders in one query.',
                          'Booking · The loop runs once per order. This is the N+1 problem, one initial query plus N lookups.',
                          'DuckDB · Look up one customer by ID.',
                        ][node]
                      }
                    </b>
                  </p>
                  <p>
                    Call 1 loads all orders. Call {order + 1} looks up{' '}
                    {trace.name ?? 'customer 99, who is absent'}. Return order #{order} with amount{' '}
                    {trace.amount} and name <strong>{trace.name ?? 'NULL'}</strong>.
                  </p>
                  <button
                    className="fg-link"
                    onClick={() => {
                      goJoin()
                    }}
                  >
                    Replace the per-order lookup <ArrowRight />
                  </button>
                </div>
              </>
            )}
            {page === 1 && (
              <>
                <div className="fg-file">
                  <FileCode2 />
                  booking.sql <small>DuckDB SQL</small>
                  <button
                    disabled={busy}
                    onClick={() => {
                      if (d.sql === starter || confirm('Restore the starter query?')) edit(starter)
                    }}
                  >
                    <RotateCcw />
                    Reset
                  </button>
                </div>
                <Editor key={active} value={d.sql} edit={edit} line={line} />
                <div className="fg-file">
                  <Terminal /> Tests <small>⌘ / Ctrl + Enter</small>
                </div>
                <div className="fg-pad">
                  {error && <b className="fg-warn">{error}</b>}
                  <p>
                    Return <b>id, amount, name</b> once per order. Keep orders with missing
                    customers. One SELECT with an equality JOIN, optional ORDER BY. Use aliases o
                    and c or full table names.
                  </p>
                  <div className="fg-schema">
                    <button onClick={goJoin}>
                      orders <span>id · customer_id · amount</span>
                    </button>
                    <button onClick={goJoin}>
                      customers <span>id · name</span>
                    </button>
                  </div>
                  {d.tested && (
                    <button className="fg-link" onClick={() => run(true)} disabled={busy}>
                      Benchmark this patch <ArrowRight />
                    </button>
                  )}
                </div>
              </>
            )}
            {page === 2 && (
              <div className="fg-pad">
                <div className="fg-kicker">LOCAL EXPERIMENT</div>
                <h2>What did the repair save?</h2>
                <p>
                  Time three warm runs of each design in rotating order. The median is the middle
                  time. It includes reading the results, excluding setup and correctness checks.
                </p>
                {proof ? (
                  <>
                    <p>DuckDB {proof.engine} · Local median in milliseconds</p>
                    {[proof.samples, proof.large].map((group, g) => (
                      <div key={g} className="fg-bars">
                        <b>{g ? '10,000 orders · scale check' : '32 orders · same input'}</b>
                        {group.map((x, i) => (
                          <div key={i}>
                            <span>{['Deployed', names[active], 'Maya'][i + g]}</span>
                            <div>
                              <i
                                style={{
                                  width:
                                    Math.max(
                                      1,
                                      (median(x) * 100) / Math.max(0.001, ...group.map(median)),
                                    ) + '%',
                                }}
                              />
                            </div>
                            <strong>{median(x).toFixed(2)} ms</strong>
                          </div>
                        ))}
                      </div>
                    ))}
                    <p>
                      Database calls fell from 33 to 1 for 32 orders. The original loop would need
                      10,001 calls at scale, so only the two joins run at 10k. Both returned all
                      1,250 orders with missing customers.
                    </p>
                    <details>
                      <summary>Maya’s reference and raw timings</summary>
                      <pre>{solution}</pre>
                      {[...proof.samples, ...proof.large].map((x, i) => (
                        <p key={i}>
                          {['Original', 'Patch', 'Maya', 'Patch 10k', 'Maya 10k'][i]} ·{' '}
                          {x.map((t) => t.toFixed(2)).join(' / ')} ms
                        </p>
                      ))}
                    </details>
                    <button className="fg-link" onClick={() => visit(3)}>
                      Rehearse traffic <ArrowRight />
                    </button>
                  </>
                ) : (
                  <p>
                    Run the benchmark to check the repair first. Only correct results earn a
                    comparison.
                  </p>
                )}
              </div>
            )}
            {page === 3 && (
              <div className="fg-pad">
                <div className="fg-kicker">TRAFFIC MODEL · 60 SECONDS</div>
                <h2>Will the queue drain?</h2>
                <p>
                  Choose Flash sale and find a base rate the patch can sustain without a backlog. A
                  backlog means requests are arriving faster than the service can finish them.
                </p>
                <div className="fg-modes">
                  {modes.map((m, i) => (
                    <button
                      key={m}
                      aria-pressed={i === d.mode}
                      onClick={() => patch({ mode: i, stress: false, released: false })}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <label>
                  Base traffic · {d.rate} requests/s
                  <input
                    type="range"
                    min="10"
                    max="600"
                    step="10"
                    value={d.rate}
                    onChange={(e) =>
                      patch({ rate: +e.target.value, stress: false, released: false })
                    }
                  />
                </label>
                <div className="fg-split">
                  {[before, after].map((x, i) => (
                    <div key={i}>
                      <b>{i ? 'One-query repair' : 'Deployed loop'}</b>
                      <h2 className={x.backlog ? 'fg-warn' : 'fg-good'}>
                        {x.backlog.toLocaleString('en-US')}
                      </h2>
                      queued after 60 s
                      <p>
                        {x.traffic} incoming/s
                        <br />
                        {x.capacity} capacity/s
                        <br />
                        {x.latency.toFixed(2)} ms service time
                      </p>
                    </div>
                  ))}
                </div>
                <p>
                  Estimate only. Eight database lanes, {d.mode === 4 ? 20 : 2} ms per round trip and
                  0.005 ms per returned order. Capacity equals 8,000 divided by service time,
                  rounded down. Local timings stay separate.
                </p>
                <b>
                  {!proof
                    ? 'Benchmark a valid repair first.'
                    : d.mode !== 3
                      ? 'Choose Flash sale to qualify.'
                      : after.backlog
                        ? 'Reduce base traffic and try again.'
                        : 'Ready to accept this rehearsal.'}
                </b>
              </div>
            )}
            {page === 4 && (
              <div className="fg-pad">
                <div className="fg-kicker">RELEASE #4822 · SIMULATION</div>
                <h2>{d.released ? 'Incident resolved' : 'Defend your patch'}</h2>
                <p>
                  {done
                    .slice(0, 4)
                    .map((v, i) => (v ? '✓ ' : '○ ') + pages[i])
                    .join('  ·  ')}
                </p>
                {proof && (
                  <p>
                    32 orders · 33 → 1 call · {median(proof.samples[0]).toFixed(2)} →{' '}
                    {median(proof.samples[1]).toFixed(2)} ms locally.{' '}
                    {d.stress && (
                      <>
                        Flash sale at {after.traffic} requests/s ·{' '}
                        {before.backlog.toLocaleString('en-US')} → {after.backlog} queued after one
                        modeled minute.
                      </>
                    )}
                  </p>
                )}
                <label>
                  What changed, and what did it cost? (40 characters minimum)
                  <textarea
                    maxLength={1600}
                    value={d.memo}
                    onChange={(e) => patch({ memo: e.target.value, released: false })}
                  />
                </label>
                <label>
                  What would you monitor next? (20 characters minimum)
                  <textarea
                    maxLength={1600}
                    value={d.lesson}
                    onChange={(e) => patch({ lesson: e.target.value, released: false })}
                  />
                </label>
                <p>
                  Self-review your explanation. A simulated release changes only this branch.
                  Rolling back restores the original incident and keeps your patch.
                </p>
                {d.released && proof && (
                  <div className="fg-row">
                    {['Markdown', 'JSON'].map((x, i) => (
                      <button
                        key={x}
                        onClick={() =>
                          download(
                            report(proof, names[active], d.mode, d.rate, d.memo, d.lesson),
                            !!i,
                          )
                        }
                      >
                        <Download />
                        Export {x}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
          <div role="status" className={'fg-status ' + (error ? 'fg-warn' : '')}>
            <Terminal />
            {(error && (page === 1 ? 'Test failed · check the result above' : error)) ||
              notice ||
              (d.released
                ? 'Release #4822 active'
                : d.tested
                  ? 'All checks passed'
                  : 'Ready · local workspace')}
          </div>
        </div>
        <aside>
          <section className="fg-panel fg-pad">
            <div className="fg-kicker">
              <Activity /> {d.released ? 'PATCH ACTIVE' : 'DEPLOYED LOOP'}
            </div>
            <h2>
              {d.released ? '1' : '33'} <small>calls / 32 orders</small>
            </h2>
            <svg
              className="fg-chart"
              viewBox="0 0 240 78"
              role="img"
              aria-label="Modeled calls per request jumped from one to 33 after deployment"
            >
              <path
                d="M0 15H240M0 40H240M0 66H240M62 0V78"
                stroke="var(--rail)"
                strokeDasharray="3 3"
              />
              <path
                d={'M0 66H62V15H190' + (d.released ? 'V66' : '') + 'H240V78H0Z'}
                fill="currentColor"
                opacity=".11"
              />
              <path
                d={'M0 66H62V15H190' + (d.released ? 'V66' : '') + 'H240'}
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
              />
            </svg>
            <div className="fg-times">
              <span>02:57</span>
              <span>03:00 deploy</span>
              <span>{d.released ? 'Fixed' : '03:07'}</span>
            </div>
            <p>Simulated · budget 2 calls</p>
            <button className="fg-link" disabled={busy} onClick={() => visit(0)}>
              Inspect trace <ArrowRight />
            </button>
          </section>
          <section className="fg-panel fg-pad">
            <div className="fg-head">
              <b>
                <Sparkles /> Maya
              </b>
              <button aria-pressed={silent} onClick={() => mute(!silent)}>
                {silent ? 'Resume' : 'Mute'}
              </button>
            </div>
            {!silent && (
              <>
                <p>
                  {page === 4
                    ? 'How does your patch protect a guest order? Cite one measurement and one limit of the traffic model.'
                    : page === 3
                      ? 'Try the highest rate. Even a correct patch can become overloaded.'
                      : nextHint}
                </p>
                {hint > 0 && <p className="fg-hint">{hints[hint - 1]}</p>}
                {hint < 4 ? (
                  <button onClick={() => ask(hint + 1)}>Next hint · {hint}/4</button>
                ) : (
                  <details>
                    <summary>Reveal solution</summary>
                    <pre>{solution}</pre>
                    <button
                      disabled={busy}
                      onClick={() => {
                        visit(1)
                        edit(solution)
                      }}
                    >
                      Use reference
                    </button>
                  </details>
                )}
              </>
            )}
          </section>
          <label className="fg-size">
            Panel width
            <input
              type="range"
              min="242"
              max="360"
              value={width}
              onChange={(e) => resize(+e.target.value)}
            />
          </label>
        </aside>
      </div>
    </main>
  )
}
