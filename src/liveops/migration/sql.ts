// Fixed local statements. Only simulator-owned booleans select fixture mutations.
export const queries = [
  [
    'Row counts',
    "SELECT 'orders' AS entity, (SELECT count(*) FROM source_orders) AS original, (SELECT count(*) FROM destination_orders) AS copied UNION ALL SELECT 'customers',(SELECT count(*) FROM source_customers),(SELECT count(*) FROM destination_customers)",
  ],
  [
    'Key sets',
    "SELECT coalesce(s.id,d.id) AS id, IF(s.id IS NULL,'extra','missing') AS difference FROM source_orders s FULL JOIN destination_orders d USING(id) WHERE s.id IS NULL OR d.id IS NULL ORDER BY id",
  ],
  [
    'Duplicates',
    'SELECT id,count(*) AS copies FROM destination_customers GROUP BY id HAVING count(*)>1',
  ],
  [
    'Field values',
    'SELECT s.id, s.city AS original, d.city AS copied FROM source_customers s JOIN destination_customers d USING(id) WHERE s.city IS DISTINCT FROM d.city UNION ALL SELECT s.id,s.stamp,d.stamp FROM source_orders s JOIN destination_orders d USING(id) WHERE s.stamp IS DISTINCT FROM d.stamp',
  ],
  [
    'Totals',
    'SELECT sum(s.paise) AS original, sum(d.paise) AS copied, sum(s.paise-d.paise) AS difference FROM source_payments s JOIN destination_payments d USING(id)',
  ],
  [
    'Relationships',
    'SELECT p.id,p.order_id FROM destination_payments p LEFT JOIN destination_orders o ON p.order_id=o.id WHERE o.id IS NULL',
  ],
  [
    'Business rules',
    "SELECT p.id,o.status FROM destination_payments p JOIN destination_orders o ON p.order_id=o.id WHERE p.captured AND o.status<>'confirmed'",
  ],
  [
    'Payment mapping',
    'SELECT s.id,s.paise AS original,d.paise AS copied FROM source_payments s JOIN destination_payments d USING(id) WHERE s.paise<>d.paise',
  ],
  ['Checkpoints', 'SELECT * FROM replication_checkpoints'],
  ['Audit summary', 'SELECT * FROM validation_results ORDER BY case_id'],
]
export async function querySample(
  fixed: boolean[],
  index: number,
  position: number,
  applied: number,
  schema: number,
  cost: number,
) {
  const { localDatabase } = await import('../../benchmark/engine')
  return localDatabase(new AbortController().signal, async (db) => {
    const conn = await db.connect()
    try {
      await conn.query(`CREATE TEMP TABLE source_customers AS SELECT i id,'Mumbai' city FROM range(1,20001) r(i);
CREATE TEMP TABLE source_orders AS SELECT i id,'confirmed' status,'00:00 UTC' stamp FROM range(1,20002) r(i) WHERE i<>71;
CREATE TEMP TABLE source_payments AS SELECT id,id order_id,499900 paise,true captured FROM source_orders;
CREATE TEMP TABLE destination_customers AS FROM source_customers;
CREATE TEMP TABLE destination_orders AS FROM source_orders;
CREATE TEMP TABLE destination_payments AS FROM source_payments;
CREATE TEMP TABLE change_events AS SELECT i AS sequence_id FROM range(1,10001) r(i);
CREATE TEMP VIEW migration_batches AS SELECT i AS partition_id,2500 AS sample_rows FROM range(1,9) r(i);
CREATE TEMP TABLE validation_results AS SELECT * FROM (VALUES ${fixed.map((ok, i) => '(' + (i + 1) + ',' + ok + ')').join(',')}) t(case_id,repaired);
CREATE TEMP VIEW schema_versions AS SELECT ${schema} AS phase;
CREATE TEMP VIEW replication_checkpoints AS SELECT ${position} AS writer_position,${applied} AS follower_position;
CREATE TEMP VIEW migration_costs AS SELECT ${cost} AS inr;`)
      const changes = [
        'DELETE FROM destination_orders WHERE id=41',
        'INSERT INTO destination_customers SELECT * FROM source_customers WHERE id=51',
        'UPDATE destination_payments SET paise=4999 WHERE id=61',
        "INSERT INTO destination_orders VALUES (71,'confirmed','00:00 UTC')",
        "UPDATE destination_customers SET city='Delhi' WHERE id=81",
        'UPDATE destination_payments SET order_id=90001 WHERE id=91',
        "UPDATE destination_orders SET stamp='05:30 UTC' WHERE id=101",
        "UPDATE destination_orders SET status='pending' WHERE id=111",
      ]
      const mutations = changes.filter((_, i) => !fixed[i])
      if (mutations.length) await conn.query(mutations.join(';'))
      const result = await conn.query(queries[index][1])
      return [
        result.schema.fields.map((x) => x.name).join(' | '),
        ...Array.from(result, (r) => r.toArray().map(String).join(' | ')),
        ...(!result.numRows ? ['No differences'] : []),
      ].join('\n')
    } finally {
      await conn.close()
    }
  })
}
