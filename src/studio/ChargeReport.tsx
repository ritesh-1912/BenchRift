import { useRef, useEffect } from 'react'
import { X, Printer, Download } from 'lucide-react'
import { ms, money } from './chargePlan'
import type { ChargeRun } from './charge'
import { downloadJSON } from './projects'
export function explain({ stats: s, input }: ChargeRun) {
  if (s.duplicates) {
    if (s.refunded && !s.extra)
      return 'Refunds corrected the excess. The original duplicate debits are still in the history.'
    if (input.lesson === 1)
      return 'Two requests raced. Use an atomic claim so only one can reach the provider.'
    if (input.lesson === 3)
      return 'A late replay reached the provider after key expiry. Use a durable order record.'
    if (input.lesson === 4)
      return 'Repeated deliveries and retries caused excess debits. Protect both the worker and the provider.'
    return 'Money moved before checkout got confirmation. Check the original payment before taking money again.'
  }
  if (s.missing)
    return 'Some orders have no receipt. Look for lost responses and recover unknown payments.'
  if (s.unresolved) return 'Reconcile the receipts and amounts with the provider.'
  if (input.lesson === 1 && s.calls > 1)
    return 'Provider keys prevented an extra charge. An atomic claim can also prevent the second call.'
  if (input.lesson === 2 && !s.recovered)
    return 'The debit is safe. Try checking uncertain payments to recover the original transaction.'
  return 'Each completed purchase has one debit and one receipt. Compare deliveries, worker runs and provider calls.'
}
export function ChargeReport({ runs, close }: { runs: (ChargeRun | null)[]; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  const data = runs.flatMap((r, i) => (r ? [{ ...r, branch: 'ABC'[i] }] : []))
  const rows: [string, (s: ChargeRun['stats']) => number | string][] = [
    ['Orders', (s) => s.count],
    ['Requests', (s) => s.requests],
    ['Deliveries', (s) => s.deliveries],
    ['Worker runs', (s) => s.executions],
    ['Provider calls', (s) => s.calls],
    ['Debits', (s) => s.charges],
    ['Duplicate debits', (s) => s.duplicates],
    ['Receipts', (s) => s.receipts],
    ['Completed', (s) => s.completed],
    ['Missing receipts', (s) => s.missing],
    ['Unresolved', (s) => s.unresolved],
    ['Reused results', (s) => s.reused],
    ['Blocked deliveries', (s) => s.blocked],
    ['Conflicts', (s) => s.conflicts],
    ['Recovered', (s) => s.recovered],
    ['Peak app keys', (s) => s.peakKeys],
    ['Total debited', (s) => money(s.charged)],
    ['Refunded', (s) => money(s.refunded)],
    ['Excess debit', (s) => money(s.extra)],
    ['P95 confirmation', (s) => ms(s.p95)],
  ]
  return (
    <dialog
      ref={ref}
      className="lp-report tr-report bk-report"
      aria-label="Payment report"
      onCancel={close}
    >
      <div className="bk-between">
        <h2>Payment report</h2>
        <button className="icon" aria-label="Close report" onClick={close}>
          <X />
        </button>
      </div>
      {data.map((r) => (
        <p key={r.branch}>
          <strong>
            {r.branch} · {r.input.p.method}
            {r.input.guard !== undefined ? ' + guard after ' + ms(r.input.guard) : ''} ·{' '}
            {r.stats.duplicates || r.stats.unresolved || r.stats.missing
              ? 'Unsafe'
              : r.stats.won
                ? 'Passed'
                : r.input.custom || r.input.free
                  ? 'Free play'
                  : 'Review'}
          </strong>
          <br />
          {explain(r)}
        </p>
      ))}
      <table>
        <thead>
          <tr>
            <th>Full replay</th>
            {data.map((r) => (
              <th key={r.branch}>{r.branch}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, read]) => (
            <tr key={label}>
              <td>{label}</td>
              {data.map((r) => (
                <td key={r.branch}>{read(r.stats)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        P95 covers completed orders from arrival to first receipt. The report includes full
        simulated totals and the selected order’s trace for each branch. A refund cannot erase a
        duplicate.
      </p>
      <button
        className="btn primary"
        onClick={() =>
          downloadJSON(
            {
              model: 'benchrift-charge-1',
              simulated: true,
              runs: data.map(({ branch, input, stats, focus, attempts, trace }) => ({
                branch,
                input,
                stats,
                focus,
                attempts,
                trace,
              })),
            },
            'benchrift-charge',
          )
        }
      >
        <Download />
        Export report
      </button>
      <button className="btn" onClick={() => window.print()}>
        <Printer /> Print / PDF
      </button>
    </dialog>
  )
}
