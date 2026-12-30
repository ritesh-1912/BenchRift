import { localDatabase } from '../../benchmark/engine'
import { sqlPair } from '../../studio/sqlPair'
import { regions, type Run } from './model'
import type { Proof } from './projects'
// Only model numbers and fixed site IDs enter the query. One sample per region per second.
export function analyze(r: Run, key: string, signal: AbortSignal): Promise<Proof> {
  return localDatabase(signal, async (db) => {
    const { a, version, query, check } = await sqlPair(db, signal)
    const rows = r.viewers.flatMap((v, i) =>
      Array.from({ length: 300 }, (_, t) => {
        const f = v.frames[t * 4]
        return (
          "('" +
          regions[i] +
          "'," +
          t +
          ',' +
          (v.frames[t * 4 + 4].stalls - f.stalls) +
          ',' +
          Number(!f.started) +
          ',' +
          f.delay +
          ')'
        )
      }),
    )
    await query(
      a,
      'Playback telemetry',
      'CREATE TABLE playback AS SELECT * FROM (VALUES ' +
        rows.join(',') +
        ') AS log(region,second_id,stall,waiting,lag_s)',
    )
    check(await query(a, 'Count samples', 'SELECT COUNT(*) FROM playback'), '1800')
    const sql =
      'SELECT region, SUM(stall) AS stalled_s, SUM(waiting) AS waiting_s FROM playback GROUP BY region ORDER BY stalled_s DESC, waiting_s DESC, region'
    const results = [
      await query(a, 'First three', sql + ' LIMIT 3'),
      await query(a, 'Last three', sql + ' LIMIT 3 OFFSET 3'),
    ]
    return { key, version, sql, results }
  })
}
