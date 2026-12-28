import { useRef, useState, useEffect } from 'react'
import { Database, Download } from 'lucide-react'
import { downloadJSON } from './projects'
type Result = Awaited<ReturnType<typeof import('./chargeSQL').measureCharge>>
export function ChargeSQLLab() {
  const [first, choose] = useState<2499 | 4999>(2499),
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
      const { measureCharge } = await import('./chargeSQL')
      save(await measureCharge(first, c.signal))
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
        Two connections check the same empty ledger. Compare unprotected inserts with an atomic
        claim, then change the retry amount. The first run loads about 36 MB of local database code.
      </p>
      <div className="lp-row">
        <select
          aria-label="Retry amount"
          value={first}
          disabled={busy}
          onChange={(e) => {
            choose(+e.target.value as typeof first)
            save(undefined)
            say('')
          }}
        >
          <option value="2499">Same amount · ₹2,499</option>
          <option value="4999">Changed amount · ₹4,999</option>
        </select>
        <button className="btn primary" onClick={busy ? () => ctrl.current?.abort() : start}>
          {busy ? 'Cancel SQL' : 'Run local SQL'}
        </button>
      </div>
      <strong role="status">{status}</strong>
      {result && (
        <>
          <h2>
            {first === 2499 ? 'Receipt CH-01 reused' : 'Changed amount rejected'} · one payment
          </h2>
          <p>
            DuckDB {result.version} · The unsafe ledger recorded ₹4,998. The protected table kept
            one ₹2,499 payment after a conflicting update and rollback. Timings include the worker
            round trip. A unique database row alone cannot prevent a second external debit.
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
          <button className="btn" onClick={() => downloadJSON(result, 'benchrift-charge-sql')}>
            <Download />
            Export SQL measurements
          </button>
        </>
      )}
    </div>
  )
}
