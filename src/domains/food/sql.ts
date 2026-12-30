import { localDatabase } from '../../benchmark/engine'
import { sqlPair } from '../../studio/sqlPair'
import { regions, sample, search } from './roads'
import { simulate } from './model'
import { proofKey, type Proof, type Project } from './projects'
export function experiment(index: number, v: Project, signal: AbortSignal): Promise<Proof> {
  return localDatabase(signal, async (db) => {
    const { a, b, version, steps, check, query } = await sqlPair(db, signal)
    const rows: string[] = []
    if (index === 0) {
      await query(
        a,
        'Seed riders',
        'CREATE TABLE riders AS SELECT * FROM (VALUES ' +
          sample.map((r) => '(' + [r.id, r.u, r.v, r.available].join(',') + ')').join(',') +
          ') AS r(id,x,y,available)',
      )
      const sql = 'SELECT id FROM riders WHERE available '
      const order = ' ORDER BY (x-2)*(x-2)+(y-2)*(y-2), id LIMIT 1'
      const full = await query(a, 'All', sql + order)
      const box = await query(
        a,
        'Neighborhood',
        sql + 'AND x BETWEEN 1 AND 3 AND y BETWEEN 1 AND 3' + order,
      )
      check(full, String(search(28, 'Linear').rider))
      check(box, full)
      rows.push(
        'Full scan and neighborhood agree on rider #' +
          full +
          '. The nearest rider is inside the 450 m boundary.',
      )
    } else if (index === 1) {
      await query(a, 'Order', 'CREATE TABLE deliveries AS SELECT 1042 AS id, 0 AS rider')
      for (const c of [a, b])
        check(await query(c, 'Read', 'SELECT rider FROM deliveries WHERE id=1042'), '0')
      for (const [c, id, expected] of [
        [a, 105, '105'],
        [b, 106, '0 rows'],
      ] as const)
        check(
          await query(
            c,
            'Claim',
            'UPDATE deliveries SET rider=' + id + ' WHERE id=1042 AND rider=0 RETURNING rider',
          ),
          expected,
        )
      check(await query(b, 'Verify', 'SELECT rider FROM deliveries WHERE id=1042'), '105')
      rows.push(
        'Two connections saw an open order. Rider 105 claimed it. Rider 106 changed zero rows.',
      )
    } else {
      const { frames, end } = simulate(v.b, v.d)
      const data = frames
        .slice(0, 180)
        .flatMap((f) =>
          f.parts.map((p, j) => "('" + regions[j] + "'," + p.assigned + ',' + p.eta + ')'),
        )
      await query(
        a,
        'Replay',
        'CREATE TABLE trips AS SELECT * FROM (VALUES ' + data.join(',') + ') AS t(zone,n,minutes)',
      )
      check(await query(a, 'Delivered', 'SELECT SUM(n) FROM trips'), String(end.delivered))
      const sql =
        'SELECT zone, SUM(n), COALESCE(ROUND(SUM(n*minutes)/NULLIF(SUM(n),0),2),0) AS avg_min FROM trips GROUP BY zone ORDER BY avg_min DESC,zone'
      rows.push(
        'Zone · delivered · mean minutes',
        await query(a, 'Slowest', sql + ' LIMIT 3'),
        await query(a, 'Remaining', sql + ' LIMIT 3 OFFSET 3'),
      )
    }
    return {
      version,
      key: proofKey(v),
      rows,
      ms: steps.slice(1).map((s) => s.ms),
      queries: steps.slice(1).map((s) => s.sql),
    }
  })
}
