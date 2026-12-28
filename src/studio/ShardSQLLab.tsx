import { useState, useRef, useEffect } from 'react'
import { Database, Download } from 'lucide-react'
import { downloadJSON } from './projects'
import { shard } from './shardPlan'
type Result = Awaited<ReturnType<typeof import('./shardSQL').measureShards>>
const time = (n: number) => n.toFixed(2) + ' ms'
export function ShardSQLLab() {
  const [rows, count] = useState(100000),
    [plan, choose] = useState('Range'),
    [sync, repair] = useState(true)
  const [result, save] = useState<Result>(),
    [status, say] = useState(''),
    [busy, work] = useState(false)
  const worker = useRef<AbortController | null>(null)
  useEffect(() => () => worker.current?.abort(), [])
  async function start() {
    const controller = new AbortController()
    worker.current = controller
    work(true)
    save(undefined)
    say('Starting local DuckDB…')
    const timer = setTimeout(() => controller.abort(), 120000)
    try {
      const { measureShards } = await import('./shardSQL')
      save(await measureShards(rows, plan, sync, controller.signal, say))
      say('12 lookups checked · one warm-up and three timed rounds per path.')
    } catch (e) {
      say(controller.signal.aborted ? 'Local measurement stopped.' : String(e))
    } finally {
      clearTimeout(timer)
      work(false)
    }
  }
  return (
    <section className="sd-pad">
      <h2>
        <Database /> SQL Lab · measured on this device
      </h2>
      <p>
        Build three local tables, query customer 1042 and copy the source table. A change arrives
        just after copying. Compare both tables in both directions to catch outdated and duplicate
        rows. This separate experiment loads about 36 MB of local DuckDB code.
      </p>
      <div className="lp-row">
        <select
          aria-label="SQL rows"
          value={rows}
          disabled={busy}
          onChange={(e) => {
            count(+e.target.value)
            save(undefined)
          }}
        >
          {[10000, 100000, 1000000].map((n) => (
            <option key={n} value={n}>
              {n.toLocaleString('en-US')} rows
            </option>
          ))}
        </select>
        <select
          aria-label="SQL partitioning"
          value={plan}
          disabled={busy}
          onChange={(e) => {
            choose(e.target.value)
            save(undefined)
          }}
        >
          {['Range', 'Hash', 'Region'].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <label className="sd-check">
          <input
            type="checkbox"
            checked={sync}
            disabled={busy}
            onChange={(e) => {
              repair(e.target.checked)
              save(undefined)
            }}
          />
          Replay late change
        </label>
        <button className="btn primary" onClick={busy ? () => worker.current?.abort() : start}>
          {busy ? 'Cancel measurement' : 'Run local SQL'}
        </button>
      </div>
      <p role="status">{status}</p>
      {result && (
        <>
          <h2>
            DuckDB {result.version} · {result.plan} · source {shard(result.owner)}
          </h2>
          <p>
            {result.counts
              .map((v, n) => 'Shard ' + shard(n) + ' · ' + v.toLocaleString('en-US') + ' rows')
              .join('  /  ')}
          </p>
          <div className="sd-metrics">
            {result.samples.map((samples, n) => (
              <div key={n}>
                <small>{['Single table', 'Targeted', 'All shards'][n]}</small>
                <b>{time([...samples].sort((a, b) => a - b)[1])}</b>
              </div>
            ))}
          </div>
          <p>
            Median elapsed time per lookup including the worker round trip. Timings vary by device.
            A local table comparison cannot predict distributed latency.
          </p>
          <p>
            Generation {time(result.setup)} · Regional totals {time(result.report)} · Copy{' '}
            {time(result.copy)} · Verify {time(result.after.ms)}
          </p>
          <h2 className={result.after.missing ? 'lp-red' : 'lp-green'}>
            {result.after.missing ? 'Mismatch found' : 'Copies match'}
          </h2>
          <p>
            Before replay, the destination lacks one current row and holds its old version.{' '}
            {result.sync ? 'Replayed in ' + time(result.repair!) + '. ' : ''}Final check ·{' '}
            {result.after.missing} missing · {result.after.extra} extra.
          </p>
          <details>
            <summary>Executed SQL and targeted query profile</summary>
            <pre>{result.sql.join(';\n\n') + '\n\n' + result.profile}</pre>
          </details>
          <div>
            <button className="btn" onClick={() => downloadJSON(result, 'benchrift-shard-sql')}>
              <Download />
              Export measurements
            </button>
          </div>
        </>
      )}
    </section>
  )
}
