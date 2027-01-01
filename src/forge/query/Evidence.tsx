import { useState } from 'react'
import { Database, Layers, Server, Users } from 'lucide-react'
import { labs, num, passes, sql, type Proof, type Outcome } from './model'
export const ms = (x: number) => x.toFixed(2) + ' ms'
const rules = [
  [/join/i, /JOIN/, 'Match rows from two tables. A left join keeps unmatched orders.'],
  [/group by|sum\(|count\(/i, /GROUP|AGGREGATE/, 'Combine rows into one total per customer.'],
  [
    /order by|limit|offset/i,
    /ORDER_BY|TOP_N|LIMIT/,
    'Sort the rows or keep only the highest ranked results.',
  ],
  [/where/i, /FILTER|SCAN/, 'Remove rows that fail a condition. Filters can run during a scan.'],
  [/from/i, /SCAN/, 'Read a table. Check the access method before assuming an index helped.'],
  [/select/i, /PROJECTION/, 'Choose which values to return.'],
] as const
export function Evidence({ r, clause, before }: { r: Proof; clause: string; before?: Proof }) {
  const [tab, select] = useState(0),
    [idx, pick] = useState(-1)
  const match = rules.find(([re]) => re.test(clause))
  const active = idx >= 0 ? idx : r.nodes.findIndex((x) => match?.[1].test(x.name))
  const node = r.nodes[active]
  const reason = r.mismatch
    ? 'Different rows or values. Check guests, sort ties and aggregation.'
    : !r.hidden
      ? 'A second boundary failed. Use both timestamp and ID.'
      : r.calls > 5
        ? 'Fetch customers together to reduce trips.'
        : r.c.lab === 1
          ? 'Build the customer index, then check the scan type.'
          : r.c.lab === 2
            ? 'Try limiting the sorted results to ten.'
            : 'Try a composite cursor.'
  return (
    <div className="fg-pad qu-proof">
      <div role="status" className={passes(r) ? 'fg-good' : ''}>
        {passes(r) ? '✓ Mission verified' : reason}
      </div>
      <div className="qu-stats">
        {[ms(r.ms), num(r.calls), num(r.total), num(r.mismatch)].map((x, i) => (
          <div key={i}>
            <small>{['Local time', 'Calls', 'Fetched', 'Mismatches'][i]}</small>
            <b>{x}</b>
          </div>
        ))}
      </div>
      <p>
        DuckDB {r.engine} · {r.access} · {r.hidden ? 'Checks complete' : 'Hidden page failed'}
      </p>
      {r.firstDifference && (
        <div className="qu-diff">
          <b>First difference · row {r.firstDifference.position}</b>
          <p>
            Expected {r.firstDifference.expected}
            <br />
            Received {r.firstDifference.actual}
          </p>
          <small>We compare positions. One missing order can shift many later rows.</small>
        </div>
      )}
      {r.c.lab === 1 && (
        <p>
          Index build {ms(r.setup)} · insert 1,000 rows {ms(r.write)} · rolled back after timing
        </p>
      )}
      <div className="fg-row">
        {['Results', 'Query X-Ray', 'Raw plan', 'Compare'].map((x, i) => (
          <button key={x} aria-pressed={tab === i} onClick={() => select(i)}>
            {x}
          </button>
        ))}
      </div>
      {tab === 0 && (
        <>
          <small>
            First {r.rows.length} displayed ·{' '}
            {
              ['Order / customer / amount', 'Order / amount', 'Customer / spend', 'Order / time'][
                r.c.lab
              ]
            }
          </small>
          <div className="qu-scroll" role="region" aria-label="Query results" tabIndex={0}>
            <table>
              <tbody>
                {r.rows.map((row, i) => (
                  <tr key={i}>
                    {row.map((s, j) => (
                      <td key={j}>{s === 'null' ? 'Guest' : s}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {tab === 1 && (
        <>
          <p>
            Click a SQL line, then follow its operation below. The optimizer can combine steps.
            Multiple calls show the first statement.
          </p>
          <div className="qu-tree">
            {r.nodes.map((x, i) => (
              <button
                key={i}
                style={{ marginLeft: Math.min(5, Math.max(0, x.depth - 2)) * 10 }}
                aria-pressed={i === active}
                onClick={() => pick(i)}
              >
                {x.name} · {x.rows} rows · {x.time}
              </button>
            ))}
          </div>
          <button onClick={() => pick(-1)}>Follow SQL selection</button>
          <p>
            {node
              ? (rules.find((x) => x[1].test(node.name))?.[2] ??
                'Intermediate operation. See the details below.')
              : (match?.[2] ?? 'Select an operation to inspect it.')}
          </p>
          <small>{node?.detail}</small>
          {!node && match && <p>No separate matching operator was reported.</p>}
        </>
      )}
      {tab === 2 && <pre tabIndex={0}>{r.plan}</pre>}
      {tab === 3 &&
        (before ? (
          <>
            <p>
              {labs[r.c.lab][before.c.choice]} → {labs[r.c.lab][r.c.choice]} · {ms(before.ms)} →{' '}
              {ms(r.ms)} · {before.calls} → {r.calls} calls
            </p>
            <p>
              {before.access} → {r.access}. Compare repeat runs before drawing conclusions.
            </p>
            {r.c.lab === 1 && (
              <p>
                Insert 1,000 rows · {ms(before.write)} → {ms(r.write)}. Index build ·{' '}
                {ms(before.setup)} → {ms(r.setup)}.
              </p>
            )}
            <pre tabIndex={0}>{sql(before.c)}</pre>
            <details>
              <summary>Previous execution plan</summary>
              <pre tabIndex={0}>{before.plan}</pre>
            </details>
          </>
        ) : (
          <p>Run another option in this mission at the same scale to compare.</p>
        ))}
    </div>
  )
}
export function MapView({
  a,
  t,
  seek,
  busy,
}: {
  a: Outcome
  t: number
  seek: (t: number) => void
  busy: boolean
}) {
  const [node, pick] = useState(2)
  const f = a.frames[t]
  return (
    <section className={'fg-panel qu-map' + (busy ? ' qu-live' : '')}>
      <div className="fg-head">
        <b>Query Universe</b>
        <small>Simulated · T + {t}s</small>
      </div>
      <div className="qu-field">
        <div className="qu-path">
          {[Users, Server, Layers, Database].map((Icon, i) => (
            <button key={i} aria-pressed={node === i} onClick={() => pick(i)}>
              <Icon />
              {['Traffic', 'Order API', 'Calls / page', 'Database'][i]}
              <strong>
                {[f.demand + '/s', num(f.latency) + ' ms', num(a.calls), f.cpu + '%'][i]}
              </strong>
            </button>
          ))}
        </div>
        <div
          className="qu-heat"
          role="img"
          aria-label={'Database pressure over 120 seconds. Current load ' + f.cpu + '%'}
        >
          {a.frames.map((x) => (
            <i
              key={x.t}
              className={x.t === t ? 'now' : ''}
              style={{
                background:
                  x.cpu > 85 ? 'var(--scan)' : x.cpu > 60 ? 'var(--purple)' : 'var(--cache)',
                height: 6 + x.cpu * 0.21,
              }}
            />
          ))}
        </div>
        <input
          type="range"
          aria-label="Sale second"
          min={0}
          max={120}
          value={t}
          onChange={(e) => seek(+e.target.value)}
        />
        <div className="fg-head">
          <small>00:00 · Open</small>
          <small>01:00 · Peak</small>
          <small>02:00 · End</small>
        </div>
        <p>
          {
            [
              'Demand doubles at 60 seconds. Each page asks for 1,000 orders.',
              f.connections + ' of 500 connections busy. Requests time out at 12.8 seconds.',
              a.calls === 1001
                ? 'One page query plus 1,000 customer lookups. How many could be combined?'
                : 'The API uses ' + a.calls + ' calls to build an order page.',
              num(f.backlog) + ' work units waiting. Orange marks database load above 85%.',
            ][node]
          }
        </p>
      </div>
    </section>
  )
}
