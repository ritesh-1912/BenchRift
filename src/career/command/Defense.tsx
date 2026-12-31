import { useMemo } from 'react'
import { chapters, milestones } from '../model'
import { last, standard, events, missions, plan } from './state'
import { bill, days, forecast, integrity, n, simulate, stamp, trace, reference } from './engine'
import type { Tools } from './Command'
const badges = [
  'Capacity Architect',
  'Billion Record Engineer',
  'FinOps Specialist',
  'Engineering Leader',
  'Resilience Master · Ten Million RPS · Hundred Million Club',
]
export function Defense({ a, patch, go }: Tools) {
  const p = a.live,
    d = last(p),
    o = a.origin
  const r = useMemo(() => simulate(o, p), [o, p])
  const baseline = useMemo(() => simulate(o, plan(reference)), [o])
  if (a.history.length < 5)
    return (
      <>
        <h3>Road to 100M</h3>
        {missions.map((x, i) => (
          <div className="nc-box" key={x}>
            {x}
            <b>{a.history[i] ? badges[i] : 'Pending · ' + (60 + i * 10) + 'M'}</b>
          </div>
        ))}
        <p>
          Complete Anaya’s booking and launch the final milestone to unlock the executive panel.
        </p>
      </>
    )
  const questions = [
    [
      'Maya',
      'Your ' + d.servers + ' base servers face 10M/s. What belongs in the launch forecast?',
      'Event peaks and warm-up time',
      'Only daily averages',
      'Only registration count',
    ],
    [
      'Meera',
      'Your switch took ' + r.rto + ' s. What must be checked after the region returns?',
      'Logo load time',
      'Replica freshness and queued work',
      'Only running server count',
    ],
    [
      'Kabir',
      'Across ' + d.shards + ' shards, how should H12 be protected?',
      'Trust stale copies',
      'Retry every write',
      'Commit with a single authoritative claim',
    ],
    [
      'Ananya',
      'Your cost differs from the reference by ' +
        n(r.cost - baseline.cost) +
        ' credits. How would you cut spend?',
      'Replay a smaller design against the same faults',
      'Remove all backups',
      'Disable incident logs',
    ],
    [
      'Arjun',
      'With ' + r.team.debt + '% debt, what prevents another Friday incident?',
      'Rush the release',
      'Contract checks and an accountable owner',
      'Share one mutable schema',
    ],
  ]
  const weights = [20, 20, 15, 10, 10]
  const points = questions.map((_, i) => (a.answers[i] === i % 3 ? weights[i] : 0))
  const performance = r.p95 < 200 && r.p99 < 500 ? 15 : 0,
    customer = trace(r).every(Boolean) && a.step === 10 ? 10 : 0
  const score = points.reduce((s, x) => s + x, performance + customer)
  const ready =
    !a.mode &&
    integrity(r) &&
    score >= 85 &&
    a.answers.length === 5 &&
    a.answers.every((x) => x >= 0) &&
    a.memo.trim().length >= 60
  const { frames, ...metrics } = r
  const battle =
    'Reference design · ' +
    n(baseline.cost) +
    ' cr / ' +
    baseline.p95 +
    ' ms. Your design · ' +
    n(r.cost) +
    ' cr / ' +
    r.p95 +
    ' ms.'
  const sections = [
    [
      'Executive summary',
      (a.name.trim() || 'Learner') +
        ' · ' +
        (a.promoted ? 'Chief Architect' : 'Distinguished Engineer') +
        ' · ' +
        score +
        '/100 · ' +
        days(d, 4) +
        ' days. Educational simulation. Only DuckDB query timings were measured locally.',
    ],
    [
      'Architecture evolution',
      chapters
        .map(
          (x, i) =>
            milestones[i] +
            ' · ' +
            x +
            ' · ' +
            (i === 7 ? 'Current' : o.sources[i] ? 'Saved' : 'Reference') +
            (i === 7 ? '' : ' · ' + o.desk[i]),
        )
        .join('\n'),
    ],
    [
      'Capacity planning',
      n(forecast(a.forecast).peak) +
        ' normal peak requests/s · ' +
        a.estimate +
        ' planned base minimum · ' +
        d.servers +
        ' provisioned + ' +
        d.burst +
        ' burst.',
    ],
    [
      'Database benchmark',
      a.proof
        ? 'DuckDB ' +
          a.proof.engine +
          ' · 200,000 generated rows · ' +
          a.proof.rows +
          ' matching rows. Full / projection / hot table (ms) · ' +
          a.proof.ms.join(' / ')
        : 'No sample',
    ],
    [
      'Reliability',
      n(r.total) +
        ' eligible requests · ' +
        n(r.failed) +
        ' failures · ' +
        n(r.blocked) +
        ' partner requests blocked · ' +
        r.success.toFixed(4) +
        '% success · P95 ' +
        r.p95 +
        ' ms · P99 ' +
        r.p99 +
        ' ms · ' +
        r.rto +
        ' s recovery.',
    ],
    [
      'Incident timeline',
      events
        .map((x, j) => stamp(j * 12) + ' ' + x + ' · ' + n(frames[j * 12].waiting) + ' waiting')
        .join('\n'),
    ],
    [
      'Global design',
      'Six regions · ' +
        o.partners.join(', ') +
        ' · ' +
        d.shards +
        ' partitions · ' +
        d.replicas +
        ' copies · ' +
        d.cache +
        '% cache hits.',
    ],
    [
      'Monthly projection',
      Object.entries(bill(o, d).items)
        .map(([k, v]) => k + ' ' + n(v))
        .join(' · ') +
        ' · Total ' +
        n(r.cost) +
        ' fictional credits.',
    ],
    ['Architecture comparison', battle + (a.won ? ' Balanced battle won.' : '')],
    [
      'Engineering trade-offs',
      r.team.lead +
        ' hours lead time · ' +
        r.team.risk +
        '% modeled change risk · ' +
        r.team.debt +
        '% debt.',
    ],
    [
      'Executive assessment',
      questions.map(([x], i) => x + ' ' + points[i] + '/' + weights[i]).join(' · ') +
        ' · Performance ' +
        performance +
        '/15 · Customer ' +
        customer +
        '/10.',
    ],
    ['Lessons learned', a.memo],
  ]
  function download(ext: string) {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="930" height="390"><rect width="100%" height="100%" fill="#10162d"/><g font-family="sans-serif" fill="white" font-size="18"><text x="35" y="46">NEXA / CENTURION 2027 · Simulated architecture</text><path d="M465 124V166H160V195M465 166V195M465 166H770V195M160 251V278H770V251M465 251V303" stroke="#a98cff" stroke-width="3" fill="none"/>' +
      [
        'Six regions · 10M requests/s',
        d.servers + ' + ' + d.burst + ' servers',
        d.cache + '% cache hit rate',
        d.workers + ' workers',
        d.shards + ' shards · ' + d.replicas + ' copies',
      ]
        .map(
          (x, i) =>
            '<rect x="' +
            [315, 15, 320, 625, 315][i] +
            '" y="' +
            [72, 195, 195, 195, 303][i] +
            '" width="290" height="56" rx="12" fill="#29395f"/><text text-anchor="middle" x="' +
            [460, 160, 465, 770, 460][i] +
            '" y="' +
            [106, 229, 229, 229, 337][i] +
            '">' +
            x +
            '</text>',
        )
        .join('') +
      '</g></svg>'
    const data =
      ext === 'svg'
        ? svg
        : ext === 'json'
          ? JSON.stringify({ career: a, metrics, frames, scenario: standard, sections }, null, 2)
          : '# Nexa / CENTURION 2027\n\n' +
            sections.map(([x, v]) => '## ' + x + '\n\n' + v).join('\n\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(
      new Blob([data], {
        type:
          ext === 'json' ? 'application/json' : ext === 'svg' ? 'image/svg+xml' : 'text/markdown',
      }),
    )
    link.download = 'Nexa-Centurion.' + ext
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  return (
    <>
      <div className="nc-stack">
        <div className="nc-celebrate">
          <small>ANAYA MEHTA · H12 · CONFIRMED</small>
          <strong>100,000,000</strong>
          <b>{a.promoted ? 'Promoted · Chief Architect' : 'Welcome to the Hundred Million Club'}</b>
          <p>
            {o.sources.filter(Boolean).length + 1} saved chapters ·{' '}
            {7 - o.sources.filter(Boolean).length} reference chapters
          </p>
        </div>
        <h3>Executive panel · {score}/100</h3>
        <p>
          Reach 85 points. Performance and Anaya’s ticket contribute up to 25 points. All questions
          require a response. The written reflection is for self-review.
        </p>
        {questions.map(([name, q, ...options], i) => (
          <label key={name}>
            {name} · {q}
            <select
              disabled={a.promoted || !!a.mode}
              value={a.answers[i] ?? -1}
              onChange={(e) =>
                patch({
                  answers: questions.map((_, j) =>
                    j === i ? +e.target.value : (a.answers[j] ?? -1),
                  ),
                })
              }
            >
              <option value={-1}>Choose a decision</option>
              {options.map((v, j) => (
                <option key={v} value={j}>
                  {v}
                </option>
              ))}
            </select>
            <small>
              {points[i]} / {weights[i]} points
            </small>
          </label>
        ))}
        <label>
          Portfolio name (optional)
          <input maxLength={80} value={a.name} onChange={(e) => patch({ name: e.target.value })} />
        </label>
        <label>
          Explain one trade-off using measurements and one lesson learned (60 characters minimum)
          <textarea
            value={a.memo}
            disabled={a.promoted || !!a.mode}
            onChange={(e) => patch({ memo: e.target.value })}
          />
        </label>
        {!a.promoted ? (
          <button
            className="ga-primary"
            disabled={!ready}
            onClick={() => patch({ promoted: true })}
          >
            Submit architecture defense
          </button>
        ) : (
          <>
            <button onClick={() => go(7)}>Revisit the journey</button>
            <div className="ga-row">
              {['json', 'md', 'svg'].map((x) => (
                <button key={x} onClick={() => download(x)}>
                  Export {x.toUpperCase()}
                </button>
              ))}
              <button onClick={() => window.print()}>Print / PDF</button>
            </div>
            <p>
              JSON includes local decisions, the report and your saved reflections. Review personal
              details before sharing.
            </p>
            {badges.map((x) => (
              <small key={x}>✓ {x}</small>
            ))}
            {a.won && <b>Architecture Champion</b>}
          </>
        )}
      </div>
      <article className="nc-report">
        <h1>Nexa / CENTURION 2027</h1>
        {sections.map(([x, v], i) => (
          <section key={x}>
            <h3>
              {i + 1}. {x}
            </h3>
            <p>{v}</p>
          </section>
        ))}
      </article>
    </>
  )
}
