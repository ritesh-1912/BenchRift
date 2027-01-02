import type { Ctx } from './Lab'
import { simulate } from './engine'
import { type Run } from './model'
function download(ext: string, body: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([body], { type: ext === 'svg' ? 'image/svg+xml' : 'text/plain' }),
  )
  a.download = 'inc-1059.' + ext
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
export function Review({
  s,
  run,
  branch,
  restore,
  save,
}: Ctx & { branch: Run | null; restore: (raw: string) => void; save: () => void }) {
  const other = branch && simulate(branch)
  const lines = [
    'INC-1059 · ' + s.score + '/1000 · T+' + run.t,
    s.rank,
    'Desired v' + (s.rollback ? 42 : 43) + ' · ' + s.drift + ' servers differ from v42',
    'Exposed ' + s.exposed + ' · affected ' + s.failed + ' · estimated risk INR ' + s.failed * 5,
    'Customer ' + s.customer + ' · verified ' + s.verified + ' · global release ' + s.final,
    ...s.rows.map((x) => x.name + ' · ' + x.ack + '/' + x.size + ' applied · ' + x.issue),
  ]
  return (
    <section className="lo-card">
      <h2>
        {s.score === 1000 ? 'Release complete' : 'Incident review'} · {s.score} / 1000
      </h2>
      <pre>{lines.join('\n')}</pre>
      <p>Compare customer impact with server acknowledgements. Save the run before rewinding.</p>
      <div className="lo-row">
        <button onClick={save}>Save comparison</button>
        {branch && other && (
          <>
            <button onClick={() => restore(JSON.stringify(branch))}>Restore comparison</button>
            <small>
              Saved · {other.score} points · {other.failed} affected · {other.drift} servers differ
            </small>
          </>
        )}
      </div>
      <div className="lo-row">
        <button onClick={() => download('json', JSON.stringify(run))}>Replay JSON</button>
        <button
          onClick={() =>
            download(
              'csv',
              [
                'second,operation,parameter',
                ...run.actions.map((x) => [x.t, x.op, x.v].join(',')),
              ].join('\n'),
            )
          }
        >
          Timeline CSV
        </button>
        <button
          onClick={() =>
            download(
              'md',
              [
                '# The Configuration Catastrophe',
                ...lines,
                '## Rehearsals',
                ...s.plan
                  .filter((_, i) => s.drill === 10 || s.drill === i)
                  .map((x) => x.name + ' · ' + (x.pass ? 'passed' : 'review')),
                '## Interview',
                'Why can a rollback succeed while customers still see errors?',
              ].join('\n\n'),
            )
          }
        >
          Markdown report
        </button>
        <button
          onClick={() =>
            download(
              'svg',
              '<svg xmlns="http://www.w3.org/2000/svg" width="790" height="700"><rect width="100%" height="100%" fill="#151528"/>' +
                lines
                  .map(
                    (l, i) =>
                      '<text x="24" y="' +
                      (36 + i * 35) +
                      '" fill="white" font-family="monospace">' +
                      l +
                      '</text>',
                  )
                  .join('') +
                '</svg>',
            )
          }
        >
          SVG snapshot
        </button>
      </div>
      <label>
        Load replay{' '}
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            if (f) restore(f.size <= 60000 ? await f.text() : '')
          }}
        />
      </label>
    </section>
  )
}
