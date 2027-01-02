import type { Frame } from './model.ts'
export const query = `SELECT p.id, p.amount
FROM payments p
LEFT JOIN orders o USING(id)
LEFT JOIN refunds r USING(id)
WHERE o.id IS NULL AND r.id IS NULL`
export async function audit(frames: Frame[], t: number, settle: boolean, signal: AbortSignal) {
  const { localDatabase } = await import('../../benchmark/engine')
  return localDatabase(signal, async (db) => {
    const conn = await db.connect()
    try {
      const values = frames
        .slice(0, t + 1)
        .filter((f) => f.n)
        .map((f) => '(' + [f.paid - f.n, f.n, f.bad].join(',') + ')')
      await conn.query(`CREATE TABLE batches(base INT,n INT,bad INT);
 INSERT INTO batches VALUES ${values.join(',')};
 CREATE TABLE payments AS SELECT base+i AS id, 499 AS amount, i<=bad AS missed FROM batches, LATERAL range(1,n+1) AS x(i);
 CREATE TABLE orders(id BIGINT PRIMARY KEY);
 CREATE TABLE refunds(id BIGINT PRIMARY KEY);
 INSERT INTO orders SELECT id FROM payments WHERE NOT missed;
 CREATE TEMP VIEW pending AS ${query}`)
      const recover = async () => {
        await conn.query(`BEGIN TRANSACTION;
 CREATE OR REPLACE TEMP TABLE work AS SELECT id,row_number() OVER(ORDER BY id) AS seq FROM pending;
 INSERT INTO refunds SELECT id FROM work WHERE seq%5=0;
 INSERT INTO orders SELECT id FROM work WHERE seq%5<>0;
 COMMIT`)
      }
      if (frames[t].resolvedThrough >= 0) await recover()
      if (settle) {
        await recover()
        await recover()
      }
      const row = (
        await conn.query(
          'SELECT (SELECT count(*) FROM pending) AS gaps, (SELECT count(*) FROM orders) AS booked, (SELECT count(*) FROM refunds) AS returned, (SELECT count(*) FROM orders JOIN refunds USING(id)) AS overlaps',
        )
      ).get(0)
      if (
        !row ||
        Number(row.overlaps) ||
        Number(row.booked) + Number(row.returned) + Number(row.gaps) !== frames[t].paid
      )
        throw Error('Ledger mismatch')
      const sample = await conn.query('SELECT * FROM pending ORDER BY id LIMIT 5')
      return {
        gaps: Number(row.gaps),
        booked: Number(row.booked),
        returned: Number(row.returned),
        ids: Array.from(sample, (r) => 'PAY-' + r.id),
      }
    } finally {
      await conn.close()
    }
  })
}
