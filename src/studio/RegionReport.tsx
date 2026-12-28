import { useRef, useEffect } from 'react'
import { X, Printer, Download } from 'lucide-react'
import { time, city } from './regionPlan'
import type { RegionResult } from './regions'
import { explain } from './RegionViews'
import { downloadJSON } from './projects'
export function RegionReport({
  runs,
  close,
}: {
  runs: (RegionResult | null)[]
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  const data = runs.flatMap((r, i) => (r ? [{ ...r, branch: 'ABC'[i] }] : []))
  const rows: [string, (s: RegionResult['stats']) => number | string][] = [
    ['Customers', (s) => s.people],
    ['Browse success', (s) => s.availability.toFixed(2) + '%'],
    ['Mean browse', (s) => s.latency + ' ms'],
    ['Intended purchases', (s) => s.wanted],
    ['Confirmed', (s) => s.confirmed],
    ['Unconfirmed', (s) => s.dropped],
    ['Successful retries', (s) => s.replayed],
    ['Longest interruption', (s) => time(s.longest)],
    ['Total downtime', (s) => time(s.downtime)],
    ['Worst switch gap', (s) => time(s.maxGap)],
    ['Missing at switch', (s) => s.maxMissing],
    ['Stranded', (s) => s.stranded],
    ['Lost', (s) => s.lost],
    ['Duplicate payments', (s) => s.duplicates],
    ['Corrections', (s) => s.refunds],
    ['Conflicting sales', (s) => s.conflicts],
    ['Unresolved', (s) => s.unresolved],
    ['Failovers', (s) => s.failovers],
    ['Failbacks', (s) => s.failbacks],
    ['Last writer', (s) => city(s.writer)],
    ['Peak credits', (s) => s.peakCredits],
  ]
  return (
    <dialog
      ref={ref}
      className="lp-report tr-report bk-report"
      aria-label="Recovery postmortem"
      onCancel={close}
    >
      <div className="bk-between">
        <h2>Recovery postmortem</h2>
        <button className="icon" aria-label="Close report" onClick={close}>
          <X />
        </button>
      </div>
      {data.map((r) => (
        <p key={r.branch}>
          <strong>
            {r.branch} · {r.input.p.architecture}
            {r.input.guard !== undefined ? ' + guard after ' + time(r.input.guard) : ''} ·{' '}
            {r.stats.duplicates || r.stats.conflicts || r.stats.maxMissing || r.stats.lost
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

      {data.map((r) => (
        <details key={r.branch}>
          <summary>{r.branch} · Events and objectives</summary>
          <p>
            RTO · {time(r.stats.longest)} of {r.input.p.rto} s{' '}
            {r.stats.recovered && r.stats.longest <= r.input.p.rto * 10 ? 'met' : 'missed'} · RPO ·{' '}
            {r.stats.failovers ? (
              <>
                {time(r.stats.maxGap)} of {r.input.p.rpo} s{' '}
                {r.stats.maxGap <= r.input.p.rpo * 10 ? 'met' : 'missed'}
              </>
            ) : (
              'No switch'
            )}{' '}
            · {r.stats.peakCredits} of {r.input.p.budget} credits
          </p>
          {r.events.map((e, i) => (
            <p key={i}>
              {time(e.at)} · {city(e.site)} · {e.label}
            </p>
          ))}
        </details>
      ))}
      <p>
        RTO limits checkout downtime. RPO limits the history gap at a switch. Missing copies may
        survive elsewhere. Credits are fictional. Results cover the full 90 seconds.
      </p>
      <button
        className="btn primary"
        onClick={() =>
          downloadJSON(
            {
              model: 'benchrift-regions-1',
              simulated: true,
              runs: data.map(({ branch, input, stats, windows, events }) => ({
                branch,
                input,
                stats,
                windows,
                events,
                summary: explain({ stats, input }),
              })),
            },
            'benchrift-regions',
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
