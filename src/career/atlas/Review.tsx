import { bill, last, n, schedule, simulate, stamp, timeline, writers } from './engine'
import { faults, missions, regions, targets, type Atlas } from './state'
const questions = [
  ['Why place APIs close to customers?', 'Shorter round trips', 'More retries', 'Longer queues'],
  [
    'What can a shared edge safely reuse?',
    'Payment details',
    'Public concert artwork',
    'Final seat approval',
  ],
  ['Which operation needs one owner?', 'Viewing posters', 'Reading a review', 'Confirming H12'],
  [
    'What can a disconnected minority do?',
    'Wait for the owner',
    'Sell the same seat',
    'Ignore fencing',
  ],
  ['Where do restricted backups belong?', 'Any cheap site', 'An approved region', 'An edge cache'],
  [
    'Which change reduces transfer costs?',
    'Duplicate downloads',
    'More retries',
    'Reuse fresh regional copies',
  ],
  [
    'How would you prepare for 100M?',
    'Replay peak demand and compare headroom',
    'Disable monitoring',
    'Assume uniform growth',
  ],
]
const awards = [
  'World Builder · Speed of Light',
  'Edge Expert',
  'Data Guardian',
  'One Ticket, One Owner',
  'Currency Architect · Continental Survivor · Global Optimizer · Fifty Million Club',
]
export function Review({ a, patch }: { a: Atlas; patch: (q: Partial<Atlas>) => void }) {
  const rows = a.history.map((c, i) => {
    const { frames, ...r } = simulate(a.origin, c, schedule(i))
    return { title: missions[i], ...r }
  })
  const d = last(a.live),
    end = rows[4]
  const report = [
    '# Nexa Atlas / ONEWORLD 2027',
    a.promoted ? 'Distinguished Engineer' : 'Principal Engineer',
    timeline(a) + ' planned days · simulated network and costs',
    ...rows.map(
      (r, i) =>
        r.title +
        ' · ' +
        targets[i + 1] +
        'M · ' +
        r.p95 +
        ' ms · ' +
        n(r.cost) +
        ' cr · ' +
        r.success.toFixed(3) +
        '% success',
    ),
    '## Architecture · ' + writers[d.writer],
    ...regions.map(
      (x, j) => x + ' · ' + d.fleet[j] + ' pools · ' + (end?.maxes[j] ?? 0) + ' ms peak',
    ),
    '## Monthly credits',
    ...Object.entries(bill(a.origin, d)).map(([k, v]) => k + ' · ' + n(v)),
    '## Incident timeline',
    ...schedule(4).map((x) => stamp(x.at) + ' · ' + faults[x.id] + ' · ' + regions[x.region]),
    '## Engineering defense',
    a.memo,
  ].join('\n')
  function download(ext: string) {
    const svg = document.querySelector('.at-world')?.outerHTML
    const content =
      ext === 'json'
        ? JSON.stringify({ a, rows, events: schedule(4) }, null, 2)
        : ext === 'md'
          ? report
          : '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="530"><rect width="100%" height="100%" fill="#091831"/><style>text{font:16px sans-serif;fill:white} .at-flow{fill:none;stroke-width:2}</style>' +
            svg?.replace('<svg ', '<svg width="900" height="390" ') +
            '<text x="35" y="430">Nexa Atlas / ONEWORLD 2027 · ' +
            writers[d.writer] +
            '</text><text x="35" y="470">' +
            n(end.cost) +
            ' credits · ' +
            end.p95 +
            ' ms · ' +
            end.success.toFixed(3) +
            '% success</text></svg>'
    const link = document.createElement('a')
    link.download = 'nexa-atlas.' + ext
    link.href = URL.createObjectURL(
      new Blob([content], {
        type:
          ext === 'svg' ? 'image/svg+xml' : ext === 'json' ? 'application/json' : 'text/markdown',
      }),
    )
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  return (
    <>
      <div className="at-stack">
        <h3>Release archive</h3>
        {rows.map((x, i) => (
          <div className="at-box" key={i}>
            <b>
              {targets[i + 1]}M · {x.title}
            </b>
            <small>
              {x.p95} ms · {x.success.toFixed(3)}% · {n(x.cost)} credits
            </small>
            {awards[i]}
          </div>
        ))}
        {!end ? (
          <p>Complete five releases to defend your architecture.</p>
        ) : (
          <>
            <div hidden>
              <AtlasMap
                f={simulate(a.origin, a.live, schedule(4)).frames[120]}
                id={0}
                select={() => {}}
                open={() => {}}
              />
            </div>
            <h3>{a.promoted ? 'Promoted · Distinguished Engineer' : 'Executive review'}</h3>
            <label>
              Defend one trade-off using your measurements. What changes at 100 million?
              <textarea
                disabled={a.promoted || !!a.mode}
                value={a.memo}
                onChange={(e) => patch({ memo: e.target.value })}
              />
            </label>
            <small>
              Write 40 or more characters for self-review. The seven answers are graded locally.
            </small>
            {questions.map(([q, ...opts], i) => (
              <label key={q}>
                {q}
                <select
                  disabled={a.promoted || !!a.mode}
                  value={a.answers[i] ?? -1}
                  onChange={(e) =>
                    patch({
                      answers: questions.map((_, j) =>
                        i === j ? +e.target.value : (a.answers[j] ?? -1),
                      ),
                    })
                  }
                >
                  <option value={-1}>Choose an answer</option>
                  {opts.map((x, j) => (
                    <option key={x} value={j}>
                      {x}
                    </option>
                  ))}
                </select>
                {a.answers[i] >= 0 && (
                  <small>{a.answers[i] === i % 3 ? 'Passed' : 'Revisit this decision'}</small>
                )}
              </label>
            ))}
            {!a.promoted && (
              <button
                className="ga-primary"
                disabled={
                  !!a.mode ||
                  a.memo.trim().length < 40 ||
                  !questions.every((_, i) => a.answers[i] === i % 3)
                }
                onClick={() => patch({ promoted: true })}
              >
                Submit Distinguished review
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
      <pre className="at-print">{report}</pre>
    </>
  )
}
import { AtlasMap } from './Map'
