import { useEffect, useRef } from 'react'
import { Download, Printer, X } from 'lucide-react'
import { downloadJSON } from './projects'
import { fmt, clock, keys, shields } from './chaosPlan'
import type { Result } from './ChaosViews'
export const rating = (s: number) =>
  s >= 90
    ? 'Exceptional'
    : s >= 80
      ? 'Strong'
      : s >= 65
        ? 'Stable'
        : s >= 40
          ? 'Vulnerable'
          : 'Critical'
export const predictions = [
  'Choose a prediction',
  'All targets will hold',
  'Some customers will fail',
  'Retries will exceed 25% of arrivals',
  'Confirmed orders will be lost',
  'P95 will exceed the target',
]
export function verdict(r: Result) {
  if (!r.stats.guided) return 'Free play'
  return r.trials.every((t) => t.stats.won) ? 'Challenge passed' : 'Review needed'
}
const check = (r: Result, i: number) =>
  [
    false,
    r.stats.meets,
    r.stats.failed > 0,
    r.frames.some((f) => f.retrying > f.count * 0.25),
    r.stats.lost > 0,
    r.stats.p95 > (r.input.actions.at(-1)?.p ?? r.input.p).latency,
  ][i]
export const outcome = (r: Result) =>
  r.stats.aborted >= 0
    ? 'Stopped at ' + clock(r.stats.aborted) + ' by the safety rule.'
    : r.stats.lost
      ? 'A regional outage erased the previous second of unmirrored confirmations. Try automatic failover before the outage.'
      : r.stats.duplicates
        ? 'Delivery repeated a payment. Use a shared payment key to deduplicate it.'
        : r.stats.recovery === null
          ? 'The run ended before three stable seconds. Check repeated attempts and the backlog.'
          : r.stats.peak > 650
            ? 'Reduce spare capacity or remove a redundant protection.'
            : r.stats.success < 99
              ? 'Trace a failed customer. Inspect the first overloaded service before adding capacity.'
              : r.stats.p95 > 500
                ? 'At least 5% of completed requests took more than 500 ms. Check queue time and slow dependencies.'
                : r.stats.fallbacks
                  ? 'Some customers received a saved or basic product page. Check the fallback count before claiming full service.'
                  : 'Review the remaining capacity and repeat with a different seed.'
export function ChaosReport({
  runs,
  close,
  prediction,
  diagnosis,
}: {
  runs: (Result | null)[]
  close: () => void
  prediction: number
  diagnosis: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  const data = runs.flatMap((r, i) => (r ? [{ ...r, branch: 'ABC'[i] }] : []))
  const fields: [string, (s: Result['stats']) => string | number][] = [
    ['Score / 100', (s) => s.score],
    ['Success', (s) => s.success.toFixed(3) + '%'],
    ['Arrivals', (s) => s.arrived],
    ['Completed', (s) => s.ok],
    ['Failed', (s) => s.failed],
    ['Fallbacks', (s) => s.fallbacks],
    ['P95 (ms)', (s) => s.p95 || '—'],
    ['Retries', (s) => s.retries],
    ['Orders', (s) => s.orders],
    ['Confirmed', (s) => s.confirmed],
    ['Failed orders', (s) => s.failedOrders],
    ['Lost', (s) => s.lost],
    ['Duplicate payments', (s) => s.duplicates],
    ['Recovery', (s) => (s.recovery === null ? 'Unverified' : s.recovery + 's')],
    ['Peak credits', (s) => s.peak],
    ['Targets met', (s) => (s.meets ? 'Yes' : 'No')],
  ]
  return (
    <dialog className="cx-report" ref={ref} onCancel={close} aria-label="Resilience report">
      <div className="cx-row">
        <h2>Resilience report</h2>
        <button aria-label="Close report" className="icon" onClick={close}>
          <X />
        </button>
      </div>
      <p>
        Simulated · 120 seconds · full results. Safety requires recovery, no lost confirmations, no
        duplicate charges and no safety stop.
      </p>
      {prediction > 0 && (
        <div className="cx-call">
          Prediction · {predictions[prediction]}
          <p>
            {data
              .map((r) => r.branch + ' · ' + (check(r, prediction) ? 'Supported' : 'Disproved'))
              .join('   /   ')}
          </p>
        </div>
      )}
      {diagnosis && <p>{diagnosis}</p>}
      <table>
        <thead>
          <tr>
            <th>Measurement</th>
            {data.map((r) => (
              <th key={r.branch}>{r.branch}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {fields.map(([k, v]) => (
            <tr key={k}>
              <td>{k}</td>
              {data.map((r) => {
                const value = v(r.stats)
                return <td key={r.branch}>{typeof value === 'number' ? fmt(value) : value}</td>
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {data.map((r) => (
        <article key={r.branch} className="cx-call">
          <b>
            {r.branch} · {verdict(r)} · {r.stats.score}/100 · {rating(r.stats.score)}
          </b>
          <p>
            {r.stats.safe ? 'Safety checks passed' : 'Safety checks failed'} · seed {r.input.seed}
          </p>
          <p>{outcome(r)}</p>
          {r.stats.firstError !== null && (
            <p>
              First error at {clock(r.stats.firstError)} · Most local errors at{' '}
              {r.stats.impact[0].name} ({fmt(r.stats.impact[0].errors)} attempts).
            </p>
          )}
          <p>
            {['Availability', 'Integrity', 'Recovery', 'Latency', 'Cost']
              .map((k, i) => k + ' ' + r.stats.points[i] + '/' + [30, 25, 20, 15, 10][i])
              .join(' · ')}
          </p>
          <p>
            Initial protection ·{' '}
            {keys
              .filter((k) => r.input.p[k])
              .map((k) => shields[k])
              .join(', ') || 'None'}
          </p>
          {r.trials.length > 1 &&
            r.trials.map((t) => (
              <p key={t.seed}>
                Seed {t.seed} · {t.stats.success.toFixed(2)}% · {t.stats.won ? 'Passed' : 'Failed'}
              </p>
            ))}
          <details>
            <summary>Event history</summary>
            {r.events.map((e, j) => (
              <p key={j}>
                {clock(e.at)} · {e.label}
              </p>
            ))}
          </details>
        </article>
      ))}
      <p>
        Success counts each customer once, including fallback pages. P95 is the time within which
        95% of successful requests finished. Recovery starts when the last fault clears and needs
        three stable seconds through the end.
      </p>
      <p>
        Points are rounded per category. Availability uses the success fraction. Integrity requires
        zero lost confirmations and duplicate payments. Recovery, latency and cost use the target
        divided by the observed value, capped at full points at 15 s, 500 ms and 650 fictional
        credits.
      </p>
      <div className="cx-row">
        <button
          className="btn primary"
          onClick={() =>
            downloadJSON(
              {
                model: 'benchrift-chaos-report-1',
                simulated: true,
                prediction: predictions[prediction],
                diagnosis,
                runs: data.map(({ frames, ...r }) => ({
                  ...r,
                  verdict: verdict({ ...r, frames }),
                  predictionHeld: prediction ? check({ ...r, frames }, prediction) : null,
                })),
              },
              'benchrift-resilience',
            )
          }
        >
          <Download />
          Export report
        </button>
        <button className="btn" onClick={() => window.print()}>
          <Printer />
          Print / PDF
        </button>
      </div>
    </dialog>
  )
}
