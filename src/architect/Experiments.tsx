import { useEffect, useState, useRef } from 'react'
import { Check, ArrowRight, GitFork, Search, X, ShieldCheck } from 'lucide-react'
import { type Report, checkGraph, review } from '../review/model'
import { apply, standard, type Results } from '../review/search'
import { Changes, Controls } from '../review/Optimize'
import { Diagram } from '../studio/Diagram'
import { fmt } from '../interviews/cases'
import { request, withCache, inspect, type Proposal } from './planner'
import type { Entry } from './journey'
import { cacheKind } from '../studio/graph'
export function Numbers({ r }: { r: Report }) {
  return (
    <div className="ac-numbers">
      {[
        ['Steady credits', r.peak.cost],
        ['Read P95', r.peak.p95 ? r.peak.p95 + ' ms' : 'No reads'],
        ['Checks', r.list.filter((v) => v.ok).length + '/10'],
        ['Burst total', r.spike.cost],
      ].map(([name, v]) => (
        <div key={name}>
          <small>{name}</small>
          <strong>{v}</strong>
        </div>
      ))}
    </div>
  )
}
export function Editor({
  s,
  preview,
  cancel,
}: {
  s: Entry
  preview: (p: Proposal) => void
  cancel: () => void
}) {
  const [d, edit] = useState(s.d)
  const errors = checkGraph(d.graph)
  return (
    <section className="ar-card ar-pad">
      <div className="ac-row">
        <h2>Design workshop</h2>
        <div className="ac-actions">
          <button className="ar-link" onClick={cancel}>
            Cancel edits
          </button>
          <button
            className="btn primary"
            disabled={!!errors.length}
            onClick={() =>
              preview({
                d,
                g: s.g,
                name: 'Manual edit',
                why: 'Review the new request path and settings before saving.',
              })
            }
          >
            Preview edits <ArrowRight />
          </button>
        </div>
      </div>
      <p>
        Drag or select components, then connect outputs to inputs. The editor uses base rates.
        Architect multiplies API rates by two per copy and storage rates by ten per partition. Only
        the request path is simulated here.
      </p>
      <Controls d={d} change={edit} />
      {errors.length > 0 && <div className="ar-notice">{errors.slice(0, 3).join(' ')}</div>}
      <div className="br-studio iv-whiteboard">
        <Diagram
          g={d.graph}
          change={(graph) => edit({ ...d, graph })}
          playing={false}
          issues={errors}
          tick={0}
          boardLabel="Editable draft"
        />
      </div>
    </section>
  )
}
export function Compare({
  s,
  base,
  p,
  update,
  cancel,
  accept,
}: {
  s: Entry
  base?: Report
  p: Proposal
  update: (p: Proposal) => void
  cancel: () => void
  accept: (fork: boolean, note: string) => void
}) {
  const [note, write] = useState(''),
    [alt, show] = useState(false)
  const { r, errors } = inspect(p.d, p.g)
  const different = JSON.stringify(p.g) !== JSON.stringify(s.g)
  const cache = s.d.graph.parts.find((v) => cacheKind(v.kind))
  const more = cache && withCache(s.d, Math.min(100, cache.hits + 5))
  const alternative = more && base && review(more, s.g)
  return (
    <section className="ar-card ar-pad ac-preview">
      <div className="ac-row">
        <div>
          <div className="ac-label">Simulated preview · original preserved</div>
          <h2>{p.name}</h2>
        </div>
        <button className="ar-link" onClick={cancel}>
          <X />
          Reject proposal
        </button>
      </div>
      <p>{p.why}</p>
      <div className="ac-pair">
        {[base, r].map((t, i) => (
          <div className="ac-box" key={i}>
            <b>{i ? 'Proposal' : 'Current version'}</b>
            {t ? (
              <>
                <Numbers r={t} />
                <small>
                  Cold cache · {fmt(t.cold.completed)} reads and {fmt(t.cold.accepted)} writes
                  served per second
                </small>
              </>
            ) : (
              <p>{i ? errors.join(' ') : 'Incomplete graph'}</p>
            )}
          </div>
        ))}
      </div>
      {different && (
        <div className="ar-notice">
          Targets change from {fmt(s.g.reads)} to {fmt(p.g.reads)} reads/s and {s.g.budget} to{' '}
          {p.g.budget} credits. This creates a practice branch.
        </div>
      )}
      {JSON.stringify(s.d) !== JSON.stringify(p.d) && (
        <Changes base={s.d} d={p.d} change={(d) => update({ ...p, d })} />
      )}
      {r && (
        <p>
          {r.pass ? 'All modeled checks pass. ' : ''}
          {r.findings[0].detail} {r.findings[0].fix}
        </p>
      )}
      {r && base && (
        <>
          <button className="ar-link" aria-expanded={alt} onClick={() => show(!alt)}>
            Challenge Maya · show the evidence
          </button>
          {alt && (
            <div className="ac-box">
              {r.list.map((v, i) => (
                <details key={v.name}>
                  <summary>
                    {v.name} · {base.list[i].ok ? 'Pass' : 'Fail'} → {v.ok ? 'Pass' : 'Fail'}
                  </summary>
                  <p>Current · {base.list[i].evidence}</p>
                  <p>Proposal · {v.evidence}</p>
                </details>
              ))}
              {alternative && cache && !different && (
                <>
                  <b>What if we improved the cache instead?</b>
                  <p>
                    At {Math.min(100, cache.hits + 5)}% opening hits, the current fleet passes{' '}
                    {alternative.list.filter((t) => t.ok).length}/10. At the {s.g.hits}% stress
                    ceiling it serves {fmt(alternative.cold.completed)} reads/s and{' '}
                    {fmt(alternative.cold.accepted)} writes/s.
                  </p>
                  <button
                    className="ar-link"
                    onClick={() =>
                      update({
                        name: 'Improve cache',
                        why: 'Test a better hit rate on the original fleet.',
                        d: more!,
                        g: s.g,
                      })
                    }
                  >
                    Preview cache alternative
                  </button>
                </>
              )}
            </div>
          )}
        </>
      )}
      <label>
        Decision journal · why choose this change?
        <textarea
          maxLength={1200}
          rows={2}
          value={note}
          placeholder="What improves, and what do you give up?"
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <div className="ac-actions">
        <button className="btn" disabled={!r} onClick={() => accept(true, note)}>
          <GitFork />
          Create fork
        </button>
        {!different && (
          <button
            className="btn primary"
            disabled={!r || JSON.stringify(p.d) === JSON.stringify(s.d)}
            onClick={() => accept(false, note)}
          >
            <Check />
            Apply changes
          </button>
        )}
      </div>
    </section>
  )
}
export function SearchPanel({
  s,
  preview,
  done,
}: {
  s: Entry
  preview: (p: Proposal) => void
  done: (n: number) => void
}) {
  const [a, set] = useState<Results>(),
    [msg, tell] = useState('Starting local search…'),
    [running, active] = useState(true)
  const save = useRef(done)
  useEffect(() => {
    if (!running) return
    let worker: Worker | undefined
    function error() {
      tell('Worker unavailable. Try again or edit a copy manually.')
      active(false)
    }
    try {
      worker = new Worker(new URL('../review/search.worker.ts', import.meta.url), {
        type: 'module',
      })
      worker.onmessage = ({ data }) => {
        if (data.error) error()
        else if (data.result) {
          save.current(data.result.tested)
          set(data.result)
          active(false)
        } else tell('Testing ' + data.at + ' / ' + data.total + ' designs…')
      }
      worker.onerror = error
      worker.postMessage({ d: s.d, g: s.g, opt: standard })
    } catch {
      error()
    }
    return () => worker?.terminate()
  }, [running])
  return (
    <section className="ar-card ar-pad">
      <h2>
        <Search />
        Find a better fit
      </h2>
      {!a ? (
        <div className="ac-row">
          <p role="status">{msg}</p>
          <button
            className="btn"
            onClick={() => {
              tell(running ? 'Search stopped.' : 'Starting…')
              active(!running)
            }}
          >
            {running ? 'Cancel search' : 'Retry search'}
          </button>
        </div>
      ) : (
        <>
          <h3>
            {a.feasible
              ? a.feasible + ' matches from ' + a.tested + ' designs'
              : 'No match in ' + a.tested + ' designs'}
          </h3>
          <p>
            {a.valid} meet the technical checks.{' '}
            {a.floor
              ? 'Lowest tested cost is ' + a.floor + ' credits.'
              : 'Check the path and base rates.'}{' '}
            Reserve is spare capacity at the busiest metered step during opening.
          </p>
          <div className="ar-options">
            {a.best.map((v, i) => (
              <div key={i} className="ac-box">
                <small className={v.ok ? 'ar-good' : 'ar-warn'}>
                  {!v.ok ? 'Above budget' : i === 0 ? 'Recommended' : 'Alternative'}
                </small>
                <h2>{v.price} credits</h2>
                <p>
                  {v.servers} copies · {v.shards} partitions
                </p>
                <p>
                  {v.latency} ms P95 · {v.reserve}% reserve
                </p>
                <button
                  className="btn"
                  onClick={() =>
                    preview({
                      name: 'Fleet proposal · ' + v.price + ' credits',
                      why: 'Size the fleet for the busiest service, keep a verified standby, protect bookings and index reads. Inspect the trade-off below.',
                      d: apply(s.d, v),
                      g: s.g,
                    })
                  }
                >
                  Preview {v.price} credits
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
export function Scenarios({
  s,
  r,
  preview,
  attempt,
}: {
  s: Entry
  r: Report
  preview: (p: Proposal) => void
  attempt: (ok: boolean) => void
}) {
  const [region, cut] = useState(false)
  const offered = r.cold.rows.filter((v) => v.cap !== null)
  const high = offered.find((v) => v.dropped > 0)
  const choices = ['No drops', ...offered.map((v) => v.name)]
  return (
    <section className="ar-card ar-pad">
      <h2>Change the conditions</h2>
      <p>
        Predict the first service to drop work when the cache hits at most {s.g.hits}%. Writes stay
        at {fmt(s.g.writes)}/s.
      </p>
      {s.prediction === undefined ? (
        <div className="ac-actions">
          {choices.map((name, i) => (
            <button
              key={i}
              className="btn"
              onClick={() => attempt(high ? offered[i - 1]?.id === high.id : i === 0)}
            >
              {name}
            </button>
          ))}
        </div>
      ) : (
        <div className="ar-notice">
          {s.prediction ? 'Correct. ' : 'Review the path. '}
          {high
            ? high.name + ' drops ' + fmt(high.dropped) + '/s.'
            : 'All demand fits in this test.'}{' '}
          {r.list[2].evidence}
        </div>
      )}
      <div className="ar-options">
        {['Cut budget by 20%', 'Double reads', 'Region offline'].map((v, i) => (
          <div className="ac-box" key={i}>
            <b>{v}</b>
            <p>
              {
                [
                  'Finance lowers your steady limit.',
                  'A second fan club joins the sale.',
                  'The primary site stops responding.',
                ][i]
              }
            </p>
            <button
              className="btn"
              onClick={() => {
                if (i === 2) {
                  cut(!region)
                  return
                }
                const p = request(v, s.d, s.g)
                if (p) preview(p)
              }}
              disabled={i === 1 ? s.g.reads > 500000 : i === 0 && s.g.budget < 2}
            >
              {i === 2 ? 'Test failover' : v}
            </button>
          </div>
        ))}
      </div>
      {region && (
        <div className="ar-notice">
          <ShieldCheck /> {r.list[7].ok ? 'Pass' : 'Fail'} · {r.list[7].evidence} Recovery limit{' '}
          {s.g.recovery} s.
        </div>
      )}
    </section>
  )
}
