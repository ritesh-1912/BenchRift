import { useEffect, useRef, useState, useMemo } from 'react'
import {
  ArrowRight,
  Activity,
  RotateCcw,
  History,
  ScanSearch,
  Download,
  Trash2,
  GitFork,
  Layers,
  SlidersHorizontal,
  CheckCheck,
  Coins,
} from 'lucide-react'
import { fmt } from '../interviews/cases'
import { schemaKey, type Session } from '../interviews/session'
import { downloadJSON } from '../studio/projects'
import { Diagram } from '../studio/Diagram'
import { cacheKind } from '../studio/graph'
import {
  defaults,
  review,
  breaking,
  checkGraph,
  probe,
  loadLabel,
  util,
  type Goals,
  type Report,
  type Setup,
} from './model'
import { componentCost } from '../interviews/design'
import { source, snapshots, challenge, save, erase, validate, type File as Input } from './storage'
import { Findings } from './Findings'
import { Optimize, Controls } from './Optimize'
import { Flow } from './Flow'
import { Evidence } from './Evidence'
import { standard, type Results } from './search'
import '@xyflow/react/dist/style.css'
import '../studio/studio.css'
import '../interviews/interview.css'
import '../interviews/maya/maya.css'
import './review.css'

const tabs = ['Overview', 'Optimize', 'Verify', 'Edit design', 'Report', 'History']
export default function Review({ route }: { route: string }) {
  const [file, load] = useState<Input>(),
    [error, fail] = useState(false),
    [key, reset] = useState(0)
  useEffect(() => {
    let live = true
    source(route)
      .then((f) => {
        if (live) load(f)
      })
      .catch(() => {
        if (live) fail(true)
      })
    return () => {
      live = false
    }
  }, [route])
  if (error)
    return (
      <main className="wrap ar">
        <h1>Design unavailable</h1>
        <p>
          Open a saved local design or <a href="#review">start the challenge</a>.
        </p>
      </main>
    )
  if (!file) return <main className="wrap ar">Opening review…</main>
  return (
    <Workspace
      key={key}
      file={file}
      start={(f) => {
        load(f)
        reset(key + 1)
        window.scrollTo(0, 0)
      }}
    />
  )
}
function Stats({ r, g }: { r: Report; g: Goals }) {
  return (
    <div className="ar-stats">
      <div>
        <span
          className="ar-ring"
          style={{
            background:
              'conic-gradient(var(--purple) ' + (100 * r.points) / 95 + '%,var(--rail) 0)',
          }}
        >
          <span>{r.points}</span>
        </span>
        <div>
          <small>Health points</small>
          <b>{r.points} / 95</b>
          <small>5 untested</small>
        </div>
      </div>
      <div>
        <CheckCheck />
        <div>
          <small>Modeled checks</small>
          <b>{r.list.filter((t) => t.ok).length} / 10</b>
          <small className={r.pass ? 'ar-good' : 'ar-warn'}>
            {r.pass ? 'All clear' : r.critical ? 'Critical risk' : 'Review needed'}
          </small>
        </div>
      </div>
      <div>
        <Coins />
        <div>
          <small>Steady cost</small>
          <b>
            {r.peak.cost} <em>/ {g.budget}</em>
          </b>
          <small className={r.peak.cost > g.budget ? 'ar-bad' : 'ar-good'}>
            {Math.abs(r.peak.cost - g.budget)} credits {r.peak.cost > g.budget ? 'over' : 'left'}
          </small>
        </div>
      </div>
      <div>
        <Activity />
        <div>
          <small>Peak read P95</small>
          <b>{r.peak.p95 ? r.peak.p95 + ' ms' : 'No reads'}</b>
          <small>Limit {g.ms} ms</small>
        </div>
      </div>
    </div>
  )
}
function Workspace({ file, start }: { file: Input; start: (f: Input) => void }) {
  const [d, edit] = useState(file.d),
    [g, targets] = useState(file.g),
    [page, tab] = useState(0),
    [index, choose] = useState(0),
    [part, select] = useState(''),
    [level, setLevel] = useState(g.hits),
    [stress, stressOn] = useState(true),
    [test, inspect] = useState(-1),
    [launch, auto] = useState(false),
    [results, setResults] = useState<Results>(),
    [message, notify] = useState(''),
    [seq, rescan] = useState(0)
  const [sql, store] = useState<Session['sql']>(),
    [err, warn] = useState(''),
    [busy, check] = useState(false),
    [history, refresh] = useState(snapshots),
    [deleting, confirm] = useState('')
  const job = useRef<AbortController | null>(null)
  const [opt, options] = useState(standard)
  const base = file.d
  const errors = useMemo(() => checkGraph(d.graph), [d])
  const original = useMemo(
    () => (checkGraph(base.graph).length ? undefined : review(base, g)),
    [base, g],
  )
  const r = useMemo(() => (errors.length ? undefined : review(d, g)), [d, g, seq])
  const focus = r?.findings[index] ?? r?.findings[0]
  const selected = part || focus?.id || ''
  const probeDesign = useMemo(
    () => ({
      ...d,
      graph: {
        ...d.graph,
        parts: d.graph.parts.map((n) =>
          cacheKind(n.kind) ? { ...n, hits: Math.min(level, n.hits) } : n,
        ),
      },
    }),
    [d, level],
  )
  const v = useMemo(
    () => (r ? (stress ? probe(probeDesign, g) : r.peak) : undefined),
    [probeDesign, r, g, stress],
  )
  const row = v?.rows.find((p) => p.id === selected)
  const node = d.graph.parts.find((p) => p.id === selected)
  const changed = JSON.stringify(d) !== JSON.stringify(base)
  const custom = (Object.keys(defaults) as (keyof Goals)[]).some((k) => g[k] !== defaults[k])
  const currentSQL = sql?.key === schemaKey(d) ? sql : undefined
  const valid = !!r && !!original
  useEffect(() => () => job.current?.abort(), [])
  function change(next: Setup) {
    job.current?.abort()
    check(false)
    warn('')
    edit(next)
    select('')
    choose(0)
    notify('')
  }
  function goal(next: Goals) {
    targets(next)
    setLevel(next.hits)
    choose(0)
    select('')
    notify('')
  }
  function open(n: number, run = false) {
    tab(n)
    auto(run)
    notify('')
    if (n !== 2) inspect(-1)
    window.scrollTo(0, 0)
  }
  async function run() {
    const controller = new AbortController()
    job.current = controller
    check(true)
    warn('')
    try {
      const res = await (await import('../interviews/sql')).runSQL(0, d, controller.signal)
      if (!controller.signal.aborted) store(res)
    } catch {
      if (!controller.signal.aborted)
        warn('DuckDB could not complete the test. Check memory and retry.')
    } finally {
      if (!controller.signal.aborted) check(false)
    }
  }
  function fork() {
    try {
      save({ source: 'Fork · ' + file.source.replace(/^Fork · /, '').slice(0, 140), d, g })
      refresh(snapshots())
      notify('Fork saved locally. Open History to revisit it.')
    } catch {
      notify('Could not save. Check available storage or export JSON.')
    }
    window.scrollTo(0, 0)
  }
  function download() {
    if (!r) return
    downloadJSON(
      {
        format: 'benchrift-review-1',
        created: new Date().toISOString(),
        input: { source: file.source, d, g },
        original: { d: base, report: original },
        report: r,
        sql: currentSQL ?? null,
        simulation: true,
        samples: breaking(d, g),
        assumptions: 'One-second peaks. Burst cost separate. Only H12 SQL executes locally.',
      },
      'benchrift-review',
    )
  }
  const result = (n: number) => {
    inspect(n)
    open(2)
  }
  return (
    <main className="wrap ar">
      <div className="ar-line ar-intro">
        <div>
          <div className="ar-kicker">
            <ScanSearch />
            Architecture review
          </div>
          <h1>{file.source}</h1>
          <p>
            {file.source.startsWith('The 600')
              ? 'One million fans. 20,000 seats. Can you handle 100,000 reads and 5,000 writes per second?'
              : 'Reviewing a copy against concert sale traffic. Original designs stay unchanged.'}
          </p>
        </div>
        <div className="ar-actions">
          <button
            className="btn"
            disabled={!r}
            onClick={() => {
              rescan(seq + 1)
              open(0)
              notify('Review refreshed · 10 modeled checks')
            }}
          >
            <RotateCcw />
            Run review
          </button>
          <button
            className="btn primary"
            disabled={!valid}
            onClick={() => {
              rescan(seq + 1)
              setResults(undefined)
              open(1, true)
            }}
          >
            Find alternatives <ArrowRight />
          </button>
        </div>
      </div>
      {r && <Stats r={r} g={g} />}
      <div className="ar-tabs" role="group" aria-label="Architecture review sections">
        {tabs.map((t, i) => (
          <button
            key={t}
            aria-pressed={i === page}
            onClick={() => open(i)}
            disabled={!valid && [1, 2, 4].includes(i)}
          >
            {i === 5 && <History />}
            {t}
          </button>
        ))}
        <span>{custom ? 'Custom targets' : changed ? 'Edited copy' : 'Original'}</span>
      </div>
      {message && (
        <div className="ar-notice" role="status">
          {message}
        </div>
      )}
      {r?.pass && !custom && page !== 5 && (
        <div className="ar-line ar-notice" role="status">
          <b>All 10 checks passed · {r.peak.cost} steady credits</b>
          <span>With a five-minute burst · {r.spike.cost} total credits</span>
          {page !== 2 && page !== 4 && (
            <button className="ar-link" onClick={() => open(2)}>
              Verify the result <ArrowRight />
            </button>
          )}
        </div>
      )}
      {custom && (
        <div className="ar-line ar-notice">
          Custom targets · outside the official challenge{' '}
          <button
            className="ar-link"
            onClick={() => {
              goal(defaults)
              setResults(undefined)
              open(0)
            }}
          >
            Reset targets
          </button>
        </div>
      )}
      {!valid && page !== 5 && (
        <section className="ar-card ar-pad">
          <h2>Review blocked</h2>
          {errors.map((e, i) => (
            <p key={i}>{e}</p>
          ))}
          {!original && <p>The input has an incomplete path. Repair it and make a new baseline.</p>}
          <div className="ar-actions">
            <button className="btn" onClick={() => open(3)}>
              Repair graph
            </button>
            {r && !original && (
              <button className="btn" onClick={() => start({ ...file, d, g })}>
                Use repaired design
              </button>
            )}
            <button className="ar-link" onClick={() => start(challenge())}>
              Start challenge
            </button>
          </div>
        </section>
      )}
      {page === 0 && r && v && focus && (
        <>
          <div className="ar-layout">
            <div className="ar-stack">
              <section className="ar-card ar-visual">
                <Flow d={stress ? probeDesign : d} v={v} selected={selected} select={select} />
                <div className="ar-inspection">
                  <div className="ar-line">
                    <b>{node?.name}</b>
                    <small>
                      {row
                        ? fmt(row.demand) +
                          ' / ' +
                          (row.cap === null ? 'unmetered' : fmt(row.cap)) +
                          ' per second'
                        : 'Control path'}
                    </small>
                  </div>
                  {row && row.cap !== null && (
                    <progress
                      aria-label="Selected component capacity used"
                      value={Math.min(1, util(row))}
                      max="1"
                    />
                  )}
                  <small>
                    {row && node
                      ? fmt(row.dropped) +
                        ' dropped/s · ' +
                        row.serviceMs +
                        ' ms per hop · ' +
                        componentCost(node, d.fleet) +
                        ' steady credits'
                      : 'Control policies are outside the capacity model.'}
                  </small>
                </div>
                <div className="ar-pad ar-sensitivity">
                  <div className="ar-line">
                    <b>Cache sensitivity</b>
                    <div className="ar-actions">
                      <button aria-pressed={!stress} onClick={() => stressOn(false)}>
                        Opening
                      </button>
                      <button
                        aria-pressed={stress}
                        onClick={() => {
                          stressOn(true)
                          setLevel(g.hits)
                        }}
                      >
                        Stress · {g.hits}%
                      </button>
                    </div>
                  </div>
                  {d.graph.parts.some((p) => cacheKind(p.kind)) ? (
                    <label>
                      Preview cache ceiling · {stress ? level + '%' : 'original rates'}
                      <input
                        className="ar-range"
                        aria-label="Preview cache ceiling"
                        type="range"
                        min="0"
                        max="100"
                        value={level}
                        onChange={(e) => {
                          stressOn(true)
                          setLevel(+e.target.value)
                        }}
                      />
                    </label>
                  ) : (
                    <small>No caches on this path.</small>
                  )}
                  <p>{loadLabel(v)}</p>
                  <small>
                    Preview only. The score uses the fixed tests. Time and capacity are estimates.
                  </small>
                </div>
              </section>
            </div>
            <Findings
              items={r.findings}
              index={index}
              choose={(i) => {
                choose(i)
                select('')
                stressOn([2, 9].includes(r.findings[i].test))
                setLevel(g.hits)
              }}
              open={() => result(focus.test)}
            />
          </div>
          <details className="ar-card ar-pad">
            <summary>How health points work · seven categories</summary>
            {r.categories.map(([name, m, n, rule]) => (
              <div className="ar-line ar-category" key={name}>
                <b>
                  {name} · {n === null ? 'Not tested' : n + ' / ' + m}
                </b>
                <p>{rule}</p>
              </div>
            ))}
          </details>
          <div className="ar-line">
            <small>10 repeatable model checks. Verify H12 separately using SQL.</small>
            <button className="ar-link" onClick={() => open(2)}>
              View all checks <ArrowRight />
            </button>
          </div>
        </>
      )}
      {page === 1 && valid && r && (
        <Optimize
          key={seq}
          opt={opt}
          options={options}
          d={d}
          base={base}
          report={r}
          g={g}
          change={change}
          targets={goal}
          fork={fork}
          verify={() => open(2)}
          launch={launch}
          results={results}
          setResults={setResults}
        />
      )}
      {page === 3 && (
        <section className="ar-card ar-pad">
          <div className="ar-line">
            <h2>
              <SlidersHorizontal />
              Edit a copy
            </h2>
            <div className="ar-actions">
              <button
                className="ar-link"
                onClick={() => {
                  change(base)
                  rescan(seq + 1)
                }}
              >
                Restore original
              </button>
              <button className="btn" disabled={!r} onClick={fork}>
                <GitFork />
                Save as fork
              </button>
            </div>
          </div>
          <Controls d={d} change={change} />
          <p>
            The map uses base rates. Each API copy serves twice its displayed rate. Database
            partitions and workers use 10×, queues 100×. A paused service models a full outage.
            Studio lab policies are excluded.
          </p>
          <div className="br-studio iv-whiteboard">
            <Diagram
              key={seq}
              g={d.graph}
              change={(graph) => change({ ...d, graph })}
              playing={false}
              issues={errors}
              tick={0}
              boardLabel="Review copy"
            />
          </div>
          <button className="btn primary" disabled={!r} onClick={() => open(0)}>
            Review changes
          </button>
        </section>
      )}
      {(page === 2 || page === 4) && r && original && (
        <>
          {page === 4 && (
            <section className="ar-card ar-print">
              <Flow d={d} v={r.peak} selected={selected} select={select} />
              <p>
                {d.fleet.servers} copies · {d.fleet.shards} partitions ·{' '}
                {d.fleet.elastic ? 'Elastic' : 'Fixed'} capacity
              </p>
            </section>
          )}
          <Evidence
            key={page}
            r={r}
            base={original}
            d={d}
            g={g}
            test={test}
            sql={currentSQL}
            run={run}
            busy={busy}
            error={err}
            print={page === 4}
            download={download}
          />
        </>
      )}
      {page === 5 && (
        <section className="ar-card ar-pad">
          <div className="ar-line">
            <h2>
              <Layers />
              Saved reviews
            </h2>
            <div className="ar-actions">
              <button className="btn" onClick={() => start(challenge())}>
                Fresh challenge
              </button>
              <button className="btn primary" onClick={fork} disabled={!r}>
                Save as fork
              </button>
            </div>
          </div>
          <p>
            Open a snapshot as a new baseline. Current unsaved edits will be replaced. JSON reports
            can restore the working design and targets.
          </p>
          <label>
            Import review JSON
            <input
              type="file"
              accept=".json"
              onChange={async (e) => {
                const item = e.target.files?.[0]
                if (!item) return
                e.target.value = ''
                try {
                  if (item.size > 8000000) throw Error()
                  const data = JSON.parse(await item.text())
                  if (data.format !== 'benchrift-review-1') throw Error()
                  start(validate(data.input))
                } catch {
                  notify('Invalid report. Choose a Benchrift review JSON under 8 MB.')
                }
              }}
            />
          </label>
          {!history.length && <p>No saved forks on this device yet.</p>}
          {history.map((s) => (
            <div key={s.id} className="ar-line ar-category">
              <div>
                <b>{s.source}</b>
                <small>
                  {new Date(s.at).toLocaleString()} · {s.d.fleet.servers} copies ·{' '}
                  {s.d.fleet.shards} partitions
                </small>
              </div>
              <div className="ar-actions">
                <button className="btn" onClick={() => start(s)}>
                  Open fork
                </button>
                {deleting === s.id ? (
                  <>
                    <button className="ar-link" onClick={() => confirm('')}>
                      Cancel
                    </button>
                    <button
                      className="btn"
                      onClick={() => {
                        try {
                          erase(s.id)
                          refresh(snapshots())
                        } catch {
                          notify('Could not delete this fork.')
                        }
                      }}
                    >
                      Delete fork
                    </button>
                  </>
                ) : (
                  <button className="icon" onClick={() => confirm(s.id)} aria-label="Remove fork">
                    <Trash2 />
                  </button>
                )}
              </div>
            </div>
          ))}
        </section>
      )}
      <div className="ar-line ar-foot">
        <span>Saved forks stay in this browser. Save before leaving.</span>
        <button className="ar-link" disabled={!r} onClick={download}>
          <Download />
          Export review
        </button>
      </div>
    </main>
  )
}
