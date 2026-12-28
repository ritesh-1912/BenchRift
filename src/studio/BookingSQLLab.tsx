import { useRef, useState, useEffect } from 'react'
import { Database, Download } from 'lucide-react'
import { downloadJSON } from './projects'
type Result = Awaited<ReturnType<typeof import('./bookingSQL').measureBooking>>
export function BookingSQLLab() {
  const [first, choose] = useState<'Asha' | 'Dev'>('Asha'),
    [result, save] = useState<Result>(),
    [status, say] = useState(''),
    [busy, work] = useState(false)
  const ctrl = useRef<AbortController | null>(null)
  useEffect(() => () => ctrl.current?.abort(), [])
  async function start() {
    const c = new AbortController()
    ctrl.current = c
    save(undefined)
    work(true)
    say('Starting DuckDB locally…')
    const timer = setTimeout(() => c.abort(), 90000)
    try {
      const { measureBooking } = await import('./bookingSQL')
      save(await measureBooking(first, c.signal))
      say('All SQL checks passed')
    } catch (e) {
      say(c.signal.aborted ? 'Measurement stopped.' : String(e))
    } finally {
      clearTimeout(timer)
      work(false)
    }
  }
  return (
    <div className="bk-pad">
      <h2>
        <Database />
        SQL Lab · measured locally
      </h2>
      <p>
        Two DuckDB connections read H12 at version 17. Change who writes first. Check conditional
        updates, a duplicate ticket, conflicting updates to H11 and a rollback. The first run loads
        about 36 MB of database code.
      </p>
      <div className="lp-row">
        <select
          aria-label="First writer"
          value={first}
          disabled={busy}
          onChange={(e) => {
            choose(e.target.value as typeof first)
            save(undefined)
            say('')
          }}
        >
          <option value="Asha">Asha first</option>
          <option value="Dev">Dev first</option>
        </select>
        <button className="btn primary" onClick={busy ? () => ctrl.current?.abort() : start}>
          {busy ? 'Cancel SQL' : 'Run local SQL'}
        </button>
      </div>
      <strong role="status">{status}</strong>
      {result && (
        <>
          <h2>{first} owns H12 · one ticket</h2>
          <p>
            DuckDB {result.version} · Both reads succeeded. Only the first reservation changed the
            row. The second writer received zero rows. Times include the local worker round trip.
            Distributed locks and payments are simulated separately.
          </p>
          {result.steps.map((s, i) => (
            <details key={i}>
              <summary>
                {s.connection} · {s.label} · {s.ms.toFixed(2)} ms
              </summary>
              <pre>{s.sql}</pre>
              <p>{s.result}</p>
            </details>
          ))}
          <button className="btn" onClick={() => downloadJSON(result, 'benchrift-booking-sql')}>
            <Download />
            Export SQL measurements
          </button>
        </>
      )}
    </div>
  )
}
