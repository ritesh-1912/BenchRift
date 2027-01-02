import type { State } from './engine'
export const queries = [
  [
    'Version counts',
    'SELECT version,count(*) AS servers FROM fleet GROUP BY version ORDER BY version',
  ],
  [
    'Unacknowledged',
    'SELECT city, count(*) AS pending FROM fleet WHERE version=43 GROUP BY city ORDER BY city',
  ],
  [
    'Timeout overrides',
    'SELECT city, min(timeout_ms) AS shortest FROM fleet WHERE local_rule GROUP BY city ORDER BY city',
  ],
  ['Client health', 'SELECT issue,count(*) AS servers FROM fleet GROUP BY issue ORDER BY issue'],
  [
    'Regional distribution',
    'SELECT city, count(*) AS servers, sum(if(version=42,1,0)) AS applied FROM fleet GROUP BY city ORDER BY city',
  ],
]
export async function audit(s: State, q: number) {
  const { localDatabase } = await import('../../benchmark/engine')
  return localDatabase(new AbortController().signal, async (db) => {
    const c = await db.connect()
    try {
      const rows = s.rows
        .map(
          (r) =>
            "('" +
            r.name +
            "'," +
            r.size +
            ',' +
            r.ack +
            ',' +
            r.local +
            ',' +
            r.emergency +
            ",'" +
            r.issue +
            "')",
        )
        .join(',')
      await c.query(
        `CREATE TEMP TABLE fleet AS SELECT city, issue, i AS server_id, IF(i<ack,42,43) AS version, regional OR urgent AS local_rule, IF(urgent,3000,IF(regional OR i>=ack,300,3000)) AS timeout_ms FROM (VALUES ${rows}) AS r(city,n,ack,regional,urgent,issue), LATERAL range(n) AS t(i)`,
      )
      const table = await c.query(queries[q][1])
      return [
        table.schema.fields.map((x) => x.name).join(' | '),
        ...Array.from(table, (x) => x.toArray().map(String).join(' | ')),
      ].join('\n')
    } finally {
      await c.close()
    }
  })
}
