import { useState } from 'react'
import {
  modes,
  simulate,
  maya,
  baseline,
  stages,
  interview,
  sql,
  labs,
  num,
  type Outcome,
} from './model'
import { code, records, verified, type Book } from './state'
import { ms } from './Evidence'
function save(ext: string, text: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([text], { type: ext === 'svg' ? 'image/svg+xml' : 'text/plain' }),
  )
  a.download = 'nexa-4826.' + ext
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
function Report({ b, a }: { b: Book; a: Outcome }) {
  const proof = records(b).map((x) => x!)
  const summary = [
    '# The Query That Killed Production',
    code(b) + ' · ' + modes[b.mode],
    'Fans → Orders API → ' + a.calls + ' calls → DuckDB',
    '## Incident timeline',
    ...[0, 10, 20, 30, 40, 50, 60, 90, 120].map(
      (t) => t + ' s · ' + stages[a.frames[t].stage] + ' · ' + a.frames[t].cpu + '% modeled CPU',
    ),
    '## Decision',
    b.note,
    '## Simulated sale',
    a.p95 +
      ' ms p95 · ' +
      a.success.toFixed(2) +
      '% payments · ' +
      a.storage +
      ' KiB indexes · ' +
      a.recovery +
      ' s recovery',
    '## Local DuckDB ' + proof[0].engine + ' · ' + num(b.size) + ' orders',
    ...proof.map(
      (r, i) =>
        labs[i][r.c.choice] +
        ' · ' +
        ms(r.ms) +
        ' · ' +
        r.calls +
        ' calls · ' +
        r.access +
        ' · zero mismatches\n~~~sql\n' +
        sql(r.c) +
        '\n~~~\n' +
        r.nodes.map((n) => n.name).join(' → '),
    ),
    '## Interview',
    ...interview.map((q) => q[0] + ' ' + q[3]),
  ].join('\n\n')
  const full =
    summary +
    '\n\n## Original patterns\n' +
    proof.map((r) => '~~~sql\n' + sql({ ...r.c, choice: 0 }) + '\n~~~').join('\n') +
    '\n\n## Measured plans\n' +
    proof.map((r) => '~~~\n' + r.plan + '\n~~~').join('\n')
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 190"><rect width="760" height="190" rx="18" fill="#191932"/><g fill="#9af1d8" font-family="sans-serif" font-size="18"><text x="32" y="42">NEXA / INC-4826 · ' +
    num(b.size) +
    ' orders</text><text x="32" y="92">Fans → Orders API → ' +
    a.calls +
    ' calls → Database</text><text x="32" y="142">' +
    b.p.map((x, i) => labs[i][x]).join(' · ') +
    '</text></g></svg>'
  return (
    <section className="qu-report">
      <h2>Engineering case study</h2>
      <div className="fg-row">
        <button onClick={() => save('md', full)}>Markdown</button>
        <button
          onClick={() =>
            save(
              'json',
              JSON.stringify(
                { scenario: code(b), summary, proof, sale: a, history: b.runs },
                null,
                2,
              ),
            )
          }
        >
          JSON
        </button>
        <button onClick={() => save('svg', svg)}>SVG</button>
        <button onClick={() => window.print()}>Print / PDF</button>
      </div>
      <pre>{summary}</pre>
    </section>
  )
}
export function Finale({
  b,
  patch,
  a,
  seek,
  t,
}: {
  b: Book
  patch: (x: Partial<Book>) => void
  a: Outcome
  seek: (t: number) => void
  t: number
}) {
  const [compare, show] = useState(false)
  const rival = simulate(maya, b.size, b.mode)
  const passed = verified(b).every(Boolean)
  const complete =
    passed &&
    a.safe &&
    b.ran &&
    b.answers.every((x, i) => x === i % 2) &&
    b.note.trim().length >= 40
  return (
    <section className="fg-panel fg-pad">
      <h2>Black Friday survival</h2>
      <p>
        Replay two minutes at Nexa. Scores use modeled service costs. Local SQL measurements verify
        each repair separately.
      </p>
      <div className="fg-row">
        <select
          aria-label="Battle mode"
          value={b.mode}
          onChange={(e) => patch({ mode: +e.target.value, ran: false })}
        >
          {modes.map((x, i) => (
            <option value={i} key={x}>
              {x}
            </option>
          ))}
        </select>
        <button
          className="fg-main"
          onClick={() => {
            patch({ ran: true })
            seek(60)
          }}
        >
          Deploy and replay
        </button>
      </div>
      {b.ran && (
        <>
          <div className="fg-row">
            {[0, 10, 20, 30, 40, 50, 60, 90, 120].map((s, i) => (
              <button
                key={s}
                aria-pressed={stages[a.frames[t].stage] === stages[i]}
                onClick={() => seek(s)}
              >
                {s}s · {stages[i]}
              </button>
            ))}
          </div>
          <h2>{a.safe && passed ? 'Sale protected' : 'Review deployment'}</h2>
          <p>
            You {passed ? a.score : 0} · Maya {rival.score} · {modes[b.mode]}{' '}
            {b.mode === 5 ? '· Surprise surge from 65 to 79 seconds' : ''}
          </p>
          {[
            [passed && a.correct, 'All four SQL repairs verified at this scale'],
            [a.calls <= 5, a.calls + ' calls per page / max 5'],
            [a.p95 < 300, a.p95 + ' ms p95 / under 300 ms'],
            [a.success >= 99.9, a.success.toFixed(2) + '% payments / at least 99.9%'],
            [a.storage <= 24576, num(a.storage) + ' KiB / 24 MiB budget'],
            [a.recovery <= 30, (a.recovery > 30 ? '>30' : a.recovery) + ' s to recover / max 30 s'],
          ].map(([ok, s]) => (
            <p key={String(s)} className={ok ? 'fg-good' : ''}>
              {ok ? '✓' : '×'} {s}
            </p>
          ))}
          <button onClick={() => show(!compare)}>Compare designs</button>
          {compare &&
            [baseline, b.p, maya].map((p, i) => {
              const x = simulate(p, b.size, b.mode)
              return (
                <p key={i}>
                  {['Original', 'You', 'Maya'][i]} · {p.map((n, j) => labs[j][n]).join(' / ')} ·{' '}
                  {x.p95} ms · {x.storage} KiB
                </p>
              )
            })}
          <h2>Maya’s interview</h2>
          {interview.map(([q, x, y, why], i) => (
            <div key={q}>
              <p>{q}</p>
              <div className="fg-row">
                {[x, y].map((s, j) => (
                  <button
                    key={s}
                    aria-pressed={b.answers[i] === j}
                    onClick={() => patch({ answers: b.answers.map((v, k) => (i === k ? j : v)) })}
                  >
                    {s}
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
              value={b.note}
              maxLength={1800}
              onChange={(e) => patch({ note: e.target.value })}
            />
          </label>
          {complete ? (
            <Report {...{ b, a }} />
          ) : (
            <p>
              Complete every mission, pass the sale and finish the interview to unlock your case
              study.
            </p>
          )}
        </>
      )}
    </section>
  )
}
