import { useRef, useState, useEffect, useMemo } from 'react'
import { Maya } from '../../architect/Brief'
import { downloadJSON } from '../../studio/projects'
import { Select, Stats, type View } from './Design'
import { replace, proofKey, missions, questions, type Props } from './projects'
import { simulate, workloads, plans, plan, cost, fmt, type Load, type Design } from './model'
import { Universe } from './Universe'

export function SQL({ v, update, go }: Props) {
  const [busy, set] = useState(-1),
    [error, warn] = useState('')
  const ref = useRef<AbortController | null>(null)
  useEffect(() => () => ref.current?.abort(), [])
  async function run(i: number) {
    const a = new AbortController()
    ref.current = a
    set(i)
    warn('')
    try {
      const proof = await (await import('./sql')).experiment(i, a.signal)
      if (!a.signal.aborted) update({ proofs: replace(v.proofs, i, proof) })
    } catch {
      if (!a.signal.aborted)
        warn('DuckDB could not verify the exercise. Free browser memory and retry.')
    } finally {
      if (!a.signal.aborted) set(-1)
    }
  }
  return (
    <section className="ar-card ar-pad">
      <div className="ac-row">
        <h2>DuckDB · local experiments</h2>
        <button className="ar-link" onClick={() => go('Network')}>
          Back to mission
        </button>
      </div>
      <p>Run real SQL on fixed, local examples. Query timings include browser overhead.</p>
      <div className="pl-two">
        {['feed', 'reaction', 'trending', 'privacy'].map((name, i) => {
          const p = v.proofs[i]
          return (
            <article key={name} className="ac-box">
              <h2>
                0{i + 1} · {name}
              </h2>
              <p>
                {
                  [
                    'Join posts to follows and sort by age for account 101.',
                    'Submit the same reaction through two connections.',
                    'Rank posts by likes per minute with a time offset.',
                    'Keep a stale feed reference while visibility changes and the original is deleted.',
                  ][i]
                }
              </p>
              <button disabled={busy >= 0} className="btn" onClick={() => run(i)}>
                {busy === i ? 'Running…' : 'Run ' + name}
              </button>
              {p &&
                (p.key !== proofKey(i) ? (
                  <b>Example changed. Run again.</b>
                ) : (
                  <>
                    <b role="status">Verified · DuckDB {p.version}</b>
                    {p.rows.map((r, j) => (
                      <small key={j}>{r}</small>
                    ))}
                    <details>
                      <summary>Queries and timings</summary>
                      {p.queries.map((q, j) => (
                        <p key={j}>
                          <code>{q}</code>
                          <br />
                          {fmt(p.ms[j])} ms
                        </p>
                      ))}
                    </details>
                  </>
                ))}
            </article>
          )
        })}
      </div>
      {error && <b role="alert">{error}</b>}
    </section>
  )
}
export function Battle({ v, update, t, selected, go }: View) {
  const [left, a] = useState(1),
    [right, b] = useState(2),
    [load, choose] = useState<Load>('Viral post'),
    [tight, cap] = useState(false)
  const [cheaper, offer] = useState<Design>(),
    [busy, start] = useState(false),
    [note, tell] = useState('')
  const worker = useRef<Worker | null>(null)
  useEffect(() => () => worker.current?.terminate(), [])
  const brief = useMemo(
    () => ({ ...v.b, budget: tight ? Math.min(4000, v.b.budget) : v.b.budget }),
    [v.b, tight],
  )
  const pair = useMemo(
    () => [left, right].map((j) => simulate(brief, j === 3 ? v.d : plan(brief, j), load)),
    [brief, left, right, v.d, load],
  )
  const options = [...plans, 'My design']
  const winner = pair
    .filter((r) => r.pass === 5)
    .sort((p, q) => p.credits - q.credits || q.freshness - p.freshness)[0]
  function search() {
    offer(undefined)
    start(true)
    tell('')
    const fail = () => {
      worker.current?.terminate()
      start(false)
      tell('Search unavailable. Compare plans manually.')
    }
    try {
      const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
      worker.current = w
      w.onmessage = ({ data }) => {
        w.terminate()
        start(false)
        if (data) offer(data)
        else tell('None of these variants passed.')
      }
      w.onerror = fail
      w.postMessage({ brief, d: v.d })
    } catch {
      fail()
    }
  }
  const test = useMemo(() => cheaper && simulate(brief, cheaper), [brief, cheaper])
  return (
    <section className="ar-card ar-pad">
      <div className="ac-row">
        <h2>Two networks, one post</h2>
        <Select label="Workload" items={workloads} value={load} change={(s) => choose(s as Load)} />
        <label>
          <input
            type="checkbox"
            disabled={busy}
            checked={tight}
            onChange={() => {
              cap(!tight)
              offer(undefined)
              tell('')
            }}
          />
          Cap at 4,000 credits
        </label>
      </div>
      <p>
        Same readers and incidents on both sides. The cheapest passing design wins. Practice
        overrides are excluded. Both networks show cumulative reach.
      </p>
      <b className="ar-notice">
        {winner
          ? 'Winner · ' + options[winner === pair[0] ? left : right]
          : 'Neither design passes all five checks.'}
      </b>
      <div className="pl-two">
        {pair.map((r, j) => {
          const f = r.frames[Math.floor(t)]
          return (
            <section className="ac-box" key={j}>
              <Select
                label={j ? 'Right network' : 'Left network'}
                value={options[j ? right : left]}
                items={options}
                change={(x) => (j ? b : a)(options.indexOf(x))}
              />
              <Universe frame={f} selected={selected} />
              <b>
                {fmt(f.reach)} reached · {fmt(f.backlog)} queued
              </b>
              <b>
                Final · {r.pass}/5 · {fmt(r.credits)} credits
              </b>
              <Stats r={r} />
            </section>
          )
        })}
      </div>
      <button className="btn" disabled={busy} onClick={search}>
        {busy ? 'Checking…' : 'Search cheaper variants'}
      </button>
      <small>
        Search 36 worker combinations for My design on the reference hour. Try Intelligent Hybrid
        first.
      </small>
      {test && (
        <div className="ac-box">
          <b role="status">
            {fmt(test.credits)} credits · {fmt(test.p95)} ms feed P95 · {fmt(test.freshness)}% fresh
          </b>
          <p>
            {test.d.workers} feed workers · {test.d.read} readers · {test.d.rankers} rankers ·{' '}
            {test.d.purge} cleanup workers
          </p>
          <button
            className="btn primary"
            onClick={() => {
              update({ d: test.d })
              go('Network')
            }}
          >
            Apply tested variant
          </button>
        </div>
      )}
      {note && <p role="status">{note}</p>}
    </section>
  )
}
export function Journal({ v, result, update }: View) {
  const ready = v.records.every(Boolean) && result.pass === 5 && v.proofs.every(Boolean)
  function download() {
    const markdown = [
      '# Ripple · The Viral Post',
      'Reference simulation without practice faults',
      JSON.stringify(v.b),
      JSON.stringify(v.d),
      'Fresh within 5 s · ' + fmt(result.freshness) + '%',
      'Feed P95 · ' + result.p95 + ' ms',
      ...missions.flatMap(([name, q, a, b], j) => [
        '## ' + name,
        q,
        [a, b][v.picks[j]] ?? 'No prediction',
        JSON.stringify(v.records[j]),
        questions[j],
        v.answers[j],
      ]),
      '## SQL',
      ...v.proofs.flatMap((p, i) => (p && p.key === proofKey(i) ? p.rows : ['Pending'])),
      '## Notes',
      v.notes,
    ].join('\n\n')
    const url = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown' })),
      a = document.createElement('a')
    a.href = url
    a.download = 'Ripple-journal.md'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <div className="pl-layout">
      <section className="ar-card ar-pad">
        <Maya />
        <h2>Defend your design</h2>
        {ready ? (
          questions.map((q, j) => (
            <label key={q}>
              {q}
              <textarea
                maxLength={1200}
                value={v.answers[j]}
                onChange={(e) => update({ answers: replace(v.answers, j, e.target.value) })}
              />
            </label>
          ))
        ) : (
          <p>
            {v.records.every(Boolean)
              ? 'Restore a passing design and check each SQL example.'
              : 'Record all five missions and verify the current design with SQL to unlock interview questions.'}
          </p>
        )}
        <label>
          Decision notes
          <textarea
            value={v.notes}
            maxLength={2000}
            onChange={(e) => update({ notes: e.target.value })}
          />
        </label>
        <div className="ac-actions">
          <button className="btn" onClick={download}>
            Download journal
          </button>
          <button
            className="btn"
            onClick={() =>
              downloadJSON(
                {
                  project: v,
                  reference: result.end,
                  targets: result.targets,
                  ranking: result.fair,
                  ready,
                },
                'Ripple',
              )
            }
          >
            Export JSON
          </button>
        </div>
        <small>
          Reports include notes and answers. Sample media, feed data and practice faults are
          excluded.
        </small>
        <h2>Recorded designs</h2>
        {v.records.map((d, j) => (
          <button className="btn" key={j} disabled={!d} onClick={() => d && update({ d })}>
            {missions[j][0]} · {d ? fmt(cost(d)) : 'Open'}
          </button>
        ))}
        <h2>Version history</h2>
        <div className="rp-list">
          {v.history.map((d, j) => (
            <button className="btn" key={j} onClick={() => update({ d })}>
              Restore #{v.history.length - j} · {d.mode} · {fmt(cost(d))} credits
            </button>
          ))}
        </div>
      </section>
      <section className="ar-card ar-pad">
        <h2>Reference hour</h2>
        <Stats r={result} />
      </section>
    </div>
  )
}
