import { useState, useMemo, useEffect } from 'react'
import { sale, reference, defaults, stages, num, clock, type Policy, type Sale } from './model'
import { cases, quiz, evidence, mitigated, command, type Props, type Book } from './case'
import { updates } from './Investigation'
const variants = ['Standard', 'Provider stress', 'Hidden peak']
function download(ext: string, text: string) {
  const a = document.createElement('a')
  a.download = 'benchrift-pool-crisis.' + ext
  a.href = URL.createObjectURL(
    new Blob([text], { type: ext === 'svg' ? 'image/svg+xml' : 'text/plain' }),
  )
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
function Results({ s }: { s: Sale }) {
  const [playing, play] = useState(false),
    [cursor, seek] = useState(209),
    f = s.frames[cursor]
  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => {
      if (!document.hidden) seek((x) => Math.min(329, x + 1))
    }, 100)
    return () => clearInterval(timer)
  }, [playing])
  useEffect(() => {
    if (cursor === 329) play(false)
  }, [cursor])
  return (
    <>
      <h2>{s.safe ? 'Checkout protected' : 'Targets missed'}</h2>
      <div className="cp-stats">
        {[
          ['Completed', num(s.done)],
          ['Lost', num(s.lost)],
          ['p95 wait', s.done ? s.p95 + ' ms' : '—'],
          ['Credits', s.cost],
        ].map(([k, x]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{x}</strong>
          </div>
        ))}
      </div>
      <div className="cp-drop">
        <div className="fg-head">
          <b>
            {clock(f.second * 1000)} · {stages[f.stage] ?? 'Drain'}
          </b>
          <small>Waiting requests · peak {num(s.peak)}</small>
        </div>
        <svg
          className="cp-chart"
          viewBox="0 0 660 85"
          preserveAspectRatio="none"
          role="img"
          aria-label="Queue depth by second, vertical line marks selected time"
        >
          {stages.map((x, i) => (
            <path key={x} d={'M' + i * 60 + ' 0v85'} stroke="var(--edge)" />
          ))}
          <polyline
            points={s.frames
              .map((x, i) => i * 2 + ',' + (82 - (78 * x.waiting) / Math.max(1, s.peak)))
              .join(' ')}
            stroke="var(--purple)"
            strokeWidth={2}
            fill="none"
          />
          <path d={'M' + cursor * 2 + ' 0v85'} stroke="var(--scan)" strokeWidth={2} />
        </svg>
        <input
          aria-label="Sale second"
          type="range"
          min={0}
          max={329}
          value={cursor}
          onChange={(e) => {
            play(false)
            seek(+e.target.value)
          }}
        />
        <div className="fg-row">
          <button
            onClick={() => {
              if (!playing) seek(0)
              play(!playing)
            }}
          >
            {playing ? 'Stop playback' : 'Replay at 10×'}
          </button>
          <select
            aria-label="Jump to event"
            value={f.stage}
            onChange={(e) => {
              play(false)
              seek(+e.target.value * 30)
            }}
          >
            {[...stages, 'Drain'].map((name, i) => (
              <option value={i} key={name}>
                {clock(i * 30000)} · {name}
              </option>
            ))}
          </select>
        </div>
        <p>
          {num(f.arrivals)} in · {num(f.done)} completed · {num(f.waiting)} waiting · {num(f.lost)}{' '}
          lost
        </p>
        <small>
          {f.servers} servers · {f.slots} slots · {f.leaks} leaks · {num(f.retries)} retries ·{' '}
          {num(f.queued)} queued · {num(f.upstream)} upstream
        </small>
      </div>
      <p>
        {s.leaks} leaked · {s.dirty} unresolved · {s.duplicates} duplicates · {s.denied} peak
        refused slots · {s.recovery} s recovery
      </p>
      <div className="cp-checks">
        {s.checks.map(([x, ok]) => (
          <div key={x} className={ok ? 'fg-good' : 'cp-danger'}>
            {ok ? '✓' : '×'} {x}
          </div>
        ))}
      </div>
      <small>
        Acquisition wait among admitted requests, in 50 ms buckets. Zero means under one tick.
        Completion assumes successful settlement after admission and modeled recovery of exceptions.
      </small>
    </>
  )
}
function Report({
  b,
  s,
  baseline,
  branches,
}: {
  b: Book
  s: Sale
  baseline: Sale
  branches: Sale[]
}) {
  const file = cases[b.incident]
  const grade =
    b.mode !== 2
      ? 'Optional drill not attempted'
      : b.finished >= b.deadline
        ? 'Late'
        : b.updates.includes(1)
          ? 'Corrected premature update'
          : 'Timely handoff'
  const summary = [
    '# INC-' + (4829 + b.incident) + ' · The Connection Pool Crisis',
    '## Investigation · ' + file[0],
    'Impact · Customers timed out during checkout.',
    ...b.seen.map((i) => evidence[i] + ' · ' + file[i + 1]),
    'Hypotheses in order · ' + b.attempts.map((i) => cases[i][0]).join(' → '),
    'Response history · ' + b.actions.map((i) => cases[i][5]).join(' → '),
    file[6],
    'Commander · ' + grade,
    ...b.updates.map((i) => 'Update · ' + updates[i]),
    'Lab evidence · ' + b.traced,
    '## Black Friday replay · ' + variants[b.variant] + ' · simulated',
    ...stages.map(
      (x, i) =>
        clock(i * 30000) +
        ' ' +
        x +
        ' · ' +
        num(s.frames[i * 30 + 29].waiting) +
        ' waiting at interval end',
    ),
    'Original → final · 1,000,000 requests',
    'Completed ' +
      num(baseline.done) +
      ' → ' +
      num(s.done) +
      ' · lost ' +
      num(baseline.lost) +
      ' → ' +
      num(s.lost),
    'Acquisition p95 ' + baseline.p95 + ' → ' + s.p95 + ' ms (50 ms buckets)',
    'Leaks ' +
      baseline.leaks +
      ' → ' +
      s.leaks +
      ' · duplicates ' +
      baseline.duplicates +
      ' → ' +
      s.duplicates,
    'Final · ' + s.cost + ' credits · recovery ' + s.recovery + ' s · efficiency score ' + s.score,
    'Repair · rollback and discard on cleanup failure, atomic writes and stable payment keys.',
    b.p.servers +
      ' servers × ' +
      b.p.pool +
      ' slots · proxy ' +
      (b.p.proxy ? 'on' : 'off') +
      ' · queue ' +
      b.p.queue +
      ' · backpressure ' +
      (b.p.pressure ? 'on' : 'off'),
    ...branches.map(
      (x, i) =>
        'Branch ' +
        (i + 1) +
        ' · ' +
        num(x.done) +
        ' completed · ' +
        x.p95 +
        ' ms p95 · ' +
        x.cost +
        ' credits',
    ),
    '## Interview · 7/7 · Maya · ' +
      (b.attempts.length === 1
        ? 'First diagnosis correct.'
        : 'Revisit the contradictory evidence.'),
    'Prevention · Alert on long loans and test failed rollback before release.',
    '## Trade-off',
    b.note,
  ].join('\n')
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="850" height="360"><rect width="850" height="360" rx="24" fill="#13141b"/><g fill="#ddd4ff" font-family="sans-serif" font-size="25">' +
    [
      'BENCHRIFT   /   FORGE 08   ·   Simulation',
      'The Connection Pool Crisis',
      'Completed     ' + num(baseline.done) + ' → ' + num(s.done),
      'Acquisition p95     ' + baseline.p95 + ' → ' + s.p95 + ' ms (50 ms buckets)',
      'Leaked slots     ' + baseline.leaks + ' → ' + s.leaks,
      'Interview 7/7     ·     ' + s.cost + ' credits',
    ]
      .map((x, i) => '<text x="40" y="' + (55 + i * 50) + '">' + x + '</text>')
      .join('') +
    '</g></svg>'
  return (
    <div className="cp-report">
      <h2>Incident postmortem</h2>
      <pre>{summary}</pre>
      <div className="fg-row">
        <button onClick={() => download('md', summary)}>Markdown</button>
        <button
          onClick={() =>
            download(
              'json',
              JSON.stringify({ summary, book: b, baseline, sale: s, branches }, null, 2),
            )
          }
        >
          JSON
        </button>
        <button onClick={() => download('svg', svg)}>SVG</button>
        <button onClick={() => window.print()}>Print / PDF</button>
      </div>
    </div>
  )
}
export function Rescue({ b, change, set }: { set: (x: Partial<Policy>) => void } & Props) {
  const s = useMemo(() => sale(b.p, b.variant), [b.p, b.variant]),
    mentor = useMemo(() => sale(reference, b.variant), [b.variant]),
    baseline = useMemo(() => sale(defaults, b.variant), [b.variant]),
    branches = useMemo(() => b.branches.map((p) => sale(p, b.variant)), [b.branches, b.variant])
  const ready = mitigated(b) && (b.mode !== 2 || command(b)) && b.compared && b.traced && b.verified
  const right = b.answers.filter((x, i) => x === 1 - (i % 2)).length
  return (
    <section className="fg-panel fg-pad">
      <div className="fg-kicker">MISSION 05 / 05</div>
      <h2>Black Friday Rescue</h2>
      <p>
        One million requests in five minutes, then 30 seconds to drain. The sale injects SQL
        failures even if your lab is healthy. Change the loan in Repair and Boundaries, or adjust
        capacity in Scale.
      </p>
      <div className="fg-row">
        <select
          aria-label="Traffic pattern"
          value={b.variant}
          onChange={(e) => change({ variant: +e.target.value, ran: false })}
        >
          {variants.map((x, i) => (
            <option key={x} value={i}>
              {x}
            </option>
          ))}
        </select>
        <button onClick={() => set(defaults)}>Original</button>
        <button onClick={() => set(reference)}>Maya’s design</button>
        <button className="fg-main" onClick={() => change({ ran: true })}>
          Run million requests
        </button>
      </div>
      <p>
        {b.p.servers} servers × {b.p.strategy === 1 ? 1 : b.p.pool} ·{' '}
        {b.p.proxy ? 'Proxy' : 'Direct'} · {b.p.payment ? 'Payment inside' : 'Payment outside'} ·{' '}
        {b.p.key ? 'Keyed' : 'Unkeyed'} payments
      </p>
      {b.ran && (
        <>
          <Results s={s} />
          <div className="cp-drop">
            <div className="fg-kicker">ENGINEERING SCORECARD</div>
            <p>
              {s.checks.filter((x) => x[1]).length}/7 safeguards · {s.score} points · Maya{' '}
              {mentor.score} · {right}/7 interview
            </p>
            <small>
              {s.safe
                ? 'Try to reduce credits while keeping every safeguard.'
                : s.leaks
                  ? 'Test rollback and discard in Repair.'
                  : s.denied
                    ? 'Resize the pools or enable the proxy in Scale.'
                    : b.p.payment || b.p.notify
                      ? 'Move slow work outside the loan in Boundaries.'
                      : s.lost
                        ? 'Try reducing SQL time in Borrow or adding capacity.'
                        : 'Inspect the failed safeguards above.'}
            </small>
          </div>
        </>
      )}
      <h2>Time Machine</h2>
      <p>
        Each branch stores a design. Changing traffic reruns every design on the same demand. Unsafe
        designs score zero. Lower cost and shorter waits improve the score.
      </p>
      <button
        disabled={b.branches.length >= 4}
        onClick={() => change({ branches: [...b.branches, b.p] })}
      >
        Save branch
      </button>
      {branches.map((x, i) => (
        <div key={i} className="cp-drop">
          <b>
            Branch {i + 1} · {x.score} pts
          </b>
          <p>
            {num(x.done)} completed · {x.p95} ms p95 · {x.leaks} leaks · {x.cost} credits ·{' '}
            {x.recovery} s recovery
          </p>
          <div className="fg-row">
            <button onClick={() => set(b.branches[i])}>Restore {i + 1}</button>
            <button onClick={() => change({ branches: b.branches.filter((_, k) => k !== i) })}>
              Remove {i + 1}
            </button>
          </div>
        </div>
      ))}
      {b.ran && s.safe && (
        <>
          <h2>Maya’s interview · {right}/7</h2>
          {quiz.map(([q, a, c, h], i) => (
            <div key={i} className="cp-drop">
              <b>{q}</b>
              <div className="fg-row">
                {[a, c].map((x, j) => (
                  <button
                    key={x}
                    aria-pressed={b.answers[i] === j}
                    onClick={() => change({ answers: b.answers.map((v, k) => (k === i ? j : v)) })}
                  >
                    {x}
                  </button>
                ))}
              </div>
              {b.answers[i] !== -1 && (
                <p>
                  {b.answers[i] === 1 - (i % 2) ? 'Correct. ' : 'Try again. '}
                  {h}
                </p>
              )}
            </div>
          ))}
          <label>
            Explain one trade-off (40+ characters)
            <textarea
              value={b.note}
              maxLength={800}
              onChange={(e) => change({ note: e.target.value })}
            />
          </label>
          {!ready && (
            <p>
              Before export ·{' '}
              {(!b.compared || !b.traced) &&
                'Compare strategies and pin a leak in Borrow using the original design. '}
              {!b.verified && 'Verify cleanup in Repair. '}
              {!mitigated(b) && 'Complete the hypothesis board. '}
              {b.mode === 2 && !command(b) && 'Finish the handoff.'}
            </p>
          )}
          {ready && right === 7 && b.note.trim().length >= 40 && (
            <Report {...{ b, s, baseline, branches }} />
          )}
        </>
      )}
    </section>
  )
}
