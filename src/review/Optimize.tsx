import { useState, useRef, useEffect } from 'react'
import { ArrowRight, Search, Play, GitFork, RotateCcw } from 'lucide-react'
import { depths, goals, interpret, apply, type Results, type Options, type Point } from './search'
import { limits, cost, type Setup, type Goals, type Report } from './model'
import { cacheKind } from '../studio/graph'

export function Controls({ d, change }: { d: Setup; change: (d: Setup) => void }) {
  const f = d.fleet
  return (
    <div className="ar-config">
      <label>
        API / worker copies
        <input
          type="number"
          min={1}
          max={500}
          value={f.servers}
          onFocus={(e) => e.target.select()}
          onChange={(e) =>
            change({
              ...d,
              fleet: { ...f, servers: Math.min(500, Math.max(1, Math.round(+e.target.value))) },
            })
          }
        />
      </label>
      <label>
        Database partitions
        <input
          type="number"
          min={1}
          max={100}
          value={f.shards}
          onFocus={(e) => e.target.select()}
          onChange={(e) =>
            change({
              ...d,
              fleet: { ...f, shards: Math.min(100, Math.max(1, Math.round(+e.target.value))) },
            })
          }
        />
      </label>
      {d.graph.parts
        .filter((p) => cacheKind(p.kind))
        .map((p) => (
          <label key={p.id}>
            {p.name} hits (%)
            <input
              type="number"
              min={0}
              max={100}
              value={p.hits}
              onFocus={(e) => e.target.select()}
              onChange={(e) =>
                change({
                  ...d,
                  graph: {
                    ...d.graph,
                    parts: d.graph.parts.map((n) =>
                      n === p
                        ? { ...n, hits: Math.max(0, Math.min(100, Math.round(+e.target.value))) }
                        : n,
                    ),
                  },
                })
              }
            />
          </label>
        ))}
      {(['standby', 'guard', 'elastic'] as const).map((k, i) => (
        <label key={k}>
          <input
            type="checkbox"
            checked={f[k]}
            onChange={() => change({ ...d, fleet: { ...f, [k]: !f[k] } })}
          />
          {['Remote standby', 'Verify promotion', 'Elastic capacity'][i]}
        </label>
      ))}
      {(['unique', 'atomic', 'expiry', 'index'] as const).map((k, i) => (
        <label key={k}>
          <input
            type="checkbox"
            checked={d.schema[k]}
            onChange={() => change({ ...d, schema: { ...d.schema, [k]: !d.schema[k] } })}
          />
          {['Unique claims', 'Conditional update', 'Hold expiry', 'Indexed reads'][i]}
        </label>
      ))}
      <label>
        <input
          type="checkbox"
          checked={d.dedupe}
          onChange={() => change({ ...d, dedupe: !d.dedupe })}
        />
        Protected retries
      </label>
    </div>
  )
}
function Plot({ result, preview, g }: { result: Results; preview: (p: Point) => void; g: Goals }) {
  const pts = result.frontier
  const [idx, set] = useState(0)
  const active = pts[idx] ?? pts[0]
  if (!active) return null
  const min = pts[0].price,
    max = pts.at(-1)!.price,
    lo = pts.at(-1)!.latency,
    hi = pts[0].latency
  const x = (p: Point) => 30 + ((p.price - min) / Math.max(1, max - min)) * 630,
    y = (p: Point) => 15 + ((p.latency - lo) / Math.max(1, hi - lo)) * 114
  return (
    <details className="ar-card ar-pad">
      <summary>Cost vs. latency · {pts.length} efficient designs</summary>
      <p>
        Each dot is the lowest read latency reached at a new price. No other tested design meeting
        the technical checks is both cheaper and at least as fast. Orange points exceed {g.budget}{' '}
        credits.
      </p>
      <svg
        className="ar-plot"
        viewBox="0 0 700 160"
        role="img"
        aria-label="Efficient designs, low cost at left and faster reads at top"
      >
        <path d="M30 8 V140 H680" stroke="var(--sub)" fill="none" />
        <polyline
          points={pts.map((p) => x(p) + ',' + y(p)).join(' ')}
          stroke="var(--purple)"
          fill="none"
        />
        {pts.map((p, i) => (
          <circle
            key={p.price}
            cx={x(p)}
            cy={y(p)}
            r={p === active ? 7 : 4}
            fill={p.ok ? 'var(--cache)' : 'var(--scan)'}
            onClick={() => set(i)}
          >
            <title>
              {p.price} credits · {p.latency} ms
            </title>
          </circle>
        ))}
        <text fill="var(--sub)" x={30} y={158} fontSize={13}>
          {min} credits
        </text>
        <text fill="var(--sub)" x={675} y={158} textAnchor="end" fontSize={13}>
          {max} credits
        </text>
      </svg>
      <input
        className="ar-range"
        type="range"
        aria-label="Inspect efficient designs"
        min={0}
        max={pts.length - 1}
        value={idx}
        onChange={(e) => set(+e.target.value)}
      />
      <div className="ar-line">
        <p>
          {active.servers} copies · {active.shards} partitions · {active.price} credits ·{' '}
          {active.latency} ms
        </p>
        <button className="btn" onClick={() => preview(active)}>
          Preview point
        </button>
      </div>
    </details>
  )
}
export function Changes({
  base,
  d,
  change,
}: {
  base: Setup
  d: Setup
  change: (v: Setup) => void
}) {
  const rows: { title: string; from: string; to: string; undo: () => void }[] = []
  const label = (v: number | boolean) => (typeof v === 'boolean' ? (v ? 'On' : 'Off') : String(v))
  for (const section of ['fleet', 'schema'] as const) {
    const a = base[section] as Record<string, number | boolean>,
      b = d[section] as Record<string, number | boolean>
    for (const k in b)
      if (a[k] !== b[k])
        rows.push({
          title:
            (
              {
                servers: 'Server copies',
                shards: 'Partitions',
                guard: 'Verify promotion',
                index: 'Indexed reads',
                unique: 'Unique claims',
              } as Record<string, string>
            )[k] ?? k,
          from: label(a[k]),
          to: label(b[k]),
          undo: () => change({ ...d, [section]: { ...b, [k]: a[k] } }),
        })
  }
  if (base.dedupe !== d.dedupe)
    rows.push({
      title: 'Protected retries',
      from: label(base.dedupe),
      to: label(d.dedupe),
      undo: () => change({ ...d, dedupe: base.dedupe }),
    })
  if (JSON.stringify(base.graph) !== JSON.stringify(d.graph))
    rows.push({
      title: 'Request path or rates',
      from: 'Original',
      to: 'Edited',
      undo: () => change({ ...d, graph: base.graph }),
    })
  return rows.length ? (
    <div className="ar-changes">
      {rows.map((v) => (
        <div className="ar-line" key={v.title}>
          <b>{v.title}</b>
          <span>
            {v.from} → {v.to}
          </span>
          <button className="ar-link" aria-label={'Reject ' + v.title} onClick={v.undo}>
            Reject
          </button>
        </div>
      ))}
    </div>
  ) : (
    <p>No changes yet. Preview a design or edit the working copy below.</p>
  )
}

type Props = {
  opt: Options
  options: (opt: Options) => void
  d: Setup
  base: Setup
  g: Goals
  report: Report
  change: (d: Setup) => void
  targets: (g: Goals) => void
  fork: () => void
  verify: () => void
  results?: Results
  setResults: (r?: Results) => void
  launch: boolean
}
export function Optimize({
  opt,
  options,
  d,
  base,
  g,
  report: r,
  change,
  targets,
  fork,
  verify,
  results,
  setResults,
  launch,
}: Props) {
  const [query, ask] = useState(''),
    [msg, info] = useState(''),
    [progress, tick] = useState(-1)
  const [editing, setEditing] = useState<{ key: keyof Goals; value: string } | null>(null)
  const worker = useRef<Worker | null>(null)
  const running = progress >= 0
  function cancel() {
    worker.current?.terminate()
    worker.current = null
    tick(-1)
  }
  function run() {
    cancel()
    setResults()
    tick(0)
    info('')
    try {
      const w = new Worker(new URL('./search.worker.ts', import.meta.url), { type: 'module' })
      worker.current = w
      function failed() {
        if (w === worker.current) {
          cancel()
          info('Search stopped. Check the original graph and try Quick search.')
        }
      }
      w.onerror = failed
      w.onmessage = ({ data }) => {
        if (worker.current !== w) return
        if (data.error) failed()
        else if (data.result) {
          cancel()
          setResults(data.result)
        } else tick(Math.round((data.at / data.total) * 100))
      }
      w.postMessage({ d: base, g, opt })
    } catch {
      cancel()
      info('Search worker unavailable. You can still compare manual edits.')
    }
  }
  useEffect(() => {
    if (launch && !results) run()
    return () => worker.current?.terminate()
  }, [])
  function preview(p: Point) {
    change(apply(base, p))
    document.getElementById('ar-proposal')?.scrollIntoView({ block: 'start' })
  }
  function configure(next: Options) {
    cancel()
    setResults()
    options(next)
  }
  return (
    <>
      <section className="ar-card ar-pad">
        <div className="ar-line">
          <div>
            <h2>Search the design space</h2>
            <p>
              Search starts from the original. Every candidate keeps the same graph and cache rates.
              Maya adds missing safety rules, indexed reads and a verified standby.
            </p>
          </div>
        </div>
        <form
          className="ar-query"
          onSubmit={(e) => {
            e.preventDefault()
            const next = interpret(query, base, g, opt)
            if (!next) {
              info('Try “cheapest design for 100k reads” or “reduce cost by 20%”.')
              return
            }
            configure(next.opt)
            targets(next.g)
            info('Review these targets, then run the search.')
          }}
        >
          <input
            aria-label="Optimization request"
            value={query}
            onChange={(e) => ask(e.target.value)}
            placeholder="Try “Reduce cost by 20%” or “Fastest reads under 600 credits”"
          />
          <button className="btn" disabled={!query.trim()}>
            Preview targets
          </button>
        </form>
        <div className="ar-config">
          {(Object.keys(limits) as (keyof Goals)[]).map((k) => {
            const [label, min, max] = limits[k]
            return (
              <label key={k}>
                {label}
                <input
                  type="number"
                  min={min}
                  max={max}
                  value={editing?.key === k ? editing.value : g[k]}
                  onBlur={() => setEditing(null)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur()
                  }}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => {
                    cancel()
                    setResults()
                    setEditing({ key: k, value: e.target.value })
                    targets({
                      ...g,
                      [k]: Math.min(max, Math.max(min, Math.round(+e.target.value))),
                    })
                  }}
                />
              </label>
            )
          })}
        </div>
        <div className="ar-line">
          <div className="ar-actions">
            <select
              aria-label="Optimization objective"
              value={opt.goal}
              onChange={(e) => configure({ ...opt, goal: +e.target.value })}
            >
              {goals.map((v, i) => (
                <option value={i} key={v}>
                  {v}
                </option>
              ))}
            </select>
            <select
              aria-label="Search depth"
              value={opt.depth}
              onChange={(e) => configure({ ...opt, depth: +e.target.value })}
            >
              {depths.map((v, i) => (
                <option key={v} value={i}>
                  {v}
                </option>
              ))}
            </select>
            <label>
              <input
                type="checkbox"
                checked={opt.lock}
                onChange={() => configure({ ...opt, lock: !opt.lock })}
              />
              Keep server count
            </label>
          </div>
          {running ? (
            <button className="btn" onClick={cancel}>
              Cancel search · {progress}%
            </button>
          ) : (
            <button className="btn primary" onClick={run}>
              <Search />
              Run search
            </button>
          )}
        </div>
        {msg && <p role="status">{msg}</p>}
      </section>
      {results && (
        <>
          <div aria-live="polite">
            <h2>
              {results.feasible
                ? results.feasible + ' matches from ' + results.tested + ' designs'
                : 'No matching design found'}
            </h2>
            <p>
              {results.valid} of {results.tested} pass technical checks.{' '}
              {results.floor
                ? 'Lowest tested cost is ' + results.floor + ' credits.'
                : 'Try a different graph or a wider search.'}{' '}
              Reserve measures spare capacity at the busiest metered step during the opening peak.
            </p>
          </div>
          <div className="ar-options">
            {results.best.map((p, i) => (
              <article className="ar-card ar-pad" key={i}>
                <small className={p.ok ? 'ar-good' : 'ar-warn'}>
                  {!p.ok
                    ? 'Above budget'
                    : !i
                      ? 'Recommended'
                      : p.price === results.floor
                        ? 'Lowest cost'
                        : 'Alternative'}
                </small>
                <h2>{p.price} credits</h2>
                <b>
                  {p.servers} copies · {p.shards} partitions
                </b>
                <p>
                  {p.latency} ms read P95 · {p.reserve}% reserve · Elasticity{' '}
                  {p.elastic ? 'on' : 'off'}
                </p>
                <button className="btn" onClick={() => preview(p)}>
                  Preview {p.price} credits <ArrowRight />
                </button>
              </article>
            ))}
          </div>
          <Plot result={results} preview={preview} g={g} />
        </>
      )}
      <section className="ar-card ar-pad" id="ar-proposal">
        <div className="ar-line">
          <h2>
            Working copy · {cost(base)} → {cost(d)} credits
          </h2>
          <button className="ar-link" onClick={() => change(base)}>
            <RotateCcw />
            Restore original
          </button>
        </div>
        <Changes base={base} d={d} change={change} />
        <Controls d={d} change={change} />
        <div className="ar-line">
          <b>
            {r.list.filter((v) => v.ok).length} / 10 checks · {r.peak.p95} ms P95
          </b>
          <div className="ar-actions">
            <button className="btn" onClick={verify}>
              <Play />
              Compare tests
            </button>
            <button className="btn primary" onClick={fork}>
              <GitFork />
              Save as fork
            </button>
          </div>
        </div>
      </section>
    </>
  )
}
