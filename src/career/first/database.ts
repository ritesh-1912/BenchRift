import { localDatabase } from '../../benchmark/engine'
import { orderSQL, readSQL, type Evidence } from './model'
import type { AsyncDuckDBConnection } from '@duckdb/duckdb-wasm'
const catalog = (
  rows: number,
  offset: number,
) => `SELECT i::INTEGER AS event_id, 'Nexa '||i AS title,
 ['Delhi','Mumbai','Bengaluru','Pune'][(i+${offset})%4+1] AS city,
 DATE '2026-12-01'+((i*13+${offset})%365)::INTEGER AS event_date,
 (199+(i*7+${offset})%40*25)::INTEGER AS price,
 (i%100)::INTEGER AS venue_id,(i%20)::INTEGER AS organizer_id
 FROM (SELECT ((range*65537)%${rows}) AS i FROM range(${rows}))`
type Result = { rows: string[][]; cols: string[]; plan: string; ms: number; evidence?: Evidence }
export function database(size: number) {
  const abort = new AbortController()
  let resolve!: (v: { conn: AsyncDuckDBConnection; engine: string }) => void,
    reject!: (e: unknown) => void
  const ready = new Promise<{ conn: AsyncDuckDBConnection; engine: string }>((r, j) => {
    resolve = r
    reject = j
  })
  void ready.catch(() => {})
  localDatabase(abort.signal, async (db) => {
    const conn = await db.connect()
    await conn.query(`CREATE TABLE events AS ${catalog(size, 0)};
 CREATE TABLE alternate AS ${catalog(1000, 1)};
 CREATE TABLE indexed_events AS SELECT * FROM events;
 CREATE INDEX by_id ON indexed_events(event_id);
 CREATE TABLE customers AS SELECT range customer_id,'Customer '||range AS name FROM range(10000);
 CREATE TABLE bookings AS SELECT range booking_id, range event_id,range%10000 customer_id FROM range(10000);
 CREATE TABLE payments AS SELECT range payment_id,range booking_id,799 amount FROM range(10000);
 CREATE TABLE venues AS SELECT DISTINCT venue_id,city FROM events;
 CREATE TABLE organizers AS SELECT range organizer_id,'Organizer '||range AS name FROM range(20);`)
    resolve({ conn, engine: await db.getVersion() })
    return new Promise<void>((done) =>
      abort.signal.addEventListener('abort', () => done(), { once: true }),
    )
  }).catch(reject)
  async function run(input: string, mode: string): Promise<Result> {
    const query = readSQL(input),
      { conn, engine } = await ready
    async function execute(sql: string) {
      const begin = performance.now(),
        data = await conn.query(sql)
      return {
        ms: performance.now() - begin,
        cols: data.schema.fields.map((x) => x.name),
        rows: data.toArray().map((row) => Object.values(row.toJSON()).map(String)),
      }
    }
    const got = await execute(query)
    const explain = async (sql: string) =>
      String((await conn.query('EXPLAIN ANALYZE ' + sql)).get(0)?.explain_value)
    const plan = await explain(query)
    const alternate = (sql: string) => sql.replace(/\bfrom\s+events\b/i, 'FROM alternate')
    const same = (a: typeof got, b: typeof got) =>
      JSON.stringify([a.cols, a.rows]) === JSON.stringify([b.cols, b.rows])
    if (
      !/order\s+by\s+price(?:\s+asc)?\s*,\s*event_id(?:\s+asc)?\s+limit\s+20$/i.test(query) ||
      !same(got, await execute(orderSQL)) ||
      !same(await execute(alternate(query)), await execute(alternate(orderSQL)))
    )
      return { ...got, plan }
    const lookup = (table: string, id: number) =>
      'SELECT event_id, title, price FROM ' + table + ' WHERE event_id = ' + id
    const times = [[], []] as number[][]
    for (let i = 0; i < 7; i++) {
      const pair = []
      for (const j of i % 2 ? [1, 0] : [0, 1]) {
        const item = await execute(lookup(j ? 'indexed_events' : 'events', 79 + i * 113))
        if (i) times[j].push(item.ms)
        pair.push(item)
      }
      if (!same(pair[0], pair[1]) || pair[0].rows.length !== 1)
        throw Error('Point lookup verification failed.')
    }
    const median = times.map((t) => {
      t.sort((a, b) => a - b)
      return (t[2] + t[3]) / 2
    })
    const evidence = {
      query,
      mode,
      engine,
      plan: await explain(lookup('indexed_events', 79)),
      scan: median[0],
      index: median[1],
      rows: size,
    }
    return { ...got, plan, evidence }
  }
  return { run, close: () => abort.abort() }
}
