import { source } from './lab'
import { choices, classes, scenario, type Frame } from './model'
import { quiz, battles, type Book, score } from './state'
const diagram =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 100"><rect width="720" height="100" fill="#191932"/>' +
  ['Fans', 'Gateway', 'API × 3', 'Queue', 'Database']
    .map(
      (x, i) =>
        `<text x="${22 + i * 143}" y="56" fill="#93edd6" font-family="sans-serif" font-size="16">${x}${i < 4 ? ' →' : ''}</text>`,
    )
    .join('') +
  '</svg>'
function download(ext: string, content: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([content], { type: ext === 'svg' ? 'image/svg+xml' : 'text/plain' }),
  )
  a.download = 'million-request-challenge.' + ext
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
export function Report({ b, f, rival, fork }: { b: Book; f: Frame; rival: Frame; fork?: Frame }) {
  const assessment = quiz.map(([q, a, c, why], i) => q + ' ' + [a, c][b.answers[i]] + '. ' + why)
  const passports = classes.map(
    (x, i) => x + ' · NX-' + (847291 + i) + ' · ' + f.trail[i].join(' → '),
  )
  const report = [
    '# The Million Request Challenge',
    scenario(b.p) + ' · ' + battles[b.battle],
    'Fans → Gateway → API × 3 → Queue → Database',
    Object.entries(choices)
      .map(([key, labels]) => labels[b.p[key as keyof typeof choices]])
      .join(' · '),
    'Queue ceiling ' +
      b.p.queue +
      ' · retry budget ' +
      b.p.budget +
      ' · rate ' +
      b.p.limit +
      '/s · burst ' +
      b.p.burst,
    'Simulated sale · 1,000,000 originals · ' +
      f.completed +
      ' completed · ' +
      f.rejected +
      ' blocked · ' +
      f.retries +
      ' retries',
    'Peak queue ' +
      f.peak +
      ' · drain ' +
      f.finish +
      ' s · payment p95 ' +
      f.p95 +
      ' ms · within deadline ' +
      f.onTime,
    'Browse fairness at 20 s ' +
      (100 * f.jain).toFixed(2) +
      '% · Jain’s index over three completion ratios',
    'Score ' +
      score(f, b.battle) +
      ' · Maya ' +
      score(rival, b.battle) +
      (fork ? ' · fork ' + score(fork, b.battle) : ''),
    '## Decision',
    b.note,
    '## Local JavaScript · 100,000 attempts',
    ...b.proof.map((x) => x.name + ' · ' + x.ms.toFixed(2) + ' ms · ' + x.accepted + ' admitted'),
    '~~~js\nconst store = new Map(), cap = ' +
      b.p.burst +
      ', rate = ' +
      b.p.limit +
      '\n' +
      source(b.code) +
      '\n~~~',
    '## First requests',
    ...passports,
    '## Interview',
    ...assessment,
  ].join('\n\n')
  return (
    <section className="rush-report">
      <h2>Engineering case study</h2>
      <div className="fg-row">
        <button onClick={() => download('md', report)}>Markdown</button>
        <button
          onClick={() =>
            download(
              'json',
              JSON.stringify(
                {
                  book: b,
                  scenario: scenario(b.p),
                  assessment,
                  passports,
                  source: source(b.code),
                  outcome: f,
                  rival,
                  fork,
                },
                null,
                2,
              ),
            )
          }
        >
          JSON
        </button>
        <button onClick={() => download('svg', diagram)}>Diagram</button>
        <button onClick={() => window.print()}>Print / PDF</button>
      </div>
      <pre>{report}</pre>
    </section>
  )
}
