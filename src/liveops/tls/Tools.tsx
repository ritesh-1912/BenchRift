import { useState } from 'react'
import { edges, regions, host, status, faults, limits, type Run } from './model'
import type { Context } from './Journey'
export function Renewal({ s, t, act }: Context) {
  return (
    <section className="lo-card">
      <h2>Renewal workshop</h2>
      <p>
        ACME lets a certificate authority check domain control automatically. The last renewal wrote
        a proof to the old DNS provider after migration. The public zone never received it.
      </p>
      <div className="lo-row">
        <button onClick={() => act('diagnose')}>Confirm failed renewal</button>
      </div>
      <div className="lo-row">
        {['DNS-01 · TXT record', 'HTTP-01 · public file'].map((x, i) => (
          <button key={x} aria-pressed={s.method === i} onClick={() => act('method', i)}>
            {x}
          </button>
        ))}
      </div>
      {!s.method && (
        <label>
          Worker target{' '}
          <select value={s.zone} onChange={(e) => act('zone', +e.target.value)}>
            <option value={0}>Retired zone</option>
            <option value={1}>Current zone</option>
          </select>
        </label>
      )}
      <p>
        {s.method
          ? 'Publish a temporary token on a simulated port 80 challenge handler independent of checkout.'
          : 'Publish the token at _acme-challenge.checkout.nexa.example.'}
      </p>
      <div className="lo-row">
        <button onClick={() => act('publish')}>Publish proof</button>
        <b>
          {s.ready < 0
            ? 'No public proof'
            : s.ready > t
              ? 'Wait ' + (s.ready - t) + 's'
              : 'Proof visible'}
        </b>
        <button className="lo-primary" onClick={() => act('issue')}>
          Issue certificate
        </button>
      </div>
      <p>
        {s.issued
          ? 'Stored. Open Vault to update the edges.'
          : 'Issuing a certificate puts it in storage. It takes a separate deployment to reach customers.'}
      </p>
    </section>
  )
}
const names = [
  'Renew early (days, 0 = CA default 30)',
  'Check interval (days)',
  'Retries',
  'Exponential backoff',
  'Jitter',
  'Rollout batch',
  'Verify every edge',
  'External monitoring',
  'Page on failure',
]
export function Future({ s, act }: Context) {
  const [fault, set] = useState(s.tested < 0 ? 1 : s.tested),
    y = s.year
  return (
    <section className="lo-card">
      <h2>Time Machine · 365 days</h2>
      <p>
        Start with a fresh 90-day certificate. Inject 12 days of trouble at the first renewal
        window. Backoff spaces out retries. Jitter adds a small delay so workers avoid retrying
        together.
      </p>
      <div className="tls-edges">
        {names.map((x, i) => (
          <label key={x}>
            {x}
            <br />
            {limits[i] === 1 ? (
              <input
                type="checkbox"
                checked={!!s.policy[i]}
                onChange={(e) => act('policy', 100 * i + Number(e.target.checked))}
              />
            ) : (
              <select
                value={s.policy[i]}
                onChange={(e) => act('policy', 100 * i + +e.target.value)}
              >
                {Array.from({ length: limits[i] + 1 }, (_, n) => n)
                  .slice([1, 5].includes(i) ? 1 : 0)
                  .map((n) => (
                    <option key={n}>{n}</option>
                  ))}
              </select>
            )}
          </label>
        ))}
      </div>
      <div className="lo-row">
        <select aria-label="Annual fault" value={fault} onChange={(e) => set(+e.target.value)}>
          {faults.map((x, i) => (
            <option key={x} value={i}>
              {x}
            </option>
          ))}
        </select>
        <button className="lo-primary" onClick={() => act('forecast', fault)}>
          Run year
        </button>
      </div>
      {y && (
        <>
          <h3>
            {faults[s.tested]} · {y.down} days impacted · {y.cycles} renewals · {y.alerts} alerts
          </h3>
          <p>
            {y.pass && s.tested
              ? 'Resilience check passed'
              : 'Test a fault with ≥14 days of lead, checks every 1–3 days, at least two spaced retries, one edge per batch and all protections enabled. Monitoring must stay available.'}
          </p>
          <p>
            {y.attempts} renewal attempts · {y.failures} failed or missed checks
          </p>
          <pre>{y.log.join('\n')}</pre>
        </>
      )}
    </section>
  )
}
const commands = [
  'dig ' + host,
  'curl -Iv https://' + host,
  'openssl x509 -in checkout.pem -noout -dates',
  'certbot renew --dry-run',
  'benchrift tls audit',
]
export function Console({ s, edge, t, act }: Context) {
  const [cmd, set] = useState(commands[0]),
    [result, show] = useState('')
  async function audit() {
    show('Starting local DuckDB…')
    try {
      const { localDatabase } = await import('../../benchmark/engine')
      show(
        await localDatabase(new AbortController().signal, async (db) => {
          const c = await db.connect()
          try {
            const rows = await c.query(
              "SELECT region, count(*) FILTER (WHERE expires <= 140) AS expired FROM (VALUES ('Mumbai',120), ('Mumbai',120), ('Singapore',120), ('Singapore',120), ('Frankfurt',7776000), ('Frankfurt',7776000)) AS fleet(region,expires) GROUP BY region ORDER BY region",
            )
            return (
              'Opening inventory · expired endpoints at T+140\n' +
              Array.from(rows, (r) => r.toArray().map(String).join(' | ')).join('\n')
            )
          } finally {
            await c.close()
          }
        }),
      )
    } catch {
      show('Local database unavailable. Retry after closing other benchmarks.')
    }
  }
  return (
    <section className="lo-card">
      <h2>Diagnostic console</h2>
      <p>
        Local simulation only. Choose a command or type an exact match. Vault commands use{' '}
        {edges[edge]}.
      </p>
      {commands.map((x) => (
        <div key={x}>
          <button onClick={() => set(x)}>{x}</button>
        </div>
      ))}
      <form
        className="lo-row"
        onSubmit={(e) => {
          e.preventDefault()
          const i = commands.indexOf(cmd.trim()),
            k = s.cache[edge],
            v = k === 3 ? 'No answer' : status(s.active[2 * k + (edge % 2)], t)
          if (i === 0) act('lookup')
          if (i === 1 && v === 'Expired') act('trace')
          if (i === 2) act('inspect')
          show(
            [
              (regions[k] || 'No answer') +
                ' · ' +
                (s.until[edge] - t) +
                's TTL · renewal zone ' +
                (s.zone ? 'current' : 'retired'),
              v === 'Trusted'
                ? 'TLS verified · ' + (s.loads[k] > 450 ? 'capacity warning' : 'HTTP 200')
                : v,
              s.active[edge] < 0 ? 'Last valid 23:59:59 UTC' : 'Valid for 90 days from T+0',
              s.method || s.zone ? 'Challenge configured' : 'Failure · retired zone',
              edges.map((x, j) => x + ' · ' + status(s.active[j], t)).join('\n'),
            ][i] || 'Unknown simulated command',
          )
        }}
      >
        <input aria-label="Command" value={cmd} onChange={(e) => set(e.target.value)} />
        <button>Run command</button>
      </form>
      <button onClick={audit}>Audit opening inventory in DuckDB</button>
      <pre role="status">{result}</pre>
    </section>
  )
}
function download(ext: string, data: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([data], { type: ext === 'svg' ? 'image/svg+xml' : 'text/plain' }),
  )
  link.download = 'inc-1053.' + ext
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
export function Report({
  s,
  act,
  t,
  run,
  restore,
  branch,
  save,
}: Context & { run: Run; restore: (raw: string) => void; branch: Run | null; save: () => void }) {
  const lines = [
    'INC-1053 · T+' + t + ' · ' + s.score + '/1000',
    'DNS → TCP → TLS → HTTP → checkout',
    'Trusted ' + s.secure + '/1000 · completed ' + s.success + '/1000',
    ...edges.map(
      (x, i) => x + ' · ' + status(s.active[i], t) + ' · DNS ' + (regions[s.cache[i]] || 'empty'),
    ),
    'Lead / interval / retries / backoff / jitter / batch / verify / monitor / page',
    s.policy.join(' / '),
    s.year ? faults[s.tested] + ' · ' + s.year.down + ' days impacted' : 'Year pending',
  ]
  return (
    <section className="lo-card">
      <h2>Incident review · {s.score} / 1000</h2>
      <p>
        {s.score === 1000
          ? 'Resolved · secure checkout verified'
          : 'Open · complete the mission list to resolve'}
      </p>
      <pre>{lines.join('\n')}</pre>
      <button onClick={() => act('notify')}>Post simulated team update</button>
      {s.update && <p>Latest update · {s.update}</p>}
      <div className="lo-row">
        <button onClick={save}>Save comparison</button>
        {branch && (
          <button onClick={() => restore(JSON.stringify(branch))}>Restore comparison</button>
        )}
      </div>
      <div className="lo-row">
        <button onClick={() => download('json', JSON.stringify(run))}>Replay JSON</button>
        <button
          onClick={() =>
            download(
              'md',
              '# The Expired Certificate\n\n' +
                lines.join('\n\n') +
                '\n\n## Runbook\nCompare fresh and open sockets. Inspect validity and DNS proof. Renew, deploy one edge first, probe every region and watch 30 seconds. Test renewal under failure.\n\n## Interview\nWhy did HTTP logs stay quiet? Why can a stored certificate differ from the public one?\n\n## Timeline\n' +
                run.events.map((e) => '- T+' + e.t + ' ' + e.op + ' ' + e.v).join('\n'),
            )
          }
        >
          Markdown report
        </button>
        <button
          onClick={() =>
            download(
              'svg',
              '<svg xmlns="http://www.w3.org/2000/svg" width="820" height="460"><rect width="100%" height="100%" fill="#17182b"/>' +
                lines
                  .map(
                    (x, i) =>
                      '<text x="25" y="' +
                      (35 + i * 35) +
                      '" fill="white" font-family="monospace">' +
                      x +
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
            if (f) restore(f.size <= 50000 ? await f.text() : '')
          }}
        />
      </label>
    </section>
  )
}
