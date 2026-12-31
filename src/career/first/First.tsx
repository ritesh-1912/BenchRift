import { useState, useMemo } from 'react'
import { ArrowLeft, ArrowRight, Sparkles, Radio } from 'lucide-react'
import { screen } from '../../screen'
import { hires, plans, type Career } from '../model'
import {
  campaign,
  gate,
  forecast,
  fmt,
  names,
  goals,
  mission,
  stats,
  methods,
  guards,
  releases,
  type Progress,
  type Design,
} from './model'
import { Monitor, Connections, Deployment } from './Labs'
import { Preview } from './Preview'
import './first.css'
const Studio = screen(() => import('./Studio'))
const tabs = ['Monitor', 'SQL Studio', 'API Lab', 'Connections', 'Deployment', 'Growth', 'Review']
const hints = [
  [
    'Trace Isha’s search from the gateway.',
    'Enable tracing. Which call reads the event catalog?',
    'Choose GET /events/search, inspect Database lookup and run the campaign.',
  ],
  [
    'The same price can appear on many events.',
    'Filter city and date before sorting. Use a second key for ties.',
    'Try Guided. Fill in price, event_id. Run SQL and deploy the ID index.',
  ],
  [
    'What happens when the list changes between requests?',
    'Offset counts positions. A cursor remembers the last key.',
    'Select Cursor, use 20 rows and test catalog changes.',
  ],
  [
    'Inspect the slots after two seconds.',
    'Release on error. Keep total pool capacity within the database limit.',
    'Try 3 servers with 12 connections each, 100 ms queries and 180 requests/s.',
  ],
  [
    'Watch version traffic and the new price.',
    'Compare stale probes and retry counts before increasing traffic.',
    'Try 4 servers × 12, 100 ms queries, cursor pages of 20 on 4G, invalidation, unique keys and 100% release.',
  ],
  [
    'All five opportunities are complete.',
    'Use the report to defend your choices.',
    'Complete the technical review and reflection to earn the promotion.',
  ],
]
const questions = [
  ['What does the ID index optimize?', 'Point lookups', 'Sorting by ticket price', 'Network speed'],
  [
    'How do you locate a delay?',
    'Hire another developer',
    'Inspect request spans',
    'Increase every timeout',
  ],
  [
    'What should the next page remember?',
    'Current display position',
    'Count of all events',
    'Last stable sort key',
  ],
  [
    'What keeps failed requests from draining the pool?',
    'Always return borrowed connections',
    'Longer timeouts',
    'More retries',
  ],
  [
    'What should you do with stale prices?',
    'Continue deployment',
    'Pause and refresh affected entries',
    'Increase traffic',
  ],
]
const answers = [0, 1, 2, 0, 1]
const awards = [
  'Production Detective',
  'Query Detective',
  'API Engineer',
  'Pool Protector',
  'Safe Shipper',
]
function download(file: string, text: string) {
  const a = document.createElement('a')
  a.download = file
  a.href = URL.createObjectURL(
    new Blob([text], { type: file.endsWith('json') ? 'application/json' : 'text/markdown' }),
  )
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
export default function First({
  openViral,
  book,
  update,
  leave,
  status,
}: {
  openViral: () => void
  book: Career
  update: (b: Career) => void
  leave: () => void
  status: string
}) {
  const b = book.branches[book.active],
    p = b.first!,
    s = b.steps.at(-1)!,
    d = p.d,
    m = mission(p),
    last = p.runs.at(-1),
    users = last?.users ?? 100
  const [tab, open] = useState(m === 5 ? 6 : m),
    [hint, setHint] = useState(0),
    [notice, tell] = useState(''),
    [score, grade] = useState(false),
    [width, resize] = useState(65)
  const r = useMemo(() => stats(d, s, p.quick), [d, s, p.quick])
  const why = gate(p, r),
    next = forecast(p, r),
    complete = m === 5
  function change(q: Partial<Progress>) {
    update({
      ...book,
      branches: book.branches.map((v, i) =>
        book.active === i ? { ...b, first: { ...p, ...q } } : v,
      ),
    })
  }
  function go(i: number) {
    open(i)
    tell('')
    window.scrollTo(0, 0)
  }
  function edit(delta: Partial<Design>) {
    if (p.promoted) return
    const rollback = delta.percent === 0 && d.percent > 0
    change({ d: { ...d, ...delta }, rollbacks: p.rollbacks + Number(rollback) })
    tell('')
  }
  const shared = { d, r, edit, go }
  function run() {
    const after = campaign(p, r)
    if (after === p) return
    change(after)
    const target = mission(after)
    if (target !== m) {
      go(target === 5 ? 6 : target)
      setHint(0)
    }
    tell(
      '+' +
        fmt(next.joined) +
        ' registered · ' +
        fmt(next.abandoned) +
        ' abandoned visits · ' +
        (target === m ? 'Recover missed signups with another campaign.' : awards[m] + ' earned.'),
    )
  }
  const review = answers.map((a, i) => p.exam[i] === a)
  const facts = [
    ['Customers', fmt(users)],
    ['Monthly credits', fmt(r.cost) + ' / 1,200'],
    ['P95 estimate', fmt(r.p95) + ' ms'],
    ['Pool busy', fmt(r.q.util) + '%'],
  ]
  const rows = (items: (number | string)[][]) =>
    items.map(([a, v]) => (
      <div className="ga-line" key={a}>
        <span>{a}</span>
        <b>{v}</b>
      </div>
    ))
  const report = [
    '# Nexa · First Customers',
    'Fictional career simulation · ' + b.name,
    p.promoted ? 'Backend Engineer' : 'Software Engineer',
    ...facts.map((row) => row.join(' · ')),
    ...p.runs.map(
      (v, i) =>
        'Wave ' +
        (i + 1) +
        ' · ' +
        fmt(v.joined) +
        ' signups · ' +
        fmt(v.churn) +
        ' churned · ' +
        v.p95 +
        ' ms · ' +
        v.cost +
        ' credits',
    ),
    methods[d.method] +
      ' · ' +
      d.servers +
      ' × ' +
      d.per +
      ' connections · ' +
      releases[d.strategy] +
      ' · ' +
      guards[d.guard],
    p.evidence
      ? 'DuckDB ' +
        p.evidence.engine +
        ' · ' +
        p.evidence.rows +
        ' rows · scan ' +
        p.evidence.scan +
        ' ms · index ' +
        p.evidence.index +
        ' ms\n\n    ' +
        p.evidence.query.replaceAll('\n', '\n    ')
      : 'SQL pending',
    p.reflection,
  ].join('\n\n')
  return (
    <main className="wrap ga fc">
      <div className="ga-row">
        <div>
          <div className="ga-tag">
            <Radio /> NEXA ENGINEERING / CHAPTER 02
          </div>
          <h1>
            First Customers<span>.</span>
          </h1>
          <p>
            {p.promoted ? 'Backend Engineer' : 'Software Engineer'} ·{' '}
            {p.quick ? 'Practice' : b.name} · {status}
          </p>
        </div>
        {p.promoted && (
          <button className="ga-primary" onClick={openViral}>
            {b.viral ? 'Resume Chapter 03' : 'Continue to Chapter 03'}
          </button>
        )}
        <button onClick={leave}>
          <ArrowLeft /> Garage
        </button>
        <button onClick={() => go(5)}>Timeline</button>
      </div>
      <div className="fc-banner">
        <div className="ga-row">
          <div>
            <small>FROM ZERO TO ONE HUNDRED MILLION</small>
            <h2>
              {fmt(users)} <span>/ 10,000 customers</span>
            </h2>
          </div>
          <b>{complete ? 'Goal reached' : 'Next · ' + fmt(goals[m])}</b>
        </div>
        <div className="fc-bar">
          <i style={{ width: Math.max(1, users / 100) + '%' }} />
        </div>
        <div className="fc-stops">
          {names.map((v, i) => (
            <button key={v} aria-pressed={m === i} onClick={() => go(i)}>
              <small>
                {i < m ? '✓ ' : ''}
                {fmt(goals[i])}
              </small>
              {v}
            </button>
          ))}
        </div>
      </div>
      <div className="ga-tabs ga-row">
        {tabs.map((v, i) => (
          <button key={v} aria-pressed={i === tab} onClick={() => go(i)}>
            {v}
          </button>
        ))}
        <input
          className="fc-width"
          aria-label="Workspace width"
          title="Resize workspace"
          type="range"
          min="50"
          max="72"
          value={width}
          onChange={(e) => resize(+e.target.value)}
        />
      </div>
      {notice && (
        <div role="status" className="ga-message">
          {notice}
        </div>
      )}
      <div
        className="fc-work"
        style={{ gridTemplateColumns: width + 'fr ' + (100 - width) + 'fr' }}
      >
        <section>
          {complete && tab < 5 ? (
            <>
              <h2>Release archived</h2>
              <p>Fork a campaign in Growth to try a different design.</p>
            </>
          ) : (
            <>
              {tab === 0 && <Monitor {...shared} />}
              {tab === 1 && (
                <>
                  <Studio evidence={p.evidence} save={(e) => change({ evidence: e })} />
                  <button
                    disabled={!p.evidence}
                    aria-pressed={d.indexed}
                    onClick={() => edit({ indexed: !d.indexed })}
                  >
                    {d.indexed ? 'Index deployed' : 'Deploy ID index'}
                  </button>
                </>
              )}
              {tab === 2 && <Preview {...shared} />}
              {tab === 3 && <Connections {...shared} />}
              {tab === 4 && <Deployment {...shared} />}
            </>
          )}
          {tab === 5 && (
            <>
              <h2>Growth and retention</h2>
              <p>
                Each wave reaches a fresh audience sized for the whole milestone at a 54%
                registration rate. Slow responses, pool errors, duplicate retries and stale prices
                cause visitors to leave. 60% of successful visits convert, capped at the milestone.
              </p>
              {rows([
                ['Registered', fmt(users)],
                ['Active', fmt(last?.active ?? 100)],
                ['Monthly revenue', fmt((last?.active ?? 100) * 3)],
                ['Net after infrastructure', fmt((last?.active ?? 100) * 3 - r.cost)],
                ['Rollbacks', p.rollbacks],
              ])}
              <details>
                <summary>How growth works</summary>
                <p>
                  The experience score starts at 100. Subtract up to 32 points for P95 divided by
                  140, up to 30 for rejection percentage, 10 for repeat bookings and 20 for stale
                  prices. Minimum 20. The missing percentage abandons visits. A fifth of that
                  percentage leaves the active customer base but keeps its account. Each active
                  customer generates 3 fictional credits.
                </p>
              </details>
              <h3>Campaign checkpoints</h3>
              <p>
                Fork after a wave. Your other branches remain in Garage → Timeline. Plans and demand
                carry forward.
              </p>
              {p.runs.map((v, i) => (
                <div key={i} className="ga-note">
                  <b>
                    {i + 1} · {names[v.mission]} · {fmt(v.users)} registered
                  </b>
                  <p>
                    {v.visitors} visitors · {v.joined} joined · {v.abandoned} left · {v.churn}{' '}
                    inactive · {v.score}/100 satisfaction
                  </p>
                  <button
                    onClick={() => {
                      const branch = {
                        ...b,
                        name: 'Growth ' + book.branches.length,
                        first: {
                          ...p,
                          runs: p.runs.slice(0, i + 1),
                          d: v.config,
                          rollbacks: v.rollbacks,
                          evidence: v.mission >= 1 ? p.evidence : undefined,
                          exam: [],
                          promoted: false,
                          reflection: '',
                        },
                      }
                      update({
                        ...book,
                        active: book.branches.length,
                        branches: [...book.branches, branch],
                      })
                    }}
                  >
                    Fork wave {i + 1}
                  </button>
                </div>
              ))}
              {book.branches.map(
                (br, i) =>
                  br.first && (
                    <button
                      key={i}
                      aria-pressed={i === book.active}
                      onClick={() => update({ ...book, active: i })}
                    >
                      {br.name} · {fmt(br.first.runs.at(-1)?.users ?? 100)} customers ·{' '}
                      {br.first.runs.at(-1)?.cost ?? '—'} credits
                    </button>
                  ),
              )}
            </>
          )}
          {tab === 6 && (
            <>
              <h2>{p.promoted ? 'Promoted · Backend Engineer' : 'Maya’s promotion review'}</h2>
              <p>
                {complete
                  ? '10,000 registered · Customer Champion'
                  : 'Finish all five assignments to submit.'}{' '}
                · {methods[d.method]} · {d.servers} servers · {releases[d.strategy]}
              </p>
              {awards.map((a, i) => (
                <small key={a}>
                  {m > i ? '✓' : '○'} {a}
                </small>
              ))}
              {p.evidence && (
                <details>
                  <summary>SQL evidence · {p.evidence.mode}</summary>
                  <pre>{p.evidence.query}</pre>
                  <pre>{p.evidence.plan}</pre>
                </details>
              )}
              {questions.map(([q, ...opts], i) => (
                <label key={q}>
                  {q}
                  <select
                    disabled={p.promoted}
                    value={p.exam[i] ?? -1}
                    onChange={(e) => {
                      grade(false)
                      change({
                        exam: questions.map((_, j) =>
                          i === j ? +e.target.value : (p.exam[j] ?? -1),
                        ),
                      })
                    }}
                  >
                    <option value="-1">Choose an answer</option>
                    {opts.map((a, j) => (
                      <option key={j} value={j}>
                        {a}
                      </option>
                    ))}
                  </select>
                  {score && !review[i] && <small>Revisit {tabs[[1, 0, 2, 3, 4][i]]}.</small>}
                </label>
              ))}
              <label>
                Defend your {fmt(r.cost)} credits and {fmt(r.p95)} ms P95. Which decision would you
                revisit?
                <textarea
                  disabled={p.promoted}
                  value={p.reflection}
                  onChange={(e) => change({ reflection: e.target.value })}
                />
              </label>
              <small>
                Write 30 characters for self-review. The five technical questions are scored
                locally. Your reflection is included in exports.
              </small>
              {!p.promoted && (
                <button
                  className="ga-primary"
                  disabled={!complete || p.reflection.trim().length < 30}
                  onClick={() => {
                    grade(true)
                    if (review.every(Boolean)) change({ promoted: true })
                  }}
                >
                  Submit promotion
                </button>
              )}
              <div className="ga-row">
                <button
                  onClick={() =>
                    download(
                      'First-Customers.json',
                      JSON.stringify({ simulated: true, progress: p, summary: facts }, null, 2),
                    )
                  }
                >
                  Export JSON
                </button>
                <button onClick={() => download('First-Customers.md', report)}>Markdown</button>
                <button onClick={() => window.print()}>Print / Save PDF</button>
              </div>
              <pre className="fc-print">{report}</pre>
            </>
          )}
        </section>
        <aside>
          <section>
            <div className="ga-tag">
              <Sparkles /> MAYA · {complete ? 'REVIEW' : 'NX-20' + (m + 1)}
            </div>
            <h2>{complete ? 'Defend the release' : names[m]}</h2>
            <p>{hints[m][hint]}</p>
            <details className="fc-mobile">
              <summary>
                {fmt(r.cost)} / 1,200 credits · {fmt(r.p95)} ms P95
              </summary>
              {rows([
                ['Active customers', fmt(last?.active ?? 100)],
                ['Pool busy', fmt(r.q.util) + '%'],
                ['Rejections', fmt(r.errors) + '%'],
              ])}
              <small>
                Traffic and costs are simulated. Only SQL timings come from this device.
              </small>
            </details>
            <div className="ga-row">
              <button onClick={() => setHint((hint + 1) % 3)}>
                {hint === 2 ? 'Reset hint' : 'Next hint'}
              </button>
              <button onClick={() => go(complete ? 6 : m)}>Open task</button>
            </div>
            {!complete && (
              <>
                <div className="ga-note">
                  {why ||
                    'Ready · ' +
                      fmt(next.visitors) +
                      ' visitors, ' +
                      fmt(next.joined) +
                      ' projected signups.'}
                </div>
                <button className="ga-primary" disabled={!!why} onClick={run}>
                  Run campaign <ArrowRight />
                </button>
              </>
            )}
          </section>
          <section>
            <h3>Live estimates</h3>
            {rows([...facts, ['Rejections', fmt(r.errors) + '%']])}
            <small>
              {p.quick ? 'Practice company' : plans[s.plan] + ' · ' + hires[s.hire]} · 120 base + 80
              per server + 2 per database slot. Index 45, cache 70, tracing 40 and booking keys 25.
              Garage hires and architecture overhead carry over.
            </small>
            <p>Fictional traffic and credits. Only SQL timings are measured on your device.</p>
          </section>
        </aside>
      </div>
    </main>
  )
}
