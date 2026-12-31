import { localDatabase } from '../../benchmark/engine'
import { codeCheck, type Proof } from './model'
import { useRef, useState, useEffect } from 'react'
export default function Verify({ sql, save }: { sql: string; save: (r: Proof) => void }) {
  const [size, resize] = useState(10000),
    [busy, wait] = useState(false),
    [msg, tell] = useState('')
  const ref = useRef<AbortController | null>(null),
    latest = useRef(save)
  latest.current = save
  useEffect(() => () => ref.current?.abort(), [])
  async function run() {
    if (!codeCheck(2, sql))
      return tell(
        'Use the LEFT JOIN template. Check missing and unconfirmed bookings and order by payment ID.',
      )
    const ctrl = new AbortController()
    ref.current = ctrl
    wait(true)
    tell('Preparing synthetic records…')
    try {
      const proof = await localDatabase(ctrl.signal, async (db) => {
        const c = await db.connect()
        try {
          await c.query(`CREATE TABLE payments AS SELECT i id, i booking_id, 'SUCCESS' AS status, 1500 AS price FROM range(1,${size + 1}) t(i);
 CREATE TABLE bookings AS SELECT id, CASE WHEN id%1000=1 THEN 'PENDING' ELSE 'CONFIRMED' END AS status FROM payments WHERE id%1000<>0`)
          const t = performance.now(),
            table = await c.query(sql),
            ms = Math.round((performance.now() - t) * 100) / 100
          const ids = table.toArray().map((r) => Number(r.toJSON().id))
          if (ids.length !== size / 500)
            throw Error('The reconciliation count differs from the fixture.')
          await c.query(`INSERT INTO bookings SELECT p.id,'CONFIRMED' FROM payments p ANTI JOIN bookings b ON p.booking_id=b.id;
 UPDATE bookings SET status='CONFIRMED' WHERE status='PENDING';
 CREATE TABLE prices AS SELECT id,1200 base_price,216 tax,84 service_fee FROM payments`)
          const mismatches =
            (await c.query(sql)).numRows +
            (
              await c.query(
                'SELECT id FROM payments JOIN prices USING (id) WHERE price <> base_price+tax+service_fee',
              )
            ).numRows
          return {
            rows: size,
            engine: await db.getVersion(),
            sql,
            ms,
            found: ids.length,
            ids: ids.slice(0, 6),
            mismatches,
          }
        } finally {
          await c.close()
        }
      })
      if (!ctrl.signal.aborted) {
        latest.current(proof)
        tell('Verified repairs in a temporary database.')
      }
    } catch (e) {
      tell(ctrl.signal.aborted ? 'Canceled.' : String(e))
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <div className="ga-row">
        <select
          disabled={busy}
          aria-label="Sample rows"
          value={size}
          onChange={(e) => resize(+e.target.value)}
        >
          {[10000, 100000, 1000000].map((x) => (
            <option key={x} value={x}>
              {x.toLocaleString()} rows
            </option>
          ))}
        </select>
        <button className="ga-primary" onClick={() => (busy ? ref.current?.abort() : run())}>
          {busy ? 'Cancel' : 'Run reconciliation'}
        </button>
      </div>
      <small role="status">{msg}</small>
    </>
  )
}
