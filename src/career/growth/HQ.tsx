import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  GitBranch,
  Command,
  Maximize2,
  PanelsTopLeft,
  FolderCode,
  Network,
  Database,
  Rocket,
  Users,
  Wallet,
  History,
  GitPullRequest,
  Award,
} from 'lucide-react'
import {
  tabs,
  goals,
  titles,
  simulate,
  checks,
  merge,
  style,
  limits,
  count,
  modules,
  split,
  schedule,
  type Plan,
  type HQ,
  type Design,
} from './model'
import type { Career } from '../model'
import { Tools, n } from './Tools'
import './hq.css'
const icons = [
  PanelsTopLeft,
  FolderCode,
  Network,
  Database,
  Rocket,
  Users,
  Wallet,
  History,
  GitPullRequest,
  Award,
]
const tips = [
  'Open Repository. Trace the pricing cycle, isolate it and run the discount tests.',
  'Choose your boundaries in Architecture. One modular app is valid. Support both API versions and verify retries.',
  'Choose private schemas or separate databases. Match table writers and reconcile paid bookings.',
  'Enable integration tests. Expand, copy and verify prices. Roll back the bad fee, fix the mapping and resume.',
  'Try 11 app instances, four partitions, a read replica, twelve workers, a breaker and queued side effects.',
]
const quiz = [
  [
    'What limits the impact of a discount change?',
    'One pricing interface',
    'More servers',
    'More shared writes',
  ],
  [
    'What protects a payment on retry?',
    'Change the amount',
    'Reuse the purchase key',
    'Start a new charge',
  ],
  [
    'How do you detect missing bookings?',
    'Count only bookings',
    'Discard NULLs',
    'LEFT JOIN from payments',
  ],
  [
    'When can you remove legacy fields?',
    'After verification and cutover',
    'Before backfill',
    'During the first test',
  ],
  [
    'What isolates an expensive report?',
    'More checkout retries',
    'A read replica',
    'An extra pricing import',
  ],
]
const answers = [0, 1, 2, 0, 1]
function download(ext: string, content: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([content], {
      type: ext === 'svg' ? 'image/svg+xml' : ext === 'json' ? 'application/json' : 'text/markdown',
    }),
  )
  a.download = 'Nexa-Engineering-HQ.' + ext
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
function diagram(d: Design) {
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="520"><rect width="800" height="520" fill="#131629"/><g font-family="sans-serif" fill="white"><text x="40" y="45" font-size="23">Nexa · ' +
    style(d) +
    '</text><text x="60" y="90">Core</text><text x="452" y="90">Independent services</text>' +
    modules
      .map(
        (m, i) =>
          '<g transform="translate(' +
          (split(d, i) ? 450 : 60) +
          ' ' +
          (105 + i * 48) +
          ')"><rect width="286" height="40" rx="10" fill="#484484"/><text x="16" y="26">' +
          m +
          '</text></g>',
      )
      .join('') +
    '<text x="60" y="489">' +
    d.shards +
    ' partitions · ' +
    d.capacity +
    ' app instances · ' +
    d.workers +
    ' workers</text></g></svg>'
  )
}
function Portfolio({
  h,
  save,
  replay,
}: {
  h: HQ
  save: (q: Partial<HQ>) => void
  replay: () => void
}) {
  const [grade, mark] = useState(false),
    p = h.main,
    r = simulate(p, h.source),
    done = h.history.length === 5
  const lines = h.history.map((x, i) => {
    const a = simulate(x, h.source)
    return (
      titles[i] +
      ' · ' +
      n(goals[i]) +
      ' registrations · ' +
      style(x.d) +
      ' · day ' +
      x.day +
      ' · ' +
      n(a.cost) +
      ' credits · debt ' +
      a.debt
    )
  })
  const badges = [
    'Spaghetti Slayer',
    'Boundary Builder',
    'Contract Guardian',
    'Data Detective',
    'Migration Master',
    ...(r.failed === 0 ? ['Zero Downtime'] : []),
    'Team Captain',
    'Millionaire Engineer',
    ...(r.debt < 25 ? ['Debt Collector'] : []),
    ...(h.promoted ? ['Architect’s Choice'] : []),
  ]
  const recommendation =
    r.debt >= 25
      ? 'Reduce shared dependencies before expanding.'
      : r.cost > limits[p.scenario] * 0.9
        ? 'Reserve more capacity in the budget.'
        : 'Test a second regional outage before expanding.'
  const assessment = [
    ['Architecture', style(p.d)],
    ['Databases', n(p.sql?.found ?? 0) + ' payments reconciled'],
    ['Reliability', r.p95 + ' ms worst P95'],
    ['Delivery', p.d.rollback + ' rollbacks'],
    ['Cost', n(limits[p.scenario] - r.cost) + ' credits spare'],
    ['Leadership', 90 - p.day + ' days remaining'],
  ].map(([key, value]) => key + ' · ' + value)
  const report = [
    '# Nexa · Simulated engineering case study',
    h.promoted ? 'Tech Lead' : 'Senior Backend Engineer',
    ...lines,
    ...assessment,
    'Peak P95 ' + r.p95 + ' ms · ' + r.failed + ' failed requests · ' + r.score + '% satisfaction',
    p.sql?.engine +
      ' · ' +
      p.sql?.rows +
      ' rows · ' +
      p.sql?.found +
      ' repaired · ' +
      p.sql?.ms +
      ' ms',
    p.sql?.sql,
    badges.join(' · '),
    recommendation,
    h.reflection,
  ].join('\n\n')
  return (
    <>
      <h3>Architecture evolution</h3>
      <p>
        {h.source.plan} · {n(h.source.active)} active at 100K · {h.source.fleet} inherited servers
      </p>
      {lines.map((x) => (
        <div key={x} className="hq-note">
          {x}
        </div>
      ))}
      {!done ? (
        <p>Complete all five releases to open the Tech Lead review.</p>
      ) : (
        <>
          <h2>{h.promoted ? 'Promoted · Tech Lead' : 'Tech Lead interview'}</h2>
          <div className="hq-columns">
            {assessment.map((x) => (
              <div key={x} className="hq-note">
                {x}
              </div>
            ))}
          </div>
          <p>{badges.join(' · ')}</p>
          <div className="hq-note">{recommendation}</div>
          {quiz.map(([q, ...opts], i) => (
            <label key={q}>
              {q}
              <select
                disabled={h.promoted}
                value={h.answers[i] ?? -1}
                onChange={(e) => {
                  mark(false)
                  save({
                    answers: quiz.map((_, j) => (i === j ? +e.target.value : (h.answers[j] ?? -1))),
                  })
                }}
              >
                <option value="-1">Select answer</option>
                {opts.map((o, j) => (
                  <option key={o} value={j}>
                    {o}
                  </option>
                ))}
              </select>
              {grade && answers[i] !== h.answers[i] && <small>Review {titles[i]}.</small>}
            </label>
          ))}
          <label>
            Defend your {style(p.d)}. What would you change at ten million customers? Write 50
            characters or more.
            <textarea
              disabled={h.promoted}
              value={h.reflection}
              onChange={(e) => save({ reflection: e.target.value })}
            />
          </label>
          <small>Maya scores the choices locally. Your explanation is for self-review.</small>
          {!h.promoted && (
            <button
              className="ga-primary"
              disabled={h.reflection.trim().length < 50}
              onClick={() => {
                mark(true)
                if (answers.every((x, i) => x === h.answers[i])) save({ promoted: true })
              }}
            >
              Submit Tech Lead review
            </button>
          )}
          <div className="ga-row">
            <button onClick={() => download('md', report)}>Markdown</button>
            <button
              onClick={() => download('json', JSON.stringify({ simulation: true, h }, null, 2))}
            >
              Export HQ JSON
            </button>
            <button onClick={() => download('svg', diagram(p.d))}>Diagram SVG</button>
            <button onClick={() => window.print()}>Print / PDF</button>
            <button onClick={replay}>Fork launch</button>
          </div>
          <pre className="hq-print">{report}</pre>
        </>
      )}
    </>
  )
}
export default function Growth({
  openMission,
  book,
  update,
  status,
  leave,
}: {
  book: Career
  update: (v: Career) => void
  status: string
  openMission: () => void
  leave: () => void
}) {
  const b = book.branches[book.active],
    h = b.growth!,
    i = h.history.length,
    p = h.work,
    r = simulate(p, h.source),
    rules = checks(h),
    done = i === 5,
    tab = h.tab
  const [focus, expand] = useState(false),
    [width, resize] = useState(292),
    [menu, show] = useState(false),
    [note, tell] = useState(''),
    [name, type] = useState('')
  function save(q: Partial<HQ>) {
    update({
      ...book,
      branches: book.branches.map((v, j) =>
        j === book.active ? { ...v, growth: { ...h, ...q } } : v,
      ),
    })
  }
  function change(q: Partial<Plan>) {
    if (!done) {
      save({ work: { ...p, ...q }, pr: 0 })
      tell('')
    }
  }
  function edit(x: Partial<Design>) {
    change({ d: { ...p.d, ...x } })
  }
  function go(tab: number) {
    show(false)
    tell('')
    save({ tab })
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        show((x) => !x)
      } else if (e.key === 'Escape') show(false)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  function replay() {
    const work = h.history[3]
    update({
      ...book,
      active: book.branches.length,
      branches: [
        ...book.branches,
        {
          ...b,
          name: 'Launch ' + book.branches.length,
          growth: {
            ...h,
            work,
            main: work,
            history: h.history.slice(0, 4),
            tab: 7,
            pr: 0,
            reflection: '',
            answers: [],
            promoted: false,
          },
        },
      ],
    })
    window.scrollTo(0, 0)
  }
  const all = rules.every((x) => x[1]),
    next = rules.find((x) => !x[1])
  const nav = tabs.map((x, j) => {
    const Icon = icons[j]
    return (
      <button key={x} aria-pressed={tab === j} onClick={() => go(j)}>
        <Icon size={16} />
        {x}
      </button>
    )
  })
  const canMerge = all && h.pr === 2
  const jobs = schedule(p, h.source)
  return (
    <main className="wrap ga hq">
      <div className="ga-row">
        <div>
          <div className="ga-tag">
            <GitBranch size={15} /> NEXA ENGINEERING HQ / 04
          </div>
          <h1>
            Growing Pains<span>.</span>
          </h1>
          <small>
            {h.source.quick ? 'Practice' : b.name} · {status} · {h.name}
          </small>
        </div>
        {h.promoted && (
          <button className="ga-primary" onClick={openMission}>
            {b.mission ? 'Resume Chapter 05' : 'Continue to Chapter 05'}
          </button>
        )}
        <button onClick={leave}>
          <ArrowLeft /> Garage
        </button>
        <button onClick={() => show(!menu)}>
          <Command /> Jump
        </button>
        <button aria-pressed={focus} onClick={() => expand(!focus)}>
          <Maximize2 /> Focus
        </button>
      </div>
      {menu && (
        <div className="hq-menu" role="dialog" aria-label="Workspace shortcuts">
          <div className="ga-row">
            <h3>Jump to workspace</h3>
            <button onClick={() => show(false)}>Close</button>
          </div>
          {nav}
        </div>
      )}
      <div className="hq-strip">
        {[
          ['Registered', n(goals[i - 1] ?? 100000)],
          ['Engineering time', 'Day ' + p.day + ' / 90'],
          ['Monthly credits', n(r.cost) + ' / ' + n(limits[p.scenario])],
          ['Technical debt', r.debt + ' / 100'],
        ].map(([k, x]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{x}</strong>
          </div>
        ))}
      </div>
      {note && (
        <div role="status" className="hq-note">
          {note}
        </div>
      )}
      <div
        className={'hq-layout ' + (focus ? 'wide' : '')}
        style={{ gridTemplateColumns: focus ? '1fr' : '170px minmax(0,1fr) ' + width + 'px' }}
      >
        {!focus && <nav aria-label="Engineering workspaces">{nav}</nav>}
        <section className="hq-stack hq-content">
          <div className="ga-row">
            <h2>{tabs[tab]}</h2>
            <small>{style(p.d)}</small>
          </div>
          {done && tab !== 9 ? (
            <>
              <p>
                Release archived. Fork the launch from your portfolio to run another experiment.
              </p>
              <button onClick={() => go(9)}>View portfolio</button>
            </>
          ) : tab === 9 ? (
            <Portfolio h={h} save={save} replay={replay} />
          ) : tab === 8 ? (
            <>
              <h3>
                PR #{i + 1} · {h.name} → main
              </h3>
              <p>
                Local simulation. Changing the design clears earlier test results. Merge publishes
                this milestone to your saved career.
              </p>
              {rules.map(([label, ok, j]) => (
                <div className="ga-line" key={label}>
                  <span>{label}</span>
                  <button onClick={() => go(j)}>{ok ? '✓ Pass' : 'Repair'} →</button>
                </div>
              ))}
              <div className="ga-row">
                <button disabled={h.pr > 0} onClick={() => save({ pr: 1 })}>
                  Open PR
                </button>
                <button
                  disabled={!h.pr}
                  onClick={() => {
                    save({ pr: 2 })
                    tell(
                      all
                        ? 'All checks passed. Maya approves this release.'
                        : 'Blocked. Follow a repair link and rerun checks.',
                    )
                  }}
                >
                  Run CI
                </button>
                <button
                  className="ga-primary"
                  disabled={!canMerge}
                  onClick={() => {
                    save(merge(h))
                    tell(titles[i] + ' shipped · ' + n(goals[i]) + ' customers')
                    window.scrollTo(0, 0)
                  }}
                >
                  Merge release
                </button>
              </div>
              <details open>
                <summary>Alternative designs</summary>
                <p>
                  Fork a draft to compare against this one. Merging archives the winner and clears
                  alternatives for this milestone.
                </p>
                <div className="ga-row">
                  <input
                    aria-label="Branch name"
                    placeholder="feature/payments"
                    maxLength={40}
                    value={name}
                    onChange={(e) => type(e.target.value)}
                  />
                  <button
                    disabled={
                      !name.trim() ||
                      h.branches.some((x) => x.name === name.trim()) ||
                      h.name === name.trim()
                    }
                    onClick={() => {
                      save({
                        branches: [...h.branches, { name: h.name, plan: p, stage: i }],
                        name: name.trim(),
                        pr: 0,
                      })
                      type('')
                    }}
                  >
                    Fork design
                  </button>
                </div>
                {[{ name: 'main', plan: h.main }, ...h.branches].map((x, j) => {
                  const a = simulate(x.plan, h.source)
                  return (
                    <div className="ga-line" key={j}>
                      {x.name} · {n(a.cost)} cr · {a.p95} ms · debt {a.debt}
                      <button
                        onClick={() =>
                          save({
                            work: x.plan,
                            pr: 0,
                            ...(j
                              ? {
                                  name: x.name,
                                  branches: h.branches.map((y, k) =>
                                    k === j - 1 ? { name: h.name, plan: p, stage: i } : y,
                                  ),
                                }
                              : {}),
                          })
                        }
                      >
                        {j ? 'Switch to ' + x.name : 'Reset to main'}
                      </button>
                    </div>
                  )
                })}
              </details>
            </>
          ) : (
            <Tools key={tab} h={h} change={change} edit={edit} go={go} />
          )}
        </section>
        {!focus && (
          <aside className="hq-stack">
            <div className="ga-row">
              <b>Maya · {done ? 'Review' : '0' + (i + 1) + ' / 05'}</b>
              <input
                type="range"
                min={250}
                max={350}
                value={width}
                aria-label="Panel width"
                onChange={(e) => resize(+e.target.value)}
              />
            </div>
            <h2>{titles[i] ?? 'One million'}</h2>
            {done ? (
              <p>All five releases passed. Defend your decisions in Portfolio.</p>
            ) : (
              <>
                <p>{tips[i]}</p>
                <button className="ga-primary" onClick={() => go([1, 2, 3, 4, 7][i])}>
                  Open assignment
                </button>
                <div className="hq-note">
                  <small>NEXT CHECK</small>
                  <b>{next?.[0] ?? 'Ready for review'}</b>
                  {next && <button onClick={() => go(next[2])}>Investigate</button>}
                </div>
                <button onClick={() => go(5)}>
                  {jobs[i].done ? '✓ Sprint ready' : 'Plan sprint'} · {tasksLabel(jobs[i].end)}
                </button>
                <button onClick={() => go(8)}>
                  Review changes · {rules.filter((x) => x[1]).length}/{rules.length}
                </button>
                <details>
                  <summary>Architecture review</summary>
                  <p>
                    {count(p.d) >= 5
                      ? 'Five engineers are supporting at least five separate services. Compare the cost with fewer boundaries.'
                      : r.cost > limits[p.scenario] * 0.9
                        ? 'Budget is tight. Compare service and fleet costs in Finance.'
                        : !p.d.contract
                          ? 'What stops a retry from creating another payment?'
                          : !p.sql
                            ? 'Confirm that every payment has a booking before migrating.'
                            : r.backlog
                              ? 'Workers still have unfinished jobs after recovery.'
                              : 'Compare the hottest interval with the slow payment interval before you approve.'}
                  </p>
                </details>
                <small>Next milestone · {n(goals[i])}</small>
              </>
            )}
            <small>
              Simulated company and traffic. SQL runs on this device. Ctrl / ⌘ K opens shortcuts.
            </small>
          </aside>
        )}
      </div>
    </main>
  )
}
function tasksLabel(end: number) {
  return isFinite(end) ? 'Day ' + end : 'Unassigned'
}
