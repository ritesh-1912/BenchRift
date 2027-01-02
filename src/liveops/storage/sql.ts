import { partition, rows, year } from './model.ts'
export const verification = `SELECT * FROM (
 (SELECT * FROM original EXCEPT ALL SELECT * FROM restored)
 UNION ALL
 (SELECT * FROM restored EXCEPT ALL SELECT * FROM original)
) AS differences`
export async function inspect(arg: number, broken: boolean, signal: AbortSignal) {
  const { localDatabase } = await import('../../benchmark/engine')
  return localDatabase(signal, async (db) => {
    const conn = await db.connect()
    try {
      await conn.query(`CREATE TABLE original AS SELECT i AS order_id, ${year(arg)} AS order_year, 499+i%200 AS amount FROM range(1,${rows(arg) + 1}) AS ids(i);
 CREATE TABLE archive AS SELECT * FROM original ${broken ? 'WHERE order_id <> 42' : ''};
 CREATE TABLE restored AS SELECT * FROM archive`)
      const result = await conn.query(verification)
      const data = await conn.query(
        'SELECT count(*) AS total, count(distinct order_id) AS unique_ids, sum(amount) AS revenue FROM restored',
      )
      const row = data.get(0)
      if (!row) throw Error('No archive')
      const total = Number(row.total),
        unique = Number(row.unique_ids)
      return {
        ok: total === rows(arg) && unique === total && result.numRows === 0,
        year: year(arg),
        total,
        unique,
        differences: result.numRows,
        revenue: Number(row.revenue),
        gb: partition(arg),
      }
    } finally {
      await conn.close()
    }
  })
}
export const queries = [
  'SELECT category, round(size_gb,1) AS gb, round(growth,2) AS gb_per_min FROM storage_stats ORDER BY growth DESC, size_gb DESC',
  'SELECT order_year, count(*) AS orders, sum(amount) AS revenue FROM history GROUP BY order_year ORDER BY order_year',
  'SELECT index_name, size_gb, scans, purpose FROM index_usage ORDER BY size_gb DESC',
]
export async function investigate(
  index: number,
  f: import('./model.ts').Frame,
  signal: AbortSignal,
) {
  const { names } = await import('./model.ts')
  const { localDatabase } = await import('../../benchmark/engine')
  return localDatabase(signal, async (db) => {
    const conn = await db.connect()
    try {
      const stats = names.map((n, i) => "('" + n + "'," + f.sizes[i] + ',' + f.growth[i] + ')')
      await conn.query(`CREATE TABLE storage_stats(category VARCHAR,size_gb DOUBLE,growth DOUBLE);
 INSERT INTO storage_stats VALUES ${stats.join(',')};
 CREATE TABLE history AS SELECT order_year,499+i%200 AS amount FROM (VALUES (2022,2200),(2023,2500),(2024,3000),(2025,2700),(2026,2000)) AS h(order_year,n), LATERAL range(1,n+1) AS ids(i);
 CREATE TABLE index_usage AS SELECT * FROM (VALUES ('order_pk',138,8240,'Unique key'),('order_lookup',100,568,'Search'),('campaign',${f.finished.includes(5) ? 48 : 72},${f.t >= 66 ? 61 : 0},'Festival offers')) AS u(index_name,size_gb,scans,purpose)`)
      const data = await conn.query(queries[index])
      return [
        data.schema.fields.map((x) => x.name).join('  |  '),
        ...Array.from(data, (r) => r.toArray().map(String).join('  |  ')),
      ].join('\n')
    } finally {
      await conn.close()
    }
  })
}
