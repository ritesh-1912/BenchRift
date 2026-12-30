import { useState, useEffect, useMemo, useRef } from 'react'
import { Maya } from '../../architect/Brief'
import { downloadJSON } from '../../studio/projects'
import { Select, StatsList, seconds } from './Design'
import { Player } from './Pitch'
import {
  report,
  run,
  plan,
  practice,
  starters,
  cost,
  loads,
  fmt,
  regions,
  type Load,
  type Design,
} from './model'
import { questions, missions, replace, proofKey, type Props } from './projects'
import type { View } from './Broadcast'
export function Battle({ v, t, i, update, go }: View) {
  const [left, a] = useState(1),
    [right, b] = useState(2),
    [load, change] = useState<Load>('Final')
  const [tight, limit] = useState(false),
    [busy, set] = useState(false),
    [best, pick] = useState<ReturnType<typeof report>>(),
    [error, warn] = useState('')
  const worker = useRef<Worker | null>(null)
  useEffect(() => () => worker.current?.terminate(), [])
  const brief = useMemo(
    () => ({ ...v.b, budget: tight ? Math.min(2000, v.b.budget) : v.b.budget }),
    [v.b, tight],
  )
  const slots = [...starters, 'My design']
  const pair = useMemo(
    () =>
      [left, right].map((n) => {
        const d = n === 3 ? v.d : plan(brief, n)
        return { ...report(brief, d, load), r: run(brief, d, practice, load), name: slots[n] }
      }),
    [brief, load, left, right, v.d],
  )
  const winner = pair
    .filter((x) => x.pass === 5)
    .sort((a, b) => a.stats.credits - b.stats.credits || a.stats.stall - b.stats.stall)[0]
  function search() {
    pick(undefined)
    warn('')
    set(true)
    function fail() {
      set(false)
      warn('Search unavailable. Compare the plans manually.')
      worker.current?.terminate()
    }
    try {
      const w = new Worker(new URL('./optimizer.worker.ts', import.meta.url), { type: 'module' })
      worker.current = w
      w.onmessage = ({ data }) => {
        set(false)
        pick(data)
        if (!data) warn('No passing option in these 16 designs.')
        w.terminate()
      }
      w.onerror = fail
      w.postMessage(brief)
    } catch {
      fail()
    }
  }
  return (
    <section className="ar-card ar-pad">
      <div className="ac-row">
        <h2>Architecture Battle</h2>
        <Select label="Workload" items={loads} value={load} change={(x) => change(x as Load)} />
      </div>
      <p>
        Both screens replay the same {regions[i]} connection. Compare the two full runs without
        practice faults. The lowest-cost passing design wins. Ties favor fewer stalls.
      </p>
      <small>
        {
          [
            'The scheduled live sports incidents.',
            'Pre-encoded video starts at peak demand.',
            'Pre-encoded video with steady demand at 48% of peak.',
            'Live classes at a quarter of peak.',
            'Live video with 40% heavier encoding.',
            'Repeated bandwidth drops for every region.',
          ][loads.indexOf(load)]
        }{' '}
        These are traffic presets over the same match clip and targets.
      </small>
      <label>
        <input
          type="checkbox"
          disabled={busy}
          checked={tight}
          onChange={() => {
            limit(!tight)
            pick(undefined)
            warn('')
          }}
        />
        Cap at 2,000 credits
      </label>
      <b className="ar-notice">
        {winner ? 'Winner · ' + winner.name : 'Neither side passes every target.'} · Budget{' '}
        {fmt(brief.budget)}
      </b>
      <div className="pl-two">
        {pair.map(({ r, name, stats, pass, why }, j) => (
          <article key={j} className="ac-box">
            <Select
              label={j ? 'Right design' : 'Left design'}
              items={slots}
              value={name}
              change={(x) => (j ? b : a)(slots.indexOf(x))}
            />
            <Player r={r} i={i} t={t} />
            <b>
              {fmt(stats.credits)} credits · {pass}/5
            </b>
            <StatsList s={stats} />
            <small>{why.find(Boolean) || 'All five targets met.'}</small>
          </article>
        ))}
      </div>
      <h2>Find a lower-cost final</h2>
      <p>
        Try 16 combinations of workers, routing, edge capacity and shielding in a background worker.
        Search always uses the Final workload.
      </p>
      <button className="btn" onClick={search} disabled={busy}>
        {busy ? 'Testing…' : 'Search cheaper variants'}
      </button>
      {error && <b role="status">{error}</b>}
      {best && (
        <div className="ac-box">
          <b role="status">
            {fmt(best.stats.credits)} credits · {best.pass}/5 · {seconds(best.stats.recovery)}{' '}
            reroute
          </b>
          <p>
            {best.d.workers} workers · {best.d.edge} Tb/s per edge · {best.d.route} · shield{' '}
            {best.d.shield ? 'on' : 'off'}. {fmt(best.stats.stall)}% rebuffering.
          </p>
          <button
            className="btn primary"
            onClick={() => {
              update({ d: best.d })
              go(0)
            }}
          >
            Apply tested variant
          </button>
        </div>
      )}
    </section>
  )
}
function SQL({ v, update }: Props) {
  const [busy, set] = useState(false),
    [issue, warn] = useState('')
  const job = useRef<AbortController | null>(null)
  useEffect(() => () => job.current?.abort(), [])
  async function analyze() {
    const c = new AbortController()
    job.current = c
    set(true)
    warn('')
    try {
      const proof = await (await import('./sql')).analyze(run(v.b, v.d), proofKey(v), c.signal)
      if (!c.signal.aborted) update({ proof })
    } catch {
      if (!c.signal.aborted) warn('Could not open DuckDB. Free browser memory and retry.')
    } finally {
      if (!c.signal.aborted) set(false)
    }
  }
  return (
    <section className="ar-card ar-pad">
      <h2>Playback analytics</h2>
      <p>
        Run real SQL in DuckDB on 1,800 simulated rows. Each row represents one regional player for
        one second. The query ranks stalls separately from waiting for the first frame.
      </p>
      <button className="btn" disabled={busy} onClick={analyze}>
        {busy ? 'Querying…' : 'Run SQL analytics'}
      </button>
      {issue && <b role="alert">{issue}</b>}
      {v.proof &&
        (v.proof.key === proofKey(v) ? (
          <div className="ac-box">
            <b role="status">DuckDB {v.proof.version} · 1,800 samples verified</b>
            <code>{v.proof.sql}</code>
            <small>Region · stalled seconds · waiting seconds</small>
            {v.proof.results.map((x) => (
              <p key={x}>{x}</p>
            ))}
          </div>
        ) : (
          <b>Design changed. Run the query again.</b>
        ))}
    </section>
  )
}
function asMarkdown(v: Props['v'], stats: ReturnType<typeof report>['stats']) {
  return [
    '# Pulse · The Final Whistle',
    'Modeled results for the original workload without practice faults.',
    '## Brief',
    JSON.stringify(v.b),
    '## Design',
    JSON.stringify(v.d),
    '## Results',
    ...Object.entries(stats).map(([k, x]) => k + ' = ' + (isFinite(x) ? fmt(x) : 'Unavailable')),
    ...missions.flatMap(([title, q, a, b], j) => [
      '## ' + title,
      q,
      'Prediction · ' + ([a, b][v.picks[j]] ?? 'Pending'),
      'Recorded design · ' + JSON.stringify(v.records[j]),
      questions[j],
      v.answers[j],
    ]),
    '## SQL',
    ...(v.proof?.key === proofKey(v) ? [v.proof.sql, ...v.proof.results] : ['Pending']),
    '## Notes',
    v.notes,
  ].join('\n\n')
}
export function Journal({
  v,
  update,
  go,
  result,
}: Props & { go: (n: number) => void; result: ReturnType<typeof report> }) {
  const ready = v.records.every(Boolean) && result.pass === 5 && v.proof?.key === proofKey(v)
  function download() {
    const url = URL.createObjectURL(
      new Blob([asMarkdown(v, result.stats)], { type: 'text/markdown' }),
    )
    const a = document.createElement('a')
    a.href = url
    a.download = 'Pulse-journal.md'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <div className="pl-layout">
      <div className="ar-stack">
        <SQL v={v} update={update} />
        <section className="ar-card ar-pad">
          <Maya />
          <h2>Defend your design</h2>
          {ready ? (
            <>
              <p>Use the replay to support each answer. Maya provides prompts for human review.</p>
              {questions.map((q, j) => (
                <label key={q}>
                  {q}
                  <textarea
                    maxLength={1200}
                    value={v.answers[j]}
                    onChange={(e) => update({ answers: replace(v.answers, j, e.target.value) })}
                  />
                </label>
              ))}
            </>
          ) : (
            <p>
              Record all missions, verify your current design and run its SQL analysis to unlock
              five interview questions.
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
                    reference: result.stats,
                    ready,
                    scope:
                      'Simulated Final without practice faults. Missing measurements are null.',
                  },
                  'Pulse',
                )
              }
            >
              Export JSON
            </button>
          </div>
          <small>
            Exports contain your notes and answers. Temporary reactions stay out of the report.
          </small>
        </section>
      </div>
      <section className="ar-card ar-pad">
        <h2>Reference match</h2>
        <StatsList s={result.stats} />
        <small>
          P95 covers 95% of weighted samples. Waiting after 2 s and rebuffering use viewer-seconds
          across the first 300 s. The goal allows 8 s to reach each viewer.
        </small>
        <button className="btn" onClick={() => go(0)}>
          Back to mission
        </button>
        <h2>Recorded designs</h2>
        {v.records.map((d, j) => (
          <button key={j} className="btn" disabled={!d} onClick={() => d && update({ d })}>
            {missions[j][0]} · {d ? fmt(cost(d)) : 'Pending'}
          </button>
        ))}
        <h2>Version history</h2>
        <small>The last 50 edits stay in this browser. Choose a version to restore it.</small>
        <div className="pl-history">
          {v.history.map((d: Design, j) => (
            <button className="btn" key={j} onClick={() => update({ d })}>
              #{v.history.length - j} · {d.abr} · {d.buffer} s · {fmt(cost(d))} credits
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
