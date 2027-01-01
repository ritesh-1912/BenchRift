import { useState } from 'react'
import {
  decode,
  encode,
  mentor,
  simulate,
  clock,
  num,
  strategies,
  scenario,
  faults,
  type Plan,
} from './model'
import { download, quiz, type Props } from './state'
import { pipeline } from './pipeline'
const rubric = [
  'Pipeline',
  'Delivery safety',
  'Reliability',
  'Recovery',
  'Efficiency',
  'Correctness',
  'Communication',
]
function summary(p: Plan) {
  const r = simulate(p)
  return (
    num(r.failed) +
    ' failed · ' +
    r.p95 +
    ' ms p95 · ' +
    r.recovery +
    ' s recovery · ' +
    r.cost +
    ' credits · ' +
    r.score +
    ' pts'
  )
}
export function Review({ b, r, change }: Props) {
  const [code, edit] = useState(''),
    [message, tell] = useState(''),
    [reveal, show] = useState(false)
  const p = b.p,
    ref = mentor(p),
    right = b.answers.filter((x, i) => x === i % 2).length
  const text = encode(p)
  const report = [
    '# The Friday Night Release · INC-4831',
    'Seed ' + p.seed + ' · ' + strategies[p.strategy] + ' · ' + faults[scenario(p)],
    '## Outcome',
    r.safe ? 'Release verified' : 'Release incomplete',
    summary(p),
    num(r.exposed) +
      ' requests exposed · ' +
      r.downtime +
      ' s downtime · ' +
      r.lost +
      ' lost orders · ' +
      r.wrong +
      ' pricing errors · ' +
      r.duplicates +
      ' duplicates',
    'Pipeline duration ' + pipeline(p.pipe).duration + ' s · budget ' + r.budget + ' failures',
    '## Decision log',
    ...r.log.map((x) => clock(x.t) + '  ' + x.text),
    '## Engineering review',
    ...rubric.map((x, i) => x + ' · ' + r.scores[i]),
    'Interview ' + right + '/6',
    b.note,
    '## Maya’s reference',
    summary(ref),
    'Local simulation. Release timings, load and costs are modeled.',
  ].join('\n')
  const runbook = [
    '# Checkout rollback checklist',
    'Release seed ' + p.seed,
    '1. Hold promotion and acknowledge impact.',
    '2. Compare cohorts and verify the stable reader against the active schema.',
    '3. Disable the affected feature and wait ' + p.delay + ' seconds for propagation.',
    '4. Restore compatible columns and verify both formats before routing back.',
    '5. Redirect traffic, drain active orders and reconcile receipts.',
    '6. Check error budget, pricing and duplicate charges. Communicate the next check.',
    '7. Test a compatible fix before promoting a new canary.',
  ].join('\n\n')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="360" viewBox="0 0 800 360">
<title>Checkout rollout · ${strategies[p.strategy]}</title>
<rect width="800" height="360" fill="#13141b"/>
<g font-family="sans-serif" text-anchor="middle" fill="#e5deff" font-size="18">
<text x="400" y="39">BENCHRIFT · ${strategies[p.strategy]} · 1M requests</text>
<path d="M400 100V125H190V208H610V125H400M400 208V238" fill="none" stroke="#ab9cee" stroke-width="3"/>
<g fill="#252837" stroke="#a392e0">
<rect x="277" y="62" width="246" height="46" rx="12"/>
<rect x="50" y="143" width="280" height="47" rx="12" stroke="#56d9c7"/>
<rect x="470" y="143" width="280" height="47" rx="12"/>
<rect x="277" y="232" width="246" height="46" rx="12"/>
</g>
<text x="400" y="92">Load balancer</text>
<text x="190" y="173" fill="#56d9c7">Stable · ${num(1e6 - r.exposed)} requests</text>
<text x="610" y="173">Candidate · ${num(r.exposed)} requests</text>
<text x="400" y="262">Shared database</text>
<text x="400" y="325">${r.peak} peak instances · ${num(r.failed)} failures · ${r.cost} credits</text>
</g></svg>`
  return (
    <section className="fg-panel fg-pad">
      <div className="fg-kicker">05 / THE FRIDAY NIGHT RELEASE</div>
      <h2>
        {r.safe ? 'Healthy release' : 'Release incomplete'} · {r.score}/1000
      </h2>
      <p>Full 12-minute projection · {summary(p)}</p>
      <div className="rl-fields">
        {r.checks.map(([name, ok]) => (
          <small key={name} className={ok ? 'fg-good' : 'rl-alert'}>
            {ok ? '✓' : '×'} {name}
          </small>
        ))}
      </div>
      <p>
        {r.wrong} incorrect totals · {r.duplicates} duplicates · {r.lost} interrupted orders ·{' '}
        {r.downtime} s fully offline. Recovery measures the longest continuous unhealthy period.
      </p>
      <div className="rl-box">
        <b>Maya · {summary(ref)}</b>
        <p>
          Prepare a compatible hotfix before the switch. Start at 5%, include every group and turn
          off the new payment and discount features.
        </p>
        <button onClick={() => change({ p: ref, time: 719 })}>Load Maya’s plan</button>
      </div>
      <details>
        <summary>Score breakdown and diagnosis</summary>
        {rubric.map((x, i) => (
          <div key={i} className="rl-metric">
            <span>{x}</span>
            <b>
              {r.scores[i]} / {[150, 200, 200, 150, 100, 150, 50][i]}
            </b>
          </div>
        ))}
        <p>Any failed safeguard sets the release score to zero.</p>
        <button onClick={() => show(true)}>Reveal defect</button>
        {reveal && <p>{faults[scenario(p)]}</p>}
      </details>
      <h2>Release Time Machine</h2>
      <p>
        Save the full schedule before changing settings. Rewinding and issuing a command replaces
        later decisions. Saved branches retain the original demand.
      </p>
      <button
        disabled={b.branches.length >= 4}
        onClick={() => change({ branches: [...b.branches, { p, time: b.time }] })}
      >
        Save branch
      </button>
      {b.branches.map((x, i) => (
        <div key={i} className="rl-box">
          <b>
            Branch {i + 1} · {strategies[x.p.strategy]} · seed {x.p.seed}
          </b>
          <p>{summary(x.p)}</p>
          <div className="fg-row">
            <button onClick={() => change(x)}>Restore {i + 1}</button>
            <button onClick={() => change({ branches: b.branches.filter((_, k) => k !== i) })}>
              Delete {i + 1}
            </button>
          </div>
        </div>
      ))}
      <h2>Release DNA</h2>
      <p>
        Share the plan, timing and faults. Codes contain only simulation settings. Mystery answers
        are hidden in the UI but can be read from the file.
      </p>
      <div className="fg-row">
        <button
          onClick={() => {
            edit(text)
            tell('Code ready to copy.')
          }}
        >
          Show DNA
        </button>
        <button onClick={() => download('release.json', JSON.stringify(p, null, 2))}>
          Release JSON
        </button>
      </div>
      <label>
        Import BRD1 code or JSON
        <textarea value={code} maxLength={48000} onChange={(e) => edit(e.target.value)} />
      </label>
      <button
        onClick={() => {
          const plan = decode(code.trim())
          if (plan) change({ p: plan, time: 719 })
          tell(plan ? 'Release loaded' : 'Invalid release')
        }}
      >
        Import release
      </button>
      <p role="status">{message}</p>
      <h2>Maya’s interview · {right}/6</h2>
      {quiz.map(([q, a, c, h], i) => (
        <div key={q} className="rl-box">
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
            <small>
              {b.answers[i] === i % 2 ? 'Correct. ' : 'Try again. '}
              {h}
            </small>
          )}
        </div>
      ))}
      <label>
        Explain a release trade-off
        <textarea
          maxLength={800}
          value={b.note}
          onChange={(e) => change({ note: e.target.value })}
        />
      </label>
      <div className="rl-report">
        <h2>Release report</h2>
        <pre tabIndex={0}>{report}</pre>
        <div className="fg-row">
          <button onClick={() => download('release-review.md', report)}>Postmortem</button>
          <button onClick={() => download('rollback.md', runbook)}>Rollback runbook</button>
          <button onClick={() => download('architecture.svg', svg)}>Architecture SVG</button>
          <button
            onClick={() =>
              download(
                'release.env.example',
                'CHECKOUT_VERSION=2.4.0\nCANARY_PERCENT=' + p.split + '\n',
              )
            }
          >
            Environment template
          </button>
          <button onClick={() => window.print()}>Print / PDF</button>
        </div>
      </div>
    </section>
  )
}
