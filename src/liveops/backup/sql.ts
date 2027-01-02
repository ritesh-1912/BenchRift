import type { simulate } from './engine'
export const queries = [
  'SELECT 18420-count(*) AS missing FROM orders',
  'SELECT count(*)-count(DISTINCT id) AS duplicates FROM payments',
  'SELECT abs(coalesce(sum(paise),0) - (SELECT count(*)*10000 FROM refunds) - (16890*50000-248*10000)) AS difference_paise FROM payments',
  'SELECT count(*) AS orphans FROM payments p LEFT JOIN orders o ON p.order_id=o.id WHERE o.id IS NULL',
  'SELECT coalesce(sum(records),0) AS damaged FROM batches WHERE original<>recovered',
  'SELECT 248-count(*) AS missing_refunds FROM refunds',
  'SELECT (18420-count(*))+(16890-(SELECT count(DISTINCT id) FROM payments))+(248-(SELECT count(*) FROM refunds)) AS incomplete FROM orders',
  'SELECT count(*) AS gaps FROM expected e ANTI JOIN receipts r ON e.id=r.id',
]
export async function audit(s: ReturnType<typeof simulate>) {
  const { localDatabase } = await import('../../benchmark/engine')
  const e = s.evidence
  return localDatabase(new AbortController().signal, async (db) => {
    const conn = await db.connect()
    try {
      await conn.query(`CREATE TEMP TABLE orders AS SELECT i id FROM range(1,${e.missing === 18420 ? 1 : 18421}) t(i) WHERE i NOT BETWEEN 16001 AND ${16000 + e.gaps};
CREATE TEMP TABLE payments AS SELECT i id,IF(i>100 AND i<=100+${e.orphans},90000,i) order_id,50000 paise FROM range(1,${e.payments === 16890 ? 1 : 16891}) t(i) WHERE i NOT BETWEEN 16001 AND ${16000 + e.gaps};
INSERT INTO payments SELECT * FROM payments ORDER BY id LIMIT ${e.duplicates};
CREATE TEMP TABLE refunds AS SELECT i id FROM range(${248 - e.refunds}) t(i);
CREATE TEMP TABLE batches AS SELECT 2400000 records, 'valid' original, '${e.corrupt ? 'damaged' : 'valid'}' recovered;
CREATE TEMP TABLE expected AS SELECT i id FROM range(18420) t(i);
CREATE TEMP TABLE receipts AS SELECT i id FROM range(18420) t(i) WHERE i NOT BETWEEN 16000 AND ${15999 + e.gaps};`)
      const values: number[] = []
      for (const query of queries) {
        const table = await conn.query(query)
        values.push(Number(table.get(0)?.toArray()[0]))
      }
      return values
    } finally {
      await conn.close()
    }
  })
}
