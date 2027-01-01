import { useMemo, useState } from 'react'
import {
  encode,
  tx,
  label,
  replay,
  levels,
  anomalies,
  exposed,
  seat,
  seatStrategies,
  strategies,
} from './locks'
import { recipe } from './wallet'
import { questions, type Book } from './state'
import { original, maya, simulate, battles, fields, phases, type Policy, type Sale } from './sale'
import type { Props } from './Labs'
const num = (x: number) => x.toLocaleString('en-US')
function download(ext: string, body: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([body], { type: ext === 'svg' ? 'image/svg+xml' : 'text/plain' }),
  )
  a.download = 'nexa-midnight.' + ext
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
function Report({ b, s }: { b: Book; s: Sale }) {
  const before = replay(b.puzzle).at(-1)!,
    after = replay(b.puzzle, b.aborted, b.retry).at(-1)!
  const graph = before.rows.map(
    (r, i) =>
      tx(i) +
      ' holds ' +
      r.held.map(label).join(', ') +
      ' → ' +
      (before.edges[i].map(tx).join(', ') || 'No blocker'),
  )
  const isolation = anomalies.map(
    (x, i) => x + ' · ' + levels.filter((_, j) => !exposed(i, j)).join(' / '),
  )
  const baseline = simulate(original, b.mode)
  const summary = [
    '# The Deadlock at Midnight · INC-4827',
    encode(b.puzzle) + ' · ' + battles[b.mode],
    '## Root cause',
    ...graph,
    'Rollback victim · ' + b.aborted.map(tx).join(', '),
    '## Wallet · DuckDB ' + b.proof!.engine,
    'Interrupted attempt\n' + b.proof!.sql,
    'Successful retry after checking receipt 4827\n' + recipe(true, false),
    ...b.proof!.events,
    '## Seat · ' + seatStrategies[b.approach],
    '## Isolation protections',
    ...isolation,
    '## Simulated sale',
    'Original · ' +
      baseline.ok +
      ' completed · ' +
      baseline.rollbacks +
      ' rollbacks · ' +
      baseline.p95 +
      ' ms p95',
    s.ok +
      ' / ' +
      s.arrivals +
      ' completed · ' +
      s.deadlocks +
      ' cycles · ' +
      s.rollbacks +
      ' rollbacks · ' +
      s.p95 +
      ' ms p95 · ' +
      s.recovery +
      ' s recovery',
    Object.entries(fields)
      .map(([k, v]) => v[b.policy[k as keyof typeof fields]])
      .join(' / ') +
      ' / ' +
      strategies[b.policy.strategy],
    'Pool ' +
      b.policy.pool +
      ' · timeout ' +
      b.policy.timeout +
      ' ms · ' +
      b.policy.budget +
      ' retries · receipt guard ' +
      b.policy.guard,
    'Double bookings ' +
      s.double +
      ' · duplicate charges ' +
      s.duplicates +
      ' · money lost ₹' +
      s.loss,
    '## Decision',
    b.note,
    '## Interview',
    ...questions.map((x) => x[0] + ' ' + x[3]),
    '## Passports',
    ...after.rows.map((r, i) => tx(i) + '\n' + r.log.join('\n')),
  ].join('\n\n')
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 740 420"><rect width="740" height="420" fill="#15152a"/><g font-family="sans-serif" font-size="18" fill="#abf6df"><text x="32" y="45">NEXA · Waiter → resource → owner</text>' +
    before.rows
      .map((r, i) => {
        const y = 75 + 65 * i
        return [
          tx(i),
          r.wait === null ? 'Ready' : label(r.wait),
          before.edges[i].map(tx).join(' + ') || 'No blocker',
        ]
          .map((name, j) => {
            const x = 30 + 236 * j
            return (
              '<rect x="' +
              x +
              '" y="' +
              y +
              '" width="195" height="44" rx="10" fill="#302b49"/><text x="' +
              (x + 12) +
              '" y="' +
              (y + 28) +
              '">' +
              name +
              '</text>' +
              (j < 2 ? '<text x="' + (x + 202) + '" y="' + (y + 28) + '">→</text>' : '')
            )
          })
          .join('')
      })
      .join('') +
    '</g></svg>'
  return (
    <section className="dl-report">
      <h2>Engineering case study</h2>
      <div className="fg-row">
        <button onClick={() => download('md', summary)}>Markdown</button>
        <button
          onClick={() =>
            download(
              'json',
              JSON.stringify(
                {
                  book: b,
                  summary,
                  graph,
                  seat: seat(b.seatOrder, b.approach),
                  before,
                  after,
                  sale: s,
                },
                null,
                2,
              ),
            )
          }
        >
          JSON
        </button>
        <button onClick={() => download('svg', svg)}>SVG</button>
        <button onClick={() => window.print()}>Print / PDF</button>
      </div>
      <pre>{summary.replaceAll('\n\n', '\n').replaceAll('\n## ', '\n\n## ')}</pre>
    </section>
  )
}
export function Survival({ b, change, s, complete }: { s: Sale; complete: boolean } & Props) {
  const p = b.policy,
    [t, move] = useState(90),
    f = s.frames[t]
  const ref = useMemo(() => simulate(maya, b.mode), [b.mode])
  function update(x: Partial<Policy>) {
    change({ policy: { ...p, ...x }, ran: false })
  }
  const checks = [
    [
      !s.double && !s.duplicates && !s.loss,
      s.double + ' double bookings · ' + s.duplicates + ' duplicate charges · ₹' + s.loss + ' lost',
    ],
    [
      !s.unresolved && !s.starved,
      s.unresolved + ' unresolved cycles · ' + num(s.starved) + ' exhausted transactions',
    ],
    [s.success >= 99.9, s.success.toFixed(3) + '% completion · need 99.9%'],
    [s.p95 < 250, s.p95 + ' ms p95 wait · under 250 ms'],
    [s.rate < 2, s.rate.toFixed(2) + '% rollback rate · under 2%'],
    [s.recovery < 30, (s.recovery > 30 ? '>30' : s.recovery) + ' s recovery · under 30 s'],
  ]
  return (
    <>
      <p>
        Configure a separate two-minute sale. Cohorts of bookings share a lock schedule. An
        interrupted payment at 90 seconds tests whether retries can charge twice.
      </p>
      <div className="dl-grid">
        {Object.entries(fields).map(([k, options]) => {
          const key = k as keyof typeof fields
          return (
            <label key={k}>
              {
                {
                  ordering: 'Lock ordering',
                  scope: 'Transaction scope',
                  isolation: 'Isolation',
                  detection: 'Cycle detection',
                  retry: 'Retry policy',
                }[key]
              }
              <select value={p[key]} onChange={(e) => update({ [key]: +e.target.value })}>
                {options.map((x, i) => (
                  <option key={x} value={i}>
                    {x}
                  </option>
                ))}
              </select>
            </label>
          )
        })}
        <label>
          Victim rule
          <select value={p.strategy} onChange={(e) => update({ strategy: +e.target.value })}>
            {strategies.map((x, i) => (
              <option key={x} value={i}>
                {x}
              </option>
            ))}
          </select>
        </label>
        {(['timeout', 'budget', 'pool'] as const).map((k, i) => (
          <label key={k}>
            {['Timeout (ms)', 'Retry budget', 'Pool size'][i]} · {p[k]}
            <input
              type="range"
              min={[100, 0, 50][i]}
              max={[1000, 5, 500][i]}
              step={[100, 1, 50][i]}
              value={p[k]}
              onChange={(e) => update({ [k]: +e.target.value })}
            />
          </label>
        ))}
        <label>
          Battle
          <select value={b.mode} onChange={(e) => change({ mode: +e.target.value, ran: false })}>
            {battles.map((x, i) => (
              <option key={x} value={i}>
                {x}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="fg-row">
        <button aria-pressed={p.guard} onClick={() => update({ guard: !p.guard })}>
          Reuse payment receipt
        </button>
        <button onClick={() => update(maya)}>Maya’s configuration</button>
        <button className="fg-main" onClick={() => change({ ran: true })}>
          Run midnight sale
        </button>
      </div>
      {b.ran && (
        <>
          <h2>{s.safe ? 'Sale protected' : 'Targets missed'}</h2>
          <p>
            You {s.score} · Maya {ref.score} · unsafe runs score zero.{' '}
            {b.mode === 5 ? 'Surprise traffic from 66.5 to 81 seconds.' : ''}
          </p>
          <label>
            Replay · {t}s · {phases[Math.floor(t / 10)]}
            <input
              type="range"
              min={0}
              max={120}
              value={t}
              onChange={(e) => move(+e.target.value)}
            />
          </label>
          <div className="dl-stats">
            {[f.arrivals, f.ok, f.attempts, f.deadlocks, f.rollbacks, f.waiting].map((x, i) => (
              <div key={i}>
                <small>
                  {['Originals', 'Completed', 'Attempts', 'Cycles', 'Rollbacks', 'Retrying now'][i]}
                </small>
                <b>{num(x)}</b>
              </div>
            ))}
          </div>
          <p>
            Full run · {num(s.arrivals)} originals · {num(s.attempts - s.arrivals)} retries ·{' '}
            {num(s.deadlocks)} cycles · {num(s.undoCost)} victim work units
          </p>
          {checks.map(([ok, x]) => (
            <p key={String(x)} className={ok ? 'fg-good' : ''}>
              {ok ? '✓' : '×'} {x}
            </p>
          ))}
          <h2>Maya’s interview</h2>
          {questions.map(([q, a, c, why], i) => (
            <div key={q}>
              <p>{q}</p>
              <div className="fg-row">
                {[a, c].map((x, j) => (
                  <button
                    key={x}
                    aria-pressed={b.answers[i] === j}
                    onClick={() => change({ answers: b.answers.map((n, k) => (i === k ? j : n)) })}
                  >
                    {x}
                  </button>
                ))}
              </div>
              {b.answers[i] >= 0 && (
                <small>
                  {b.answers[i] === i % 2 ? 'Correct. ' : 'Try again. '}
                  {why}
                </small>
              )}
            </div>
          ))}
          <label>
            Explain one trade-off (40+ characters)
            <textarea
              rows={3}
              maxLength={1400}
              value={b.note}
              onChange={(e) => change({ note: e.target.value })}
            />
          </label>
          {complete ? (
            <Report b={b} s={s} />
          ) : (
            <p>
              Finish all five missions, pass the interview and explain your decision to unlock the
              case study.
            </p>
          )}
        </>
      )}
    </>
  )
}
