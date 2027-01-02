import { useState } from 'react'
import { simulate } from './engine'
import { queries, querySample } from './sql'
import { plan, num, cases, type Run } from './model'
import type { Ctx } from './Control'
const commands = [
  'migration status',
  'replication lag',
  'workers inspect',
  'partitions audit',
  'integrity verify',
  'schema compatibility',
  'traffic status',
  'rollback readiness',
  'migration rehearse',
].map((x) => 'benchrift ' + x)
export function Console({ s, act }: Ctx) {
  const [cmd, set] = useState(commands[0]),
    [q, pick] = useState(0),
    [out, show] = useState(''),
    [busy, wait] = useState(false)
  return (
    <section className="lo-card">
      <h2>Diagnostic console</h2>
      <p>Local commands operate on the replay only. Choose an exact command.</p>
      <div className="lo-row">
        {commands.map((x) => (
          <button key={x} onClick={() => set(x)}>
            {x}
          </button>
        ))}
      </div>
      <form
        className="lo-row"
        onSubmit={(e) => {
          e.preventDefault()
          const i = commands.indexOf(cmd.trim())
          if (i === 4) act('audit')
          if (i === 8) act('rehearse', 10)
          show(
            [
              num(55000000 - s.missing) + ' snapshot rows · ' + s.gap + ' outstanding',
              s.gap + ' events · ' + (s.gap / s.writes).toFixed(1) + 's estimated',
              s.cfg[0] + ' workers configured',
              'Stopped partitions · ' + ([...s.failed].map((x) => x + 1).join(', ') || 'none'),
              'See Integrity for verification results.',
              s.schema === 2 && !s.legacy ? 'Compatible' : 'Backfill and retire old readers',
              s.traffic + '% destination reads · writer ' + (s.writer ? 'destination' : 'source'),
              s.canReturn ? 'Ready to fence' : 'Verify rollback conditions',
              'See Rehearsal for the ten results.',
            ][i] || 'Unsupported command',
          )
        }}
      >
        <input aria-label="Command" value={cmd} onChange={(e) => set(e.target.value)} />
        <button>Run command</button>
      </form>
      <h3>DuckDB · local evidence</h3>
      <p>
        Real SQL over a synthetic sample of 120,000 core rows plus 10,000 change events. Sample
        differences follow your repairs, independently of the 55 million modeled production rows.
      </p>
      <select
        aria-label="SQL investigation"
        value={q}
        disabled={busy}
        onChange={(e) => {
          pick(+e.target.value)
          show('')
        }}
      >
        {queries.map(([x], i) => (
          <option value={i} key={x}>
            {x}
          </option>
        ))}
      </select>
      <pre>{queries[q][1]}</pre>
      <button
        disabled={busy}
        onClick={async () => {
          wait(true)
          try {
            show(
              await querySample(
                s.fixed,
                q,
                s.position,
                s.applied,
                s.schema,
                plan(s.cfg, 2, s.shadow).cost,
              ),
            )
          } catch (e) {
            show('Local query unavailable · ' + String(e))
          } finally {
            wait(false)
          }
        }}
      >
        {busy ? 'Running…' : 'Run SQL'}
      </button>
      <pre role="status">{out}</pre>
    </section>
  )
}
function download(ext: string, body: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([body], { type: ext === 'svg' ? 'image/svg+xml' : 'text/plain' }),
  )
  a.download = 'inc-1057.' + ext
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
    'INC-1057 · ' + s.score + '/1000 · T+' + run.t,
    s.traffic + '% destination reads · writer ' + (s.writer ? 'destination' : 'source'),
    'Acknowledged position ' + s.position + ' · applied ' + s.applied,
    'Outstanding ' + s.gap + ' · buffered ' + s.buffer,
    'RTO ' + (s.rto < 0 ? 'pending' : s.rto + 's') + ' · acknowledged writes lost ' + s.lost,
    'Estimated CDC cost INR ' + plan(s.cfg, 2, s.shadow).cost,
    ...cases.map(([x], i) => x + ' · ' + (s.fixed[i] ? 'repaired' : 'open')),
  ]
  return (
    <section className="lo-card">
      <h2>
        {s.score === 1000 ? 'Migration complete' : 'Migration review'} · {s.score} / 1000
      </h2>
      <pre>{lines.join('\n')}</pre>
      <p>
        Unsafe switches are blocked in this model. Acknowledged writes remain on the active writer
        until replication catches up.
      </p>
      <div className="lo-row">
        <button onClick={save}>Save comparison</button>
        {branch && other && (
          <>
            <button onClick={() => restore(JSON.stringify(branch))}>Restore comparison</button>
            <small>
              Saved · {other.score} points · {other.gap} pending · {other.latency} ms P95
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
                '# The Great Migration',
                ...lines,
                '## Rehearsals',
                ...s.tests
                  .filter((_, i) => s.drill === 10 || s.drill === i)
                  .map((x) => x.name + ' · ' + (x.pass ? 'passed' : 'review')),
                '## Interview',
                'How can equal counts hide missing records? Why fence the current writer before rollback?',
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
              '<svg xmlns="http://www.w3.org/2000/svg" width="790" height="550"><rect width="100%" height="100%" fill="#151528"/>' +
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
