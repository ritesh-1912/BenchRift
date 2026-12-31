import { useEffect, useRef, useState } from 'react'
import { localDatabase } from '../../benchmark/engine'
import type { Proof } from './state'
const query =
  'SELECT service_name, AVG(duration_ms) AS mean_ms, quantile_cont(duration_ms, 0.99) AS p99_ms FROM request_logs GROUP BY service_name ORDER BY p99_ms DESC'
export default function Query({ proof, save }: { proof?: Proof; save: (p: Proof) => void }) {
  const [value, type] = useState(query.replace('0.99', '0.50')),
    [busy, wait] = useState(false),
    [note, tell] = useState('')
  const ref = useRef<AbortController | null>(null),
    latest = useRef(save)
  latest.current = save
  useEffect(() => () => ref.current?.abort(), [])
  async function run() {
    const q = value.trim().replace(/;$/, '').replace(/\s+/g, ' ').toLowerCase()
    if (![query.toLowerCase(), query.toLowerCase().replace('0.99', '0.50')].includes(q))
      return tell('Use the supplied query with 0.50 or 0.99.')
    const controller = new AbortController()
    ref.current = controller
    wait(true)
    tell('Building 40,000 sample spans…')
    try {
      const data = await localDatabase(controller.signal, async (db) => {
        const c = await db.connect()
        try {
          await c.query(
            "CREATE TABLE request_logs AS SELECT ['Gateway','Identity','Booking','Payments'][1+i%4] service_name, CASE WHEN i%4=3 AND i%200=3 THEN 8310 ELSE [12,24,48,15][1+i%4] END duration_ms FROM range(40000) t(i)",
          )
          const t = performance.now(),
            res = await c.query(q),
            ms = Math.round((performance.now() - t) * 100) / 100
          const rows = res.toArray().map((x) => x.toJSON())
          const payment = rows.find((x) => x.service_name === 'Payments')!
          return {
            ms,
            query: q,
            avg: Number(payment.mean_ms),
            tail: Number(payment.p99_ms),
            engine: await db.getVersion(),
          }
        } finally {
          await c.close()
        }
      })
      if (!controller.signal.aborted) {
        if (data.tail === 8310) {
          latest.current(data)
          tell('P99 verified.')
        } else tell('Payment median · ' + data.tail + ' ms. Try 0.99 to expose the tail.')
      }
    } catch (e) {
      tell(controller.signal.aborted ? 'Canceled' : String(e))
    } finally {
      wait(false)
    }
  }
  return (
    <div className="mc-stack">
      <h3>SQL investigation</h3>
      <p>
        In this incident sample, two in every hundred payment spans are slow. Compare the median
        (0.50) with the 99th percentile (0.99). Only these two query shapes run.
      </p>
      <textarea
        aria-label="Trace SQL"
        disabled={busy}
        value={value}
        onChange={(e) => type(e.target.value)}
      />
      <div className="ga-row">
        <button disabled={busy} onClick={() => type(query)}>
          Use P99
        </button>
        <button className="ga-primary" onClick={() => (busy ? ref.current?.abort() : run())}>
          {busy ? 'Cancel' : 'Run DuckDB'}
        </button>
      </div>
      <small role="status">{note}</small>
      {proof && (
        <div className="mc-card">
          Payments · mean {proof.avg} ms · P99 {proof.tail} ms
          <small>
            DuckDB {proof.engine} · measured query {proof.ms} ms
          </small>
        </div>
      )}
    </div>
  )
}
