import { useState } from 'react'
import type { Platform } from './state'
import { simulate, missions, n } from './engine'
const questions = [
  ['Why use a gateway?', 'Apply shared entry rules', 'Store passwords', 'Replace the database'],
  [
    'How do we isolate tenant records?',
    'Hide the app logo',
    'Scope reads to the verified tenant',
    'Increase the quota',
  ],
  [
    'How should a retry be handled?',
    'Create a new charge',
    'Disable receipts',
    'Reuse the event ID',
  ],
  [
    'What protects existing clients?',
    'Translate old fields during rollout',
    'Delete v1 immediately',
    'Rename all fields',
  ],
  [
    'What should we check at twice the traffic?',
    'Logo size',
    'Quota coverage and available capacity',
    'Number of integrations alone',
  ],
]
const correct = [0, 1, 2, 0, 1]
export function Review({
  p,
  patch,
  badges,
}: {
  p: Platform
  patch: (q: Partial<Platform>) => void
  badges: string[]
}) {
  const [which, choose] = useState(0)
  const rows = p.history.map((a, i) => {
    const r = simulate(p.base, a, i)
    return [
      missions[i],
      i + 6 + 'M customers',
      n(r.peak * 1000) + '/s peak',
      r.success.toFixed(3) + '% eligible',
      n(r.rejected) + ' blocked',
      n(r.cost) + ' cr cost',
      n(r.profit) + ' cr net',
      badges[i],
    ].join(' · ')
  })
  const evidence = p.history.map((a, i) => {
    const { frames, ...metrics } = simulate(p.base, a, i)
    return { mission: missions[i], design: a, metrics }
  })
  const report = [
    '# Nexa Connect · ' + (p.promoted ? 'Principal' : 'Staff') + ' Engineer',
    'Simulated platform · ' + p.history.length + '/5 launches',
    ...rows,
    '## Architecture',
    'Partners → scoped gateway → fair scheduler → tenant storage → queued receipts',
    ...p.live.partners.map(
      (x) => x.name + ' · ' + x.industry + ' · ' + (x.v2 ? 'v2' : 'legacy client'),
    ),
    'DuckDB sample (ms) · ' + p.live.proof.join(' / '),
    '## Defense',
    p.memo,
  ].join('\n\n')
  function download(ext: string) {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="820" height="370"><rect width="100%" height="100%" fill="#13192b"/><g fill="white" font-family="sans-serif" font-size="16"><text x="30" y="40">Nexa Connect / monthly infrastructure credits</text>' +
      evidence
        .map(
          ({ mission, metrics }, i) =>
            '<text x="30" y="' +
            (90 + i * 55) +
            '">' +
            mission +
            '</text><rect x="300" y="' +
            (73 + i * 55) +
            '" width="' +
            metrics.cost / 500 +
            '" height="21" rx="6" fill="#8fe5da"/><text x="720" y="' +
            (90 + i * 55) +
            '">' +
            n(metrics.cost) +
            '</text>',
        )
        .join('') +
      '</g></svg>'
    const link = document.createElement('a')
    link.href = URL.createObjectURL(
      new Blob(
        [ext === 'json' ? JSON.stringify({ p, evidence }, null, 2) : ext === 'md' ? report : svg],
        {
          type:
            ext === 'svg' ? 'image/svg+xml' : ext === 'json' ? 'application/json' : 'text/markdown',
        },
      ),
    )
    link.download = 'nexa-connect.' + ext
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  return (
    <>
      <div className="ps-stack">
        <h3>Launch archive</h3>
        {rows.map((x, i) => (
          <button key={i} aria-pressed={which === i} onClick={() => choose(i)}>
            Day {(i + 1) * 18} · {x}
          </button>
        ))}
        {evidence[which] && (
          <p>
            {n(evidence[which].metrics.eligible)} eligible requests · {evidence[which].metrics.p95}{' '}
            ms peak P95 · {evidence[which].metrics.satisfaction}% satisfaction
          </p>
        )}
        {rows.length < 5 ? (
          <p>Finish five releases for your Principal Engineer review.</p>
        ) : (
          <>
            <h3>{p.promoted ? 'Promoted · Principal Engineer' : 'Leadership panel'}</h3>
            <label>
              Defend your design. Explain one trade-off and your plan for twice the traffic.
              <textarea
                disabled={p.promoted}
                value={p.memo}
                onChange={(e) => patch({ memo: e.target.value })}
              />
            </label>
            <small>At least 40 characters for self-review. Only the five choices are graded.</small>
            {questions.map(([q, ...choices], i) => (
              <label key={q}>
                {q}
                <select
                  disabled={p.promoted}
                  value={p.answers[i] ?? -1}
                  onChange={(e) =>
                    patch({
                      answers: questions.map((_, j) =>
                        i === j ? +e.target.value : (p.answers[j] ?? -1),
                      ),
                    })
                  }
                >
                  <option value={-1}>Choose an answer</option>
                  {choices.map((x, k) => (
                    <option key={x} value={k}>
                      {x}
                    </option>
                  ))}
                </select>
                {p.answers[i] >= 0 && (
                  <small>{correct[i] === p.answers[i] ? 'Passed' : 'Review this decision'}</small>
                )}
              </label>
            ))}
            {!p.promoted && (
              <button
                className="ga-primary"
                disabled={
                  p.mode !== 0 ||
                  p.memo.trim().length < 40 ||
                  !correct.every((x, i) => p.answers[i] === x)
                }
                onClick={() => patch({ promoted: true })}
              >
                Submit Principal review
              </button>
            )}
            <div className="ga-row">
              {['json', 'md', 'svg'].map((x) => (
                <button key={x} onClick={() => download(x)}>
                  Export {x.toUpperCase()}
                </button>
              ))}
              <button onClick={() => window.print()}>Print / PDF</button>
            </div>
          </>
        )}
      </div>
      <pre className="ps-print">{report}</pre>
    </>
  )
}
