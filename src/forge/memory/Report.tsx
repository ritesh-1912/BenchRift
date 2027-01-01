import { useRef } from 'react'
import { original, clock, districts, paths, structures, policies, type Frame } from './model'
import { questions, type Book } from './state'
import { City, Graph } from './City'
function download(text: string, type: string, ext: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'memory-monster-4823.' + ext
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}
export function Report({
  b,
  old,
  end,
  baseline,
}: {
  b: Book
  old: Frame
  end: Frame
  baseline: Frame
}) {
  const figures = useRef<HTMLDivElement>(null)
  const sections = [
    [
      'Incident #4823 · The Memory Monster',
      'Nexa retained expired sessions and closed dashboards. An unlimited cache and repeated scans increased pressure. All production outcomes are simulated.',
    ],
    [
      'Repair',
      'Before\n' +
        original.code.join('\n') +
        '\nAfter\n' +
        b.config.code.join('\n') +
        '\n' +
        structures[b.config.structure] +
        ' · ' +
        policies[b.config.policy] +
        ' · ' +
        b.config.limit +
        ' MB limit' +
        (b.config.policy === 5 ? ' · ' + b.config.ttl + ' min expiry' : ''),
    ],
    [
      'Day comparison',
      [old, end]
        .map(
          (f, i) =>
            (i ? 'After' : 'Before') +
            ' · ' +
            f.peak +
            ' MB peak · ' +
            f.crashes +
            ' crashes · ' +
            f.worst +
            ' ms worst P95 · ' +
            f.hit.toFixed(2) +
            '% hits · ' +
            f.success.toFixed(4) +
            '% success · ' +
            f.expired +
            ' retained sessions',
        )
        .join('\n'),
    ],
    [
      'Captured snapshots',
      b.snaps
        .map(
          (s) =>
            clock(s.frame.t) +
            ' · ' +
            s.frame.used +
            ' MB · ' +
            s.frame.expired +
            ' expired IDs · ' +
            s.frame.views +
            ' listeners · ' +
            policies[s.config.policy],
        )
        .join('\n'),
    ],
    ['Reference paths', paths.map((p) => p.join(' → ')).join('\n')],
    [
      'Local JavaScript · median of three runs',
      'Size / collection / build ms / 128 lookups ms / matches\n' +
        b.proof
          .map((r) =>
            [
              r.size,
              structures[r.structure],
              r.build.toFixed(3),
              r.lookup.toFixed(3),
              r.found,
            ].join(' · '),
          )
          .join('\n') +
        '\nTimes include browser noise. Zero may mean below timer resolution. MB and GC estimates are not browser measurements.',
    ],
    [
      'Interview · 5/5',
      questions.map((q, i) => q[0] + ' ' + q[b.answers[i] + 1] + ' ' + q[3]).join('\n'),
    ],
    ['Trade-off and monitoring plan', b.notes],
  ]
  const svg = () => {
    const parts = Array.from(figures.current!.querySelectorAll('svg')).map(
      (s, i) => '<g transform="translate(0 ' + [32, 450, 570][i] + ')">' + s.innerHTML + '</g>',
    )
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="680" viewBox="0 0 720 680" color="#eeeefe" font-family="sans-serif"><rect width="720" height="680" fill="#101326"/><text x="18" y="23" fill="white">Memory City · 24:00 · simulated</text><text x="18" y="430" fill="white">Original reference paths at 07:05</text>' +
      parts.join('') +
      '</svg>'
    )
  }
  return (
    <section className="mm-report fg-panel fg-pad">
      <h2>Engineering case study</h2>
      <div className="mm-row">
        {['Markdown', 'JSON', 'SVG'].map((x, i) => (
          <button
            key={i}
            onClick={() => {
              if (!i)
                download(
                  sections
                    .map(([h, v]) => '## ' + h + '\n\n' + v.replaceAll('\n', '  \n'))
                    .join('\n\n'),
                  'text/markdown',
                  'md',
                )
              if (i === 1)
                download(
                  JSON.stringify(
                    {
                      incident: 4823,
                      original,
                      referencePaths: paths,
                      districts,
                      originalDay: old,
                      repairedDay: end,
                      ...b,
                      sections,
                    },
                    null,
                    2,
                  ),
                  'application/json',
                  'json',
                )
              if (i === 2) download(svg(), 'image/svg+xml', 'svg')
            }}
          >
            Export {x}
          </button>
        ))}
        <button onClick={() => window.print()}>Print / PDF</button>
      </div>
      {sections.map(([title, body]) => (
        <div key={title} className={title.startsWith('Interview') ? 'mm-interview' : undefined}>
          <h3>{title}</h3>
          <p>{body}</p>
        </div>
      ))}
      <div ref={figures}>
        <h3>Memory City at 24:00</h3>
        <City f={end} selected={-1} />
        <h3>Original paths at 07:05</h3>
        {[1, 3].map((i) => (
          <Graph key={i} f={baseline} index={i} />
        ))}
      </div>
    </section>
  )
}
