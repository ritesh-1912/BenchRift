import { localDatabase } from '../../benchmark/engine'
import { boundary, config, sql, valid, type Config, type Proof, type NodeInfo } from './model'
import type { AsyncDuckDBConnection } from '@duckdb/duckdb-wasm'
type Result = Awaited<ReturnType<AsyncDuckDBConnection['query']>>
const rows = (table: Result, n = table.numRows) =>
  Array.from({ length: Math.min(n, table.numRows) }, (_, i) => {
    const row = table.get(i)!
    return table.schema.fields.map((f) => String(row[f.name]))
  })
const diff = (a: string[][], b: string[][]) =>
  Math.abs(a.length - b.length) +
  a.slice(0, b.length).filter((x, i) => JSON.stringify(x) !== JSON.stringify(b[i])).length
// One worker per open incident. Abort releases all WASM state, including in-flight work.
export function createLab() {
  const lifetime = new AbortController()
  let failed: (reason: unknown) => void = () => {}
  let sizeLoaded = 0
  const ready = new Promise<{ conn: AsyncDuckDBConnection; engine: string }>((resolve, reject) => {
    failed = reject
    localDatabase(lifetime.signal, async (db) => {
      resolve({ conn: await db.connect(), engine: await db.getVersion() })
      await new Promise<void>((end) =>
        lifetime.signal.addEventListener('abort', () => end(), { once: true }),
      )
    }).catch((e) => {
      reject(e)
      failed(e)
      lifetime.abort()
    })
  })
  const close = () => lifetime.abort()
  async function measure(c: Config, signal: AbortSignal, progress: (s: string) => void) {
    if (!valid(c)) throw Error('Choose a supported experiment.')
    signal.throwIfAborted()
    signal.addEventListener('abort', close, { once: true })
    try {
      return await Promise.race([
        execute(c, signal, progress),
        new Promise<never>((_, reject) => {
          failed = reject
        }),
      ])
    } catch (error) {
      close()
      throw error
    } finally {
      signal.removeEventListener('abort', close)
      failed = () => {}
    }
  }
  async function execute(
    c: Config,
    signal: AbortSignal,
    progress: (s: string) => void,
  ): Promise<Proof> {
    const { conn, engine } = await ready
    const query = (s: string) => {
      signal.throwIfAborted()
      return conn.query(s)
    }
    const { size, lab, choice } = c
    if (size !== sizeLoaded) {
      progress('Generating ' + size.toLocaleString('en-US') + ' orders…')
      await query(`CREATE OR REPLACE TABLE customers AS SELECT i::INT id, 'Fan ' || i AS name FROM range(1,${size / 5 + 1}) r(i);
 CREATE OR REPLACE TABLE orders AS SELECT i::INT id, (i//7)::INT stamp,
 CASE WHEN i%47=0 THEN NULL ELSE ((i*73)%${size / 5}+1)::INT END customer_id,
 ((i*37)%950+50)::INT amount, CASE WHEN i%3=0 THEN 'pending' ELSE 'completed' END status
 FROM range(1,${size + 1}) r(i);
 CREATE OR REPLACE TABLE products AS SELECT i::INT id FROM range(1,${size / 10 + 1}) r(i);
 CREATE OR REPLACE TABLE payments AS SELECT id AS order_id,amount FROM orders;
 CREATE OR REPLACE TABLE order_items AS SELECT id AS order_id, ((id+j)%${size / 10}+1)::INT product_id FROM orders CROSS JOIN range(2) t(j)`)
      sizeLoaded = size
    }
    const parts = sql(c).split(';\n')
    let setup = 0,
      write = 0,
      calls = 1,
      hidden = true
    if (lab === 1) {
      const start = performance.now()
      for (const ddl of parts.slice(0, -1)) await query(ddl)
      setup = performance.now() - start
      await query('BEGIN TRANSACTION')
      const insert = performance.now()
      await query(
        'INSERT INTO orders SELECT id+' +
          size +
          ',stamp,customer_id,amount,status FROM orders LIMIT 1000',
      )
      write = performance.now() - insert
      await query('ROLLBACK')
    }
    if (lab === 3) {
      await query('BEGIN TRANSACTION')
      if (c.mutation === 0)
        await query(
          'INSERT INTO orders VALUES (' + (size + 1) + ',' + (size + 1) + ",1,100,'pending')",
        )
      if (c.mutation === 1) await query('DELETE FROM orders WHERE id=' + size)
    }
    const main = lab === 0 ? parts[0] : parts.at(-1)!
    progress('Measuring SQL…')
    const start = performance.now()
    const first = await query(main)
    let actual = rows(first, 1000)
    if (lab === 0 && choice < 3) {
      if (choice === 2) {
        const map = new Map(rows(await query(parts[1])).map(([id, name]) => [id, name]))
        actual = actual.map(([id, key, v]) => [id, map.get(key) ?? 'null', v])
        calls++
      } else {
        const statement = await conn.prepare(parts[1])
        const width = choice === 1 ? 8 : 1
        for (let i = 0; i < actual.length; i += width) {
          signal.throwIfAborted()
          if (i % 100 === 0) progress('Fetching customers · ' + i + ' / 1,000')
          await Promise.all(
            actual.slice(i, i + width).map(async (row) => {
              const result = await statement.query(row[1] === 'null' ? -1 : Number(row[1]))
              row[1] = String(result.get(0)?.name ?? null)
              calls++
            }),
          )
        }
        await statement.close()
      }
    }
    const ms = performance.now() - start
    progress('Checking rows and reading the execution plan…')
    const plan = String((await query('EXPLAIN ANALYZE ' + main)).get(0)?.explain_value)
    const nodes: NodeInfo[] = []
    try {
      const raw = String(
        (await query('EXPLAIN (ANALYZE, FORMAT JSON) ' + main)).get(0)?.explain_value,
      )
      type Operator = {
        operator_name?: string
        operator_timing?: number
        operator_cardinality?: number
        extra_info?: Record<string, unknown>
        children?: Operator[]
      }
      function visit(x: Operator, depth: number) {
        if (x.operator_name && x.operator_name !== 'EXPLAIN_ANALYZE')
          nodes.push({
            depth,
            name: x.operator_name.trim(),
            rows: String(x.operator_cardinality ?? '—'),
            time:
              x.operator_timing === undefined ? '—' : (1000 * x.operator_timing).toFixed(3) + ' ms',
            detail: Object.entries(x.extra_info ?? {})
              .map(([k, v]) => k + ' · ' + v)
              .join(' / '),
          })
        for (const child of x.children ?? []) visit(child, depth + 1)
      }
      visit(JSON.parse(raw), 0)
    } catch {
      signal.throwIfAborted()
    }
    if (!nodes.length)
      for (const name of plan.match(
        /\b(?:TABLE_SCAN|SEQ_SCAN|HASH_JOIN|HASH_GROUP_BY|PERFECT_HASH_GROUP_BY|TOP_N|ORDER_BY|FILTER|PROJECTION)\b/g,
      ) ?? [])
        nodes.push({ depth: 0, name, time: '—', rows: '—', detail: 'See raw plan for details.' })
    const access = /Index Scan/i.test(plan)
      ? 'Index scan'
      : /Sequential Scan/i.test(plan)
        ? 'Sequential scan'
        : 'See raw plan'
    let expected: string[][] = []
    if (lab === 0) {
      expected = Array.from({ length: 1000 }, (_, j) => {
        const id = j + 1
        return [
          String(id),
          id % 47 === 0 ? 'null' : 'Fan ' + (((id * 73) % (size / 5)) + 1),
          String(((id * 37) % 950) + 50),
        ]
      })
    } else if (lab === 1) {
      expected = rows(
        await query('SELECT id,amount FROM orders WHERE customer_id+1=44 ORDER BY id'),
      )
    } else if (lab === 2) {
      actual = actual.slice(0, 10)
      expected = rows(
        await query(
          "SELECT customer_id, sum(amount) AS s FROM orders WHERE status <> 'pending' AND customer_id IS NOT NULL GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 10",
        ),
      )
    } else {
      const page = (id: number) =>
        Array.from({ length: 20 }, (_, i) => [
          String(id - i - 1),
          String(Math.floor((id - i - 1) / 7)),
        ])
      expected = page(boundary(c).id)
      // A second boundary that splits a timestamp group catches lucky offsets.
      const fixture = config(3, choice, size, 37, c.mutation)
      let id = boundary(fixture).id
      if (id % 7 === 0) {
        fixture.depth = 38
        id = boundary(fixture).id
      }
      hidden = diff(rows(await query(sql(fixture))), page(id)) === 0
    }
    if (lab === 3) await query('ROLLBACK')
    if (lab === 1 && choice > 0)
      await query('DROP INDEX by_customer; DROP INDEX IF EXISTS by_amount')
    const firstWrong = expected.findIndex(
      (row, k) => JSON.stringify(row) !== JSON.stringify(actual[k]),
    )
    const describe = (row: string[] | undefined) =>
      row?.map((x) => (x === 'null' ? 'Guest' : x)).join(' / ') ?? 'Missing row'
    return {
      firstDifference:
        firstWrong < 0
          ? undefined
          : {
              position: firstWrong + 1,
              expected: describe(expected[firstWrong]),
              actual: describe(actual[firstWrong]),
            },
      nodes,
      c,
      ms,
      setup,
      write,
      plan,
      access,
      rows: actual.slice(0, 20),
      total: first.numRows,
      mismatch: diff(actual, expected),
      calls,
      engine,
      hidden,
    }
  }
  return {
    measure,
    close,
    get closed() {
      return lifetime.signal.aborted
    },
  }
}
