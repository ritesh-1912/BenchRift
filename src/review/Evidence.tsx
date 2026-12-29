import { useState } from 'react'
import { Check, X, Database, Printer, Download } from 'lucide-react'
import { fmt } from '../interviews/cases'
import { breaking, type Setup, type Goals, type Report } from './model'
import type { Session } from '../interviews/session'

function Pass({ ok }: { ok: boolean }) {
  return (
    <span className={ok ? 'ar-good' : 'ar-bad'}>
      {ok ? <Check /> : <X />}
      {ok ? 'Pass' : 'Fail'}
    </span>
  )
}
export function Evidence({
  r,
  base,
  d,
  g,
  test,
  sql,
  run,
  busy,
  error,
  print,
  download,
}: {
  r: Report
  base: Report
  d: Setup
  g: Goals
  test: number
  sql: Session['sql']
  busy: boolean
  error: string
  run: () => void
  print: boolean
  download: () => void
}) {
  const samples = breaking(d, g)
  const first = samples.findIndex((p) => !p.ok)
  const [point, pick] = useState(first < 0 ? 39 : first)
  const p = samples[point]
  return (
    <>
      <section className="ar-card ar-pad ar-results">
        <div className="ar-line">
          <h2>{print ? 'Architecture review report' : 'Compare test results'}</h2>
          {print && (
            <div className="ar-actions">
              <button className="btn" onClick={download}>
                <Download />
                Export JSON
              </button>
              <button className="btn primary" onClick={() => window.print()}>
                <Printer />
                Print / PDF
              </button>
            </div>
          )}
        </div>
        <p>
          Both designs use {fmt(g.reads)} reads and {fmt(g.writes)} writes per second, a {g.ms} ms
          read P95 limit and a {g.recovery} s recovery limit. The {g.budget}-credit limit applies to
          steady cost. Five-minute burst charges are shown separately.
        </p>
        <div className="ar-compare">
          <div>
            <small>Original</small>
            <b>
              {base.peak.cost} credits · {base.peak.p95} ms · {base.list.filter((t) => t.ok).length}
              /10
            </b>
          </div>
          <div>
            <small>Working copy</small>
            <b>
              {r.peak.cost} credits · {r.peak.p95} ms · {r.list.filter((t) => t.ok).length}/10
            </b>
          </div>
        </div>
        {r.list.map((t, i) => (
          <details key={i + '-' + test} open={print || i === test}>
            <summary>
              {t.name}
              <Pass ok={base.list[i].ok} />
              <Pass ok={t.ok} />
            </summary>
            <p>Original · {base.list[i].evidence}</p>
            <p>Working copy · {t.evidence}</p>
          </details>
        ))}
        <small>
          Modeled peak seconds. P95 is the time by which 95% of successful reads finish. Dropped
          work is checked separately. An outage check tests refusal to acknowledge writes with
          storage down. It does not establish continuous availability.
        </small>
      </section>
      {!print && (
        <section className="ar-card ar-pad">
          <h2>Find my breaking point</h2>
          <p>
            {first < 0
              ? 'All sampled loads passed.'
              : first === 0
                ? 'Even the smallest sample fails.'
                : 'Last passing sample before failure · ' +
                  fmt(samples[first - 1].reads) +
                  ' reads/s.'}{' '}
            {first >= 0 &&
              'First miss at ' +
                fmt(samples[first].reads) +
                ' reads/s · ' +
                samples[first].reason +
                '.'}
          </p>
          <div className="ar-bars" aria-hidden="true">
            {samples.map((v, i) => (
              <i
                key={i}
                onClick={() => pick(i)}
                style={{
                  height: 30 + i * 1.7 + '%',
                  background: v.ok ? 'var(--cache)' : 'var(--bad)',
                  opacity: i === point ? 1 : 0.45,
                }}
              />
            ))}
          </div>
          <input
            className="ar-range"
            type="range"
            aria-label="Inspect traffic sample"
            min={0}
            max={39}
            value={point}
            onChange={(e) => pick(+e.target.value)}
          />
          <div className="ar-line">
            <b>
              {fmt(p.reads)} reads/s · {p.ms} ms P95
            </b>
            <Pass ok={p.ok} />
          </div>
          <small>
            40 samples from 5% to 200% of the read target. Writes and the opening fleet stay fixed.
            This checks capacity and latency only.
          </small>
        </section>
      )}
      <section className="ar-card ar-pad">
        <div className="ar-line">
          <h2>H12 · local database evidence</h2>
          {!print && (
            <button disabled={busy} className="btn" onClick={run}>
              <Database />
              {busy ? 'Running…' : 'Run SQL check'}
            </button>
          )}
        </div>
        {error && <p role="alert">{error}</p>}
        {sql ? (
          <>
            <b className={sql.count === 1 ? 'ar-good' : 'ar-bad'}>SQL verified · {sql.label}</b>
            {sql.steps.map((v, i) => (
              <details key={i}>
                <summary>
                  {v.connection} · {v.label}
                </summary>
                <code>{v.sql}</code>
                <p>{v.result}</p>
              </details>
            ))}
          </>
        ) : (
          <p>
            Not tested. Run two local DuckDB connections against the working schema. Each customer
            sees an empty seat before attempting to reserve it.
          </p>
        )}
      </section>
      {print && (
        <section className="ar-card ar-pad">
          <h2>Findings and next steps</h2>
          {r.findings.map((f) => (
            <article key={f.title}>
              <b>
                {f.title} · {f.source}
              </b>
              <p>
                {f.detail} {f.fix}
              </p>
            </article>
          ))}
          <h2>Assessment · {r.points} of 95 tested points</h2>
          {r.categories.map(([label, max, n, rule]) => (
            <p key={label}>
              {label} · {n === null ? 'Not tested' : n + ' / ' + max} · {rule}
            </p>
          ))}
        </section>
      )}
    </>
  )
}
