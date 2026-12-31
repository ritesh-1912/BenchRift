import { start as startMission } from './mission/state'
import { start as startHQ } from './growth/model'
import { start as launchViral, targets as viralTargets } from './viral/model'
import { screen } from '../screen'
import { init } from './first/model'
const Command = screen(() => import('./command/Command'))
const Atlas = screen(() => import('./atlas/Atlas'))
const PlatformStudio = screen(() => import('./platform/Studio'))
const Mission = screen(() => import('./mission/Control'))
const Growth = screen(() => import('./growth/HQ'))
const Viral = screen(() => import('./viral/Viral'))
const First = screen(() => import('./first/First'))
import { useEffect, useState, useRef } from 'react'
import {
  ArrowRight,
  BriefcaseBusiness,
  GitBranch,
  Clock3,
  Users,
  Coins,
  Activity,
  Sparkles,
} from 'lucide-react'
import { Office } from './Office'
import { load, persist } from './storage'
import {
  apply,
  begin,
  checklist,
  chapters,
  debt,
  duration,
  fork,
  hires,
  levels,
  metrics,
  milestones,
  plans,
  review,
  strategies,
  tasks,
  titles,
  valid,
  type Career as Book,
  type State,
  type Action,
  type Proof,
} from './model'
import { summarize } from '../benchmark/experiment'
import './career.css'
const tabs = [
  'Headquarters',
  'Inbox',
  'Engineering',
  'Architecture',
  'Team',
  'Finance',
  'Timeline',
  'Portfolio',
]
const steps = [1, 3, 2, 2, 2, 7]
const calls = [
  'Meet the founders',
  'Design the service',
  'Investigate search',
  'Prepare launch',
  'Resolve incident',
  'View portfolio',
]
const objectives = [
  'Agree on a launch date for Nexa’s first ticketing app. You have one developer and 500 credits.',
  'Choose the smallest design that can handle the rush. Leave room for search and repairs.',
  'Predict the fastest lookup. Test all three strategies on the same catalog, then choose one.',
  'Spend your remaining days on testing or launch now. Unfinished work changes the incident.',
  'Recover missed registrations, check duplicate bookings and defend your decisions to Maya.',
  'You’ve earned a promotion. Compare your branches and take your project evidence with you.',
]
function download(name: string, body: string, type: string) {
  const a = document.createElement('a')
  a.download = name
  a.href = URL.createObjectURL(new Blob([body], { type }))
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
export default function Career() {
  const [book, set] = useState<Book>(),
    [status, report] = useState('Opening career…')
  useEffect(() => {
    let active = true
    load().then(
      (b) => {
        if (active) {
          set(b)
          report('Local career')
        }
      },
      () => {
        if (active) {
          set(begin())
          report('Storage unavailable · export a backup')
        }
      },
    )
    return () => {
      active = false
    }
  }, [])
  function update(b: Book) {
    set(b)
    persist(b).then(
      () => report('Saved locally'),
      () => report('Storage unavailable · export a backup'),
    )
  }
  const [command, showCommand] = useState(false)
  const [atlas, showAtlas] = useState(false)
  const [studio, showStudio] = useState(false)
  const [control, showControl] = useState(false)
  const [hq, showHQ] = useState(false)
  const [viral, setViral] = useState(false)
  const [chapter, enter] = useState(false)
  if (!book)
    return (
      <p className="wrap" role="status">
        {status}
      </p>
    )
  const branch = book.branches[book.active]
  const s = branch.steps.at(-1)!
  function openCommand() {
    showAtlas(false)
    showCommand(true)
    window.scrollTo(0, 0)
  }
  if (command)
    return (
      <Command
        book={book}
        update={update}
        status={status}
        leave={() => {
          showCommand(false)
          window.scrollTo(0, 0)
        }}
      />
    )
  function openAtlas() {
    showStudio(false)
    showAtlas(true)
    window.scrollTo(0, 0)
  }
  if (atlas)
    return (
      <Atlas
        openCommand={openCommand}
        book={book}
        update={update}
        status={status}
        leave={() => {
          showAtlas(false)
          window.scrollTo(0, 0)
        }}
      />
    )
  function openPlatform() {
    showControl(false)
    showStudio(true)
    window.scrollTo(0, 0)
  }
  if (studio)
    return (
      <PlatformStudio
        openAtlas={openAtlas}
        book={book}
        update={update}
        status={status}
        leave={() => {
          showStudio(false)
          window.scrollTo(0, 0)
        }}
      />
    )
  function openMission() {
    if (!book) return
    if (!branch.mission) {
      if (branch.growth?.promoted)
        update({
          ...book,
          branches: book.branches.map((entry, i) =>
            book.active === i ? { ...entry, mission: startMission(branch.growth) } : entry,
          ),
        })
      else
        update({
          ...book,
          active: book.branches.length,
          branches: [
            ...book.branches,
            {
              ...begin().branches[0],
              name: 'Command ' + book.branches.length,
              mission: startMission(),
            },
          ],
        })
    }
    showHQ(false)
    showControl(true)
    window.scrollTo(0, 0)
  }
  if (control && branch.mission)
    return (
      <Mission
        openPlatform={openPlatform}
        book={book}
        status={status}
        update={update}
        leave={() => {
          showControl(false)
          window.scrollTo(0, 0)
        }}
      />
    )
  function openHQ() {
    if (!book) return
    if (!branch.growth) {
      if (branch.viral?.promoted)
        update({
          ...book,
          branches: book.branches.map((entry, i) =>
            book.active === i ? { ...entry, growth: startHQ(branch.viral) } : entry,
          ),
        })
      else
        update({
          ...book,
          active: book.branches.length,
          branches: [
            ...book.branches,
            {
              ...begin().branches[0],
              name: 'Expansion ' + book.branches.length,
              growth: startHQ(),
            },
          ],
        })
    }
    setViral(false)
    showHQ(true)
    window.scrollTo(0, 0)
  }
  if (hq && branch.growth)
    return (
      <Growth
        openMission={openMission}
        book={book}
        status={status}
        update={update}
        leave={() => {
          showHQ(false)
          window.scrollTo(0, 0)
        }}
      />
    )
  function openViral() {
    if (!book) return
    if (!branch.viral) {
      if (branch.first?.promoted) {
        const viral = launchViral(
          branch.first,
          branch.first.quick ? 'Practice company' : plans[s.plan],
        )
        update({
          ...book,
          branches: book.branches.map((b, i) => (i === book.active ? { ...branch, viral } : b)),
        })
      } else
        update({
          ...book,
          active: book.branches.length,
          branches: [
            ...book.branches,
            {
              ...begin().branches[0],
              name: 'Festival ' + book.branches.length,
              viral: launchViral(),
            },
          ],
        })
    }
    enter(false)
    setViral(true)
    window.scrollTo(0, 0)
  }
  if (viral && branch.viral)
    return (
      <Viral
        openHQ={openHQ}
        book={book}
        update={update}
        status={status}
        leave={() => {
          setViral(false)
          window.scrollTo(0, 0)
        }}
      />
    )
  if (chapter && branch.first)
    return (
      <First
        openViral={openViral}
        key={book.active}
        book={book}
        update={update}
        status={status}
        leave={() => enter(false)}
      />
    )
  function start() {
    if (!book) return
    if (!branch.first) {
      if (s.stage === 5)
        update({
          ...book,
          branches: book.branches.map((b, i) => (i === book.active ? { ...b, first: init(s) } : b)),
        })
      else {
        const practice = begin().branches[0]
        update({
          ...book,
          active: book.branches.length,
          branches: [
            ...book.branches,
            {
              ...practice,
              name: 'Practice ' + book.branches.length,
              first: init(practice.steps[0], true),
            },
          ],
        })
      }
    }
    window.scrollTo(0, 0)
    enter(true)
  }
  return (
    <Garage
      openCommand={openCommand}
      openAtlas={openAtlas}
      openPlatform={openPlatform}
      openMission={openMission}
      openHQ={openHQ}
      openViral={openViral}
      start={start}
      key={book.active}
      book={book}
      update={update}
      status={status}
    />
  )
}
function Garage({
  openCommand,
  openAtlas,
  openPlatform,
  openMission,
  openHQ,
  openViral,
  start,
  book,
  update,
  status,
}: {
  openCommand: () => void
  openAtlas: () => void
  openPlatform: () => void
  openMission: () => void
  openHQ: () => void
  openViral: () => void
  start: () => void
  book: Book
  update: (b: Book) => void
  status: string
}) {
  const b = book.branches[book.active],
    s = b.steps.at(-1)!,
    m = metrics(s),
    k = s.stage
  const [tab, setTab] = useState(0),
    [msg, tell] = useState(''),
    [plan, design] = useState(s.plan),
    [servers, scale] = useState(s.servers),
    [prediction, predict] = useState(-1),
    [proof, show] = useState<Proof | undefined>(s.proof),
    [busy, working] = useState(false),
    [progress, progressTo] = useState(''),
    [graded, grade] = useState(false)
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  function go(i: number) {
    setTab(i)
    tell('')
    window.scrollTo(0, 0)
  }
  function commit(next: State, replace = false) {
    const steps = replace ? [...b.steps.slice(0, -1), next] : [...b.steps, next]
    update({
      ...book,
      branches: book.branches.map((v, i) => (i === book.active ? { ...b, steps } : v)),
    })
  }
  function act(a: Action, to = tab) {
    const next = apply(s, a)
    if (next === s) {
      tell(
        'This exceeds the budget or launch deadline. Try a smaller design or fork an earlier checkpoint.',
      )
      return
    }
    commit(next)
    go(to)
    tell(next.history.at(-1)!)
  }
  const reserve = s.staged ? 3 : 1
  const draft = { ...s, plan, servers },
    preview = metrics(draft)
  const hints = [
    'A pilot gives you nine extra days. The campaign adds 30 requests per second.',
    'A monolith packages features together. Extra instances run copies of that application.',
    'An index points directly to rows. It takes space and adds work when records change.',
    m.capacity < m.demand
      ? 'Traffic exceeds capacity. You can still launch with a waitlist or fork an earlier decision.'
      : 'Capacity looks good. Protect retries to keep one reservation per customer.',
    s.recovered
      ? 'Use measured query times and one simulated outcome in your explanation.'
      : 'Monitoring shortens diagnosis. A rollback test makes recovery faster.',
    'Try another path from Timeline. Keep the same difficulty and deadline for a fair comparison.',
  ]
  const next = titles[k] || 'Software Engineer'
  const reviewScore = review(s)
  async function test() {
    const c = new AbortController()
    controller.current = c
    working(true)
    show(undefined)
    progressTo('Opening DuckDB…')
    try {
      const { benchmark } = await import('../benchmark/engine')
      const q = await benchmark(
        { rows: 100000, hits: 65, rounds: 3 },
        (p) => progressTo(p.label),
        c.signal,
      )
      show({
        engine: q.engine,
        checked: q.checked,
        ms: [q.samples.scan, q.samples.index, q.samples.cache].map((v) => summarize(v).median),
        prediction,
      })
      progressTo('')
    } catch {
      progressTo(
        c.signal.aborted ? 'Benchmark cancelled.' : 'DuckDB unavailable. Retry the benchmark.',
      )
    } finally {
      working(false)
    }
  }
  const summary = [
    ['Registered users', s.users + ' / 100'],
    ['Launch deadline', k ? 'Day ' + m.limit : 'Pending'],
    ['Engineering days used', s.day],
    ['Monthly spend', (k >= 2 ? m.cost : 0) + ' / 500 credits'],
    ['Team', hires[s.hire]],
    ['Design', k >= 2 ? plans[s.plan] + ' × ' + s.servers : 'Pending'],
    ['Search', k >= 3 ? strategies[s.search] : 'Pending'],
    ['Launch capacity', k >= 3 ? m.capacity + ' requests/s' : 'Pending'],
    ['Peak demand', k ? m.demand + ' requests/s' : 'Pending'],
    ['Rollout', k >= 3 ? (s.staged ? 'Two waves' : 'All at once') : 'Pending'],
    ['Modeled search delay', k >= 3 ? m.latency + ' ms' : 'Pending'],
    ['Expected monthly revenue', m.sales + ' credits'],
    ['First attempts missed', k >= 4 ? s.failed : 'Pending'],
    ['Duplicate bookings at launch', k >= 4 ? s.duplicates : 'Pending'],
    ['Unfinished work', debt.filter((_, i) => !s.done.includes(i)).join(', ') || 'None'],
  ]
  const measured = s.proof?.ms
    .map((v, i) => strategies[i] + ' · ' + v.toFixed(4) + ' ms')
    .join(' / ')
  const portfolio = [
    '# Nexa · The Garage',
    'Benchrift career simulation · ' + b.name,
    levels[s.level],
    ...summary.map(([name, n]) => name + ' · ' + n),
    '## Local DuckDB measurements',
    measured || 'Pending',
    s.proof ? s.proof.engine + ' · ' + s.proof.checked + ' checks' : '',
    '## Decisions',
    ...s.history,
    '## Defense',
    s.note,
  ].join('\n\n')
  const metricsList = (rows: (string | number)[][]) =>
    rows.map(([name, n]) => (
      <div key={name} className="ga-line">
        <span>{name}</span>
        <b>{n}</b>
      </div>
    ))
  const sqlCard = (q: Proof) => (
    <div className="ga-note">
      <b>
        DuckDB {q.engine} · {q.checked} verified lookups
      </b>
      {metricsList(q.ms.map((v, i) => [strategies[i], v.toFixed(4) + ' ms']))}
      <p>
        Median time per lookup across three rounds. You predicted {strategies[q.prediction]}. The
        fastest here was {strategies[q.ms.indexOf(Math.min(...q.ms))]}. Device speed and cache hits
        matter.
      </p>
    </div>
  )

  return (
    <main className="wrap ga">
      <div className="ga-row">
        <div>
          <div className="ga-tag">
            <BriefcaseBusiness /> ENGINEERING CAREER &nbsp; / &nbsp; 01 OF 08
          </div>
          <h1>
            The Garage<span>.</span>
          </h1>
          <p>From Zero to One Hundred Million · Nexa</p>
        </div>
        <div className="ga-row">
          <small>{status}</small>
          <select
            aria-label="Difficulty"
            value={s.level}
            disabled={k >= 4}
            onChange={(e) => act({ kind: 'level', level: +e.target.value })}
          >
            {levels.map((x, i) => (
              <option key={x} value={i}>
                {x}
              </option>
            ))}
          </select>
          <button onClick={() => go(6)}>
            <GitBranch />
            {b.name}
          </button>
        </div>
      </div>
      <div className="ga-tabs ga-row">
        {tabs.map((v, i) => (
          <button key={v} aria-pressed={tab === i} onClick={() => go(i)}>
            {v}
          </button>
        ))}
      </div>
      <div className="ga-kpis">
        {[Users, Coins, Clock3, Activity].map((I, i) => (
          <div key={i}>
            <small>
              <I />
              {['Customers', 'Monthly credits', 'Days used', 'Open risks'][i]}
            </small>
            <strong>
              {[s.users, k >= 2 ? m.cost : 0, s.day, k >= 2 ? 3 - s.done.length : 0][i]}{' '}
              <em>
                {['/ 100', '/ 500', k >= 4 ? 'since start' : '/ ' + (k ? m.limit : 30), '/ 3'][i]}
              </em>
            </strong>
          </div>
        ))}
      </div>
      {(tab === 0 || tab === 7) && (
        <div className="ga-row ga-chapter">
          <div>
            <b>Chapter 02 · First Customers</b>
            <small>
              {b.first ? (b.first.runs.at(-1)?.users ?? 100) : '100'} → 10,000 customers · SQL, APIs
              and deployment
            </small>
          </div>
          <button className="ga-primary" onClick={start}>
            {b.first
              ? 'Resume Chapter 02'
              : k === 5
                ? 'Continue to Chapter 02'
                : 'Quick Start · Chapter 02'}{' '}
            <ArrowRight />
          </button>
        </div>
      )}
      {(tab === 0 || tab === 7) && (
        <div className="ga-row ga-chapter">
          <div>
            <b>Chapter 03 · Going Viral</b>
            <small>10,000 → 100,000 customers · Festival control room</small>
          </div>
          <button onClick={openViral}>
            {b.viral
              ? 'Resume Chapter 03'
              : b.first?.promoted
                ? 'Continue to Chapter 03'
                : 'Quick Start · Chapter 03'}{' '}
            <ArrowRight />
          </button>
        </div>
      )}
      {(tab === 0 || tab === 7) && (
        <div className="ga-row ga-chapter">
          <div>
            <b>Chapter 04 · Growing Pains</b>
            <small>100,000 → 1,000,000 customers · Engineering HQ</small>
          </div>
          <button onClick={openHQ}>
            {b.growth
              ? 'Resume Chapter 04'
              : b.viral?.promoted
                ? 'Continue to Chapter 04'
                : 'Quick Start · Chapter 04'}{' '}
            <ArrowRight />
          </button>
        </div>
      )}
      {(tab === 0 || tab === 7) && (
        <div className="ga-row ga-chapter">
          <div>
            <b>Chapter 05 · The Breaking Point</b>
            <small>1,000,000 → 5,000,000 customers · Mission Control</small>
          </div>
          <button onClick={openMission}>
            {b.mission
              ? 'Resume Chapter 05'
              : b.growth?.promoted
                ? 'Continue to Chapter 05'
                : 'Quick Start · Chapter 05'}{' '}
            <ArrowRight />
          </button>
        </div>
      )}
      {(tab === 0 || tab === 7) && (
        <div className="ga-row ga-chapter">
          <div>
            <b>Chapter 06 · Building an Ecosystem</b>
            <small>5,000,000 → 10,000,000 customers · Platform Studio</small>
          </div>
          <button onClick={openPlatform}>
            {b.platform
              ? 'Resume Chapter 06'
              : b.mission?.promoted
                ? 'Continue to Chapter 06'
                : 'Quick Start · Chapter 06'}{' '}
            <ArrowRight />
          </button>
        </div>
      )}
      {(tab === 0 || tab === 7) && (
        <div className="ga-row ga-chapter">
          <div>
            <b>Chapter 07 · Going Global</b>
            <small>10,000,000 → 50,000,000 customers · Nexa Atlas</small>
          </div>
          <button onClick={openAtlas}>
            {b.atlas
              ? 'Resume Chapter 07'
              : b.platform?.promoted
                ? 'Continue to Chapter 07'
                : 'Quick Start · Chapter 07'}{' '}
            <ArrowRight />
          </button>
        </div>
      )}
      {(tab === 0 || tab === 7) && (
        <div className="ga-row ga-chapter">
          <div>
            <b>Chapter 08 · The Hundred Million Club</b>
            <small>50,000,000 → 100,000,000 customers · Nexa Command</small>
          </div>
          <button onClick={openCommand}>
            {b.command
              ? 'Resume Chapter 08'
              : b.atlas?.promoted
                ? 'Continue to Chapter 08'
                : 'Quick Start · Chapter 08'}{' '}
            <ArrowRight />
          </button>
        </div>
      )}
      {msg && (
        <div className="ga-message" role="status">
          {msg}
        </div>
      )}
      {tab === 0 && (
        <>
          <div className="ga-grid">
            <div className="ga-scene">
              <Office stage={k} servers={s.servers} go={go} />
              <div className="ga-row">
                <b>Nexa HQ · {k === 5 ? 'Software Engineer' : 'Founding Engineer'}</b>
                <small>
                  {k >= 4 ? (s.deal ? 'Live · pilot cohort' : 'Live · campaign') : 'Pre-launch'} ·{' '}
                  {hires[s.hire]}
                </small>
              </div>
            </div>
            <section>
              <div className="ga-tag">
                {k === 5 ? 'CHAPTER COMPLETE' : 'ASSIGNMENT 0' + (k + 1) + ' / 05'}
              </div>
              <h2>{next}</h2>
              <p>{objectives[k]}</p>
              <button className="ga-primary" onClick={() => go(steps[k])}>
                {k === 4 && s.recovered ? 'Promotion interview' : calls[k]} <ArrowRight />
              </button>
              <div className="ga-note">
                <b>
                  <Sparkles /> Maya · Mentor
                </b>
                {s.level === 0 ? (
                  <p>{hints[k]}</p>
                ) : (
                  <details>
                    <summary>Show hint</summary>
                    <p>{hints[k]}</p>
                  </details>
                )}
              </div>
            </section>
          </div>
          <div className="ga-track">
            {titles.map((a, i) => (
              <button
                key={a}
                disabled={i > k}
                aria-pressed={i === k}
                onClick={() => go(i < k ? 6 : steps[i])}
              >
                <small>{i < k ? '✓ Completed' : '0' + (i + 1)}</small>
                {a}
              </button>
            ))}
          </div>
        </>
      )}
      {tab === 1 && (
        <div className="ga-pair">
          <section>
            <div className="ga-tag">ARJUN · FOUNDER</div>
            <h2>Can we launch in three weeks?</h2>
            <p>
              We have 100 early customers. They need registration, event search and one ticket per
              booking. A campaign means more people hitting refresh at once.
            </p>
            {k === 0 ? (
              <>
                <button className="ga-choice" onClick={() => act({ kind: 'brief', deal: 0 }, 3)}>
                  <b>Accept campaign</b>Day 21 deadline · {130 + 40 * s.level} requests/s
                </button>
                <button className="ga-choice" onClick={() => act({ kind: 'brief', deal: 1 }, 3)}>
                  <b>Negotiate a pilot</b>Day 30 deadline · {100 + 40 * s.level} requests/s
                </button>
              </>
            ) : (
              <div className="ga-note">
                {s.deal ? 'Pilot agreed' : 'Campaign agreed'} · Day {m.limit} · {m.demand}{' '}
                requests/s
              </div>
            )}
          </section>
          <section>
            <h2>Team updates</h2>
            <b>Ananya · Product</b>
            <p>We need all 100 signups. Put people on a waitlist if capacity runs out.</p>
            <b>Rohan · Finance</b>
            <p>
              {500 - (k >= 2 ? m.cost : 0)} credits remain. Include hosting, search and any hire.
            </p>
            <b>Isha · Support</b>
            <p>
              {k < 4
                ? 'What if a customer presses Book twice?'
                : s.recovered
                  ? 'Waitlist cleared. All duplicate reservations reconciled.'
                  : s.failed +
                    ' missed signups. ' +
                    s.duplicates +
                    ' repeat reservations need review.'}
            </p>
            <button onClick={() => go(steps[k])}>Continue assignment →</button>
          </section>
        </div>
      )}
      {tab === 3 && (
        <div className="ga-pair">
          <section>
            <h2>Choose your architecture</h2>
            <p>
              One monolith keeps registration, search and booking together. Microservices split them
              into separate deployments.
            </p>
            {plans.map((p, i) => (
              <button
                key={p}
                className="ga-choice"
                aria-pressed={plan === i}
                disabled={k !== 1}
                onClick={() => design(i)}
              >
                <b>{p}</b>
                {[120, 280, 850][i]} credits · {[4, 9, 24][i]} days · {[90, 180, 400][i]} requests/s
                per instance
              </button>
            ))}
            <label>
              App instances · {servers}
              <input
                type="range"
                min="1"
                max="4"
                value={servers}
                disabled={k !== 1}
                onChange={(e) => scale(+e.target.value)}
              />
            </label>
            <p>Each extra copy costs 70 credits and one day. The database is shared.</p>
          </section>
          <section>
            <div className="ga-tag">DESIGN PREVIEW</div>
            <div className="ga-diagram">
              <div>100 customers</div>↓
              <div>
                {plans[plan]} × {servers}
              </div>
              ↓<div>Database · {strategies[s.search]}</div>
            </div>
            {metricsList([
              ['Monthly total', preview.cost + ' credits'],
              ['Build time', preview.days + ' days'],
              ['App capacity', [90, 180, 400][plan] * servers + ' requests/s'],
              ['Budget left', 500 - preview.cost],
            ])}
            {k === 1 ? (
              <>
                <button
                  className="ga-primary"
                  disabled={preview.cost > 500 || preview.days + 2 > preview.limit}
                  onClick={() => act({ kind: 'build', plan, servers }, 2)}
                >
                  Build architecture
                </button>
                {preview.cost > 500 && (
                  <p>Over budget. Keep at least 35 credits free if you want an index.</p>
                )}
              </>
            ) : (
              <button onClick={() => go(k ? 6 : 1)}>
                {k ? 'Fork earlier design' : 'Open founder brief'}
              </button>
            )}
          </section>
        </div>
      )}
      {tab === 2 && (
        <div className="ga-pair">
          <section>
            <div className="ga-tag">ENGINEERING DESK</div>
            <h2>{next}</h2>
            {k < 2 && (
              <button onClick={() => go(steps[k])}>
                {k === 4 && s.recovered ? 'Promotion interview' : calls[k]}
              </button>
            )}
            {k === 2 && (
              <>
                <p>
                  Search a sample catalog of 100,000 listings. Predict the fastest strategy at 65%
                  cache hits. The local database verifies each result.
                </p>
                <select
                  aria-label="Predict the fastest lookup"
                  disabled={busy}
                  value={prediction}
                  onChange={(e) => {
                    predict(+e.target.value)
                    show(undefined)
                  }}
                >
                  <option disabled value={-1}>
                    Predict the fastest strategy
                  </option>
                  {strategies.map((v, i) => (
                    <option key={v} value={i}>
                      {v}
                    </option>
                  ))}
                </select>
                <button
                  className="ga-primary"
                  disabled={prediction < 0}
                  onClick={() => (busy ? controller.current?.abort() : test())}
                >
                  {busy ? 'Cancel benchmark' : 'Run DuckDB'}
                </button>
                <p role="status">{progress}</p>
                {proof && sqlCard(proof)}
              </>
            )}
            {k === 3 && (
              <>
                <div className="ga-row">
                  <button
                    aria-pressed={!s.staged}
                    onClick={() => s.staged && act({ kind: 'rollout' })}
                  >
                    All at once · 1 day
                  </button>
                  <button
                    aria-pressed={s.staged}
                    disabled={!s.staged && s.day + 3 > m.limit}
                    onClick={() => !s.staged && act({ kind: 'rollout' })}
                  >
                    Two waves · 3 days
                  </button>
                </div>
                <p>
                  Two waves reduce peak traffic by 35% but reserve two more launch days.{' '}
                  {m.limit - s.day - reserve} days left for team tasks.
                </p>
                <div className="ga-load" aria-label="Projected signups" role="img">
                  {Array.from({ length: 100 }, (_, i) => (
                    <i
                      key={i}
                      style={{ background: i < 100 - m.failed ? 'var(--cache)' : 'var(--scan)' }}
                    />
                  ))}
                </div>
                <b>
                  {100 - m.failed} first attempts succeed · {m.failed} waitlisted
                </b>
                <p>
                  Rehearsal · {m.capacity} requests/s capacity against {m.demand} requests/s.{' '}
                  {m.failed} of 100 signups would need another attempt. {m.repeats} extra bookings
                  are expected.
                </p>
                <div className="ga-note">
                  A lost confirmation causes repeat taps. Monitoring cuts detection time. A stable
                  booking key prevents duplicates. A tested rollback gets the service back sooner.
                </div>
                <button onClick={() => go(4)}>Plan team tasks</button>
                <button className="ga-primary" onClick={() => act({ kind: 'launch' })}>
                  Launch Nexa
                </button>
              </>
            )}
            {k === 4 && !s.recovered && (
              <>
                <p>
                  The release stalled. {s.users} customers registered, {s.failed} are waiting and{' '}
                  {s.duplicates} bookings were repeated.
                </p>
                {metricsList([
                  ['Rollback', s.done.includes(2) ? '1 day' : '4 days'],
                  ['Detection', s.done.includes(0) ? 'Immediate' : '2 days'],
                  ['Reconciliation', s.duplicates ? '2 days' : 'None'],
                ])}
                <details>
                  <summary>Review recovery plan</summary>
                  <p>
                    Restore the last working release. Admit the {s.failed} waiting customers in
                    small batches, then compare booking keys and remove {s.duplicates} extra
                    reservations. These repairs clear this incident. Open engineering risks remain.
                  </p>
                </details>
                <button className="ga-primary" onClick={() => act({ kind: 'repair' })}>
                  Recover and reconcile · {m.recovery} days
                </button>
              </>
            )}
            {k === 4 && s.recovered && (
              <>
                <p>
                  Maya · You recovered {s.failed} signups using {plans[s.plan]}. Defend the
                  trade-offs for your promotion.
                </p>
                {checklist(s).map(([q, ...options], i) => (
                  <label key={q}>
                    {q}
                    <select
                      value={s.exam[i] ?? -1}
                      onChange={(e) => {
                        grade(false)
                        commit(
                          {
                            ...s,
                            exam: Array.from({ length: 3 }, (_, j) =>
                              i === j ? +e.target.value : (s.exam[j] ?? -1),
                            ),
                          },
                          true,
                        )
                      }}
                    >
                      <option value="-1">Choose an answer</option>
                      {[0, 1, 2].map((j) => (
                        <option key={j} value={j}>
                          {options[(j - [s.search, 1, 2][i] + 3) % 3]}
                        </option>
                      ))}
                    </select>
                    {graded && !reviewScore[i] && (
                      <small>
                        Revisit{' '}
                        {
                          [
                            'your deployed search strategy',
                            'the booking key',
                            'local benchmark scope',
                          ][i]
                        }
                        .
                      </small>
                    )}
                  </label>
                ))}
                <label>
                  Explain one cost or reliability trade-off
                  <textarea
                    value={s.note}
                    onChange={(e) => commit({ ...s, note: e.target.value }, true)}
                    placeholder="I chose … because …"
                  />
                </label>
                <small>
                  Minimum 30 characters. Your reflection goes into the portfolio. Only the three
                  answers are scored.
                </small>
                <button
                  className="ga-primary"
                  disabled={s.note.trim().length < 30}
                  onClick={() => {
                    grade(true)
                    if (reviewScore.every(Boolean)) act({ kind: 'promote' }, 7)
                  }}
                >
                  Submit review
                </button>
              </>
            )}
            {k === 5 && <button onClick={() => go(7)}>View portfolio</button>}
          </section>
          <section>
            <h2>{k === 2 ? 'Deploy search' : 'Your evidence'}</h2>
            {k === 2 ? (
              <>
                <p>
                  An index adds storage and write work. A cache keeps popular results nearby and
                  needs refreshing. The estimates below model production separately from your local
                  benchmark.
                </p>
                {strategies.map((a, i) => (
                  <button
                    key={a}
                    disabled={!proof || busy || m.cost + [0, 35, 110][i] > 500}
                    className="ga-choice"
                    onClick={() => proof && act({ kind: 'query', search: i, proof })}
                  >
                    <b>Deploy {a}</b>+{[0, 35, 110][i]} credits · {[1, 3, 5][i]} days ·{' '}
                    {[55, 145, 300][i]} requests/s
                  </button>
                ))}
              </>
            ) : (
              <>
                {metricsList(summary.slice(3, 9))}
                {s.proof && sqlCard(s.proof)}
              </>
            )}
            <button onClick={() => go(6)}>Compare timelines</button>
          </section>
        </div>
      )}
      {tab === 4 && (
        <div className="ga-pair">
          <section>
            <h2>Engineering tickets</h2>
            <p>
              {Math.max(0, m.limit - s.day - reserve)} days before launch. Schedule and finish work
              after deploying search.
            </p>
            {tasks.map((a, i) => (
              <div className="ga-note" key={a}>
                <b>
                  {a} · {duration(s, i)} days
                </b>
                <p>{debt[i]}</p>
                {s.done.includes(i) ? (
                  '✓ Done'
                ) : (
                  <div className="ga-row">
                    <button disabled={k !== 3} onClick={() => act({ kind: 'queue', id: i })}>
                      {s.queue.includes(i) ? 'Defer' : 'Schedule'} {a}
                    </button>
                    {s.queue.includes(i) && (
                      <button
                        disabled={k !== 3 || s.day + duration(s, i) + reserve > m.limit}
                        onClick={() => act({ kind: 'work', id: i })}
                      >
                        Finish {a}
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </section>
          <section>
            <h2>{hires[s.hire]}</h2>
            <p>
              One opening. Onboarding takes one day. Each specialist reduces the time required for
              their own tickets.
            </p>
            {hires.slice(1).map((a, i) => (
              <button
                key={a}
                className="ga-choice"
                disabled={
                  !!s.hire ||
                  k !== 3 ||
                  m.cost + [85, 100][i] > 500 ||
                  s.day + 1 + reserve > m.limit
                }
                onClick={() => act({ kind: 'hire', hire: i + 1 })}
              >
                <b>{a}</b>
                {i
                  ? '100 credits · Faster monitoring and rollback'
                  : '85 credits · Faster retry protection'}
              </button>
            ))}
            <button className="ga-primary" onClick={() => go(2)}>
              Engineering desk →
            </button>
          </section>
        </div>
      )}
      {tab === 5 && (
        <div className="ga-pair">
          <section>
            <h2>Monthly forecast</h2>
            {k < 2 ? (
              <p>Build a service to see operating costs.</p>
            ) : (
              metricsList([
                ['Hosting', m.cost - [0, 35, 110][s.search] - [0, 85, 100][s.hire]],
                ['Search', [0, 35, 110][s.search]],
                ['Team', [0, 85, 100][s.hire]],
                ['Revenue', m.sales],
                ['Monthly net', -m.burn],
                ['Runway', Number.isFinite(m.runway) ? m.runway + ' full months' : 'Self-funding'],
              ])
            )}
            <p>
              Fictional credits. Each registered customer brings in three per month. Runway
              estimates how long 1,500 reserve credits cover the monthly shortfall.
            </p>
          </section>
          <section>
            <h2>Operating risks</h2>
            {k < 2
              ? 'Choose an architecture first.'
              : metricsList(debt.map((a, i) => [a, s.done.includes(i) ? 'Protected' : 'Open']))}
            <button onClick={() => go(4)}>View tickets</button>
          </section>
        </div>
      )}
      {tab === 6 && (
        <div className="ga-pair">
          <section>
            <h2>Time machine</h2>
            <p>Fork a decision to create a separate career. The original stays available.</p>
            {b.steps.map((v, i) => (
              <button
                key={i}
                className="ga-line"
                onClick={() => {
                  update(fork(book, i))
                  window.scrollTo(0, 0)
                }}
              >
                {v.history.at(-1) || 'Day 1 · Before the brief'}
                <b>Fork</b>
              </button>
            ))}
          </section>
          <section>
            <h2>Compare branches</h2>
            {book.branches.map((br, i) => {
              const v = br.steps.at(-1)!
              return (
                <button
                  key={i}
                  className="ga-choice"
                  aria-pressed={i === book.active}
                  onClick={() => update({ ...book, active: i })}
                >
                  <b>
                    {br.name} · {levels[v.level]}
                  </b>
                  {br.command && (
                    <small>
                      Nexa Command · {br.command.history.length} of 5 releases ·{' '}
                      {br.command.promoted ? 'Chief Architect' : 'Distinguished Engineer'}
                    </small>
                  )}
                  {br.atlas && (
                    <small>
                      Nexa Atlas · {br.atlas.history.length} of 5 launches ·{' '}
                      {br.atlas.promoted ? 'Distinguished Engineer' : 'Principal Engineer'}
                    </small>
                  )}
                  {br.platform && (
                    <small>
                      Platform Studio · {br.platform.history.length} of 5 launches ·{' '}
                      {br.platform.promoted ? 'Principal Engineer' : 'Staff Engineer'}
                    </small>
                  )}
                  {br.mission && (
                    <small>
                      Mission Control · {br.mission.stage} of 5 incidents ·{' '}
                      {br.mission.promoted ? 'Staff Engineer' : 'Tech Lead'}
                    </small>
                  )}
                  {br.growth && (
                    <small>
                      Growing Pains · {br.growth.history.length} of 5 releases · Day{' '}
                      {br.growth.work.day}
                    </small>
                  )}
                  {br.viral && (
                    <small>
                      Going Viral ·{' '}
                      {(viralTargets[br.viral.records.length - 1] ?? 10000).toLocaleString('en-US')}{' '}
                      customers ·{' '}
                      {br.viral.promoted
                        ? 'Promoted'
                        : br.viral.records.length === 5
                          ? 'Review'
                          : 'Assignment ' + (br.viral.records.length + 1)}
                    </small>
                  )}
                  {br.viral ? 'Garage · ' : ''}
                  {v.users} customers · {v.stage >= 2 ? metrics(v).cost : 0} credits · {v.day} days
                  · {v.duplicates} duplicates ·{' '}
                  {v.stage >= 4 ? 100 - v.failed + ' first attempts succeeded' : 'Pre-launch'}
                </button>
              )
            })}
            <button
              onClick={() =>
                download('Garage-backup.json', JSON.stringify(book), 'application/json')
              }
            >
              Back up careers
            </button>
            <label>
              Restore backup as new branches
              <input
                type="file"
                accept=".json"
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  if (!file) return
                  try {
                    if (file.size > 8000000) throw Error()
                    const data: Book = JSON.parse(await file.text())
                    if (!valid(data)) throw Error()
                    update({
                      ...book,
                      active: book.branches.length + data.active,
                      branches: [
                        ...book.branches,
                        ...data.branches.map((br, i) => ({
                          ...br,
                          name: 'Restored ' + (book.branches.length + i),
                        })),
                      ],
                    })
                  } catch {
                    tell('Cannot read this career backup. Existing branches are safe.')
                  }
                }}
              />
            </label>
            <button
              onClick={() =>
                update({
                  ...book,
                  active: book.branches.length,
                  branches: [
                    ...book.branches,
                    { ...begin().branches[0], name: 'Career ' + book.branches.length },
                  ],
                })
              }
            >
              Start another career
            </button>
          </section>
        </div>
      )}
      {tab === 7 && (
        <div className="ga-pair">
          <section>
            <div className="ga-tag">SIMULATION PORTFOLIO · {b.name}</div>
            <h2>{k === 5 ? 'Promoted · Software Engineer' : 'Founding Engineer'}</h2>
            {metricsList(summary)}
            {measured && <p>Measured in DuckDB · {measured}</p>}
            <p>{s.note}</p>
            <details open>
              <summary>Decision history</summary>
              {s.history.map((a, i) => (
                <p key={i}>{a}</p>
              ))}
            </details>
            <div className="ga-row">
              <button onClick={() => download('Garage.md', portfolio, 'text/markdown')}>
                Markdown
              </button>
              <button
                onClick={() =>
                  download(
                    'Garage.json',
                    JSON.stringify({ simulation: true, summary, state: s }, null, 2),
                    'application/json',
                  )
                }
              >
                Export JSON
              </button>
              <button onClick={() => window.print()}>Print / Save PDF</button>
            </div>
          </section>
          <section>
            <h2>Skill milestones</h2>
            {[
              'Planning',
              'System design',
              'SQL experiments',
              'Hello, Production',
              'First Hundred',
              'Promotion review',
            ].map((a, i) => (
              <div className="ga-line" key={a}>
                {a}
                <b>
                  {(i === 4 ? s.recovered : i === 5 ? k === 5 : k > i) ? '✓ Earned' : 'Pending'}
                </b>
              </div>
            ))}
            <h2>Career roadmap</h2>
            {chapters.map((a, i) => (
              <div className="ga-line" key={a}>
                {a} · {milestones[i]}
                <b>
                  {!i
                    ? k === 5
                      ? 'Completed'
                      : 'Playable'
                    : i === 1
                      ? b.first?.promoted
                        ? 'Completed'
                        : 'Playable'
                      : i === 2
                        ? b.viral?.promoted
                          ? 'Completed'
                          : 'Playable'
                        : i === 3
                          ? b.growth?.promoted
                            ? 'Completed'
                            : 'Playable'
                          : i === 4
                            ? b.mission?.promoted
                              ? 'Completed'
                              : 'Playable'
                            : i === 5
                              ? b.platform?.promoted
                                ? 'Completed'
                                : 'Playable'
                              : i === 6
                                ? b.atlas?.promoted
                                  ? 'Completed'
                                  : 'Playable'
                                : b.command?.promoted
                                  ? 'Completed'
                                  : 'Playable'}
                </b>
              </div>
            ))}
          </section>
        </div>
      )}
      <small>
        Chapter 1 · Simulated company and traffic. DuckDB timings come from this device. No account
        required.
      </small>
    </main>
  )
}
