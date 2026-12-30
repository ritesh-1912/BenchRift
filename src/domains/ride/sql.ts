import { localDatabase } from '../../benchmark/engine'
import { sqlPair } from '../../studio/sqlPair'
import { districts, simulate } from './model'
import { assign, matrix } from './dispatch'
import { proofKey, type Proof, type Project } from './projects'
export function experiment(index: number, v: Project, signal: AbortSignal): Promise<Proof> {
  return localDatabase(signal, async (db) => {
    const { a, b, version, steps, check, query } = await sqlPair(db, signal)
    const rows: string[] = []
    if (index === 0) {
      await query(
        a,
        'Times',
        "CREATE TABLE eta AS SELECT * FROM (VALUES (1,'A',2),(1,'B',3),(2,'A',3),(2,'B',12)) AS t(person,car,minutes)",
      )
      const result = await query(
        a,
        'Match',
        'SELECT x.car, y.car AS second_car, x.minutes+y.minutes AS total FROM eta x JOIN eta y ON x.car<>y.car WHERE x.person=1 AND y.person=2 ORDER BY total LIMIT 1',
      )
      check(result, 'B · A · ' + assign(matrix, true).sum)
      rows.push(
        'First car · second car · total minutes',
        result,
        'Greedy takes ' + assign(matrix, false).sum + ' minutes.',
      )
    } else if (index === 1) {
      await query(a, 'Driver', 'CREATE TABLE drivers AS SELECT 482 AS id, 0 AS owner')
      for (const c of [a, b])
        check(await query(c, 'Read', 'SELECT owner FROM drivers WHERE id=482'), '0')
      for (const [c, id, expected] of [
        [a, 101, '101'],
        [b, 102, '0 rows'],
      ] as const)
        check(
          await query(
            c,
            'Reserve',
            'UPDATE drivers SET owner=' + id + ' WHERE id=482 AND owner=0 RETURNING owner',
          ),
          expected,
        )
      check(await query(b, 'Verify', 'SELECT owner FROM drivers WHERE id=482'), '101')
      rows.push(
        'Both saw driver 482 free. Passenger 101 won. The second update changed zero rows. Reassign passenger 102.',
      )
    } else {
      const { frames, end } = simulate(v.b, v.d)
      const data = frames
        .slice(0, 210)
        .flatMap((f) =>
          f.parts.map((p, i) => "('" + districts[i] + "'," + p.count + ',' + p.assigned + ')'),
        )
      await query(
        a,
        'Replay',
        'CREATE TABLE rides AS SELECT * FROM (VALUES ' +
          data.join(',') +
          ') AS t(zone,requests,served)',
      )
      check(
        await query(a, 'Reconcile', 'SELECT SUM(requests), SUM(served) FROM rides'),
        end.requested + ' · ' + end.completed,
      )
      const sql =
        'SELECT zone, SUM(served), ROUND(100.0*SUM(served)/NULLIF(SUM(requests),0),2) AS pct FROM rides GROUP BY zone ORDER BY pct, zone'
      rows.push(
        'Zone · served · completion %',
        await query(a, 'Low', sql + ' LIMIT 3'),
        await query(a, 'High', sql + ' LIMIT 3 OFFSET 3'),
      )
    }
    return {
      key: proofKey(v),
      version,
      rows,
      ms: steps.slice(1).map((s) => s.ms),
      queries: steps.slice(1).map((s) => s.sql),
    }
  })
}
