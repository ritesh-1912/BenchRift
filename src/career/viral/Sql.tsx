import { useState, useEffect, useRef } from 'react'
import { localDatabase } from '../../benchmark/engine'
import { safeSQL, query, type Evidence } from './model'
export default function Sql({
  save,
  evidence,
}: {
  save: (data: Evidence) => void
  evidence?: Evidence
}) {
  const [text, type] = useState(
      evidence?.query ||
        query.replace('COUNT(*)', '____').replace('GROUP BY event_id', 'GROUP BY ____'),
    ),
    [busy, set] = useState(false),
    [error, tell] = useState('')
  const ref = useRef<AbortController | null>(null),
    latest = useRef(save)
  latest.current = save
  useEffect(() => () => ref.current?.abort(), [])
  async function run() {
    const ctrl = new AbortController()
    ref.current = ctrl
    try {
      const sql = safeSQL(text)
      set(true)
      tell('')
      const result = await localDatabase(ctrl.signal, async (db) => {
        const c = await db.connect()
        try {
          await c.query(
            'CREATE TABLE bookings AS SELECT i AS booking_id, CASE WHEN i%5<2 THEN 1842 ELSE (i*37)%997 END AS event_id FROM range(100000) t(i)',
          )
          const t = performance.now(),
            rows = await c.query(sql),
            ms = performance.now() - t
          const top = rows
            .toArray()
            .map((row) => Number(row[0] ?? row.toJSON()[rows.schema.fields[0].name]))
          if (top.length !== 10 || top[0] !== 1842) throw Error('Check the ordering.')
          return { top, ms: Math.round(ms * 100) / 100, engine: await db.getVersion(), query: sql }
        } finally {
          await c.close()
        }
      })
      if (!ctrl.signal.aborted) latest.current(result)
    } catch (e) {
      if (!ctrl.signal.aborted) tell(String(e))
    } finally {
      if (ref.current === ctrl) set(false)
    }
  }
  return (
    <div className="gv-stack">
      <h3>Find the hot event</h3>
      <p>
        100,000 sample bookings. COUNT(*) counts rows. GROUP BY event_id makes one group per show.
        Complete both blanks in this restricted SQL exercise.
      </p>
      <textarea
        aria-label="Festival SQL"
        value={text}
        onChange={(e) => type(e.target.value)}
        disabled={busy}
      />
      <div className="ga-row">
        <button onClick={() => type(query)} disabled={busy}>
          Show solution
        </button>
        <button className="ga-primary" onClick={() => (busy ? ref.current?.abort() : run())}>
          {busy ? 'Cancel' : 'Run DuckDB'}
        </button>
      </div>
      <p role="status">{error || (busy ? 'Building local catalog…' : '')}</p>
      {evidence && (
        <div className="gv-note">
          Verified · DuckDB {evidence.engine} · {evidence.ms} ms
          <p>Top event IDs · {evidence.top.join(' · ')}</p>Festival #1842 accounts for 40,000
          bookings. Cache its public details and refresh the price on change.
        </div>
      )}
    </div>
  )
}
