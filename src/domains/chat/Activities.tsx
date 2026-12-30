import { useState, useEffect, useRef } from 'react'
import { ArrowRight, Database, Download, GitCompare } from 'lucide-react'
import { Maya } from '../../architect/Brief'
import { generate as askAI, useEngine, stopQuestion } from '../../interviews/maya/engine'
import { validateQuestion } from '../../interviews/maya/coach'
import { downloadJSON } from '../../studio/projects'
import {
  cost,
  fmt,
  verify,
  battle,
  replay,
  generate,
  missions,
  names,
  loads,
  network,
  type Design,
  type Load,
} from './model'
import { gate, evidence, replace, type Props } from './projects'
export function Mission({ p, update, next }: Props & { next: () => void }) {
  const i = p.mission,
    m = missions[i],
    choice = p.picks[i]
  const [note, tell] = useState(''),
    [hint, show] = useState(false)
  useEffect(() => tell(''), [p.design, p.picks, p.proof, p.packetProof])
  function check() {
    const reason = gate(p)
    if (reason) return tell(reason)
    update({ records: replace(p.records, i, p.design) })
    tell('Verified. Design recorded in Journal.')
  }
  return (
    <section className="ar-card ar-pad">
      <Maya />
      <h2>{i === 0 ? 'Connect ' + fmt(p.brief.connections) + ' devices' : m[0]}</h2>
      <p>
        {
          [
            'Accept every initial connection within budget.',
            'Keep acknowledged history through a restart. Run the local SQL test.',
            'Deliver a shuffled retry with no duplicate bubbles.',
            'Keep private chats responsive and drain group work.',
            'Survive gateway, broker and storage faults. Recover connections within 30 seconds.',
          ][i]
        }
      </p>
      <b>{m[1]}</b>
      {choice < 0 ? (
        <div className="ac-stack">
          {[0, 1].map((j) => (
            <button
              className="btn"
              key={j}
              onClick={() => update({ picks: replace(p.picks, i, j) })}
            >
              {m[j + 2]}
            </button>
          ))}
          <button className="ar-link" onClick={() => show(!hint)}>
            Explain the idea
          </button>
        </div>
      ) : (
        <b>
          {choice === i % 2 ? 'Correct' : 'Try this instead'} · {m[2 + (i % 2)]}
        </b>
      )}
      {(hint || choice >= 0) && <p className="ar-notice">{m[4]}</p>}
      <small>
        Verify uses the original workload and scheduled faults. Your practice settings cannot lower
        the target.
      </small>
      <button className="btn primary" onClick={check}>
        Verify mission
      </button>
      {note && <b role="status">{note}</b>}
      {p.records[i] && (
        <button className="btn" onClick={next}>
          {i === 4 ? 'Defend design' : 'Next mission'}
          <ArrowRight />
        </button>
      )}
    </section>
  )
}
export function SQL({ p, update }: Props) {
  const [busy, set] = useState(false),
    [error, warn] = useState('')
  const job = useRef<AbortController | null>(null)
  useEffect(() => () => job.current?.abort(), [])
  async function run() {
    const c = new AbortController()
    job.current = c
    set(true)
    warn('')
    try {
      const proof = await (await import('./sql')).testHistory(c.signal)
      if (!c.signal.aborted) update({ proof })
    } catch {
      if (!c.signal.aborted)
        warn('Unable to verify the local database. Free browser memory and retry.')
    } finally {
      if (!c.signal.aborted) set(false)
    }
  }
  return (
    <section className="ar-card ar-pad">
      <h2>
        <Database />
        Resume after #42
      </h2>
      <p>
        Two DuckDB connections use fixed samples. Retry #43, skip another chat and read missing
        history in order.
      </p>
      <button className="btn" disabled={busy} onClick={run}>
        {busy ? 'Running SQL…' : 'Run SQL sync'}
      </button>
      {error && <p role="alert">{error}</p>}
      {p.proof && (
        <>
          <b role="status" className="ar-good">
            DuckDB {p.proof.version} · {p.proof.rows} · one copy of #43
          </b>
          {p.proof.steps.map((v, j) => (
            <details key={j}>
              <summary>
                {v.connection} · {v.label}
              </summary>
              <code>{v.sql}</code>
              <p>{v.result}</p>
            </details>
          ))}
        </>
      )}
    </section>
  )
}
export function Battle({ p, apply }: { apply: (d: Design) => void } & Props) {
  const [guess, pick] = useState(''),
    [revealed, show] = useState(false),
    [slot, swap] = useState(-1),
    [load, select] = useState<Load>('Midnight'),
    [tight, limit] = useState(false)
  const b = { ...p.brief, budget: tight ? Math.min(1600, p.brief.budget) : p.brief.budget }
  const designs = names.map((_, i) => (slot === i ? p.design : generate(b, i))),
    labels = names.map((n, i) => (slot === i ? 'My design' : n))
  const result = battle(b, designs, p.net, load)
  const [search, setSearch] = useState<{ best?: Design; tried: number }>()
  const worker = useRef<Worker | null>(null)
  useEffect(() => () => worker.current?.terminate(), [])
  function optimize() {
    worker.current?.terminate()
    setSearch({ tried: 0 })
    try {
      const w = new Worker(new URL('./optimizer.worker.ts', import.meta.url), { type: 'module' })
      worker.current = w
      w.onmessage = (e) => {
        setSearch(e.data)
        w.terminate()
      }
      w.onerror = () => {
        setSearch({ tried: -1 })
        w.terminate()
      }
      w.postMessage({ b, n: p.net, load })
    } catch {
      setSearch({ tried: -1 })
    }
  }
  function reset() {
    worker.current?.terminate()
    setSearch(undefined)
    pick('')
    show(false)
  }
  return (
    <section className="ar-card ar-pad">
      <h2>
        <GitCompare />
        Architecture Battle
      </h2>
      <p>
        All three face the full storm with your network settings. The lowest-cost qualifying plan
        wins. Online delivery P95 breaks cost ties, then display order. A winning plan may still
        block attempts during reconnects.
      </p>
      <div className="ac-actions">
        <select
          aria-label="Battle workload"
          value={load}
          onChange={(e) => {
            select(e.target.value as Load)
            reset()
          }}
        >
          {loads.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
        <select
          aria-label="Compare my design"
          value={slot}
          onChange={(e) => {
            swap(+e.target.value)
            reset()
          }}
        >
          <option value={-1}>Generated plans only</option>
          {names.map((name, i) => (
            <option key={i} value={i}>
              Replace {name}
            </option>
          ))}
        </select>
        <label>
          <input
            type="checkbox"
            checked={tight}
            onChange={() => {
              limit(!tight)
              reset()
            }}
          />{' '}
          1,600-credit challenge
        </label>
      </div>
      <p>
        {fmt(b.budget)} credits ·{' '}
        {
          [
            'Original group traffic',
            'Direct messages only',
            '10% small group traffic',
            '3% group traffic',
            '5% group traffic',
            'At least 12% packet loss',
          ][loads.indexOf(load)]
        }
      </p>
      <div className="ac-actions">
        <b>Predict</b>
        {[...labels, 'None'].map((n) => (
          <button
            className="ac-tag"
            key={n}
            aria-pressed={guess === n}
            onClick={() => {
              pick(n)
              show(false)
            }}
          >
            {n}
          </button>
        ))}
        <button className="btn primary" disabled={!guess} onClick={() => show(true)}>
          Run battle
        </button>
      </div>
      {revealed && (
        <div className="ar-notice" role="status">
          Winner · {labels[result.winner] ?? 'None'} · Your prediction · {guess}
        </div>
      )}
      <div className="ob-three">
        {result.rows.map(({ r, fail }, i) => (
          <div className={'ac-box ' + (revealed && i === result.winner ? 'ob-pass' : '')} key={i}>
            <h2>{labels[i]}</h2>
            <b>{fmt(r.credits)} credits</b>
            {revealed && (
              <>
                <strong className={fail ? 'ar-bad' : 'ar-good'}>{fail || 'Passed'}</strong>
                <p>
                  {fmt(r.peakP95)} ms worst P95 · {r.recovery} s reconnect
                </p>
                <p>
                  {fmt(r.rejected)} blocked · {fmt(r.lost)} accepted lost
                </p>
                <p>
                  {fmt(r.duplicates)} duplicates · {fmt(r.disorder)} ordering faults
                </p>
                <p>{fmt(r.queue)} queued operations</p>
              </>
            )}
            <button className="btn" onClick={() => apply(designs[i])}>
              Inspect {labels[i]}
            </button>
          </div>
        ))}
      </div>
      <small>
        Optimization tip · Start with Resilient. Test fewer gateways, partitions and workers. Read
        fan-out costs less than Hybrid. Replace a slot with My design to retest.
      </small>
      <div className="ac-actions">
        <button className="btn" disabled={search?.tried === 0} onClick={optimize}>
          Search cheaper variants
        </button>
        {search && (
          <small role="status">
            {search.tried === 0
              ? 'Testing variants…'
              : search.tried < 0
                ? 'Background search unavailable. Try manual settings.'
                : search.tried +
                  ' tested · ' +
                  (search.best
                    ? cost(search.best) +
                      ' credits · ' +
                      search.best.gateways +
                      ' gateways · ' +
                      search.best.brokers +
                      ' partitions · ' +
                      search.best.workers +
                      ' workers · ' +
                      search.best.mode
                    : 'No passing design in this search.')}
          </small>
        )}
        {search?.best && (
          <button className="btn primary" onClick={() => apply(search.best!)}>
            Apply tested variant
          </button>
        )}
      </div>
    </section>
  )
}
const questions = [
  'How does your heartbeat interval affect gateway load?',
  'What must be saved before you confirm receipt?',
  'How does a retry keep its place in the conversation?',
  'When should a group use shared history?',
  'What happens to blocked senders during recovery?',
]
export function Journal({ p, update, apply }: Props & { apply: (d: Design) => void }) {
  const [index, select] = useState(0),
    [reply, say] = useState('')
  const engine = useEngine(),
    seq = useRef(0)
  useEffect(
    () => () => {
      seq.current++
      stopQuestion()
    },
    [],
  )
  const r = replay(p.brief, p.design)[240],
    checks = verify(p.brief, p.design),
    count = checks.filter((c) => c.ok).length
  const unlocked = p.records.every(Boolean) && count === 5 && evidence(p) && p.packetProof
  const coverage = p.answers.filter((a) => a.trim().length >= 12).length
  async function ask() {
    const id = ++seq.current
    const v = await askAI(
      JSON.stringify({
        focus: questions[index],
        answer: p.answers[index].slice(0, 400),
        blocked: r.rejected,
        credits: r.credits,
      }),
    )
    if (id === seq.current)
      say(
        validateQuestion(v, (['load', 'region', 'retry', 'load', 'region'] as const)[index]) ||
          'How would you test that decision during the storm?',
      )
  }
  function report() {
    const lines = [
      '# ' + p.name,
      'Simulated storm · ' +
        count +
        '/5 · ' +
        r.credits +
        ' credits · ' +
        fmt(r.peakP95) +
        ' ms worst online P95',
      fmt(r.offered) +
        ' offered · ' +
        fmt(r.accepted) +
        ' accepted · ' +
        fmt(r.rejected) +
        ' blocked · ' +
        fmt(r.lost) +
        ' lost',
      fmt(r.duplicates) +
        ' duplicates · ' +
        fmt(r.disorder) +
        ' ordering faults · ' +
        r.recovery +
        ' seconds to reconnect',
      p.proof ? 'DuckDB ' + p.proof.version + ' · ' + p.proof.rows : 'No SQL result',
      ...missions.flatMap(([name], i) => [
        '## ' + name,
        checks[i].reason,
        p.notes[i],
        questions[i],
        p.answers[i],
      ]),
      '## Design history',
      ...p.history.map((v) => v.name + ' · ' + cost(v.design) + ' credits'),
    ]
    const el = document.createElement('a')
    el.href = URL.createObjectURL(new Blob([lines.join('\n\n')], { type: 'text/markdown' }))
    el.download = 'orbit.md'
    el.click()
    setTimeout(() => URL.revokeObjectURL(el.href), 1000)
  }
  const { chat, ...project } = p
  return (
    <>
      <section className="ar-card ar-pad">
        <div className="ac-row">
          <h2>Delivery report · {count * 20}/100</h2>
          <div className="ac-actions">
            <button className="btn" onClick={report}>
              <Download />
              Download journal
            </button>
            <button
              className="btn"
              onClick={() =>
                downloadJSON(
                  {
                    format: 'benchrift-orbit-1',
                    simulation: true,
                    project,
                    checks,
                    storm: r,
                    network,
                    unlocked,
                  },
                  'orbit',
                )
              }
            >
              Export JSON
            </button>
          </div>
        </div>
        <b>
          {p.records.filter(Boolean).length}/5 recorded · {count}/5 current checks · {coverage}/5
          explanations
        </b>
        <p>
          Scheduled storm · {fmt(r.offered)} offered · {fmt(r.accepted)} accepted ·{' '}
          {fmt(r.rejected)} blocked · {fmt(r.lost)} accepted lost
        </p>
        <p>
          {fmt(r.duplicates)} visible duplicates · {fmt(r.disorder)} ordering faults ·{' '}
          {fmt(r.queue)} queued · {fmt(r.peakP95)} ms peak P95 · {r.recovery} s recovery ·{' '}
          {fmt(r.credits)} credits
        </p>
        <small>
          Each passing mission is worth 20 points. Reports include decisions and defense answers.
          Sample chat text stays out of both exports.
        </small>
        <div className="ac-box">
          {missions.map(([name], i) => (
            <div className="ac-row" key={name}>
              <b>{name}</b>
              <small>{checks[i].reason}</small>
              {p.records[i] && (
                <button className="ar-link" onClick={() => apply(p.records[i]!)}>
                  Restore mission {i + 1}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
      <div className="ac-pair">
        <section className="ar-card ar-pad">
          <Maya />
          <h2>Design defense</h2>
          <select
            aria-label="Defense topic"
            value={index}
            onChange={(e) => {
              seq.current++
              say('')
              select(+e.target.value)
            }}
          >
            {missions.map(([n], i) => (
              <option key={n} value={i}>
                {n}
              </option>
            ))}
          </select>
          <label>
            Decision notes
            <textarea
              maxLength={1500}
              rows={3}
              value={p.notes[index]}
              onChange={(e) => update({ notes: replace(p.notes, index, e.target.value) })}
            />
          </label>
          {unlocked ? (
            <>
              <b>{questions[index]}</b>
              <textarea
                aria-label="Defense answer"
                rows={4}
                maxLength={1500}
                value={p.answers[index]}
                onChange={(e) => {
                  seq.current++
                  say('')
                  update({ answers: replace(p.answers, index, e.target.value) })
                }}
              />
              {engine.phase === 'ready' && (
                <button className="btn" disabled={!p.answers[index].trim()} onClick={ask}>
                  AI follow-up
                </button>
              )}
              {reply && <p role="status">{reply}</p>}
              <button
                className="btn primary"
                onClick={() => {
                  seq.current++
                  say('')
                  select((index + 1) % 5)
                }}
              >
                Next question
              </button>
              <small>
                Coverage counts answers of at least 12 characters. Have someone review the
                reasoning.
              </small>
            </>
          ) : (
            <p>
              Record five missions and pass all checks with SQL and packet evidence to defend your
              design.
            </p>
          )}
        </section>
        <section className="ar-card ar-pad">
          <h2>Version history</h2>
          <p>
            Snapshots retain the last 50 designs. Restoring one keeps your current brief and chat
            history.
          </p>
          {[...p.history].reverse().map((v, i) => (
            <div className="ac-row" key={i}>
              <b>{v.name}</b>
              <button className="ar-link" onClick={() => apply(v.design)}>
                Restore · {cost(v.design)} credits
              </button>
            </div>
          ))}
        </section>
      </div>
    </>
  )
}
