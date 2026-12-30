import { useRef, useState, useEffect, useMemo } from 'react'
import { Maya } from '../../architect/Brief'
import { downloadJSON } from '../../studio/projects'
import { Select, Stats, type View } from './Design'
import { replace, proofKey, missions, questions, type Props } from './projects'
import { simulate, workloads, plans, plan, cost, fmt, money, type Load, type Design } from './model'
import { City } from './City'
import { zones, route, candidates, clear, bridge, point } from './roads'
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
      const proof = await (await import('./sql')).experiment(i, v, a.signal)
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
        <button className="ar-link" onClick={() => go('City')}>
          Back to mission
        </button>
      </div>
      <p>
        Run real SQL in this browser. Query timings include browser overhead. A query with fewer
        candidates can still take longer on this small dataset.
      </p>
      <div className="pl-three">
        {['rider search', 'assignment race', 'zone analytics'].map((name, i) => {
          const p = v.proofs[i]
          return (
            <article key={name} className="ac-box">
              <h2>
                0{i + 1} · {name}
              </h2>
              <p>
                {
                  [
                    'Compare the nearest available rider for Ember Pizza against a 450 m box. Check the ID with a full scan.',
                    'Two connections read the same unassigned order before making sequential guarded claims. Only one can win.',
                    'Group 1,080 minute and neighborhood records. Weight the mean by delivered orders. Use the reference rush.',
                  ][i]
                }
              </p>
              <button disabled={busy >= 0} className="btn" onClick={() => run(i)}>
                {busy === i ? 'Running…' : 'Run ' + name}
              </button>
              {p &&
                (i === 2 && p.key !== proofKey(v) ? (
                  <b>Design changed. Run again.</b>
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
export function Battle({ v, update, t, shop, home, go }: View) {
  const [left, a] = useState(1),
    [right, b] = useState(2),
    [load, choose] = useState<Load>('Dinner rush'),
    [tight, cap] = useState(false)
  const [cheaper, offer] = useState<Design>(),
    [busy, start] = useState(false),
    [note, tell] = useState('')
  const worker = useRef<Worker | null>(null)
  useEffect(() => () => worker.current?.terminate(), [])
  const brief = useMemo(
    () => ({ ...v.b, budget: tight ? Math.min(2800, v.b.budget) : v.b.budget }),
    [v.b, tight],
  )
  const pair = useMemo(
    () => [left, right].map((j) => simulate(brief, j === 3 ? v.d : plan(brief, j), load)),
    [brief, left, right, v.d, load],
  )
  const options = [...plans, 'My design']
  const winner = pair
    .filter((r) => r.pass === 5)
    .sort((p, q) => p.end.credits - q.end.credits || q.end.success - p.end.success)[0]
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
      w.postMessage(brief)
    } catch {
      fail()
    }
  }
  const test = cheaper && simulate(brief, cheaper)
  return (
    <section className="ar-card ar-pad">
      <div className="ac-row">
        <h2>Two cities, one evening</h2>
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
          Cap at 2,800 credits
        </label>
      </div>
      <p>
        Same request totals and incidents on both sides. The cheapest passing design wins. Practice
        overrides are excluded. The highlighted sample trip repeats every 40 minutes under the
        current road conditions.
      </p>
      <b className="ar-notice">
        {winner
          ? 'Winner · ' + options[winner === pair[0] ? left : right]
          : 'Neither design passes all five checks.'}
      </b>
      <div className="pl-two">
        {pair.map((r, j) => {
          const f = r.frames[Math.floor(t)],
            d = r.d,
            road = { ...clear, rain: f.infra.f.rain, closed: f.infra.f.closed ? [bridge] : [] }
          const candidate = candidates(zones[shop], road, d.route, d.match, 12, d.weight)[0],
            leg = route(zones[shop], home, d.route, road)
          const pickup = Math.max(candidate.trip.time, 12),
            elapsed = t % 40
          return (
            <section className="ac-box" key={j}>
              <Select
                label={j ? 'Right city' : 'Left city'}
                value={options[j ? right : left]}
                items={options}
                change={(s) => (j ? b : a)(options.indexOf(s))}
              />
              <City
                frame={f}
                road={road}
                t={t}
                home={home}
                shop={shop}
                path={[...candidate.trip.path, ...leg.path.slice(1)]}
                position={
                  elapsed < pickup
                    ? point(candidate.trip.path, elapsed, road)
                    : point(leg.path, elapsed - pickup, road)
                }
                mini
              />
              <b>
                DS-1042 · {candidate.name} · {fmt(pickup + leg.time)} min
              </b>
              <small>
                {fmt(f.active)} open now · {fmt(f.delivered)} delivered so far
              </small>
              <b>
                Final · {r.pass}/5 · {fmt(r.end.credits)} credits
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
        Search 16 worker configurations for the original dinner rush. Weigh savings against rejected
        orders.
      </small>
      {test && (
        <div className="ac-box">
          <b role="status">
            {fmt(test.end.credits)} credits · {fmt(test.end.rejected)} rejected ·{' '}
            {fmt(test.end.success)}% on time
          </b>
          <p>
            {test.d.api} API workers · {test.d.gps} GPS workers · {test.d.broker} partitions ·{' '}
            {test.d.dispatchers} dispatch workers
          </p>
          <button
            className="btn primary"
            onClick={() => {
              update({ d: test.d })
              go('City')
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
  const ready = v.records.every(Boolean) && result.pass === 5 && v.proofs[2]?.key === proofKey(v)
  function download() {
    const markdown = [
      '# Dash · The Dinner Rush',
      'Reference simulation without practice faults',
      JSON.stringify(v.b),
      JSON.stringify(v.d),
      'On time · ' + fmt(result.end.success) + '% of requests',
      'Contribution · ' + money(result.end.profit),
      ...missions.flatMap(([name, q, a, b], j) => [
        '## ' + name,
        q,
        [a, b][v.picks[j]] ?? 'No prediction',
        JSON.stringify(v.records[j]),
        questions[j],
        v.answers[j],
      ]),
      '## SQL',
      ...v.proofs.flatMap((p, i) =>
        p && (i !== 2 || p.key === proofKey(v)) ? p.rows : ['Pending'],
      ),
      '## Notes',
      v.notes,
    ].join('\n\n')
    const url = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown' })),
      a = document.createElement('a')
    a.href = url
    a.download = 'Dash-journal.md'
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
            Record all five missions and verify the current design with SQL to unlock interview
            questions.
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
                { project: v, reference: result.end, zones: result.byZone, ready },
                'Dash',
              )
            }
          >
            Export JSON
          </button>
        </div>
        <small>
          Reports include notes and answers. Sample chats, street edits and practice faults are
          excluded.
        </small>
        <h2>Recorded designs</h2>
        {v.records.map((d, j) => (
          <button className="btn" key={j} disabled={!d} onClick={() => d && update({ d })}>
            {missions[j][0]} · {d ? fmt(cost(d)) : 'Open'}
          </button>
        ))}
        <h2>Version history</h2>
        <div className="ds-list">
          {v.history.map((d, j) => (
            <button className="btn" key={j} onClick={() => update({ d })}>
              Restore #{v.history.length - j} · {d.match} · {fmt(cost(d))} credits
            </button>
          ))}
        </div>
      </section>
      <section className="ar-card ar-pad">
        <h2>Reference rush</h2>
        <Stats r={result} />
      </section>
    </div>
  )
}
