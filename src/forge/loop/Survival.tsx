import { useMemo, useState } from 'react'
import { encode, schedule, source, trace, services, repairs, strategies } from './runtime'
import {
  sale,
  fields,
  initial,
  maya,
  categories,
  num,
  battles,
  type Policy,
  type Sale,
} from './sale'
import { questions, type Book, type Props } from './state'
import { workloads } from './work'
function download(ext: string, body: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([body], { type: ext === 'svg' ? 'image/svg+xml' : 'text/plain' }),
  )
  a.download = 'nexa-runtime.' + ext
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
function Report({ b, s }: { b: Book; s: Sale }) {
  const proof = b.proof!,
    flow = schedule(b.flow),
    frames = trace(b.ops),
    base = sale(initial, b.mode)
  const summary = [
    '# The Infinite Event Loop · INC-4828',
    encode(b.ops) + ' · ' + battles[b.mode],
    '## Browser check',
    source(b.ops),
    'Output · ' + b.observed!.output.join(' → '),
    '## Promise schedule · modeled',
    strategies[b.flow.strategy] + ' · ' + flow.time + ' ms',
    ...flow.jobs.map(
      (j, i) =>
        services[i] +
        ' · ' +
        j.start +
        '–' +
        j.end +
        ' ms · ' +
        (j.failed ? 'failed' : 'fulfilled'),
    ),
    '## Starvation repair',
    repairs[b.repair] + ' · budget ' + b.slice + ' ms',
    '## Local benchmark · ' + workloads[proof.config.kind],
    ...proof.trials.map(
      (x, i) =>
        x.name +
        ' · ' +
        (i < 3 ? 8192 : proof.config.size) +
        ' values · ' +
        x.ms.toFixed(2) +
        ' ms · checksum ' +
        x.sum,
    ),
    '## Simulated checkout',
    'Original p95 ' + base.p95 + ' ms → ' + s.p95 + ' ms · ' + s.onTime + ' payments on time',
    s.completed +
      ' completed · ' +
      s.cancelled +
      ' obsolete recommendations cancelled · ' +
      s.retries +
      ' retries',
    Object.entries(fields)
      .map(([key, v]) => v[b.p[key as keyof typeof fields]])
      .join(' / '),
    'Workers ' + b.p.workers + ' · budget ' + b.p.budget + ' ms · queue ' + b.p.queue,
    '## Decision',
    b.note,
    '## Interview',
    ...questions.map((x) => x[0] + ' ' + x[3]),
    '## Execution passport',
    ...frames.map((x, i) => i + 1 + ' · ' + x.note),
  ].join('\n')
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 850 350"><rect width="850" height="350" fill="#131426"/><g fill="#cee7ff" font-family="sans-serif" font-size="18"><text x="32" y="42">NEXA · Checkout waterfall · ' +
    flow.time +
    ' ms to decision</text>' +
    flow.jobs
      .map(
        (j, i) =>
          '<text x="32" y="' +
          (92 + i * 60) +
          '">' +
          services[i] +
          '</text><rect rx="6" y="' +
          (72 + i * 60) +
          '" x="' +
          (180 + (600 * j.start) / flow.all) +
          '" width="' +
          (600 * (j.end - j.start)) / flow.all +
          '" height="24" fill="' +
          (j.failed ? '#ffa574' : '#85efd2') +
          '"/>',
      )
      .join('') +
    '</g></svg>'
  return (
    <section className="ev-report">
      <h2>Engineering case study</h2>
      <div className="fg-row">
        <button onClick={() => download('md', summary)}>Markdown</button>
        <button
          onClick={() =>
            download('json', JSON.stringify({ book: b, frames, summary, flow, sale: s }, null, 2))
          }
        >
          JSON
        </button>
        <button onClick={() => download('svg', svg)}>SVG</button>
        <button onClick={() => window.print()}>Print / PDF</button>
      </div>
      <pre>{summary}</pre>
    </section>
  )
}
export function Survival({ b, change, s, complete }: { s: Sale; complete: boolean } & Props) {
  const [t, move] = useState(80),
    p = b.p,
    f = s.frames[t]
  const ref = useMemo(() => sale(maya, b.mode), [b.mode])
  const checks = [
    [
      s.completed + s.cancelled === 1e6 && !s.lost,
      '1M accounted for · ' +
        num(s.completed) +
        ' complete · ' +
        num(s.cancelled) +
        ' obsolete recommendations cancelled · ' +
        num(s.lost) +
        ' lost',
    ],
    [
      s.onTime >= 49950 && !s.duplicates,
      num(s.onTime) + ' of 50,000 payments on time · ' + s.duplicates + ' duplicates',
    ],
    [
      s.health === 120 && !s.starved,
      s.health + ' / 120 health checks · ' + s.starved + ' seconds of starvation',
    ],
    [s.p95 < 50, s.p95 + ' ms loop delay p95 · target under 50 ms'],
    [s.cost <= 100, s.cost + ' / 100 credits'],
    [s.recovery < 30, (s.recovery > 30 ? '>30' : s.recovery) + ' s recovery · under 30 s'],
  ]
  function update(x: Partial<Policy>) {
    change({ p: { ...p, ...x }, ran: false })
  }
  return (
    <>
      <p>
        Run one million simulated requests over two minutes. Protect payments and health checks,
        then drain remaining work. Only obsolete recommendations may be cancelled.
      </p>
      <div className="ev-grid">
        {Object.entries(fields).map(([k, v]) => {
          const key = k as keyof typeof fields
          return (
            <label key={k}>
              {
                {
                  cpu: 'CPU work',
                  concurrency: 'Promise intake',
                  yieldMode: 'Yield strategy',
                  priority: 'Scheduling',
                  overflow: 'Overflow',
                }[key]
              }
              <select value={p[key]} onChange={(e) => update({ [key]: +e.target.value })}>
                {v.map((x, j) => (
                  <option key={x} value={j}>
                    {x}
                  </option>
                ))}
              </select>
            </label>
          )
        })}
        <label>
          Battle
          <select value={b.mode} onChange={(e) => change({ mode: +e.target.value, ran: false })}>
            {battles.map((x, j) => (
              <option key={x} value={j}>
                {x}
              </option>
            ))}
          </select>
        </label>
        {(['workers', 'limit', 'budget', 'chunk', 'queue'] as const).map((k, i) => (
          <label key={k}>
            {['Workers', 'Promise slots', 'Budget (ms)', 'Chunk size', 'Queue capacity'][i]} ·{' '}
            {num(p[k])}
            <input
              type="range"
              min={[1, 1, 1, 100, 1000][i]}
              max={[8, 16, 32, 2000, 20000][i]}
              step={[1, 1, 1, 100, 1000][i]}
              value={p[k]}
              onChange={(e) => update({ [k]: +e.target.value })}
            />
          </label>
        ))}
      </div>
      <div className="fg-row">
        {(['pay', 'health', 'defer', 'cancel'] as const).map((k, i) => (
          <button key={k} aria-pressed={p[k]} onClick={() => update({ [k]: !p[k] })}>
            {
              ['Protect payments', 'Reserve health checks', 'Defer analytics', 'Cancel stale work'][
                i
              ]
            }
          </button>
        ))}
      </div>
      <div className="fg-row">
        <button onClick={() => update(initial)}>Original policy</button>
        <button onClick={() => update(maya)}>Maya’s configuration</button>
        <button className="fg-main" onClick={() => change({ ran: true })}>
          Run million requests
        </button>
      </div>
      {b.ran && (
        <>
          <h2>{s.safe ? 'Checkout protected' : 'Targets missed'}</h2>
          <p>
            You {s.points} · Maya {ref.points} · unsafe runs score zero.{' '}
            {b.mode === 5 ? 'Unexpected surge at 72 seconds.' : ''}
          </p>
          <label>
            Replay · {t}s · {f.phase}
            <input
              type="range"
              min={0}
              max={150}
              value={t}
              onChange={(e) => move(+e.target.value)}
            />
          </label>
          <div className="ev-stats">
            {[f.arrivals, f.completed, f.queued, f.outside, f.retries, f.lag].map((x, i) => (
              <div key={i}>
                <small>
                  {['Arrivals', 'Complete', 'Inside', 'Outside', 'Retries', 'Delay (ms)'][i]}
                </small>
                <b>{num(x)}</b>
              </div>
            ))}
          </div>
          {checks.map(([ok, x]) => (
            <p key={String(x)} className={ok ? 'fg-good' : ''}>
              {ok ? '✓' : '×'} {x}
            </p>
          ))}
          <details>
            <summary>Final results by service</summary>
            {categories.map((x, i) => (
              <p key={x}>
                {x} · {num(s.done[i])} completed · {num(s.dropped[i])} lost
              </p>
            ))}
          </details>
          <h2>Maya’s interview</h2>
          {questions.map(([q, x, y, why], i) => (
            <div key={q}>
              <p>{q}</p>
              <div className="fg-row">
                {[x, y].map((v, j) => (
                  <button
                    key={v}
                    aria-pressed={b.answers[i] === j}
                    onClick={() => change({ answers: b.answers.map((n, k) => (k === i ? j : n)) })}
                  >
                    {v}
                  </button>
                ))}
              </div>
              {b.answers[i] >= 0 && (
                <small>
                  {b.answers[i] === i % 2 ? 'Correct. ' : 'Try again. '}
                  {why}
                </small>
              )}
            </div>
          ))}
          <label>
            Explain one trade-off (40+ characters)
            <textarea
              rows={3}
              maxLength={1400}
              value={b.note}
              onChange={(e) => change({ note: e.target.value })}
            />
          </label>
          {complete ? (
            <Report {...{ b, s }} />
          ) : (
            <p>
              Pass all five missions, answer every question and explain a trade-off to unlock your
              report.
            </p>
          )}
        </>
      )}
    </>
  )
}
