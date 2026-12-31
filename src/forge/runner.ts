import { localDatabase } from '../benchmark/engine'
import { statement, verify, solution, type Row, type Proof } from './model'

export async function execute(
  sql: string,
  bench: boolean,
  signal: AbortSignal,
  status: (s: string) => void,
) {
  const patch = statement(sql)
  return localDatabase(signal, async (db) => {
    const conn = await db.connect()
    const engine = await db.getVersion()
    const query = async (q: string) => {
      signal.throwIfAborted()
      const t = await conn.query(q)
      return t
    }
    await query(
      "CREATE TABLE customers AS SELECT i::INT id, 'Fan '||i AS name FROM range(1,24) t(i)",
    )
    const samples: number[][] = [[], [], []],
      large: number[][] = [[], []]
    for (const size of [32, 10000]) {
      await query(
        `CREATE OR REPLACE TABLE orders AS SELECT i::INT id, (500+i*37%9000)::INT amount, (CASE WHEN i%8=0 THEN 99 ELSE i*7%23+1 END)::INT customer_id FROM range(1,${size + 1}) t(i)`,
      )
      async function run(k: number) {
        const start = performance.now()
        const rows: Row[] = []
        if (!k) {
          const orders = await query('SELECT id, amount, customer_id FROM orders')
          for (const o of orders) {
            const t = await query('SELECT name FROM customers WHERE id = ' + o.customer_id)
            rows.push({ id: o.id, amount: o.amount, name: t.get(0)?.name ?? null })
          }
        } else {
          const result = await query(k === 1 ? patch : solution)
          const fields = result.schema.fields
            .map((f) => f.name)
            .sort()
            .join(',')
          if (fields !== 'amount,id,name')
            throw Error('Return only three columns — id, amount and name. Got ' + fields + '.')
          for (const row of result) rows.push({ id: row.id, amount: row.amount, name: row.name })
        }
        const elapsed = performance.now() - start
        verify(rows, size)
        return elapsed
      }
      status('Checking ' + size.toLocaleString('en-US') + ' orders…')
      await run(1)
      if (!bench) continue
      await run(2)
      if (size === 32) await run(0)
      for (let round = 0; round < 3; round++) {
        status('Round ' + (round + 1) + ' / 3 · ' + size.toLocaleString('en-US') + ' orders')
        const list = size === 32 ? [0, 1, 2] : [1, 2]
        for (let j = 0; j < list.length; j++) {
          const k = list[(j + round) % list.length]
          const elapsed = await run(k)
          if (size === 32) samples[k].push(elapsed)
          else large[k - 1].push(elapsed)
        }
      }
    }
    await conn.close()
    return { sql, engine, samples, large, timestamp: new Date().toISOString() } satisfies Proof
  })
}
