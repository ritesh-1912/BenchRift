import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  FastForward,
  GitFork,
  Layers,
  Pause,
  PenTool,
  Play,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Undo2,
  Expand,
  Shrink,
} from 'lucide-react'
import { Flow } from '../review/Flow'
import { Evidence } from '../review/Evidence'
import { fmt } from '../interviews/cases'
import { componentCost } from '../interviews/design'
import { cacheKind } from '../studio/graph'
import { Brief, Maya } from './Brief'
import { Compare, Editor, Scenarios, SearchPanel } from './Experiments'
import { Defense, Journal } from './Journal'
import { inspect, describe, remove, request, type Proposal } from './planner'
import { persist, restore } from './library'
import { append, lineage, official, type Book, type Entry } from './journey'
import '@xyflow/react/dist/style.css'
import '../studio/studio.css'
import '../interviews/interview.css'
import '../interviews/maya/maya.css'
import '../review/review.css'
import './architect.css'

const pages = ['Design', 'Edit', 'Test', 'Optimize', 'Defend', 'Journal']
export default function Architect({ id, prompt }: { id?: string; prompt?: string }) {
  const [initial, load] = useState<{ b: Book; play: boolean } | undefined>(() => {
    const b = id && restore().find((v) => v.id === id)
    return b ? { b, play: false } : undefined
  })
  function open(b: Book, play: boolean) {
    load({ b, play })
    window.scrollTo(0, 0)
  }
  return (
    <main className="wrap ar ac">
      {initial ? (
        <Workspace
          initial={initial.b}
          auto={initial.play}
          home={() => {
            load(undefined)
            window.scrollTo(0, 0)
          }}
        />
      ) : (
        <>
          <a href="#architect" className="ar-link">
            <ArrowLeft />
            Architecture Playground
          </a>
          <Brief open={open} initialPrompt={prompt} />
        </>
      )}
    </main>
  )
}
function Workspace({ initial, auto, home }: { initial: Book; auto: boolean; home: () => void }) {
  const [b, set] = useState(initial),
    [page, tab] = useState(initial.mode === 'Manual' && initial.at === 0 ? 1 : 0),
    [playing, play] = useState(auto),
    [wide, expand] = useState(false)
  const [pick, select] = useState(''),
    [draft, preview] = useState<Proposal>(),
    [query, type] = useState(''),
    [msg, say] = useState(''),
    [saved, status] = useState(true)
  const [busy, wait] = useState(false),
    [err, warn] = useState(''),
    [show, compare] = useState(-1)
  const job = useRef<AbortController | null>(null)
  const s = b.steps[b.at],
    d = s.d,
    g = s.g
  const { errors, r } = useMemo(() => inspect(d, g), [d, g])
  const parent = b.steps[s.parent]
  const base = useMemo(() => parent && inspect(parent.d, g).r, [parent, g])
  const failure = r?.findings[0]
  const node = d.graph.parts.find((n) => n.id === (pick || failure?.id)) ?? d.graph.parts[1]
  const row = r?.peak.rows.find((n) => n.id === node?.id)
  const last = b.length - 1
  const path = lineage(b)
  const guided = official(b)
  function update(info: Partial<Entry>) {
    const index = b.at
    set((old) => ({
      ...old,
      steps: old.steps.map((v, i) => (i === index ? { ...v, ...info } : v)),
    }))
  }
  useEffect(() => {
    status(persist(b))
  }, [b])
  useEffect(() => () => job.current?.abort(), [])
  useEffect(() => {
    if (!playing) return
    if (b.at >= last) {
      play(false)
      return
    }
    const id = setTimeout(() => {
      select('')
      set((old) => ({ ...old, at: old.at + 1 }))
    }, 3500)
    return () => clearTimeout(id)
  }, [playing, b.at, last])
  function reset() {
    play(false)
    preview(undefined)
    select('')
    say('')
    type('')
    compare(-1)
    job.current?.abort()
    wait(false)
    warn('')
  }
  function open(i: number) {
    play(false)
    preview(undefined)
    say('')
    tab(i)
    window.scrollTo(0, 0)
    if (i === 2) update({ tested: true })
  }
  function go(i: number) {
    reset()
    tab(0)
    set((old) => ({ ...old, at: i }))
    window.scrollTo(0, 0)
  }
  function propose(p: Proposal) {
    play(false)
    preview(p)
    say('')
    update({ tried: true })
    window.scrollTo(0, 0)
  }
  function commit(fork: boolean, note: string) {
    if (!draft) return
    reset()
    tab(0)
    set((old) => append(old, draft, fork, note))
    window.scrollTo(0, 0)
  }
  function ask(input: string) {
    play(false)
    type('')
    const q = input.toLowerCase()
    if (/undo|go back/.test(q)) {
      if (parent) go(s.parent)
      else say('You are at the first version.')
      return
    }
    if (/explain|why|simple|like i.m five/.test(q)) {
      if (node) say(node.name + ' · ' + describe(node) + ' ' + s.why)
      return
    }
    if (/optim|cheapest|improve design/.test(q)) {
      open(3)
      return
    }
    try {
      const p = request(input, d, g)
      if (p) {
        if (JSON.stringify(p.d) === JSON.stringify(d) && JSON.stringify(p.g) === JSON.stringify(g))
          say('This setting is already active. Inspect the evidence in Test.')
        else propose(p)
      } else
        say(
          'Try “add a partition”, “set 57 servers”, “remove cache”, “protect payments”, “add a standby” or “double reads”. Only supported changes can be previewed.',
        )
    } catch {
      say('This path needs a manual connection. Open Edit to change the graph.')
    }
  }
  async function sql() {
    const controller = new AbortController()
    job.current = controller
    wait(true)
    warn('')
    try {
      const result = await (await import('../interviews/sql')).runSQL(0, d, controller.signal)
      if (!controller.signal.aborted) update({ sql: result })
    } catch {
      if (!controller.signal.aborted)
        warn('The local database could not start. Try again in a fresh tab.')
    } finally {
      if (!controller.signal.aborted) wait(false)
    }
  }
  const compareTo = b.steps[show]
  const compared = useMemo(() => compareTo && inspect(compareTo.d, g).r, [compareTo, g])
  return (
    <>
      <div className="ac-row ac-top">
        <div>
          <button className="ar-link" onClick={home}>
            <ArrowLeft />
            Architect home
          </button>
          <h1>
            {b.mode === 'Guided'
              ? 'The Blank Canvas Challenge'
              : b.mode === 'Manual'
                ? 'Ticket workshop'
                : 'Custom ticket service'}
          </h1>
        </div>
        <div className="ac-actions">
          <small>
            {saved
              ? draft || page === 1
                ? 'Changes pending · apply to save'
                : 'Saved locally'
              : 'Session only · export your journal'}
          </small>
          <button className="btn" disabled={!parent} onClick={() => go(s.parent)}>
            <Undo2 />
            Undo
          </button>
          <button
            className="btn"
            disabled={!r}
            onClick={() =>
              propose({
                d,
                g,
                name: 'Design fork',
                why: 'Keep a copy of this version to explore a different approach.',
              })
            }
          >
            <GitFork />
            Fork
          </button>
          <button className="btn primary" disabled={!r} onClick={() => open(2)}>
            Verify design <ArrowRight />
          </button>
        </div>
      </div>
      <div className="ar-tabs" role="group" aria-label="Architect sections">
        {pages.map((name, i) => (
          <button
            key={name}
            aria-pressed={page === i && !draft}
            onClick={() => open(i)}
            disabled={(!r && [2, 3, 4].includes(i)) || (i === 4 && (!r?.pass || !s.tested))}
          >
            {name}
            {i === 5 ? ' · ' + b.steps.length : ''}
          </button>
        ))}
        <span>
          {guided ? 'Guided' : 'Practice'} · V{b.at + 1}
        </span>
      </div>
      {draft ? (
        <Compare
          s={s}
          base={r}
          p={draft}
          update={preview}
          cancel={() => {
            preview(undefined)
            say('Proposal discarded. The source version is unchanged.')
          }}
          accept={commit}
        />
      ) : page === 1 ? (
        <Editor s={s} preview={propose} cancel={() => open(0)} />
      ) : page === 5 ? (
        <Journal b={b} go={go} update={update} />
      ) : !r ? (
        <section className="ar-card ar-pad">
          <h2>Connect the request path</h2>
          <p>{errors.join(' ')}</p>
          <button className="btn" onClick={() => open(1)}>
            Edit graph
          </button>
        </section>
      ) : page === 4 ? (
        <Defense s={s} r={r} update={update} finish={() => open(5)} />
      ) : page === 3 ? (
        <SearchPanel key={b.at} s={s} preview={propose} done={(n) => update({ searched: n })} />
      ) : page === 2 ? (
        <>
          <div className="ar-notice ac-row">
            <b>{r.pass ? 'All ten checks passed' : 'Investigate · ' + failure?.title}</b>
            <button className="btn primary" onClick={() => open(r.pass ? 4 : 3)}>
              {r.pass ? 'Defend design' : 'Find alternatives'}
              <ArrowRight />
            </button>
          </div>
          <Scenarios
            s={s}
            r={r}
            preview={propose}
            attempt={(prediction) => update({ prediction })}
          />
          <div className="ac-row">
            <label>
              Compare against{' '}
              <select value={show} onChange={(e) => compare(+e.target.value)}>
                <option value={-1}>Parent or current version</option>
                {b.steps.map(
                  (v, i) =>
                    i !== b.at &&
                    !inspect(v.d, g).errors.length && (
                      <option value={i} key={i}>
                        V{i + 1} · {v.name}
                      </option>
                    ),
                )}
              </select>
            </label>
            <small>Both versions use the active targets.</small>
          </div>
          <Evidence
            key={show}
            d={d}
            g={g}
            base={compared ?? base ?? r}
            r={r}
            test={-1}
            sql={s.sql}
            busy={busy}
            run={sql}
            error={err}
            print={false}
            download={() => open(5)}
          />
        </>
      ) : (
        <>
          <div className={'ac-grid ' + (wide ? 'ac-wide' : '')}>
            {!wide && (
              <section className="ar-card ar-pad ac-mentor">
                <Maya />
                <div className="ac-speech" aria-live="polite">
                  <small>
                    {b.at < b.length
                      ? 'Generation · ' + (b.at + 1) + ' of ' + b.length
                      : 'Decision · V' + (b.at + 1)}
                  </small>
                  <h2>{s.name}</h2>
                  <p>{s.why}</p>
                </div>
                <div className="ac-row">
                  <b>Try a change</b>
                  <SlidersHorizontal />
                </div>
                <div className="ac-actions">
                  {['Add a partition', 'Remove cache', 'Double reads', 'Explain simply'].map(
                    (v) => (
                      <button className="ac-tag" key={v} onClick={() => ask(v)}>
                        {v}
                      </button>
                    ),
                  )}
                </div>
                {msg && <p role="status">{msg}</p>}
                <form
                  className="ac-command"
                  onSubmit={(e) => {
                    e.preventDefault()
                    ask(query)
                  }}
                >
                  <textarea
                    rows={2}
                    aria-label="Ask Architect"
                    maxLength={300}
                    placeholder="Try “Set 57 servers”"
                    value={query}
                    onFocus={() => play(false)}
                    onChange={(e) => type(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        if (query.trim()) ask(query)
                      }
                    }}
                  />
                  <button className="icon" disabled={!query.trim()} aria-label="Send to Maya">
                    <Send />
                  </button>
                </form>
                <small>Local commands · previews only</small>
              </section>
            )}
            <div className="ac-stage ar-card">
              <div className="ac-row ac-strip">
                <b>
                  <PenTool />
                  Canvas · V{b.at + 1}
                </b>
                <div className="ac-actions">
                  <button className="ar-link" onClick={() => open(1)}>
                    Edit graph
                  </button>
                  <button
                    className="icon"
                    aria-label={wide ? 'Show panels' : 'Focus canvas'}
                    onClick={() => expand(!wide)}
                  >
                    {wide ? <Shrink /> : <Expand />}
                  </button>
                </div>
              </div>
              <div key={b.at} className="ac-scene">
                <Flow
                  d={d}
                  v={r.peak}
                  selected={node?.id ?? ''}
                  select={(id) => {
                    play(false)
                    select(id)
                  }}
                />
              </div>
              {node && (
                <div className="ac-dna">
                  <div className="ac-row">
                    <b>{node.name}</b>
                    <small>
                      Added V
                      {(path.find((i) => b.steps[i].d.graph.parts.some((n) => n.id === node.id)) ??
                        b.at) + 1}{' '}
                      · {componentCost(node, d.fleet)} steady credits
                    </small>
                  </div>
                  <p>{describe(node)}</p>
                  <div className="ac-row">
                    <small>
                      {row
                        ? fmt(row.demand) + ' requests/s · ' + fmt(row.dropped) + ' dropped/s'
                        : 'Control path'}
                    </small>
                    <button
                      className="ar-link"
                      onClick={() =>
                        propose({
                          d: remove(d, node),
                          g,
                          name: 'Remove ' + node.name,
                          why: cacheKind(node.kind)
                            ? 'Route reads through the database.'
                            : 'Check which connections would break before removing this component.',
                        })
                      }
                    >
                      Simulate removal
                    </button>
                  </div>
                </div>
              )}
            </div>
            {!wide && (
              <aside className="ar-card ar-pad ac-inspector">
                <b>
                  <Layers />
                  Live estimates
                </b>
                <div className="ac-cost">
                  <strong>{r.peak.cost}</strong> / {g.budget} credits
                </div>
                <progress
                  aria-label="Steady budget used"
                  max={g.budget}
                  value={Math.min(g.budget, r.peak.cost)}
                />
                <div className="ac-line">
                  <span>Read P95</span>
                  <b>{r.peak.p95 ? r.peak.p95 + ' ms' : 'No reads'}</b>
                </div>
                <div className="ac-line">
                  <span>Checks</span>
                  <b>{r.list.filter((t) => t.ok).length} / 10</b>
                </div>
                <div className="ac-meter">
                  {r.list.map((t) => (
                    <i
                      key={t.name}
                      title={t.name}
                      style={{ background: t.ok ? 'var(--cache)' : 'var(--rail)' }}
                    />
                  ))}
                </div>
                <small>Health {r.points}/95 · tracing untested</small>
                <div className="ac-rule" />
                <b>Opening targets</b>
                <div className="ac-line">
                  <span>Reads/s</span>
                  <b>{fmt(g.reads)}</b>
                </div>
                <div className="ac-line">
                  <span>Writes/s</span>
                  <b>{fmt(g.writes)}</b>
                </div>
                <div className="ac-line">
                  <span>Read limit</span>
                  <b>{g.ms} ms</b>
                </div>
                <div className="ac-line">
                  <span>Recovery</span>
                  <b>{g.recovery} s</b>
                </div>
                <button
                  className={'ac-risk ' + (r.pass ? 'ar-good' : 'ar-warn')}
                  onClick={() => open(2)}
                >
                  {r.pass ? <Check /> : <ArrowRight />}
                  {r.pass
                    ? 'Verify all checks'
                    : (failure?.test === 2 ? 'Cold cache · ' : '') + failure?.title}
                </button>
              </aside>
            )}
          </div>
          <section className="ar-card ar-pad ac-time">
            <div className="ac-row">
              <b>Generation replay</b>
              <div className="ac-actions">
                <button
                  className="ar-link"
                  onClick={() => {
                    go(0)
                    play(b.length > 1)
                  }}
                >
                  <RotateCcw />
                  Replay
                </button>
                <button className="btn" disabled={b.at >= last} onClick={() => play(!playing)}>
                  {playing ? (
                    <>
                      <Pause />
                      Pause
                    </>
                  ) : (
                    <>
                      <Play />
                      Resume
                    </>
                  )}
                </button>
                <button className="btn" onClick={() => go(last)}>
                  <FastForward />
                  Jump to proposal
                </button>
              </div>
            </div>
            <div className="ac-timeline">
              {b.steps.slice(0, b.length).map((v, i) => (
                <button key={i} onClick={() => go(i)} aria-pressed={b.at === i}>
                  <span>{i + 1}</span>
                  {v.name}
                </button>
              ))}
            </div>
            {b.steps.length > b.length && (
              <div className="ac-actions">
                {b.steps.slice(b.length).map((v, j) => (
                  <button
                    className="ac-tag"
                    key={j}
                    aria-pressed={b.at === j + b.length}
                    onClick={() => go(j + b.length)}
                  >
                    V{j + b.length + 1} · {v.name}
                  </button>
                ))}
              </div>
            )}
            <small>
              Opening traffic and costs are simulated. Select a service to pause. A fork preserves
              earlier versions. Verify all ten checks to unlock the defense.
            </small>
          </section>
        </>
      )}
    </>
  )
}
