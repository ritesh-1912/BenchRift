import { Recap } from './maya/Panel'
import { coaching } from './maya/coach'
import { useState } from 'react'
import { ArrowLeft, Download, Printer, RotateCcw, GitFork, ChevronRight } from 'lucide-react'
import {
  assess,
  areas,
  attempts,
  elapsed,
  lessons,
  weights,
  type Session,
  type Entry,
} from './session'
import { cases, fmt, modes, stages, tests, time } from './cases'
import { signature, issues } from './design'
import { downloadJSON } from '../studio/projects'
import { Diagram } from '../studio/Diagram'

export function Review({ x, again }: { x: Session; again: (entry?: Entry) => void }) {
  const result = assess(x),
    s = cases[x.caseId],
    [index, select] = useState(x.history.length - 1),
    e = x.history[index]
  const weak = areas
    .map((name, i) => ({ name, i, gap: weights[i] - result.points[i] }))
    .filter((v) => v.gap > 0)
    .sort((a, b) => b.gap - a.gap)
    .slice(0, 3)
  const score = result.total
  return (
    <main className="wrap iv iv-review">
      <div className="iv-line">
        <a className="iv-link" href="#interviews/history">
          <ArrowLeft />
          Interview history
        </a>
        <div className="iv-row">
          {x.caseId === 0 && (
            <a href={'#review/interview/' + x.id} className="btn">
              Review architecture
            </a>
          )}
          <button
            className="btn"
            onClick={() =>
              downloadJSON(
                {
                  model: 'benchrift-interview-1',
                  simulated: true,
                  scenario: s.name,
                  session: x,
                  coaching: x.caseId === 0 ? coaching(x) : undefined,
                  assessment: { ...result, areas, weights },
                },
                'benchrift-interview-' + s.id,
              )
            }
          >
            <Download />
            Export report
          </button>
          <button className="btn" onClick={() => window.print()}>
            <Printer />
            Print / PDF
          </button>
          <button className="btn primary" onClick={() => again()}>
            <RotateCcw />
            Try again
          </button>
        </div>
      </div>
      <div className="iv-result iv-line">
        <div>
          <div className="iv-kicker">Interview assessment</div>
          <h1>{s.name}</h1>
          <p>
            {modes[x.mode]} · {time(elapsed(x))} · {x.hintCount} hints · {attempts(x)} tests
          </p>
          <b className={result.verified ? 'iv-good' : 'iv-warn'}>
            {result.critical.length
              ? 'Critical checks unresolved'
              : result.verified
                ? 'All six checks passed'
                : 'Verification incomplete'}
          </b>
        </div>
        <div
          className="iv-dial"
          style={{ background: 'conic-gradient(var(--purple) ' + score + '%,var(--rail) 0)' }}
        >
          <div>
            <strong>{score}</strong>
            <small>out of 100</small>
          </div>
        </div>
      </div>
      {x.caseId === 0 && <Recap x={x} />}
      <div className="iv-homegrid">
        <section className="iv-box">
          <h2>Skill breakdown</h2>
          <p>
            Learning score based on recorded evidence. A high total cannot override a correctness
            issue.
          </p>
          {areas.map((k, i) => (
            <details key={k} className="iv-skill">
              <summary>
                {k}
                <span>
                  {result.points[i]} / {weights[i]}
                </span>
                <progress aria-label={k} value={result.points[i]} max={weights[i]} />
              </summary>
              <p>{result.reasons[i]}</p>
            </details>
          ))}
        </section>
        <section className="iv-stack">
          <div className="iv-box">
            <h2>What to investigate</h2>
            {result.critical.map((v, i) => (
              <p key={i} className="iv-warn">
                {v}
              </p>
            ))}
            {!result.critical.length && (
              <p>
                No critical structural or duplicate-operation failures found in the final
                configuration. Check the verification history for capacity and recovery gaps.
              </p>
            )}
            <h3>Recommended practice</h3>
            {weak.map(({ i, name }) => (
              <a
                key={name}
                className="iv-question"
                href={i === 0 ? '#interviews' : i === 2 ? '#studio' : '#studio/' + lessons[i][1]}
              >
                <small>{name}</small>
                <span>
                  {lessons[i][0]}
                  <ChevronRight />
                </span>
              </a>
            ))}
            {!weak.length && <p>Try the timed challenge with a smaller budget.</p>}
          </div>
          <div className="iv-box">
            <h2>Verification history</h2>
            {!x.proofs.length && <p>No Verify results yet. Try the opening load first.</p>}
            {x.proofs.map((v, i) => (
              <details key={i}>
                <summary>
                  {tests[v.test]} · {v.pass ? 'Passed' : 'Review'}
                  {v.signature !== signature(x.design, x.claim) ? ' · earlier design' : ''}
                </summary>
                <p>
                  {fmt(v.completed)} reads/s · {fmt(v.accepted)} writes/s · {v.p95} ms · {v.cost}{' '}
                  credits
                </p>
                {v.failures.map((q) => (
                  <p key={q}>{q}</p>
                ))}
              </details>
            ))}
            {x.sql && <p>Local SQL · {x.sql.label}</p>}
          </div>
        </section>
      </div>
      <section className="iv-box">
        <div className="iv-line">
          <h2>Decision replay</h2>
          <button className="btn" onClick={() => again(e)}>
            <GitFork />
            Practise from here
          </button>
        </div>
        <p>
          Review the last 150 recorded steps. A practice branch copies this design and its claims
          into a new session. Your original result stays in history.
        </p>
        <select
          aria-label="Recorded decision"
          value={index}
          onChange={(ev) => select(+ev.target.value)}
        >
          {x.history.map((v, i) => (
            <option key={i} value={i}>
              {time(v.at)} · {stages[v.stage]} · {v.label}
            </option>
          ))}
        </select>
        <input
          type="range"
          aria-label="Decision replay"
          min={0}
          max={x.history.length - 1}
          value={index}
          onChange={(ev) => select(+ev.target.value)}
        />
        <b>
          {e.design.fleet.servers} copies · {e.design.fleet.shards} partitions ·{' '}
          {e.design.schema.unique ? 'Unique claims' : 'No unique constraint'} ·{' '}
          {e.design.dedupe ? 'Protected retries' : 'Unguarded retries'}
        </b>
        <div className="iv-whiteboard iv-preview br-studio" inert>
          <Diagram
            key={index}
            boardLabel="Recorded design"
            g={e.design.graph}
            issues={issues(e.design.graph)}
            playing={false}
            tick={0}
          />
        </div>
        <small>{e.design.graph.parts.map((p) => p.name).join(' · ') || 'Blank canvas'}</small>
      </section>
      {x.decisions.length > 0 && (
        <section className="iv-box">
          <h2>Decision records</h2>
          {x.decisions.map((v) => (
            <article key={v.target} className="iv-call">
              <b>
                {x.design.graph.parts.find((p) => p.id === v.target)?.name ?? 'Removed component'}
              </b>
              <p>{v.choice}</p>
              <p>{v.risk}</p>
              <p>{v.mitigation}</p>
            </article>
          ))}
        </section>
      )}
      <details className="iv-box">
        <summary>Conversation and notes</summary>
        {x.chat.map((v, i) => (
          <p key={i}>
            <b>{v.who}</b> · {v.text}
          </p>
        ))}
        <p>{x.notes}</p>
      </details>
      <p>
        Only the SQL check executes a database. Load and recovery are modeled. The report includes
        your notes and answers. Reasoning quality needs human review.
      </p>
    </main>
  )
}
