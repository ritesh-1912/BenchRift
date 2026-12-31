import { type Mission, titles, goals, faults } from './state'
import { simulate, schedule, n, stamp } from './engine'
export function download(name: string, content: string) {
  const a = document.createElement('a')
  a.download = 'NX-2048.' + name
  a.href = URL.createObjectURL(
    new Blob([content], {
      type: name === 'json' ? 'application/json' : name === 'svg' ? 'image/svg+xml' : 'text/plain',
    }),
  )
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
const prompts = [
  'Executive summary and customer impact',
  'Trigger and contributing factors',
  'Mitigation and evidence of recovery',
  'What went well and what failed',
  'Preventive action, owner and deadline',
]
const questions = [
  ['Which metric revealed the hidden delay?', 'Payment P99', 'Average CPU', 'Fleet size'],
  [
    'What prevents retry waves lining up?',
    'Longer queues',
    'Backoff with jitter',
    'Immediate retries',
  ],
  [
    'How can a payment retry stay safe?',
    'Create another payment',
    'Remove the reservation',
    'Reuse its business key',
  ],
  [
    'What prevents two writable primaries?',
    'Fence the old writer',
    'Increase cache TTL',
    'Shorten retries',
  ],
  [
    'What should an exhausted budget change?',
    'Ignore rejected requests',
    'Pause risky releases',
    'Remove monitoring',
  ],
  [
    'What belongs in a blameless review?',
    'Who should be punished',
    'Only the final graph',
    'Evidence, action owner and deadline',
  ],
]
const correct = [0, 1, 2, 0, 1, 2]
const badges = [
  'Signal Hunter · Root Cause Detective',
  'Circuit Guardian',
  'Concurrency Expert · Payment Protector',
  'Disaster Recovery Specialist',
  'Chaos Engineer · Incident Commander · Reliability Champion · Five Million Club',
]
export function Review({ m, patch }: { m: Mission; patch: (x: Partial<Mission>) => void }) {
  const final = m.records[4],
    ready = m.stage === 5
  const rows = m.records.map((c, i) => {
    const r = simulate(m.origin, schedule(i), c.edits, c.seat)
    return [
      titles[i],
      n(goals[i]) + ' customers',
      r.availability.toFixed(3) + '% success',
      n(r.failed) + ' errors',
      r.rto + ' s recovery',
      n(r.cost) + ' credits',
      badges[i],
    ].join(' · ')
  })
  if (!ready)
    return (
      <>
        <h2>Incident archive</h2>
        {rows.map((x) => (
          <div className="mc-card" key={x}>
            {x}
          </div>
        ))}
        <p>Resolve all five incidents to write your postmortem and interview for Staff Engineer.</p>
      </>
    )
  const result = simulate(m.origin, schedule(4), final.edits, final.seat)
  const timeline = schedule(4).map((x) => stamp(x.at) + ' · ' + faults[x.id])
  const d = final.edits.at(-1)!.d
  const team = final.team.map((x) => ['Meera', 'Kabir', 'Ananya', 'Arjun'][x])
  const report = [
    '# NX-2048 · Simulated SEV-1 · Nexa',
    'Incident Commander · ' + (m.promoted ? 'Staff Engineer' : 'Tech Lead'),
    'Traffic / payments / recovery · ' + team.join(' / '),
    'Status update · ' + final.update,
    ...prompts.map((x, i) => '## ' + x + '\n' + (m.report[i] || '')),
    '## Outcomes',
    ...rows,
    '## Timeline',
    ...timeline,
    '## Evidence',
    ...m.records.flatMap((c) => c.evidence),
    '## SQL · ' + m.records[0].sql?.ms + ' ms',
    m.records[0].sql?.query,
    '## Interview summary',
    'Handled ' +
      n(result.total) +
      ' requests with ' +
      d.retries +
      ' retries allowed, ' +
      result.duplicates +
      ' duplicates and ' +
      result.rto +
      ' s regional recovery.',
  ].join('\n\n')
  const diagram =
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="320"><rect width="800" height="320" fill="#111528"/><g fill="white" font-family="sans-serif"><text x="45" y="48" font-size="24">NX-2048 · Simulated architecture</text><path d="M110 140 H700" stroke="#7fe2cf" stroke-width="4"/>' +
    ['Gateway', 'Bookings', 'Payments', 'Storage']
      .map(
        (k, i) =>
          '<g transform="translate(' +
          (40 + i * 190) +
          ' 110)"><rect width="145" height="60" rx="12" fill="#514492"/><text x="24" y="35">' +
          k +
          '</text></g>',
      )
      .join('') +
    '<text x="45" y="242">' +
    d.reserve +
    '% login reserve · ' +
    d.retries +
    ' retries · Mumbai to Hyderabad · ' +
    d.capacity +
    'k/s standby</text></g></svg>'
  return (
    <>
      <h2>{m.promoted ? 'Promoted · Staff Engineer' : 'Blameless postmortem'}</h2>
      <p>NX-2048 · SEV-1 · 5,000,000 registrations · {result.availability.toFixed(3)}% success</p>
      <details>
        <summary>Case history and achievements</summary>
        {rows.map((x) => (
          <p key={x}>{x}</p>
        ))}
        {final.evidence.map((x) => (
          <small key={x}>{x}</small>
        ))}
      </details>
      {prompts.map((x, i) => (
        <label key={x}>
          {x}
          <textarea
            disabled={m.promoted}
            value={m.report[i] ?? ''}
            onChange={(e) =>
              patch({
                report: prompts.map((_, j) => (i === j ? e.target.value : (m.report[j] ?? ''))),
              })
            }
          />
        </label>
      ))}
      <small>
        Use at least 20 characters per field. Writing is for self-review. The six answers below are
        scored locally.
      </small>
      <h3>Staff Engineer interview</h3>
      {questions.map(([q, ...options], i) => (
        <label key={q}>
          {q}
          <select
            disabled={m.promoted}
            value={m.answers[i] ?? -1}
            onChange={(e) =>
              patch({
                answers: questions.map((_, j) =>
                  i === j ? +e.target.value : (m.answers[j] ?? -1),
                ),
              })
            }
          >
            <option value="-1">Choose an answer</option>
            {options.map((x, j) => (
              <option key={x} value={j}>
                {x}
              </option>
            ))}
          </select>
          {m.answers[i] >= 0 && (
            <small>
              {
                [
                  'Observability',
                  'Reliability',
                  'Transactions',
                  'Regional design',
                  'Leadership',
                  'Communication',
                ][i]
              }{' '}
              · {m.answers[i] === correct[i] ? 'Passed' : 'Revisit this topic'}
            </small>
          )}
        </label>
      ))}
      {!m.promoted && (
        <button
          className="ga-primary"
          disabled={
            !correct.every((x, i) => x === m.answers[i]) ||
            !prompts.every((_, i) => m.report[i]?.trim().length >= 20)
          }
          onClick={() => patch({ promoted: true })}
        >
          Submit Staff review
        </button>
      )}
      <div className="ga-row">
        <button onClick={() => window.print()}>Print / PDF</button>
        <button onClick={() => download('md', report)}>Markdown</button>
        <button
          onClick={() =>
            download('json', JSON.stringify({ simulation: true, m, timeline, rows }, null, 2))
          }
        >
          Export incident JSON
        </button>
        <button onClick={() => download('svg', diagram)}>SVG</button>
        <button onClick={() => download('txt', timeline.join('\n'))}>Timeline file</button>
      </div>
      <pre className="mc-print">{report}</pre>
    </>
  )
}
