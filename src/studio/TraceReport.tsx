import { useEffect, useRef } from 'react'
import { Download, Printer, X } from 'lucide-react'
import {
  coverage,
  stats,
  duration,
  ms,
  observed,
  type Run,
  type Case,
  incidents,
  causes,
} from './tracing'
import { Waterfall, type Scope } from './TraceViews'
import { exportsList, type Board } from './TraceControls'
import { downloadJSON } from './projects'
import type { Incident } from './engine'
import type { Load } from './graph'

export function TraceReport({
  scope,
  kind,
  board,
  runs,
  close,
  correct,
  faults,
  load,
}: {
  scope: Scope
  kind: Case
  board: Board
  runs: (Run | null)[]
  close: () => void
  correct: boolean
  faults: (Incident | null)[]
  load?: Load
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = dialog.current!
    d.showModal()
    return () => d.close()
  }, [])
  const { lens, g, r } = scope
  const histories = runs.flatMap((run, i) => {
    if (!run) return []
    const trace = run.traces.find((v) => v.id === r.id)!
    const spans = observed(trace, lens, g)
    const m = stats(run.traces)
    const capture = coverage(run, lens, g)
    const p = run.plan
    const name = g
      ? faults[i]
        ? g.parts.find((n) => n.id === faults[i]!.target)?.name +
          ' · ' +
          faults[i]!.mode +
          (faults[i]!.boost ? ' + recovery boost' : '')
        : 'Design baseline'
      : [
          run.exportEnd || kind === 'sale' || kind === 'pool' ? exportsList[p.export] : '',
          p.cpu ? 'More CPU' : '',
          p.api ? 'More replicas' : '',
          p.pricing ? 'Pricing cache' : '',
          p.index ? 'Index scans' : '',
          p.cap ? 'Limit retries' : '',
          p.timeout ? 'Timeout ' + ms(p.timeout) : '',
        ]
          .filter(Boolean)
          .join(' · ') || 'Original capacity'
    return [
      {
        label: 'ABC'[i],
        name,
        metrics: m,
        plan: g ? faults[i] : p,
        exportEnd: run.exportEnd,
        connections: run.size,
        capture,
        selected: { ...trace, spans },
        duration: duration(trace),
        delta: duration(runs[0]!.traces.find((v) => v.id === r.id)!) - duration(trace),
      },
    ]
  })
  const title = g ? g.name : incidents[kind].title
  const root = board.choices.map((k) => causes[k]).join(', ') || 'Under investigation'
  const symptom =
    'BR-' +
    r.id +
    ' took ' +
    ms(histories[0].duration) +
    ' in A. ' +
    histories[0].metrics.slow +
    ' requests took at least one second.'
  const result =
    histories
      .slice(1)
      .map(
        (row) =>
          row.label +
          ' ' +
          (row.delta === 0
            ? 'matched A'
            : ms(Math.abs(row.delta)) + (row.delta > 0 ? ' faster' : ' slower')) +
          ' on the selected request. ' +
          row.metrics.errors +
          ' errors.',
      )
      .join(' ') || 'No intervention recorded.'
  const prevention =
    board.notes ||
    (correct
      ? 'Track pool waits, slow lookups and repeated queries. Replay the same traffic after each change.'
      : 'Collect evidence and verify a change before recommending it.')
  const doc = {
    model: 'benchrift-trace-1',
    simulated: true,
    title,
    symptom,
    root,
    verifiedDiagnosis: correct,
    pins: board.pins,
    prevention,
    result,
    lens,
    load,
    graph: g,
    histories,
  }
  const scale = Math.max(...histories.map((x) => x.duration))
  const rows: [string, (h: (typeof histories)[number]) => string | number][] = [
    ['Selected trace', (h) => ms(h.duration)],
    ['P50', (h) => ms(h.metrics.p50)],
    ['P95', (h) => ms(h.metrics.p95)],
    ['P99', (h) => ms(h.metrics.p99)],
    ['Maximum', (h) => ms(h.metrics.max)],
    ['Mean', (h) => ms(h.metrics.mean)],
    ['Errors', (h) => h.metrics.errors],
    ['Slow requests', (h) => h.metrics.slow],
    ['Traces kept', (h) => h.capture.captured],
    ['Monitoring credits', (h) => h.capture.credits],
  ]
  if (!g)
    rows.push(
      ['Connections', (h) => h.connections],
      ['Export complete', (h) => (h.exportEnd ? ms(h.exportEnd) : '—')],
    )
  return (
    <dialog
      className="lp-report tr-report"
      ref={dialog}
      aria-labelledby="tr-report-title"
      onCancel={close}
    >
      <div className="lp-row">
        <h2 id="tr-report-title">Incident postmortem</h2>
        <button className="icon" aria-label="Close report" onClick={close}>
          <X />
        </button>
      </div>
      <h3>{title}</h3>
      <p>
        Simulated · {histories[0].metrics.requests.toLocaleString('en-US')} requests · Same arrivals
        in every run
      </p>
      <p>
        {symptom} {result}
      </p>
      <h3>{correct ? 'Supported diagnosis' : 'Working hypothesis'}</h3>
      <p>{root}</p>
      {board.pins
        .slice()
        .sort((a, b) => a.at - b.at)
        .map((p, i) => (
          <p key={i}>
            {ms(p.at)} · BR-{p.id} · {p.label}
          </p>
        ))}
      <h3>Comparison</h3>
      {histories.map((h) => (
        <p key={h.label}>
          <strong>{h.label}</strong> · {h.name}
        </p>
      ))}
      <table>
        <thead>
          <tr>
            <th>Full replay</th>
            {histories.map((h) => (
              <th key={h.label}>{h.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([k, value]) => (
            <tr key={k}>
              <td>{k}</td>
              {histories.map((h) => (
                <td key={h.label}>{value(h)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="tr-pair">
        {histories.map((h) => (
          <section key={h.label}>
            <h3>
              {h.label} · BR-{r.id}
            </h3>
            <Waterfall
              compact
              scale={scale}
              scope={{ ...scope, r: h.selected, list: h.selected.spans, t: -1 }}
            />
          </section>
        ))}
      </div>
      <h3>Prevention</h3>
      <p>{prevention}</p>
      <button
        className="btn primary"
        onClick={() => downloadJSON(doc, 'benchrift-trace-postmortem')}
      >
        <Download />
        Export report
      </button>
      <button className="btn" onClick={() => window.print()}>
        <Printer />
        Print / PDF
      </button>
    </dialog>
  )
}
