import { useRef } from 'react'
import { evidence, type Book } from './state'
import { original, ticket, faults, admissions, interventions } from './model'
import { TruthMap, n } from './Map'
function save(name: string, mime: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'NX-4824.' + name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}
export function Report({ b }: { b: Book }) {
  const chart = useRef<HTMLDivElement>(null)
  const e = evidence(b),
    proof = b.proof!
  const sections = [
    [
      'Incident #4824 · The Cache That Lied',
      ticket +
        ' was cancelled while an earlier reply was still in flight. An outdated copy could admit a refunded fan. Database → Redis / API / venue edge → five ticket views.',
    ],
    [
      'Root cause and repair',
      'Before\n' +
        original.code.join('\n') +
        '\nAfter\n' +
        b.d.code.join('\n') +
        '\nMinimum version 43, owner verification, durable publication and reconciliation. Gate policy · ' +
        admissions[b.d.offline] +
        '. Public TTL ' +
        b.d.banner +
        ' seconds.',
    ],
    [
      'Customer impact · modeled',
      [e.baseline, e.outcome]
        .map(
          (x, i) =>
            (i ? 'After' : 'Before') +
            ' · ' +
            n(x.invalid) +
            ' unsafe entries · ' +
            n(x.duplicates) +
            ' duplicates · ' +
            n(x.charges) +
            ' incorrect charges · ' +
            n(x.violations) +
            ' owner violations · ' +
            n(x.admitted) +
            ' valid fans admitted · ' +
            x.hit.toFixed(2) +
            '% public hits · ' +
            x.staleRate.toFixed(3) +
            '% public stale · ' +
            x.p95 +
            ' ms API P95 · ' +
            n(x.db) +
            ' DB reads · ' +
            x.high +
            ' peak/s · ' +
            x.recovery +
            ' s recovery',
        )
        .join('\n'),
    ],
    [
      'Device evidence',
      'DuckDB ' +
        proof.engine +
        ' · two guarded updates and readback · ' +
        proof.databaseMs.toFixed(2) +
        ' ms · one change. JavaScript Map · ' +
        proof.cacheMs.toFixed(2) +
        ' ms · 10,000 blocked stale fills and verified reads. Each is one local sample.',
    ],
    [
      'Ticket replay · simulated',
      b.d.faults.map((i) => faults[i]).join(', ') +
        '\n' +
        e.timeline.map((f) => f.time + ' ms · ' + f.title + ' · ' + f.detail).join('\n'),
    ],
    [
      'Investigation log',
      b.history.join(' · ') +
        (b.fork ? '\nFork at ' + b.fork.action.at + ' · ' + interventions[b.fork.action.kind] : ''),
    ],
    ['Interview · 5/5', e.assessment.map((a) => a.join(' ')).join('\n')],
    ['Engineering decision', b.notes],
    ['Reproduce in Free Play', e.scenario],
  ]
  return (
    <section className="ct-report fg-panel fg-pad">
      <h2>Engineering case study</h2>
      <div className="ct-row">
        <button
          onClick={() =>
            save(
              'md',
              'text/markdown',
              sections
                .map(([h, v]) => '## ' + h + '\n\n' + v.replaceAll('\n', '  \n'))
                .join('\n\n'),
            )
          }
        >
          Export Markdown
        </button>
        <button onClick={() => save('json', 'application/json', JSON.stringify(e, null, 2))}>
          Export JSON
        </button>
        <button
          onClick={() =>
            save('svg', 'image/svg+xml', chart.current!.querySelector('svg')!.outerHTML)
          }
        >
          Export SVG
        </button>
        <button onClick={() => window.print()}>Print / PDF</button>
      </div>
      {sections.map(([h, v], i) => (
        <div key={h} className={'ct-section sec' + i}>
          <h3>{h}</h3>
          <p>{v}</p>
          {i === 0 && (
            <div ref={chart}>
              <TruthMap f={e.timeline.find((f) => f.id === 'read3')!} d={b.d} />
            </div>
          )}
        </div>
      ))}
    </section>
  )
}
