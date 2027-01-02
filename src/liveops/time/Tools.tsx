import { useState } from 'react'
import {
  clock,
  services,
  signed,
  events,
  recorded,
  simulate,
  controls,
  choices,
  hazards,
  type Run,
} from './model'
import type { Ctx } from './Observe'
const commands = [
  'date -u',
  'timedatectl status',
  'chronyc tracking',
  'chronyc sources',
  'ntpq -p',
  'benchrift clock audit',
  'benchrift events compare',
]
export function Console({ run, s, act, node, select }: Ctx) {
  const [cmd, set] = useState(commands[2]),
    [out, show] = useState(''),
    [busy, wait] = useState(false)
  async function sql() {
    wait(true)
    try {
      const { localDatabase } = await import('../../benchmark/engine')
      const rows = events
        .map((e, i) => '(' + [i + 1, recorded(i), recorded(i) - e.at].join(',') + ')')
        .join(',')
      show(
        await localDatabase(new AbortController().signal, async (db) => {
          const conn = await db.connect()
          try {
            const result = await conn.query(
              'SELECT id, stamp, stamp - skew AS corrected FROM (VALUES ' +
                rows +
                ') AS samples(id,stamp,skew) ORDER BY corrected',
            )
            return (
              'ID | recorded | corrected (seconds from opening)\n' +
              Array.from(result, (r) => r.toArray().map(String).join(' | ')).join('\n')
            )
          } finally {
            await conn.close()
          }
        }),
      )
      act('compare')
    } catch {
      show('Local SQL unavailable. Close other benchmarks and retry.')
    } finally {
      wait(false)
    }
  }
  const n = s.nodes[node],
    peers = 'Primary unreachable · secondary +92s · independent A/B/C agree'
  return (
    <section className="lo-card">
      <h2>Diagnostic console</h2>
      <p>
        Seven simulated commands. Nothing runs on your machine. Select a service and inspect its
        clock.
      </p>
      <select aria-label="Console server" value={node} onChange={(e) => select(+e.target.value)}>
        {services.map((x, i) => (
          <option value={i} key={x}>
            {x}
          </option>
        ))}
      </select>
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
          if (i === 2) act('measure', node)
          if (i === 6) act('compare')
          show(
            [
              clock(run.t + n.offset) + ' UTC',
              n.offset ? 'Not synchronized' : 'Synchronized',
              services[node] +
                ' · ' +
                signed(n.offset) +
                (n.offset ? ' · last sync 7h ago' : ' · synced'),
              peers,
              peers,
              s.nodes.map((x, j) => services[j] + ' ' + signed(x.offset)).join('\n'),
              events
                .map((x, j) => x.label + ' ' + clock(recorded(j)) + ' → ' + clock(x.at))
                .join('\n'),
            ][i] || 'Unknown command. Choose a preset.',
          )
        }}
      >
        <input aria-label="Command" value={cmd} onChange={(e) => set(e.target.value)} />
        <button>Run command</button>
      </form>
      <h3>Local DuckDB · historical sample</h3>
      <pre>SELECT id, stamp, stamp - skew AS corrected FROM samples ORDER BY corrected</pre>
      <button disabled={busy} onClick={sql}>
        {busy ? 'Running…' : 'Run SQL'}
      </button>
      <pre role="status">{out}</pre>
    </section>
  )
}
function download(ext: string, content: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([content], { type: ext === 'svg' ? 'image/svg+xml' : 'text/plain' }),
  )
  a.download = 'inc-1054.' + ext
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
export function Review({
  s,
  run,
  branch,
  save,
  restore,
}: Ctx & { branch: Run | null; save: () => void; restore: (raw: string) => void }) {
  const other = branch && simulate(branch),
    y = s.annual
  const lines = [
    'INC-1054 · T+' + run.t + ' · ' + s.score + '/1000',
    s.affected.length +
      ' clocks out of sync · ' +
      s.damage +
      ' unsafe steps · ' +
      s.verified.size +
      '/6 checks',
    ...s.nodes.map((x, i) => services[i] + ' · ' + signed(x.offset)),
    y
      ? hazards[s.tested] +
        ' · ' +
        y.lost +
        ' rejections · ' +
        y.jobs +
        ' duplicate jobs · ' +
        y.errors +
        ' ordering errors'
      : 'Annual test pending',
  ]
  return (
    <section className="lo-card">
      <h2>
        {s.score === 1000 ? 'Incident resolved' : 'Incident review'} · {s.score} / 1000
      </h2>
      <p>
        {s.damage
          ? 'A live clock jump put scheduled work at risk. Rewind before the jump and drain first.'
          : 'Preserve event relationships, isolate unhealthy servers and verify every journey.'}
      </p>
      <pre>{lines.join('\n')}</pre>
      <div className="lo-row">
        <button onClick={save}>Save comparison</button>
        {other && branch && (
          <>
            <button onClick={() => restore(JSON.stringify(branch))}>Restore comparison</button>
            <small>
              Saved · {other.score} points · {other.affected.length} drifting ·{' '}
              {other.annual?.lost ?? '—'} rejections
            </small>
          </>
        )}
      </div>
      <div className="lo-row">
        <button onClick={() => download('json', JSON.stringify(run))}>Replay JSON</button>
        <button
          onClick={() =>
            download(
              'md',
              '# The Day Time Broke\n\n' +
                lines.join('\n\n') +
                '\n\n## Policy\n' +
                controls.map((c, i) => '- ' + c + ' · ' + choices[i][s.policy[i]]).join('\n') +
                '\n\n## Interview\nWhy can a payment appear before its order? When is a monotonic timer useful?\n\n## Decisions\n' +
                run.actions.map((x) => '- T+' + x.t + ' ' + x.op + ' ' + x.v).join('\n'),
            )
          }
        >
          Markdown report
        </button>
        <button
          onClick={() =>
            download(
              'svg',
              '<svg xmlns="http://www.w3.org/2000/svg" width="760" height="555"><rect width="100%" height="100%" fill="#151528"/>' +
                lines
                  .map(
                    (l, i) =>
                      '<text x="22" y="' +
                      (35 + i * 34) +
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
