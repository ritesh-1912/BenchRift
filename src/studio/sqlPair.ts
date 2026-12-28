import type { AsyncDuckDB } from '@duckdb/duckdb-wasm'
export async function sqlPair(db: AsyncDuckDB, signal: AbortSignal) {
  const a = await db.connect(),
    b = await db.connect(),
    version = await db.getVersion()
  const steps: { sql: string; label: string; result: string; ms: number; connection: string }[] = []

  async function query(conn: typeof a, label: string, sql: string, expected?: RegExp) {
    signal.throwIfAborted()
    const t = performance.now()
    let result = ''
    try {
      const data = await conn.query(sql)
      result = data.numRows
        ? data
            .toArray()
            .slice(0, 3)
            .map((r: any) => Object.values(r.toJSON()).join(' · '))
            .join(', ')
        : '0 rows'
    } catch (e) {
      if (!expected || !expected.test(String(e))) throw e
      result = String(e).split('\n')[0]
    }
    steps.push({
      sql,
      label,
      result,
      ms: performance.now() - t,
      connection: conn === a ? 'A' : 'B',
    })
    return result
  }
  const check = (value: string, expected: string) => {
    if (value !== expected) throw Error('Expected ' + expected + ' but received ' + value)
  }
  return { a, b, version, steps, query, check }
}
