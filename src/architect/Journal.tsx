import { useState, useEffect, useRef } from 'react'
import { ArrowRight, Download, GitFork, Printer, ShieldCheck } from 'lucide-react'
import { downloadJSON, save as studio } from '../studio/projects'
import { save as saveReview } from '../review/storage'
import { type Report } from '../review/model'
import { Flow } from '../review/Flow'
import { generate, stopQuestion, useEngine } from '../interviews/maya/engine'
import { validateQuestion } from '../interviews/maya/coach'
import { questions, learning, official, lineage, type Book, type Entry } from './journey'
import { inspect } from './planner'
import { Numbers } from './Experiments'
import { Maya } from './Brief'
export function Defense({
  s,
  r,
  update,
  finish,
}: {
  s: Entry
  r: Report
  update: (x: Partial<Entry>) => void
  finish: () => void
}) {
  const [index, pick] = useState(0),
    [ai, tell] = useState('')
  const engine = useEngine()
  const list = questions(s, r),
    answers = s.answers ?? list.map(() => ''),
    q = list[index]
  const request = useRef(0)
  useEffect(
    () => () => {
      request.current++
      stopQuestion()
    },
    [],
  )
  async function follow() {
    const id = ++request.current
    const topic = (['load', 'cache', 'seat', 'retry', 'region', 'load', 'load'] as const)[index]
    const reply = await generate(
      'Candidate: ' + JSON.stringify(answers[index].slice(0, 400)) + '. Focus: ' + q[1],
    )
    if (request.current === id)
      tell(validateQuestion(reply, topic) || 'Which experiment would prove your answer wrong?')
  }
  return (
    <section className="ar-card ar-pad">
      <Maya />
      <div className="ac-row">
        <h2>Defend your architecture</h2>
        <small>{answers.filter((v) => v.trim().length >= 12).length} / 7 recorded</small>
      </div>
      <div className="ac-actions">
        {list.map(([name], i) => (
          <button
            className="ac-tag"
            key={name}
            aria-pressed={i === index}
            onClick={() => {
              pick(i)
              tell('')
              request.current++
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <h2>{q[1]}</h2>
      <div className="ar-notice">Evidence · {q[2]}</div>
      <label>
        Your answer
        <textarea
          aria-label="Defense answer"
          rows={4}
          maxLength={1800}
          placeholder="Use the test results to explain your decision and a remaining risk."
          value={answers[index]}
          onChange={(e) => {
            request.current++
            tell('')
            update({ answers: answers.map((v, i) => (i === index ? e.target.value : v)) })
          }}
        />
      </label>
      <small>
        At least 12 characters to record an explanation. Only coverage is scored. Ask a person to
        assess your reasoning.
      </small>
      {ai && <p aria-live="polite">Maya · {ai}</p>}
      <div className="ac-row">
        <button
          className="ar-link"
          onClick={() => {
            tell('')
            pick(index - 1)
          }}
          disabled={!index || engine.phase === 'thinking'}
        >
          Previous question
        </button>
        {engine.phase === 'ready' && (
          <button className="btn" onClick={follow} disabled={!answers[index].trim()}>
            AI follow-up
          </button>
        )}
        {engine.phase === 'thinking' && <button onClick={stopQuestion}>Stop generating</button>}
        <button
          className="btn primary"
          onClick={() => {
            request.current++
            tell('')
            if (index === 6) finish()
            else pick(index + 1)
          }}
        >
          {index === 6 ? 'See report' : 'Next question'} <ArrowRight />
        </button>
      </div>
    </section>
  )
}
export function Journal({
  b,
  go,
  update,
}: {
  b: Book
  go: (i: number) => void
  update: (x: Partial<Entry>) => void
}) {
  const s = b.steps[b.at],
    { r } = inspect(s.d, s.g)
  const [msg, say] = useState('')
  const scores = r ? learning(b, r) : []
  const lineageIds = lineage(b)
  function handoff(full: boolean) {
    try {
      if (full) {
        const saved = saveReview({ source: 'Architect · version ' + (b.at + 1), d: s.d, g: s.g })
        location.hash = '#review/architect/' + saved.id
      } else {
        const id = crypto.randomUUID()
        studio(id, {
          version: 1,
          name: 'Architect · version ' + (b.at + 1),
          load: { count: 100, pattern: 'steady' },
          graphs: [s.d.graph],
        })
        location.hash = '#studio/' + id
      }
    } catch {
      say('Could not save a copy. Export your journal to keep the design.')
    }
  }
  function exportAll() {
    const report = {
      format: 'benchrift-architect-1',
      project: b,
      selectedReport: r,
      learning: scores,
      questions: r ? questions(s, r) : [],
      evidence: 'Simulation with optional local DuckDB seat test. Scores measure recorded actions.',
      lineage: lineageIds.map((i) => i + 1),
    }
    downloadJSON(report, 'benchrift-architect')
  }
  function markdown() {
    const lines = [
      '# Blank Canvas · decision journal',
      '',
      b.prompt,
      '',
      'Active version ' + (b.at + 1),
      '',
    ]
    for (const [i, t] of b.steps.entries()) {
      const { r: proof } = inspect(t.d, t.g)
      lines.push(
        '## V' + (i + 1) + ' · ' + t.name,
        '',
        t.parent < 0 ? 'Starting design' : 'From V' + (t.parent + 1),
        t.why,
        t.note ?? '',
        proof
          ? proof.peak.cost +
              ' credits · ' +
              proof.peak.p95 +
              ' ms · ' +
              proof.list.filter((v) => v.ok).length +
              '/10'
          : 'Incomplete graph',
        '',
      )
      if (proof)
        questions(t, proof).forEach((q, j) => {
          if (t.answers?.[j]) lines.push(q[1], t.answers[j], '')
        })
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/markdown' }))
    a.download = 'benchrift-decisions.md'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  return (
    <>
      <section className="ar-card ar-pad">
        <div className="ac-row">
          <h2>
            <ShieldCheck />
            Design report · V{b.at + 1}
          </h2>
          <div className="ac-actions">
            <button className="btn" onClick={markdown}>
              Download journal
            </button>
            <button className="btn" onClick={exportAll}>
              <Download />
              Export JSON
            </button>
            <button className="btn" onClick={() => window.print()}>
              <Printer />
              Print / PDF
            </button>
          </div>
        </div>
        <p>
          {s.g.reads.toLocaleString('en-US')} reads/s · {s.g.writes.toLocaleString('en-US')}{' '}
          writes/s · {s.g.ms} ms P95 · {s.g.recovery} s recovery · {s.g.budget} steady credits
        </p>
        {r && (
          <>
            <h3>
              {official(b) ? 'Guided challenge' : 'Practice design'} ·{' '}
              {r.pass && s.tested
                ? 'Verified in the model'
                : s.tested
                  ? 'Needs work'
                  : 'Run verification'}
            </h3>
            <Numbers r={r} />
            <div className="ac-pair">
              <div className="ac-box">
                <b>Design health · {r.points} / 95</b>
                <p>Tracing is untested. {r.findings[0].detail}</p>
                <p>
                  {s.sql ? 'Local SQL · ' + s.sql.label : 'Local SQL not run for this version.'}
                </p>
                {r.list.map((v) => (
                  <div className="ac-row" key={v.name}>
                    {v.name}
                    <small className={v.ok ? 'ar-good' : 'ar-bad'}>{v.ok ? 'Pass' : 'Fail'}</small>
                  </div>
                ))}
              </div>
              <div className="ac-box">
                <b>Learning · {scores.reduce((n, v) => n + v[2], 0)} / 100</b>
                {scores.map(([name, m, n, how]) => (
                  <div key={name}>
                    <div className="ac-row">
                      {name}
                      <strong>
                        {n} / {m}
                      </strong>
                    </div>
                    <small>{how}</small>
                  </div>
                ))}
              </div>
            </div>
            <div className="ar-card ac-print">
              <Flow d={s.d} v={r.peak} selected="" select={() => {}} />
            </div>
            <div className="ac-actions">
              <button className="btn primary" onClick={() => handoff(true)}>
                Open Review <ArrowRight />
              </button>
              <button className="btn" onClick={() => handoff(false)}>
                Open Studio
              </button>
            </div>
            <small>
              Review receives a saved copy with the selected targets. Studio receives the graph only
              and applies its own workload.
            </small>
          </>
        )}
        {msg && <p role="alert">{msg}</p>}
      </section>
      <section className="ar-card ar-pad">
        <h2>
          <GitFork />
          Decision journal
        </h2>
        <label>
          Rationale for V{b.at + 1}
          <textarea
            rows={2}
            value={s.note ?? ''}
            maxLength={1200}
            onChange={(e) => update({ note: e.target.value })}
          />
        </label>
        <p>
          Choose any checkpoint to restore it. Editing a past version keeps its later alternatives
          available.
        </p>
        {b.steps.map((v, i) => {
          const { r: t } = inspect(v.d, v.g)
          return (
            <article key={i} className={'ac-box ' + (i === b.at ? 'ac-active' : '')}>
              <div className="ac-row">
                <b>
                  V{i + 1} · {v.name}
                </b>
                <small>
                  {v.parent < 0 ? 'Origin' : (v.fork ? 'Fork of ' : 'From ') + 'V' + (v.parent + 1)}
                  {lineageIds.includes(i) ? ' · Current path' : ''}
                </small>
                {i !== b.at && (
                  <button className="ar-link" onClick={() => go(i)}>
                    Restore V{i + 1}
                  </button>
                )}
              </div>
              <p>{v.why}</p>
              {v.note && <p>Decision · {v.note}</p>}
              {t && (
                <small>
                  {v.g.reads.toLocaleString('en-US')} reads/s · {t.peak.cost}/{v.g.budget} credits ·{' '}
                  {t.peak.p95} ms P95 · {t.list.filter((c) => c.ok).length}/10{' '}
                  {v.searched ? '· ' + v.searched + ' alternatives tested' : ''}
                </small>
              )}
              {t &&
                v.answers?.map(
                  (answer, j) =>
                    answer && (
                      <p key={j}>
                        {questions(v, t)[j][1]} {answer}
                      </p>
                    ),
                )}
            </article>
          )
        })}
      </section>
    </>
  )
}
