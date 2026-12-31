import { useState, useRef, useEffect } from 'react'
import { localDatabase } from '../../benchmark/engine'
import type { Tools } from './Command'
const filter = ' WHERE customer_id = 84291 AND booking_day >= 180 ORDER BY booking_id'
const queries = [
  'SELECT * FROM bookings',
  'SELECT booking_id, amount FROM bookings',
  'SELECT booking_id, amount FROM recent',
].map((q) => q + filter)
export function Benchmark({ a, patch }: Tools) {
  const [busy, wait] = useState(false),
    [note, say] = useState(''),
    [i, select] = useState(0)
  const ref = useRef<AbortController | null>(null)
  useEffect(() => () => ref.current?.abort(), [])
  async function run() {
    const c = new AbortController()
    ref.current = c
    wait(true)
    say('Building 200,000 sample bookings…')
    try {
      const proof = await localDatabase(c.signal, async (db) => {
        const con = await db.connect()
        try {
          await con.query(
            "CREATE TABLE bookings AS SELECT i::INT booking_id, CASE WHEN i%1000=0 THEN 84291 ELSE i%50000 END customer_id, i%365 booking_day, (1000+i%5000)::INT amount, repeat('ticket',20) details FROM range(200000) t(i)",
          )
          await con.query(
            'CREATE TABLE recent AS SELECT * FROM bookings WHERE booking_day>=180 ORDER BY customer_id',
          )
          const ms = [],
            values = []
          for (const q of queries) {
            const start = performance.now(),
              res = await con.query(q)
            const rows = res.toArray().map((x) => {
              const v = x.toJSON()
              return [Number(v.booking_id), Number(v.amount)]
            })
            ms.push(Math.round((performance.now() - start) * 100) / 100)
            values.push(rows)
          }
          const first = values[0]
          if (!first.length || !values.every((x) => JSON.stringify(x) === JSON.stringify(first)))
            throw Error('Booking results disagree')
          return {
            ms,
            rows: first.length,
            total: first.reduce((s, x) => s + x[1], 0),
            engine: await db.getVersion(),
          }
        } finally {
          await con.close()
        }
      })
      if (!c.signal.aborted) {
        patch({ proof })
        say('')
      }
    } catch (e) {
      if (!c.signal.aborted) say(String(e))
    } finally {
      wait(false)
    }
  }
  return (
    <div className="nc-box">
      <h3>Booking lookup · DuckDB</h3>
      <p>
        Find the same customer’s recent tickets three ways. Projection reads fewer columns. The hot
        table holds only recent rows sorted by customer.
      </p>
      <div className="ga-row">
        {['Full rows', 'Projection', 'Hot table'].map((x, j) => (
          <button key={x} aria-pressed={i === j} onClick={() => select(j)}>
            {x}
            {a.proof ? ' · ' + a.proof.ms[j] + ' ms' : ''}
          </button>
        ))}
      </div>
      <pre>{queries[i]}</pre>
      <button disabled={busy || a.history.length === 5} onClick={run}>
        Benchmark three queries
      </button>
      {busy && (
        <button
          onClick={() => {
            ref.current?.abort()
            say('Canceled')
          }}
        >
          Cancel
        </button>
      )}
      <div role="status">{note}</div>
      {a.proof && <b>Rows verified · {a.proof.rows} matching IDs and amounts</b>}
      <small>
        200,000 synthetic rows · one local timing per query, including transfer and decoding. Table
        construction excluded.
      </small>
    </div>
  )
}
