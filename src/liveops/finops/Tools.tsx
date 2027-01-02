import { useState } from 'react'
import {
  allocations,
  resources,
  groups,
  base,
  excess,
  teams,
  regions,
  choices,
  controls,
  incidents,
} from './cost'
import { simulate, type Run } from './engine'
import type { Ctx } from './Explore'
const commands = [
  'billing summary',
  'costs anomalies',
  'resources idle',
  'storage orphaned',
  'network expensive',
  'compute utilization',
  'budget forecast',
  'finops audit',
].map((x) => 'benchrift ' + x)
const queries = [
  [
    'Cost drivers',
    'SELECT service, sum(cost_inr) AS total FROM billing_records GROUP BY service ORDER BY total DESC',
  ],
  [
    'Low usage',
    'SELECT resource_id, monthly_cost, average_cpu FROM cloud_resources WHERE average_cpu < 10 AND monthly_cost > 10000 ORDER BY monthly_cost DESC LIMIT 10',
  ],
  [
    'Missing owners',
    "SELECT service, count(*) FROM cloud_resources JOIN resource_tags USING(resource_id) WHERE owner = 'Unassigned' GROUP BY service",
  ],
  ['Audit totals', 'SELECT count(*), sum(cost_inr) FROM billing_records'],
  ['Transfer', 'SELECT destination, sum(cost_inr) FROM network_transfers GROUP BY destination'],
  ['Storage', 'SELECT state, count(*) FROM storage_inventory GROUP BY state'],
  ['Rollouts', 'SELECT * FROM deployments ORDER BY day'],
  [
    'Order cost',
    'SELECT sum(cost_inr) / (SELECT orders FROM business_metrics) FROM billing_records',
  ],
]
const openingCosts = allocations(base.map((n, i) => n + excess[i]))
async function audit(sql: string) {
  const { localDatabase } = await import('../../benchmark/engine')
  return localDatabase(new AbortController().signal, async (db) => {
    const c = await db.connect()
    try {
      const rows = resources
        .map(
          (r) =>
            "('" +
            r.id +
            "','" +
            groups[r.group] +
            "'," +
            openingCosts[r.i] +
            ',' +
            r.cpu +
            ",'" +
            (teams[r.team] || 'Unassigned') +
            "','" +
            regions[r.region] +
            "')",
        )
        .join(',')
      await c.query(
        'CREATE TEMP TABLE cloud_resources AS SELECT * FROM (VALUES ' +
          rows +
          ') AS r(resource_id,service,monthly_cost,average_cpu,owner,region);' +
          'CREATE TEMP TABLE billing_records AS SELECT resource_id, service, i, monthly_cost // 420 + IF(i < monthly_cost % 420,1,0) AS cost_inr FROM cloud_resources CROSS JOIN range(420) z(i);' +
          'CREATE TEMP VIEW resource_tags AS SELECT resource_id,owner FROM cloud_resources;' +
          'CREATE TEMP VIEW utilization AS SELECT resource_id,average_cpu FROM cloud_resources;' +
          "CREATE TEMP VIEW network_transfers AS SELECT region AS destination, monthly_cost AS cost_inr FROM cloud_resources WHERE service='Transfer';" +
          "CREATE TEMP VIEW storage_inventory AS SELECT resource_id, IF(ends_with(resource_id,'5'),'Protected','Review') AS state FROM cloud_resources WHERE service='Storage';" +
          "CREATE TEMP VIEW deployments AS SELECT 25+i AS day, service FROM (VALUES (0,'Logging'),(1,'Transfer'),(2,'Workers'),(3,'Compute'),(4,'Storage'),(5,'Database')) r(i,service);" +
          'CREATE TEMP VIEW business_metrics AS SELECT 1000000 AS orders',
      )
      const data = await c.query(sql)
      return [
        data.schema.fields.map((f) => f.name).join(' | '),
        ...Array.from(data, (r) => r.toArray().map(String).join(' | ')),
      ].join('\n')
    } finally {
      await c.close()
    }
  })
}
export function Console({ s, fmt }: Ctx) {
  const [cmd, set] = useState(commands[0]),
    [q, pick] = useState(0),
    [out, show] = useState(''),
    [busy, wait] = useState(false)
  return (
    <section className="lo-card">
      <h2>Cloud console</h2>
      <p>Eight local commands. No cloud account or external service is used.</p>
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
          show(
            [
              fmt(s.live.total) + ' / 30 days',
              groups.map((x, i) => x + ' · ' + fmt(s.live.parts[i] - base[i])).join('\n'),
              resources.filter((x) => x.cpu < 10).length + ' opening records below 10% usage',
              'Storage eligible for review · ' + fmt(s.live.parts[4]),
              'Mumbai → Singapore · ' + fmt(s.live.parts[1]),
              s.live.cpu.toFixed(1) + '% CPU',
              fmt(s.live.total - s.budget) + ' above budget',
              s.unowned + ' missing tags · ' + s.score + ' points',
            ][commands.indexOf(cmd.trim())] || 'Select a supported command.',
          )
        }}
      >
        <input aria-label="Command" value={cmd} onChange={(e) => set(e.target.value)} />
        <button>Run command</button>
      </form>
      <h3>DuckDB · opening forecast in INR</h3>
      <p>
        Generate 104,160 synthetic charge rows locally. This frozen sample stays available after
        optimization.
      </p>
      <select
        aria-label="Billing query"
        value={q}
        onChange={(e) => {
          pick(+e.target.value)
          show('')
        }}
        disabled={busy}
      >
        {queries.map(([name], i) => (
          <option key={name} value={i}>
            {name}
          </option>
        ))}
      </select>
      <pre>{queries[q][1]}</pre>
      <button
        disabled={busy}
        onClick={async () => {
          wait(true)
          try {
            show(await audit(queries[q][1]))
          } catch {
            show('Local SQL unavailable. Close other benchmarks and retry.')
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
  a.download = 'inc-1056.' + ext
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
export function Review({
  s,
  run,
  fmt,
  branch,
  restore,
  save,
}: Ctx & { branch: Run | null; restore: (raw: string) => void; save: () => void }) {
  const other = branch && simulate(branch),
    rows = allocations(s.live.parts)
  const lines = [
    'INC-1056 · ' + s.score + '/1000 · ' + fmt(s.live.total) + ' per 30 days',
    'Annualized savings at current rate · ' + fmt((4800000 - s.live.total) * 12),
    ...groups.map((x, i) => x + ' · ' + fmt(s.live.parts[i])),
    s.live.availability.toFixed(2) +
      '% availability · ' +
      s.live.latency +
      ' ms P95 · ' +
      s.unowned +
      ' unowned',
    s.forecast
      ? 'Annual simulation · ' +
        fmt(s.forecast.total) +
        ' · ' +
        s.forecast.violations +
        ' budget breaches'
      : 'Annual test pending',
  ]
  return (
    <section className="lo-card">
      <h2>
        {s.score === 1000 ? 'Incident resolved' : 'Incident review'} · {s.score} / 1000
      </h2>
      <pre>{lines.join('\n')}</pre>
      <p>
        {s.damage ? 'Protected data at risk. Rewind before the change.' : s.live.risks.join(' · ')}
      </p>
      <div className="lo-row">
        <button onClick={save}>Save comparison</button>
        {branch && other && (
          <>
            <button onClick={() => restore(JSON.stringify(branch))}>Restore comparison</button>
            <small>
              Saved · {fmt(other.live.total)} · {other.score} points · {other.live.latency} ms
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
                'resource,service,region,team,monthly_inr',
                ...resources.map((r, i) =>
                  [
                    r.id,
                    groups[r.group],
                    regions[r.region],
                    teams[s.owners[i]] || 'Unassigned',
                    rows[i],
                  ].join(','),
                ),
              ].join('\n'),
            )
          }
        >
          Resource CSV
        </button>
        <button
          onClick={() =>
            download(
              'md',
              [
                '# The Runaway Cloud Bill',
                ...lines,
                '## Live configuration',
                ...controls.map((x, i) => x + ' · ' + choices[i][s.p[i]]),
                '## Annual replay',
                ...(s.forecast?.rows.map((r, i) => incidents[i] + ' · ' + fmt(r.spend)) || []),
                '## Interview',
                'What could go wrong if you removed every replica?',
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
              '<svg xmlns="http://www.w3.org/2000/svg" width="790" height="400"><rect width="100%" height="100%" fill="#151528"/>' +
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
