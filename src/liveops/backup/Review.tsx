import type { Ctx } from './Lab'
import { simulate } from './engine'
import { methods, clock, type Run } from './model'
function download(ext: string, body: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([body], { type: ext === 'svg' ? 'image/svg+xml' : 'text/plain' }),
  )
  a.download = 'inc-1058.' + ext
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
    'INC-1058 · ' + s.score + '/1000 · T+' + run.t,
    s.rank,
    'Recovery point ' + clock(s.point) + ' UTC · B' + (29 - s.id),
    'Restore cost INR ' + s.spent + ' · queued ' + s.queue + ' · refused ' + s.rejected,
    'Recovery ' + (s.closed < 0 ? 'pending' : s.closed + ' s') + ' · target ' + s.target + ' s',
    'Verified ' +
      s.verified +
      ' · traffic ' +
      s.traffic +
      '% · annual passes ' +
      (s.report?.passes ?? 'pending'),
    'Released ' + s.released + ' · exposure ' + s.plan.rpo + ' s · plan INR ' + s.plan.cost + '/mo',
    ...methods.map((x, i) => x + ' · ' + (s.restored ? s.errors[i] : 'pending')),
  ]
  return (
    <section className="lo-card">
      <h2>
        {s.score === 1000 ? 'Recovery complete' : 'Recovery review'} · {s.score} / 1000
      </h2>
      <pre>{lines.join('\n')}</pre>
      <p>
        Recovery requires zero outstanding financial differences. The top rank requires verified
        service. Compare another run by saving this one and rewinding.
      </p>
      <div className="lo-row">
        <button onClick={save}>Save comparison</button>
        {branch && other && (
          <>
            <button onClick={() => restore(JSON.stringify(branch))}>Restore comparison</button>
            <small>
              Saved · {other.score} points · {other.queue} pending · {other.spent} INR
              <br />
              Recovery time · {other.closed < 0 ? 'pending' : other.closed + ' s'} saved /{' '}
              {s.closed < 0 ? 'pending' : s.closed + ' s'} current
              <br />
              Monthly cost · ₹{other.plan.cost} saved / ₹{s.plan.cost} current
              <br />
              Annual passes · {other.report?.passes ?? 'pending'} saved /{' '}
              {s.report?.passes ?? 'pending'} current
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
                '# The Backup That Never Worked',
                ...lines,
                '## Rehearsals',
                ...s.plan.tests
                  .filter((_, i) => s.drill === 10 || s.drill === i)
                  .map((x) => x.name + ' · ' + (x.pass ? 'passed' : 'review')),
                '## Interview',
                'Why can a successful restore still lose orders? Which records would you reconcile?',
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
              '<svg xmlns="http://www.w3.org/2000/svg" width="790" height="600"><rect width="100%" height="100%" fill="#151528"/>' +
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
