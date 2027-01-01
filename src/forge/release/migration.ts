export const sql = [
  "CREATE TABLE customers(id INTEGER, full_name VARCHAR); INSERT INTO customers VALUES (1,'Aarav Sharma'), (2,'Mira Sen')",
  'ALTER TABLE customers ADD COLUMN first_name VARCHAR; ALTER TABLE customers ADD COLUMN last_name VARCHAR',
  "INSERT INTO customers VALUES (3,'Lee Park','Lee','Park')",
  "UPDATE customers SET first_name = CASE id WHEN 1 THEN 'Aarav' ELSE 'Mira' END, last_name = CASE id WHEN 1 THEN 'Sharma' ELSE 'Sen' END WHERE id IN (1,2)",
  "SELECT count(*) FROM customers WHERE full_name IS DISTINCT FROM first_name || ' ' || last_name",
  'ALTER TABLE customers DROP COLUMN full_name',
]
export const migrationSteps = [
  'Original',
  'Expand',
  'Dual write',
  'Backfill',
  'Verify readers',
  'Contract',
]
export async function verify(stage: number, signal: AbortSignal) {
  const { localDatabase } = await import('../../benchmark/engine')
  return localDatabase(signal, async (db) => {
    const conn = await db.connect()
    try {
      let drift = -1
      for (let i = 0; i <= stage; i++) {
        signal.throwIfAborted()
        const rows = await conn.query(sql[i])
        if (i === 4) {
          drift = Number(rows.toArray()[0].toArray()[0])
          if (drift) throw Error('Reader mismatch. Contract blocked.')
        }
      }
      async function check(expr: string) {
        try {
          const data = await conn.query('SELECT ' + expr + ' AS display FROM customers ORDER BY id')
          const rows = Array.from(data, (r) => String(r.display ?? 'MISSING'))
          return {
            ok:
              rows.join('|') ===
              (stage < 2 ? 'Aarav Sharma|Mira Sen' : 'Aarav Sharma|Mira Sen|Lee Park'),
            log: rows.join(' · '),
          }
        } catch (e) {
          const msg = String(e)
          if (!msg.includes('Binder Error')) throw e
          return { ok: false, log: msg.split('\n')[0] }
        }
      }
      const old = await check('full_name'),
        next = await check("first_name || ' ' || last_name")
      return { stage, old, next, drift, engine: await db.getVersion() }
    } finally {
      await conn.close()
    }
  })
}
export type Proof = Awaited<ReturnType<typeof verify>>
