import { useEffect, useState, useRef } from 'react'
import { ArrowRight, Database, Download, GitCompare, ChartNoAxesCombined } from 'lucide-react'
import { Maya } from '../../architect/Brief'
import { generate as askAI, useEngine, stopQuestion } from '../../interviews/maya/engine'
import { validateQuestion } from '../../interviews/maya/coach'
import { downloadJSON } from '../../studio/projects'
import {
  cost,
  clock,
  fmt,
  money,
  price,
  verify,
  battle,
  replay,
  generate,
  missions,
  names,
  score,
  type Frame,
  type Fault,
  type Design,
} from './model'
import { gate, replace, type Props } from './projects'
export function Mission({ p, update, next }: Props & { next: () => void }) {
  const i = p.mission,
    m = missions[i],
    choice = p.picks[i]
  const [note, tell] = useState(''),
    [hint, show] = useState(false)
  useEffect(() => tell(''), [p.design, p.picks, p.proof])
  function check() {
    const reason = gate(p)
    if (reason) return tell(reason)
    update({ records: replace(p.records, i, p.design) })
    tell('Mission verified. Snapshot saved to Journal.')
  }
  return (
    <section className="ar-card ar-pad">
      <Maya />
      <h2>{m[0]}</h2>
      <p>
        {
          [
            'Keep product P95 below ' + p.brief.page + ' ms without dropping reads.',
            'Give only one buyer the final unit. Test your policy in DuckDB.',
            'Lose a bank reply. Avoid duplicate charges and resolve uncertain payments.',
            'Keep checkout below ' + p.brief.pay + ' ms. Deliver every job by 03:00.',
            'Survive all incidents with at least 95% success and pass the earlier checks.',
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
        Verification replays all 180 seconds at 100% load with scheduled incidents. Changes to the
        practice clock do not affect the result.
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
export function Race({ p, update }: Props) {
  const [busy, set] = useState(false),
    [error, warn] = useState('')
  const job = useRef<AbortController | null>(null)
  useEffect(() => {
    set(false)
    warn('')
    return () => job.current?.abort()
  }, [p.design.atomic])
  async function run() {
    const c = new AbortController()
    job.current = c
    set(true)
    warn('')
    try {
      const proof = await (await import('./sql')).runRace(p.design.atomic, c.signal)
      if (!c.signal.aborted) update({ proof })
    } catch {
      if (!c.signal.aborted)
        warn('Unable to complete both SQL claims. Free browser memory and try again.')
    } finally {
      if (!c.signal.aborted) set(false)
    }
  }
  return (
    <section className="ar-card ar-pad">
      <h2>
        <Database />
        Last phone · SQL race
      </h2>
      <p>
        Two DuckDB connections both see one unit before either buyer acts. The claims run in a fixed
        order. Try again with Atomic stock.
      </p>
      <button className="btn" disabled={busy} onClick={run}>
        {busy ? 'Running SQL…' : 'Run SQL race'}
      </button>
      {error && <p role="alert">{error}</p>}
      {p.proof && (
        <>
          <b role="status" className={p.proof.atomic ? 'ar-good' : 'ar-bad'}>
            DuckDB {p.proof.version} · {p.proof.remaining} left ·{' '}
            {p.proof.atomic ? 'One winner' : 'Oversold'}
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
export function Business({ r, p }: Props & { r: Frame }) {
  const rows: [string, number, number][] = [
    ['Visitors', r.visitors, r.visitors],
    ['Successful product reads', r.views - r.dropped, r.views],
    ['Checkout attempts', r.attempts, r.attempts],
    ['Stock invitations', r.eligible, p.brief.units],
    ['Confirmed orders', r.orders, r.eligible],
  ]
  return (
    <div className="ac-pair">
      <section className="ar-card ar-pad">
        <h2>
          <ChartNoAxesCombined />
          Sale funnel · {clock(r.t)}
        </h2>
        <p>
          Each bar shows its own total. Reads and checkout attempts can repeat. Invitations are
          limited by stock.
        </p>
        {rows.map(([label, n, total]) => (
          <div key={label}>
            <div className="ac-row">
              <b>{label}</b>
              <b>{fmt(n)}</b>
            </div>
            <div className="pg-meter">
              <i
                style={{
                  width: (100 * n) / Math.max(1, total) + '%',
                }}
              />
            </div>
          </div>
        ))}
        <div className="ac-box">
          <b>{fmt(r.success)}% of invited shoppers paid</b>
          <p>
            {fmt(r.attempts - r.eligible)} attempts without a stock invitation are excluded from
            checkout failures.
          </p>
          <p>
            {fmt(r.missed)} missed invitations · {fmt(r.remaining)} remaining units ·{' '}
            {fmt(r.dropped)} dropped reads
          </p>
        </div>
        <small>
          One invitation per unit, spread over 150 seconds. A failed invitation leaves an unsold
          unit. The last 30 seconds drain background jobs.
        </small>
      </section>
      <section className="ar-card ar-pad">
        <h2>Revenue and risk</h2>
        {Object.entries({
          'Gross payments on resolved orders': money(r.gross),
          Refunds: money(r.refunds * price),
          'Net sales': money(r.net),
          'Missed opportunity': money(r.missed * price),
          'Visitor conversion': ((100 * r.orders) / Math.max(1, r.visitors)).toFixed(3) + '%',
          'Orders per credit': fmt(r.orders / r.credits),
          'Conflicting claims': fmt(r.extra),
          'Duplicate charges': fmt(r.duplicate),
          'Unresolved payments': fmt(r.unknown),
          'Delivery jobs completed': fmt(r.done),
          'Queued / outbox / parked': [r.pending, r.held, r.parked].map(fmt).join(' / '),
          'Lost jobs': fmt(r.lost),
          'Sample receipts · separate': money(
            p.receipts.reduce((n, o) => n + o.charges - o.refunds, 0) * price,
          ),
        }).map(([key, v]) => (
          <div key={key} className="ac-row">
            <small>{key}</small>
            <b>{v}</b>
          </div>
        ))}
        <small>
          Only legitimate sales count toward revenue. Missed opportunity is an estimate of the value
          of failed invitations. Every price and transaction is fictional.
        </small>
      </section>
    </div>
  )
}
export function Battle({
  p,
  growth,
  fault,
  apply,
}: { growth: number; fault: Fault; apply: (d: Design) => void } & Props) {
  const [guess, pick] = useState(''),
    [revealed, show] = useState(false),
    [slot, swap] = useState(-1)
  const designs = names.map((_, i) => (slot === i ? p.design : generate(p.brief, i))),
    labels = names.map((n, i) => (slot === i ? 'My design' : n))
  const result = battle(p.brief, designs, growth, fault)
  return (
    <section className="ar-card ar-pad">
      <h2>
        <GitCompare />
        Architecture Battle
      </h2>
      <p>
        All three face the full meltdown at {growth}% load with{' '}
        {fault === 'Scheduled' ? 'scheduled faults' : 'an added fault · ' + fault}. Among passing
        designs, net sales win first, then lower cost, then faster checkout. Exact ties keep display
        order.
      </p>
      <label>
        Compare my design{' '}
        <select
          aria-label="Compare my design"
          value={slot}
          onChange={(e) => {
            swap(+e.target.value)
            pick('')
            show(false)
          }}
        >
          <option value={-1}>Generated plans only</option>
          {names.map((name, i) => (
            <option key={i} value={i}>
              Replace {name}
            </option>
          ))}
        </select>
      </label>
      <div className="ac-actions">
        <b>Predict the winner</b>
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
      <div className="nc-three">
        {result.rows.map(({ r, ok, points }, i) => (
          <div className={'ac-box ' + (revealed && i === result.winner ? 'ac-active' : '')} key={i}>
            <h2>{labels[i]}</h2>
            <b>{fmt(r.credits)} credits</b>
            {revealed && (
              <>
                <strong className={ok ? 'ar-good' : 'ar-bad'}>
                  {ok ? 'Pass' : 'Needs work'} · {points}/100
                </strong>
                <b>{money(r.net)}</b>
                <p>
                  {fmt(r.orders)} sold · {fmt(r.success)}% success
                </p>
                <p>
                  {fmt(r.peakPage)} ms page · {fmt(r.peakPay)} ms checkout
                </p>
                <p>
                  {fmt(r.extra)} conflicts · {fmt(r.duplicate)} duplicates · {fmt(r.unknown)}{' '}
                  unresolved
                </p>
                <p>
                  {fmt(r.lost)} lost · {fmt(r.backlog)} waiting
                </p>
              </>
            )}
            <button className="btn" onClick={() => apply(designs[i])}>
              Inspect {labels[i]}
            </button>
          </div>
        ))}
      </div>
    </section>
  )
}
const questions = [
  'Where does a product request go when the cache fails?',
  'Why must the stock check and update happen together?',
  'What would you do after a payment reply goes missing?',
  'What if the broker stops accepting new events?',
  'Which service would you protect first on a smaller budget?',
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
  const r = replay(p.brief, p.design)[180],
    checks = verify(p.brief, p.design),
    points = score(p.brief, r)
  const unlocked =
    p.records.every(Boolean) &&
    checks.every((c) => c.ok) &&
    p.proof?.atomic &&
    p.proof.remaining === 0
  const coverage = p.answers.filter((a) => a.trim().length >= 12).length
  async function ask() {
    const id = ++seq.current
    const v = await askAI(
      JSON.stringify({
        focus: questions[index],
        answer: p.answers[index].slice(0, 400),
        peakCheckout: r.peakPay,
        credits: r.credits,
      }),
    )
    if (id === seq.current)
      say(
        validateQuestion(v, (['cache', 'seat', 'retry', 'load', 'region'] as const)[index]) ||
          'How could you test that decision during the sale?',
      )
  }
  function report() {
    const lines = [
      '# ' + p.name,
      'Modeled sale · ' +
        points +
        '/100 · ' +
        r.credits +
        ' credits · ' +
        money(r.net) +
        ' net sales',
      fmt(r.orders) + ' orders · ' + r.duplicate + ' duplicate payments · ' + r.lost + ' lost jobs',
      p.proof
        ? 'DuckDB ' + p.proof.version + ' · ' + p.proof.remaining + ' remaining'
        : 'No current SQL evidence',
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
    el.download = 'novacart.md'
    el.click()
    setTimeout(() => URL.revokeObjectURL(el.href), 1000)
  }
  return (
    <>
      <section className="ar-card ar-pad">
        <div className="ac-row">
          <h2>Engineering report · {points}/100</h2>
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
                    format: 'benchrift-store-1',
                    simulation: true,
                    project: p,
                    checks,
                    points,
                    meltdown: r,
                    unlocked: !!unlocked,
                  },
                  'novacart',
                )
              }
            >
              Export JSON
            </button>
          </div>
        </div>
        <b>
          {p.records.filter(Boolean).length}/5 recorded · {checks.filter((c) => c.ok).length}/5
          current checks · {coverage}/5 explanations
        </b>
        <p>
          Full sale at 100% · {fmt(r.orders)} orders · {money(r.net)} net sales · {r.credits}/
          {p.brief.budget} credits · {r.peakPay} ms worst checkout P95
        </p>
        <small>
          20 points each for page speed without drops, checkout speed, correct transactions and
          complete delivery. Up to 20 more for invited success within budget. Mission checks also
          require the protections and SQL evidence.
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
        <small>
          Exports include your decisions and answers. JSON also includes the workload, design, SQL
          evidence and sample receipts.
        </small>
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
                12 characters count as an explanation. Ask a person to assess the reasoning.
              </small>
            </>
          ) : (
            <p>
              Record all missions, keep the atomic SQL result and pass every current check to unlock
              the defense.
            </p>
          )}
        </section>
        <section className="ar-card ar-pad">
          <h2>Version history</h2>
          <p>
            Save a version or load a plan to preserve the previous design. Restoring keeps the
            current workload and receipts. The latest 50 versions are kept.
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
