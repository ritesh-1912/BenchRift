import { useState, useEffect, useRef } from 'react'
import { ArrowRight, Check, Database, Download, Printer, GitFork } from 'lucide-react'
import { Maya } from '../../architect/Brief'
import { generate, stopQuestion, useEngine } from '../../interviews/maya/engine'
import { validateQuestion } from '../../interviews/maya/coach'
import { downloadJSON } from '../../studio/projects'
import {
  price,
  fmt,
  verify,
  simulate,
  missions,
  predict,
  scenario,
  variants,
  lengthFor,
  winner,
  type Scenario,
  type Design,
} from './model'
import { gate, proved, isOfficial, type Project } from './projects'
import { Controls } from './Design'

type Props = { p: Project; update: (data: Partial<Project>) => void }
export function replace<T>(source: T[], index: number, value: T) {
  return source.map((v, i) => (i === index ? value : v))
}
const hints = [
  'Base62 has 62 symbols. Multiply by 62 for each added character. Use a sequential ID and reserve room for the next day.',
  'Readers handle 10,000 operations/s each. Try a cache with 90% hits, or add readers to share the peak.',
  'The example is cached at second zero. A 30-second TTL keeps it past second 8. Check the deadline on every hit, shorten the TTL or bypass the cache.',
  'Both writers see an empty code. Enforce uniqueness in storage, then retry the second write with a new code.',
  'Use a synchronized standby to keep writes flowing when the primary region fails. Compare edge routing against the distant origin. Recheck all five missions.',
]
export function Challenge({ p, update, next }: { next: () => void } & Props) {
  const [hint, show] = useState(false),
    [msg, say] = useState('')
  const i = p.mission,
    m = missions[i],
    b = p.brief
  const min = lengthFor(b.links + b.creates)
  const choices = i
    ? [...m.slice(3)]
    : [Math.max(1, min - 1), Math.max(2, min), Math.max(3, min + 1)].map((v) => String(v))
  const answer = predict(b, i)
  const pick = p.predictions[i]
  function check() {
    const reason = gate(p)
    if (reason) {
      say(reason)
      return
    }
    update({
      records: replace(p.records, i, {
        time: Date.now(),
        design: p.design,
        prediction: pick,
        note: p.notes[i],
      }),
    })
    say('Mission verified. A snapshot is in your journal.')
  }
  useEffect(() => say(''), [p.design, p.proof, p.links, p.predictions])
  return (
    <section className="ar-card ar-pad">
      <Maya />
      <h2>{m[0]}</h2>
      <p>
        {i === 0
          ? 'Make room for ' + fmt(b.links) + ' destinations and one more day of growth.'
          : m[1]}
      </p>
      <b>{m[2]}</b>
      {pick < 0 ? (
        <div className="ac-actions">
          {choices.map((v, j) => (
            <button
              className="btn"
              key={j}
              onClick={() => update({ predictions: replace(p.predictions, i, j) })}
            >
              {v}
            </button>
          ))}
        </div>
      ) : (
        <div className="ar-notice">
          <b>{pick === answer ? 'Correct' : 'Your guess · ' + choices[pick]}</b>
          <p>
            {i === 0
              ? fmt(b.links + b.creates) + ' codes need at least ' + min + ' characters. '
              : ''}
            {hints[i]}
          </p>
        </div>
      )}
      {pick < 0 && (
        <button className="ar-link" onClick={() => show(!hint)}>
          Explain the idea
        </button>
      )}
      {hint && pick < 0 && <p>{hints[i]}</p>}
      <small>
        Verify uses the fixed mission at 100% growth with no extra faults. Practice controls affect
        the live preview only.
      </small>
      <div className="ac-actions">
        <button className="btn primary" onClick={check}>
          Verify mission <Check />
        </button>
        {p.records[i] && (
          <button className="btn" onClick={next}>
            {i === 4 ? 'Defend design' : 'Next mission'}
            <ArrowRight />
          </button>
        )}
      </div>
      {msg && <p role="status">{msg}</p>}
    </section>
  )
}
export function SQL({ p, update }: Props) {
  const [busy, start] = useState(false),
    [error, warn] = useState('')
  const job = useRef<AbortController | null>(null)
  const proof = p.proof
  useEffect(() => {
    start(false)
    warn('')
    return () => job.current?.abort()
  }, [p.design.unique, p.design.retry])
  async function run() {
    const c = new AbortController()
    job.current = c
    start(true)
    warn('')
    try {
      const result = await (await import('./sql')).runRace(p.design, c.signal)
      if (!c.signal.aborted) update({ proof: result })
    } catch {
      if (!c.signal.aborted) warn('Could not run DuckDB. Retry after freeing browser memory.')
    } finally {
      if (!c.signal.aborted) start(false)
    }
  }
  return (
    <section className="ar-card ar-pad">
      <div className="ac-row">
        <h2>
          <Database />
          Two writers · one code
        </h2>
        <button className="btn primary" disabled={busy} onClick={run}>
          {busy ? 'Running SQL…' : 'Run SQL race'}
        </button>
      </div>
      <p>
        Two real local DuckDB connections read abc123 before either inserts. The writes run in a
        fixed order. Compare the result with uniqueness and retry turned on.
      </p>
      {error && <p role="alert">{error}</p>}
      {proof && (
        <>
          <b className={proof.distinct === 2 ? 'ar-good' : 'ar-warn'}>
            DuckDB {proof.version} · {proof.rows} {proof.rows === 1 ? 'mapping' : 'mappings'} ·{' '}
            {proof.distinct} distinct {proof.distinct === 1 ? 'code' : 'codes'} · {proof.result}
          </b>
          {proof.steps.map((v, i) => (
            <details key={i}>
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

export function Battle({ p, update, s }: { s: Scenario } & Props) {
  const [guess, pick] = useState(''),
    [reveal, show] = useState(false)
  const a = simulate(p.brief, p.design, s),
    b = simulate(p.brief, p.opponent, s)
  const list = variants(p.brief)
  useEffect(() => {
    show(false)
    pick('')
  }, [p.design, p.opponent, s.fault, s.growth, s.mission])
  return (
    <>
      <section className="ar-card ar-pad">
        <h2>
          <GitFork />
          Architecture battle
        </h2>
        <p>
          Compare A (your project) and B under the same clock, budget and fault. Try Viral, then
          Cache down. Among passing designs, lower cost wins and latency breaks ties.
        </p>
        <div className="ac-row">
          <b>Predict the winner</b>
          <div className="ac-actions">
            {['A', 'B', 'Tie', 'Neither'].map((v) => (
              <button
                key={v}
                className="ac-tag"
                aria-pressed={guess === v}
                onClick={() => {
                  pick(v)
                  show(false)
                }}
              >
                {v}
              </button>
            ))}
            <button className="btn primary" disabled={!guess} onClick={() => show(true)}>
              Run battle
            </button>
          </div>
        </div>
        {reveal && (
          <div className="ar-notice" role="status">
            At {s.second} s · {winner(a, b)} · You predicted {guess}
          </div>
        )}
        <div className="ac-pair">
          {[a, b].map((r, i) => (
            <div className="ac-box" key={i}>
              <b>
                {i ? 'B · Challenger' : 'A · Active design'} · {r.price} credits
              </b>
              {reveal && (
                <>
                  <strong>
                    {fmt(r.served)} served/s · {fmt(r.dropped)} dropped/s · {r.p95 || '—'} ms P95
                  </strong>
                  <p>{r.risks.join(' ') || 'Passes this second.'}</p>
                </>
              )}
              <small>
                {(i ? p.opponent : p.design).cache ? 'Cache enabled' : 'Direct reads'} ·{' '}
                {(i ? p.opponent : p.design).readers} extra readers
              </small>
            </div>
          ))}
        </div>
        <div className="ac-actions">
          <b>Set B</b>
          {list.map((v) => (
            <button
              className="btn"
              key={String(v.d.cache)}
              onClick={() => update({ opponent: v.d })}
            >
              {v.d.cache ? 'Cache first' : 'Replica first'}
            </button>
          ))}
          <button className="btn" onClick={() => update({ opponent: p.design })}>
            Copy A
          </button>
        </div>
      </section>
      <Controls d={p.opponent} change={(opponent) => update({ opponent })} />
    </>
  )
}

const questions = [
  'Why is the code long enough, and how will you allocate it?',
  'How would a viral link change your database demand?',
  'How will you prevent redirects after expiry?',
  'Why does checking before inserting still allow a collision?',
  'What happens to new links when the primary region fails?',
]
export function Journal({ p, update, restore }: { restore: (v: Design) => void } & Props) {
  const [index, pick] = useState(0),
    [reply, tell] = useState('')
  const checks = verify(p.brief, p.design)
  const engine = useEngine(),
    seq = useRef(0)
  useEffect(
    () => () => {
      seq.current++
      stopQuestion()
    },
    [],
  )
  const complete = proved(p) && p.records.every(Boolean) && checks.every((v) => v.ok)
  const answered = p.answers.filter((v) => v.trim().length >= 12).length
  async function ask() {
    const id = ++seq.current
    const raw = await generate(
      'Candidate: ' +
        JSON.stringify(p.answers[index].slice(0, 400)) +
        '. URL shortener. Focus: ' +
        questions[index],
    )
    if (id === seq.current)
      tell(
        validateQuestion(raw, (['load', 'load', 'cache', 'retry', 'region'] as const)[index]) ||
          'Which experiment would show that the design is wrong?',
      )
  }
  function markdown() {
    const lines = [
      '# ' + p.name,
      '',
      fmt(p.brief.peak) + ' peak redirects/s · ' + price(p.design) + ' steady credits',
      '',
    ]
    missions.forEach(([name], i) =>
      lines.push(
        '## ' + name,
        checks[i].reason,
        'Decision · ' + p.notes[i],
        questions[i],
        p.answers[i],
        '',
      ),
    )
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/markdown' }))
    a.download = 'shortener-journal.md'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  return (
    <>
      <section className="ar-card ar-pad">
        <div className="ac-row">
          <h2>{isOfficial(p) ? 'Challenge' : 'Practice'} report</h2>
          <div className="ac-actions">
            <button className="btn" onClick={markdown}>
              Download journal
            </button>
            <button
              className="btn"
              onClick={() =>
                downloadJSON(
                  { format: 'benchrift-links-1', project: p, checks, simulation: true },
                  'shortener-report',
                )
              }
            >
              <Download />
              Export JSON
            </button>
            <button className="btn" onClick={() => window.print()}>
              <Printer />
              Print / PDF
            </button>
          </div>
        </div>
        <b>
          {p.records.filter(Boolean).length}/5 missions recorded ·{' '}
          {checks.filter((c) => c.ok).length}/5 current checks · {answered}/5 explanations
        </b>
        <p>
          {fmt(p.brief.links)} links · {fmt(p.brief.peak)} redirects/s · {fmt(p.brief.writes)}{' '}
          creates/s · P95 below {p.brief.limit} ms · {price(p.design)}/{p.brief.budget} steady
          credits. {p.proof ? 'DuckDB · ' + p.proof.result : 'No current SQL evidence.'}
        </p>
        {missions.map(([name], i) => (
          <article key={i} className="ac-box">
            <div className="ac-row">
              <b>
                {i + 1} · {name}
              </b>
              <small>
                {checks[i].reason} · {checks[i].p95 || '—'} ms · {fmt(checks[i].dropped)} dropped/s
              </small>
              {p.records[i] && (
                <button className="ar-link" onClick={() => restore(p.records[i]!.design)}>
                  Restore mission {i + 1}
                </button>
              )}
            </div>
            <label>
              Decision for {name}
              <textarea
                rows={2}
                maxLength={1200}
                placeholder="What changed, and what risk remains?"
                value={p.notes[i]}
                onChange={(e) => update({ notes: replace(p.notes, i, e.target.value) })}
              />
            </label>
            <p className="lk-paper">{p.notes[i]}</p>
            {p.answers[i] && (
              <p>
                {questions[i]} {p.answers[i]}
              </p>
            )}
          </article>
        ))}
        <small>
          Results use the fixed peak tests. SQL uses two sample writers. Downloads include saved
          destinations and notes. Keep private information out of the demo.
        </small>
      </section>
      <section className="ar-card ar-pad">
        <Maya />
        <h2>Design defense</h2>
        {complete ? (
          <>
            <div className="ac-actions">
              {missions.map(([name], i) => (
                <button
                  className="ac-tag"
                  key={i}
                  aria-pressed={i === index}
                  onClick={() => {
                    seq.current++
                    tell('')
                    pick(i)
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
            <label>
              {questions[index]}
              <textarea
                rows={4}
                aria-label="Defense answer"
                value={p.answers[index]}
                maxLength={1200}
                onChange={(e) => {
                  seq.current++
                  tell('')
                  update({ answers: replace(p.answers, index, e.target.value) })
                }}
              />
            </label>
            <p>{hints[index]}</p>
            {reply && <p aria-live="polite">Maya · {reply}</p>}
            <div className="ac-actions">
              {engine.phase === 'ready' && (
                <button className="btn" disabled={!p.answers[index].trim()} onClick={ask}>
                  AI follow-up
                </button>
              )}
              <button
                className="btn primary"
                onClick={() => {
                  seq.current++
                  tell('')
                  pick((index + 1) % 5)
                }}
              >
                Next question <ArrowRight />
              </button>
            </div>
            <small>
              Coverage counts explanations of 12 characters or more. Have a person assess the
              reasoning.
            </small>
          </>
        ) : (
          <p>
            Record five missions, keep current SQL evidence and pass all checks to unlock Maya’s
            questions.
          </p>
        )}
      </section>
      <section className="ar-card ar-pad">
        <h2>Saved versions</h2>
        {!p.changes.length && <p>Save a version from the lab controls to compare it later.</p>}
        {p.changes.map((v, i) => (
          <div key={i} className="ac-row">
            <b>
              {v.name} · {price(v.design)} credits
            </b>
            <button className="btn" onClick={() => restore(v.design)}>
              Restore version {i + 1}
            </button>
          </div>
        ))}
      </section>
    </>
  )
}
