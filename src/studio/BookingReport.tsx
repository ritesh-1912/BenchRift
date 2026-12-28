import { useRef, useEffect } from 'react'
import { X, Printer, Download } from 'lucide-react'
import { ms, seat } from './bookingPlan'
import type { BookingResult } from './booking'
import { downloadJSON } from './projects'
export function explain({ stats: s, input }: BookingResult) {
  if (s.pending || s.unclean)
    return s.deadlocks
      ? 'A circular wait keeps both transactions open. Use ordered locks or roll back one transaction.'
      : 'Some work is still pending. Inspect timeouts and abandoned locks.'
  if (s.excess) {
    if (s.stale > s.blocked)
      return 'An old lease expired. The worker still wrote a ticket. Validate its token at the database.'
    if (s.duplicateOrders)
      return 'The same order was captured more than once. Remember the order ID at the payment and ticket services.'
    if (input.p.method === 'Local mutex')
      return (
        'Independent servers used different locks on ' +
        seat(input.target) +
        '. Try a shared lock or atomic reservation.'
      )
    return 'Both checkouts trusted an earlier read. The last write changed the name but left the first ticket in circulation.'
  }
  if (s.blocked)
    return 'Storage rejected an outdated lease before capture. The earlier ticket still belongs to the current owner.'
  if (!s.booked) return 'No tickets were issued. Check for timeouts and try again.'
  if (input.lesson === 2 && !s.won)
    return 'No extra tickets. Try a protected lease to reject the expired writer after Dev books.'
  if (input.lesson === 4 && s.booked < 900)
    return 'The arena is safe but fewer than 900 seats sold. Inspect rejected requests and waiting times.'
  return 'Each ticket has a distinct seat. Compare wait times before increasing contention.'
}
export function BookingReport({
  runs,
  close,
}: {
  runs: (BookingResult | null)[]
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  const data = runs.flatMap((r, i) => (r ? [{ ...r, branch: 'ABC'[i] }] : []))
  const rows: [string, (s: BookingResult['stats']) => number | string][] = [
    ['Seats booked', (s) => s.booked],
    ['Tickets issued', (s) => s.tickets],
    ['Extra tickets', (s) => s.excess],
    ['Charges', (s) => s.charges],
    ['Duplicate charges', (s) => s.duplicateOrders],
    ['Repeats blocked', (s) => s.prevented],
    ['Stale writes rejected', (s) => s.blocked],
    ['Deadlocks found', (s) => s.deadlocks],
    ['Unreleased holds', (s) => s.unclean],
    ['Pending', (s) => s.pending],
    ['Mean booking', (s) => ms(s.avg)],
    ['P95 booking', (s) => ms(s.p95)],
    ['P99 booking', (s) => ms(s.p99)],
    ['P95 waiting', (s) => ms(s.wait)],
    ['Longest wait', (s) => ms(s.peakWait)],
    ['Bookings / s', (s) => s.throughput],
    ['Acquisitions', (s) => s.acquired],
    ['Blocked attempts', (s) => s.failed],
    ['Renewals', (s) => s.renewed],
    ['Rollbacks', (s) => s.rollbacks],
    ['Retries', (s) => s.retries],
    ['DB operations', (s) => s.db],
  ]
  return (
    <dialog
      ref={ref}
      className="lp-report tr-report bk-report"
      aria-label="Booking report"
      onCancel={close}
    >
      <div className="bk-between">
        <h2>Booking report</h2>
        <button className="icon" aria-label="Close report" onClick={close}>
          <X />
        </button>
      </div>
      {data.map((r) => (
        <p key={r.branch}>
          <strong>
            {r.branch} · {r.input.p.method}
            {r.input.guard !== undefined ? ' + guard after ' + ms(r.input.guard) : ''} ·{' '}
            {r.stats.excess || r.stats.pending || r.stats.unclean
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
        Booking times include ticketed checkouts only. Waits cover all requests. A group pays once.
        Compare runs with matching loads. JSON includes the first 100 checkouts and cycles for each
        branch.
      </p>
      <button
        className="btn primary"
        onClick={() =>
          downloadJSON(
            {
              model: 'benchrift-booking-1',
              simulated: true,
              runs: data.map(({ branch, input, stats, cycles, requests }) => ({
                branch,
                input,
                stats,
                cycles,
                requests: requests.slice(0, 100),
              })),
            },
            'benchrift-booking',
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
