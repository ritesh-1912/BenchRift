/// <reference types="vite/client" />
import * as duckdb from '@duckdb/duckdb-wasm'
import workerUrl from '@duckdb/duckdb-wasm/dist/duckdb-browser-eh.worker.js?url'
import wasmUrl from '@duckdb/duckdb-wasm/dist/duckdb-eh.wasm?url'
import { names, type Strategy } from '../model'
import {
  batchSize,
  catalogSQL,
  checkResult,
  lookupSQL,
  order,
  validate,
  workload,
  type Config,
  type Progress,
  type Report,
  type Samples,
} from './experiment'

type Product = { sku: number; cents: number }
type Connection = duckdb.AsyncDuckDBConnection

async function lookup(conn: Connection, indexed: boolean, sku: number): Promise<Product> {
  const result = await conn.query(lookupSQL(indexed, sku))
  const row = result.get(0)
  if (result.numRows !== 1 || !row)
    throw new Error('A product was missing or duplicated. Run discarded.')
  return { sku: row.sku, cents: row.cents }
}

async function plan(conn: Connection, indexed: boolean) {
  const profile = await conn.query('EXPLAIN ANALYZE ' + lookupSQL(indexed, 43))
  return String(profile.get(0)?.explain_value)
}

async function measure(
  db: duckdb.AsyncDuckDB,
  config: Config,
  update: (p: Progress) => void,
  signal: AbortSignal,
): Promise<Report> {
  const engine = await db.getVersion()
  const conn = await db.connect()
  update({ label: 'Building the catalog and index', completed: 0 })
  const start = performance.now()
  await conn.query(catalogSQL(config.rows))
  const setupMs = performance.now() - start
  const plans = { scan: await plan(conn, false), index: await plan(conn, true) }
  if (!/Sequential Scan/i.test(plans.scan) || !/Index Scan/i.test(plans.index))
    throw new Error('DuckDB did not confirm both access paths. No comparison was recorded.')

  // This cache is an application-side snapshot. Misses use the indexed table.
  const filling = performance.now()
  const cache = new Map<number, Product>()
  for (const { hot, sku } of workload(config, 0)) {
    if (hot) cache.set(sku, await lookup(conn, true, sku))
  }
  const prefillMs = performance.now() - filling
  const samples: Samples = { scan: [], index: [], cache: [] }
  let checked = 0,
    cacheHits = 0,
    completed = 0
  async function runBatch(key: Strategy, round: number) {
    const requests = workload(config, round)
    const results: Product[] = []
    let hits = 0
    const before = performance.now()
    for (const { sku } of requests) {
      const saved = key === 'cache' ? cache.get(sku) : undefined
      if (saved) hits++
      results.push(saved ?? (await lookup(conn, key !== 'scan', sku)))
    }
    const elapsed = performance.now() - before
    // Validate outside the timer. The same independent rule checks all three paths.
    results.forEach(({ sku, cents }, i) => checkResult(requests[i].sku, sku, cents))
    if (key === 'cache' && hits !== config.hits / 5) throw new Error('Unexpected cache hit count.')
    if (round > 0) {
      samples[key].push(elapsed / batchSize)
      cacheHits += hits
      checked += results.length
      completed++
    }
  }

  for (let round = 0; round <= config.rounds; round++) {
    for (const key of order(round)) {
      signal.throwIfAborted()
      update({
        label: round
          ? 'Round ' + round + ' of ' + config.rounds + ' · ' + names[key]
          : 'Warming up all three strategies',
        completed,
      })
      await runBatch(key, round)
    }
  }
  await conn.close()
  return {
    config,
    engine,
    created: new Date().toISOString(),
    plans,
    setupMs,
    prefillMs,
    samples,
    cacheHits,
    checked,
  }
}

// One disposable worker per run. Killing it releases the in-memory database,
// including when a user cancels during startup or a long SQL operation.
export async function benchmark(
  config: Config,
  update: (p: Progress) => void,
  signal: AbortSignal,
) {
  validate(config)
  return localDatabase(signal, (db) => measure(db, config, update, signal))
}

export async function localDatabase<T>(
  signal: AbortSignal,
  run: (db: duckdb.AsyncDuckDB) => Promise<T>,
) {
  signal.throwIfAborted()
  const worker = new Worker(workerUrl)
  const db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), worker)
  const stop = new AbortController()
  try {
    const interrupted = new Promise<never>((_, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { signal: stop.signal })
      worker.addEventListener(
        'error',
        () => reject(new Error('Database worker stopped. Try a smaller catalog.')),
        { signal: stop.signal },
      )
    })
    return await Promise.race([
      db.instantiate(wasmUrl).then(() => {
        signal.throwIfAborted()
        return run(db)
      }),
      interrupted,
    ])
  } finally {
    stop.abort()
    await db.terminate()
  }
}
