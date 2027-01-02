import { useState } from 'react'
import { decodeRoute, local, evidence, names, controls, strategies, type Run } from './model'
import { simulate } from './engine'
import type { Ctx } from './Tower'
const commands = [
  'dependencies',
  'provider status paynova',
  'trace PAY-84921',
  'retries inspect',
  'pools',
  'breakers',
  'payments reconcile',
  'routing preview',
].map((x) => 'benchrift ' + x)
const query =
  'SELECT id, recorded, provider FROM orders JOIN payments USING(id) WHERE recorded <> provider ORDER BY id'
export function Console({ s, act }: Ctx) {
  const [cmd, set] = useState(commands[0]),
    [out, show] = useState(''),
    [busy, wait] = useState(false)
  async function audit() {
    wait(true)
    try {
      const { localDatabase } = await import('../../benchmark/engine')
      show(
        await localDatabase(new AbortController().signal, async (db) => {
          const conn = await db.connect()
          try {
            for (const [table, col, rows] of [
              ['orders', 'recorded', local],
              ['payments', 'provider', evidence],
            ] as const) {
              await conn.query(
                'CREATE TEMP TABLE ' +
                  table +
                  " AS SELECT i AS id, 'Confirmed' AS " +
                  col +
                  ' FROM range(72086,84921) r(i) UNION ALL SELECT * FROM (VALUES ' +
                  rows.map((x, i) => '(' + (84921 + i) + ",'" + x + "')").join(',') +
                  ')',
              )
            }
            const result = await conn.query(query)
            return (
              'Opening ledger · ' +
              result.numRows +
              ' exceptions / 12,840\n' +
              Array.from(result, (r) => r.toArray().map(String).join(' | ')).join('\n')
            )
          } finally {
            await conn.close()
          }
        }),
      )
    } catch {
      show('Local SQL unavailable. Close other benchmarks and retry.')
    } finally {
      wait(false)
    }
  }
  return (
    <section className="lo-card">
      <h2>Diagnostic console</h2>
      <p>Simulated commands only. Reconciliation applies the same evidence checks as Payments.</p>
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
          if (i === 1) act('inspect', 0)
          if (i === 2) act('query', 0)
          if (i === 6) act('batch')
          show(
            [
              names.map((x, j) => x + ' · ' + s.env.latency[j] + ' ms').join('\n'),
              'PayNova · ' + s.env.error * 100 + '% errors · ' + s.env.latency[0] + ' ms',
              evidence[0],
              s.m.retries + ' retries/s',
              s.m.pool + '% occupied',
              ['Closed', 'Open', 'Half-open'][s.phase],
              s.done.every(Boolean) && !s.damage ? 'Batch reconciled' : 'Check ledger exceptions',
              s.m.load.join(' / ') + ' requests/s',
            ][i] || 'Choose a supported command.',
          )
        }}
      >
        <input aria-label="Command" value={cmd} onChange={(e) => set(e.target.value)} />
        <button>Run command</button>
      </form>
      <h3>DuckDB · historical ledger</h3>
      <pre>{query}</pre>
      <button disabled={busy} onClick={audit}>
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
  a.download = 'inc-1055.' + ext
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
  const other = branch && simulate(branch)
  const lines = [
    'INC-1055 · T+' + run.t + ' · ' + s.score + '/1000',
    s.m.rate.toFixed(1) + '% checkout · ' + s.m.fee.toFixed(2) + '% fees · ' + s.m.p95 + ' ms P95',
    strategies[decodeRoute(s.route).strategy] +
      ' · ' +
      s.pending +
      ' pending · ' +
      s.damage +
      ' unsafe retries',
    ...s.tests.map(
      (x) =>
        x.name +
        ' · ' +
        x.ok +
        '/s approved · ' +
        x.held +
        '/s held · ' +
        (x.pass ? 'Pass' : 'Review'),
    ),
  ]
  return (
    <section className="lo-card">
      <h2>
        {s.score === 1000 ? 'Incident resolved' : 'Incident review'} · {s.score} / 1000
      </h2>
      <p>
        {s.damage
          ? 'Unsafe retry detected. Rewind before submitting to a second provider.'
          : 'Check provider evidence, capacity and fallback safety before closing the incident.'}
      </p>
      <pre>{lines.join('\n')}</pre>
      <div className="lo-row">
        <button onClick={save}>Save comparison</button>
        {other && branch && (
          <>
            <button onClick={() => restore(JSON.stringify(branch))}>Restore comparison</button>
            <small>
              Saved · {other.score} points · {other.m.rate.toFixed(1)}% success · {other.pending}{' '}
              pending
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
              '# The Third-Party Meltdown\n\n' +
                lines.join('\n\n') +
                '\n\n## Policy\n' +
                controls.map((c, i) => '- ' + c + ' · ' + s.p[i]).join('\n') +
                '\n\n## Interview\nWhy can a timeout hide a successful charge? Which attempts can safely change providers?\n\n## Decisions\n' +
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
