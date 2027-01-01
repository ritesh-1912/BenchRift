import { localDatabase } from '../../benchmark/engine'
import { codeOk, sql, type Design, codeKey } from './model'
export async function experiment(d: Design, signal: AbortSignal) {
  if (!codeOk(d, 2))
    throw Error(
      'Match the guarded update. Increment the version and check version 42 in the same statement.',
    )
  if (!codeOk(d, 0) || !codeOk(d, 1)) throw Error('Repair deletion and version checks first.')
  return localDatabase(signal, async (db) => {
    const c = await db.connect()
    const engine = await db.getVersion()
    await c.query(
      "CREATE TABLE tickets AS SELECT i::INT AS id, 42::INT AS version, 'ACTIVE' AS status FROM range(1, 10001) t(i)",
    )
    const read = async () =>
      (await c.query('SELECT version,status FROM tickets WHERE id=4824')).get(0)!
    const old = await read()
    const started = performance.now()
    // Rebuild from the allowlist. No editor text is executed directly.
    for (let i = 0; i < 2; i++) await c.query(sql[1])
    const current = await read()
    const changed = (
      await c.query(
        "SELECT count(*)::INT AS n FROM tickets WHERE version=43 AND status='CANCELLED'",
      )
    ).get(0)!.n
    const databaseMs = performance.now() - started
    if (
      old.version !== 42 ||
      current.version !== 43 ||
      current.status !== 'CANCELLED' ||
      changed !== 1
    )
      throw Error('Cancellation verification failed.')
    await c.close()
    signal.throwIfAborted()
    const worker = new Worker(new URL('./proof.worker.ts', import.meta.url), { type: 'module' })
    const cleanup = new AbortController()
    try {
      const { cacheMs, hits, refused, correct } = await new Promise<{
        cacheMs: number
        hits: number
        refused: number
        correct: number
      }>((resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { signal: cleanup.signal })
        worker.onmessage = (e) => resolve(e.data)
        worker.onerror = () => reject(Error('Map worker unavailable. Retry the experiment.'))
        worker.postMessage({
          d: { late: d.late, ttl: d.ttl },
          old: old.version,
          current: current.version,
        })
      })
      if (refused !== 10000 || hits !== 10000 || correct !== 10000)
        throw Error('One or more version or expiry checks failed.')
      return {
        engine,
        databaseMs,
        cacheMs,
        hits,
        refused,
        correct,
        changed,
        key: codeKey(d),
        late: d.late,
        ttl: d.ttl,
      }
    } finally {
      cleanup.abort()
      worker.terminate()
    }
  })
}
