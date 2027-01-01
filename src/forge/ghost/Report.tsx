import source from './replay.js?raw'
import { replay } from './replay.js'
import { questions, download, type Props } from './book'
import { dna, minimize, original, patches, issues, fmt } from './model'
export function Report({ b, change }: Pick<Props, 'b' | 'change'>) {
  const { t, p, last } = b
  const old = replay(t, original),
    fixed = replay(t, p),
    mini = minimize(t, original)
  const right = b.answer.filter((x, i) => x === i % 2).length
  const same =
    last?.pass &&
    JSON.stringify(last.run.p) === JSON.stringify(p) &&
    JSON.stringify(last.run.s) === JSON.stringify(b.s)
  const ready = old.signature !== 0 && fixed.signature === 0
  const program = [
    "import test from 'node:test'",
    "import assert from 'node:assert/strict'",
    source,
    'const fixture = ' + JSON.stringify(mini.tape),
    'const baseline = ' + JSON.stringify(original),
    'const repair = ' + JSON.stringify(p),
    "test('recorded violation is present before repair',()=>assert.equal(replay(fixture,baseline).signature," +
      old.signature +
      '))',
    "test('repair preserves all final invariants',()=>assert.equal(replay(fixture,repair).signature,0))",
  ].join('\n')
  const report = [
    '# The Ghost Bug · INC-4830',
    '## Evidence',
    dna(t),
    'Original failure · ' + issues(old.signature).join(', '),
    'Original events · ' + old.frames.length,
    'Reduced to ' + mini.tape.actions.length + ' actions · ' + dna(mini.tape),
    '## Repair',
    ...patches.filter(([k]) => p[k]).map(([, x, , note]) => x + ' · ' + note),
    '## Engineering scorecard',
    'Verified fixture · ' + (ready ? 'Yes' : 'No'),
    'Interview · ' + right + '/6',
    same && last
      ? 'Challenge · ' +
        fmt(last.done) +
        ' executions · ' +
        last.violations +
        ' failed · ' +
        last.p95 +
        ' ms simulated p95 · ' +
        last.cost +
        ' credits · seed ' +
        last.run.s.seed
      : 'No passing challenge with this design.',
    'Only modeled schedules were tested. The regression uses the bundled GH1 simulator.',
    '## Trade-off',
    b.note,
  ].join('\n\n')
  const unlock = same && right === 6 && b.note.trim().length >= 40 && ready
  return (
    <section className="fg-panel fg-pad">
      <h2>Regression test</h2>
      <p>
        {!old.signature
          ? 'Choose a recording that fails before repair.'
          : !ready
            ? 'Repair the current recording first.'
            : 'Download the standalone test and run node --test ghost.test.mjs. It checks the minimized failure before and after your repair.'}
      </p>
      <button
        disabled={!ready || !!replay(mini.tape, p).signature}
        onClick={() => download('ghost.test.mjs', program)}
      >
        Download regression test
      </button>
      <h2>Maya’s interview · {right}/6</h2>
      {questions.map(([q, a, c, h], i) => (
        <div key={q} className="gh-card">
          <b>{q}</b>
          <div className="fg-row">
            {[a, c].map((x, j) => (
              <button
                key={x}
                aria-pressed={b.answer[i] === j}
                onClick={() => change({ answer: b.answer.map((v, k) => (k === i ? j : v)) })}
              >
                {x}
              </button>
            ))}
          </div>
          {b.answer[i] !== -1 && (
            <small>
              {b.answer[i] === i % 2 ? 'Correct. ' : 'Try again. '}
              {h}
            </small>
          )}
        </div>
      ))}
      <label>
        Explain a trade-off (40+ characters)
        <textarea
          maxLength={800}
          value={b.note}
          onChange={(e) => change({ note: e.target.value })}
        />
      </label>
      {!unlock ? (
        <p>
          For the report, repair a failing recording, pass the million-run suite with these
          settings, finish the interview and add a reflection.
        </p>
      ) : (
        <div className="gh-report">
          <h2>Investigation report</h2>
          <pre>{report}</pre>
          <div className="fg-row">
            <button onClick={() => download('ghost-report.md', report)}>Markdown</button>
            <button
              onClick={() =>
                download(
                  'ghost-evidence.json',
                  JSON.stringify(
                    {
                      report,
                      recording: t,
                      original: old,
                      patched: fixed,
                      minimum: mini.tape,
                      policy: p,
                      challenge: last,
                    },
                    null,
                    2,
                  ),
                )
              }
            >
              Evidence JSON
            </button>
            <button onClick={() => window.print()}>Print / PDF</button>
          </div>
        </div>
      )}
    </section>
  )
}
