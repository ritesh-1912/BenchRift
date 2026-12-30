import { localDatabase } from '../benchmark/engine'
import { sqlPair } from '../studio/sqlPair'
import type { Run } from './model'
export async function evidence(r: Run, i: number, signal: AbortSignal) {
  return localDatabase(signal, async (db) => {
    const { a, b, query, version, check } = await sqlPair(db, signal)
    const cols = ['clicks', 'shop_late', 'broker_queue', 'duplicate', 'late']
    const rows = r.frames.map((f) => [f.t, f.flow[4], f.late[2], f.pending, f.duplicates, f.bad])
    const values = rows.map((row) => '(' + row.join(',') + ')').join(',')
    await query(
      a,
      'Load replay',
      'CREATE TABLE replay AS SELECT * FROM (VALUES ' +
        values +
        ') AS f(minute,' +
        cols.join(',') +
        ')',
    )
    const statements = [
      'SELECT clicks FROM replay WHERE minute=140',
      'SELECT sum(shop_late) FROM replay WHERE minute BETWEEN 150 AND 179',
      'SELECT max(broker_queue) FROM replay',
      'SELECT max(duplicate) FROM replay',
      'SELECT sum(late) FROM replay',
    ]
    const sql = statements[i],
      result = await query(b, 'Inspect', sql)
    const expected = [
      r.frames[140].flow[4],
      r.frames.slice(150, 180).reduce((n, f) => n + f.late[2], 0),
      r.peak,
      r.end.duplicates,
      r.end.missed,
    ][i]
    check(result, String(expected))
    return { sql, result, version }
  })
}
