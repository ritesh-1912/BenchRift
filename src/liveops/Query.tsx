import { useEffect, useRef, useState } from 'react'
import { clock, type Frame } from './engine.ts'
const sql = `SELECT
  min(t) FILTER (WHERE retries > 0) AS retry_at,
  min(t) FILTER (WHERE busy >= capacity) AS full_at,
  min(t) FILTER (WHERE blocked > 0) AS blocked_at
FROM checkout_log`
export default function Query({
  frames,
  t,
  pause,
}: {
  frames: Frame[]
  t: number
  pause: () => void
}) {
  const task = useRef<AbortController | null>(null)
  const [result, show] = useState('')
  useEffect(() => {
    show('')
    return () => task.current?.abort()
  }, [frames, t])
  async function run() {
    pause()
    task.current?.abort()
    const controller = new AbortController()
    task.current = controller
    const { signal } = controller
    show('Running DuckDB…')
    try {
      const { localDatabase } = await import('../benchmark/engine')
      const message = await localDatabase(signal, async (db) => {
        const conn = await db.connect()
        try {
          const values = frames
            .slice(0, t + 1)
            .map((x) => '(' + [x.t, x.extra, x.used, x.pool, x.blocked].join(',') + ')')
          await conn.query(
            'CREATE TABLE checkout_log (t INT, retries INT, busy INT, capacity INT, blocked INT)',
          )
          await conn.query('INSERT INTO checkout_log VALUES ' + values.join(','))
          const row = (await conn.query(sql)).get(0)
          if (!row) throw Error('Missing aggregate')
          const at = (x: number | null) => (x === null ? 'none' : clock(x))
          return (
            'First retry ' +
            at(row.retry_at) +
            ' · Full pool ' +
            at(row.full_at) +
            ' · First blocked order ' +
            at(row.blocked_at)
          )
        } finally {
          await conn.close()
        }
      })
      if (!signal.aborted) show(message)
    } catch {
      if (!signal.aborted) show('Could not run DuckDB. Try again or inspect the log entries below.')
    }
  }
  return (
    <details className="lo-query">
      <summary>Which signal changed first? · SQL lab</summary>
      <p>
        MIN finds the earliest second matching each condition. This query reads all seconds through
        the playhead, independent of the filters below. Running it pauses the clock.
      </p>
      <pre tabIndex={0}>{sql}</pre>
      <button onClick={run} disabled={result === 'Running DuckDB…'}>
        Run local SQL
      </button>
      <p role="status">{result}</p>
    </details>
  )
}
