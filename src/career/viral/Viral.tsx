import { useState, useMemo, useEffect } from 'react'
import {
  ArrowLeft,
  Radio,
  GitBranch,
  Play,
  Pause,
  Rewind,
  Maximize2,
  Server,
  Database,
  Layers,
  Workflow,
  Users,
  Mail,
} from 'lucide-react'
import type { Career } from '../model'
import {
  simulate,
  missions,
  targets,
  awards,
  checks,
  stamp,
  revise,
  advance,
  policies,
  type CareerRun,
  type Design,
  type Result,
} from './model'
import { Desk, Reality, tools, n } from './Desk'
import './viral.css'
const hints = [
  [
    'Watch the app layer at the second wave.',
    'Add capacity before the spike. Scaling needs time.',
    'Try five servers at tier 2.',
  ],
  [
    'What happens when a popular page expires?',
    'Run SQL. Share cache refills and clear changed prices.',
    'Use capacity 80, LRU, shared refresh and price refresh. Verify SQL.',
  ],
  [
    'Check which node receives traffic during the outage.',
    'Remove dead servers and respect the smaller node.',
    'Use Adaptive with health checks.',
  ],
  [
    'What can wait until after checkout?',
    'Keep mail for retries and store each job with its booking.',
    'Queue all four jobs. Use nine workers, retries and the durable outbox.',
  ],
  [
    'Look at 02:00. Can a customer safely retry?',
    'Separate waiting for a payment from charging it twice.',
    'Enable pending responses and unique payment keys in Safety.',
  ],
]
const questions = [
  [
    'What helps when one server is full?',
    'Share requests across more servers',
    'Keep retrying immediately',
    'Disable monitoring',
  ],
  [
    'What keeps the new festival price visible?',
    'Longer TTL',
    'Invalidate when the price changes',
    'Increase worker count',
  ],
  [
    'How do you protect traffic during a crash?',
    'Keep sending equal shares',
    'Disable the probe',
    'Exclude unhealthy servers',
  ],
  [
    'How can jobs survive a checkout crash?',
    'Store the job with its booking',
    'Forget failed jobs',
    'Wait for a receipt in checkout',
  ],
  [
    'How can a payment retry stay safe?',
    'Create a fresh purchase',
    'Reuse the purchase key',
    'Skip verification',
  ],
]
const answers = [0, 1, 2, 0, 1]
function download(file: string, text: string) {
  const a = document.createElement('a')
  a.download = 'Nexa-Going-Viral.' + file
  a.href = URL.createObjectURL(
    new Blob([text], { type: file === 'json' ? 'application/json' : 'text/markdown' }),
  )
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
function MapView({
  f,
  open,
  playing,
}: {
  f: Result['last']
  open: (i: number) => void
  playing: boolean
}) {
  const nodes = [
    [Users, 'Arrival', n(f.demand) + '/s', 0, false],
    [Workflow, 'Balancer', policies[f.d.route], 2, f.ok < f.demand],
    [Server, 'App fleet', f.cap.length + ' servers', 0, f.served < f.demand],
    [Layers, 'Redis', n(f.hit * 100) + '% hits', 1, f.old],
    [Database, 'Database', n(f.reads) + ' reads/s', 5, f.reads > f.db],
    [Mail, 'Queue', n(f.pending + f.dead) + ' waiting', 3, f.offline || f.pending > 0 || !!f.lost],
  ] as const
  return (
    <div className={'gv-map ' + (playing ? 'flow' : '')}>
      <svg viewBox="0 0 600 300" preserveAspectRatio="none" aria-hidden="true">
        {[
          'M100 75 H500',
          'M500 75 V150 H100 V225',
          'M300 150 V225',
          'M500 150 V225',
          'M100 225 H300',
        ].map((path) => (
          <g key={path}>
            <path d={path} />
            <path d={path} className="gv-stream" />
          </g>
        ))}
      </svg>
      {nodes.map(([Icon, label, value, index, bad]) => (
        <button key={label} className={bad ? 'warn' : ''} onClick={() => open(index)}>
          <Icon size={20} />
          <strong>{label}</strong>
          <small>{value}</small>
        </button>
      ))}
    </div>
  )
}
function Review({
  v,
  save,
  fork,
}: {
  fork: (i: number) => void
  v: CareerRun
  save: (q: Partial<CareerRun>) => void
}) {
  const [grade, mark] = useState(false)
  const final = v.records[4],
    d = final.edits.at(-1)!.d
  const lines = useMemo(
    () =>
      v.records.map((rec, i) => {
        const config = rec.edits.at(-1)!.d
        const result = simulate(i, rec.edits, v.origin)
        return [
          missions[i],
          n(targets[i]) + ' customers',
          n(rec.retained) + ' active',
          result.ms + ' ms peak P95',
          n(result.last.orders) + ' bookings',
          config.servers + ' servers × tier ' + config.size,
          policies[config.route],
          config.cache + ' cache units',
          config.workers + ' workers',
          rec.spend + ' credits',
          rec.score + '% satisfaction',
          'Debt: ' + (rec.debt.join(', ') || 'None'),
        ].join(' · ')
      }),
    [v.records, v.origin],
  )
  const report = [
    '# Going Viral · Simulated career',
    v.promoted ? 'Senior Backend Engineer' : 'Backend Engineer',
    v.origin.plan + ' · 10,000 customers · ' + v.origin.cost + ' credits',
    ...lines,
    'DuckDB ' + v.sql?.engine + ' · ' + v.sql?.ms + ' ms',
    v.sql?.query,
    v.reflection,
  ].join('\n\n')
  return (
    <section className="gv-stack">
      <h2>{v.promoted ? 'Promoted · Senior Backend Engineer' : 'Maya’s promotion interview'}</h2>
      <p>
        100,000 registrations · {n(final.retained)} active · {final.spend} credits ·{' '}
        {policies[d.route]} routing
      </p>
      <h3>Architecture evolution</h3>
      <details>
        <summary>Replay an assignment on a new branch</summary>
        <p>
          Keep this portfolio in Garage → Timeline. The new branch starts with your saved release
          and its pinned comparison.
        </p>
        <div className="ga-row">
          {missions.map((x, i) => (
            <button key={x} onClick={() => fork(i)}>
              Replay {x}
            </button>
          ))}
        </div>
      </details>
      <p>
        {v.origin.plan} · {v.origin.initial.servers} servers · {v.origin.cost} credits at 10K
      </p>
      {lines.map((x, i) => (
        <div className="gv-note" key={x}>
          <b>✓ {awards[i]}</b>
          {x}
        </div>
      ))}
      <b>✓ Budget Guardian · The Hundred Thousand Club</b>
      {questions.map(([q, ...opts], i) => (
        <label key={q}>
          {q}
          <select
            disabled={v.promoted}
            value={v.answers[i] ?? -1}
            onChange={(e) => {
              mark(false)
              save({
                answers: questions.map((_, j) =>
                  j === i ? +e.target.value : (v.answers[j] ?? -1),
                ),
              })
            }}
          >
            <option value="-1">Choose an answer</option>
            {opts.map((o, j) => (
              <option key={o} value={j}>
                {o}
              </option>
            ))}
          </select>
          {grade && v.answers[i] !== answers[i] && <small>Revisit {missions[i]}.</small>}
        </label>
      ))}
      <label>
        What would break at twice the traffic with {d.servers} servers? Defend your design in at
        least 40 characters.
        <textarea
          disabled={v.promoted}
          value={v.reflection}
          onChange={(e) => save({ reflection: e.target.value })}
        />
      </label>
      <small>
        Maya scores the five choices locally. Your written reflection is for self-review.
      </small>
      {!v.promoted && (
        <button
          className="ga-primary"
          disabled={v.reflection.trim().length < 40}
          onClick={() => {
            mark(true)
            if (answers.every((x, i) => x === v.answers[i])) save({ promoted: true })
          }}
        >
          Submit interview
        </button>
      )}
      <div className="ga-row">
        <button onClick={() => download('json', JSON.stringify(v, null, 2))}>
          Export festival JSON
        </button>
        <button onClick={() => download('md', report)}>Download Markdown</button>
        <button onClick={() => window.print()}>Print portfolio</button>
      </div>
      <pre className="gv-print">{report}</pre>
    </section>
  )
}
export default function Viral({
  openHQ,
  book,
  update,
  status,
  leave,
}: {
  book: Career
  update: (b: Career) => void
  status: string
  openHQ: () => void
  leave: () => void
}) {
  const b = book.branches[book.active],
    v = b.viral!,
    stage = v.records.length,
    done = stage === 5
  const [at, seek] = useState(0),
    [playing, play] = useState(false),
    [speed, rate] = useState(2),
    [tab, select] = useState(Math.min(stage, 4)),
    [side, view] = useState(0),
    [hint, setHint] = useState(0),
    [focus, expand] = useState(false),
    [width, size] = useState(335),
    [notice, tell] = useState('')
  const r = useMemo(
    () => simulate(Math.min(stage, 4), v.edits, v.origin),
    [v.edits, v.origin, stage],
  )
  const alt = useMemo(
    () => simulate(Math.min(stage, 4), v.pin ?? [{ at: 0, d: v.edits[0].d }], v.origin),
    [v.pin, v.origin, stage, v.edits],
  )
  const f = r.frames[at],
    rules = checks(stage, r, v.sql),
    ready = rules.every((x) => x[1])
  function save(q: Partial<CareerRun>) {
    update({
      ...book,
      branches: book.branches.map((item, i) =>
        i === book.active ? { ...item, viral: { ...v, ...q } } : item,
      ),
    })
  }
  function stop(i: number) {
    play(false)
    seek(i)
  }
  useEffect(() => {
    if (!playing) return
    const id = setInterval(() => seek((t) => Math.min(60, t + 1)), 1000 / speed)
    return () => clearInterval(id)
  }, [speed, playing])
  useEffect(() => {
    if (at === 60) play(false)
  }, [at])
  function open(i: number) {
    if (window.innerWidth <= 950)
      requestAnimationFrame(() =>
        document.querySelector('.gv aside')?.scrollIntoView({ block: 'start' }),
      )
    select(i)
    view(1)
    expand(false)
  }
  function edit(q: Partial<Design>) {
    play(false)
    save({ edits: revise(v.edits, at, { ...f.d, ...q }) })
    tell(
      at
        ? 'Changed from ' + stamp(at) + '. Rewind to 00:00 to repair earlier failures.'
        : 'Replaying with the new starting design.',
    )
  }
  function fork(i: number) {
    const edits = v.records[i].edits
    const viral = {
      ...v,
      edits,
      pin: edits,
      records: v.records.slice(0, i),
      answers: [],
      reflection: '',
      promoted: false,
    }
    update({
      ...book,
      active: book.branches.length,
      branches: [...book.branches, { ...b, name: 'Replay ' + book.branches.length, viral }],
    })
    stop(0)
    select(i)
    view(0)
    setHint(0)
    tell('Replay branch created. Your original portfolio remains in Garage → Timeline.')
    window.scrollTo(0, 0)
  }
  function launch() {
    if (!ready) return
    save(advance(v, r))
    stop(0)
    select(Math.min(4, stage + 1))
    view(0)
    setHint(0)
    expand(false)
    tell(awards[stage] + ' earned · ' + n(targets[stage]) + ' registrations')
    window.scrollTo(0, 0)
  }
  const toggle = (label: string, i: number) => (
    <button
      key={label}
      aria-pressed={side === i}
      onClick={() => {
        view(i)
        expand(false)
      }}
    >
      {label}
    </button>
  )
  const active = v.records.at(-1)?.retained ?? v.origin.active
  return (
    <main className="wrap ga gv">
      <div className="ga-row">
        <div>
          <div className="ga-tag">
            <Radio size={16} /> NEXA CONTROL ROOM / CHAPTER 03
          </div>
          <h1>
            Going Viral<span>.</span>
          </h1>
          <small>
            {v.origin.quick ? 'Practice' : v.origin.plan} · {status} · {n(active)} active
          </small>
        </div>
        {v.promoted && (
          <button className="ga-primary" onClick={openHQ}>
            {b.growth ? 'Resume Chapter 04' : 'Continue to Chapter 04'}
          </button>
        )}
        <button onClick={leave}>
          <ArrowLeft size={15} /> Garage
        </button>
        {!done && (
          <button aria-pressed={focus} onClick={() => expand(!focus)}>
            <Maximize2 size={14} /> Focus
          </button>
        )}
      </div>
      {notice && (
        <div role="status" className="gv-note">
          {notice}
        </div>
      )}
      {done ? (
        <Review v={v} save={save} fork={fork} />
      ) : (
        <>
          {!focus && (
            <div className="gv-steps">
              {missions.map((m, i) => (
                <div key={m} className={i === stage ? 'now' : ''}>
                  <small>
                    {i < stage ? '✓' : '0' + (i + 1)} · {n(targets[i])}
                  </small>
                  <b>{m}</b>
                </div>
              ))}
            </div>
          )}
          <div className="gv-stats">
            {[
              ['Registered', n(targets[stage - 1] ?? 10000)],
              ['Requests / s', n(f.demand)],
              ['P95 estimate', n(f.latency) + ' ms'],
              ['Errors', n(100 * (1 - f.ok / f.demand)) + '%'],
              ['Credits', n(f.spend) + ' / 5,000'],
            ].map(([k, x]) => (
              <div key={k}>
                <small>{k}</small>
                <strong>{x}</strong>
              </div>
            ))}
          </div>
          <div
            className={'gv-grid ' + (focus ? 'wide' : '')}
            style={{ gridTemplateColumns: focus ? '1fr' : 'minmax(0,1fr) ' + width + 'px' }}
          >
            <section className="gv-stack">
              <div className="ga-row">
                <div>
                  <small>FESTIVAL / {stamp(at)}</small>
                  <h2>
                    {at === 60
                      ? 'Stable'
                      : at < 6
                        ? 'Open doors'
                        : at < 12
                          ? 'Influencer post'
                          : at === 12
                            ? 'Cache expiry'
                            : at < 18
                              ? 'Viral spike'
                              : at < 24 && stage >= 2
                                ? 'Server failure'
                                : f.offline
                                  ? 'Email outage'
                                  : f.slow
                                    ? 'Payment delay'
                                    : at >= 48 && at < 54
                                      ? 'Second wave'
                                      : at >= 54
                                        ? 'Last call'
                                        : 'Festival traffic'}
                  </h2>
                </div>
                <button onClick={() => stop(0)}>
                  <Rewind size={15} /> Rewind
                </button>
                <button
                  className="ga-primary"
                  onClick={() => {
                    if (at === 60) seek(0)
                    play(!playing)
                  }}
                >
                  {playing ? (
                    <>
                      <Pause size={15} /> Pause
                    </>
                  ) : (
                    <>
                      <Play size={15} /> Play
                    </>
                  )}
                </button>
                <select
                  aria-label="Playback speed"
                  value={speed}
                  onChange={(e) => rate(+e.target.value)}
                >
                  {[1, 2, 5].map((x) => (
                    <option key={x} value={x}>
                      {x}×
                    </option>
                  ))}
                </select>
              </div>
              <MapView f={f} open={open} playing={playing} />
              <div className="gv-load">
                {f.cap.map((c, i) => (
                  <button key={i} onClick={() => open(2)}>
                    <small>
                      S{i + 1} · {c ? n((100 * f.loads[i]) / c) + '%' : 'Down'}
                    </small>
                    <i
                      style={{
                        width: Math.min(100, (100 * f.loads[i]) / (c || 1)) + '%',
                        background: f.loads[i] > c ? 'var(--scan)' : 'var(--cache)',
                      }}
                    />
                  </button>
                ))}
              </div>
              <div className="ga-line">
                <b>Time Machine</b>
                <small>
                  {stamp(at)} / 05:00 · {v.edits.length} checkpoints
                </small>
              </div>
              <div className="gv-chart">
                {r.frames.map((x) => (
                  <button
                    key={x.i}
                    aria-label={'Seek ' + stamp(x.i)}
                    aria-pressed={at === x.i}
                    title={stamp(x.i) + ' · ' + n(x.demand) + '/s · ' + x.latency + ' ms'}
                    onClick={() => stop(x.i)}
                    style={{
                      height: 10 + (88 * x.demand) / r.peak + '%',
                      background:
                        x.ok < x.demand || x.old || x.latency >= 250
                          ? 'var(--scan)'
                          : 'var(--cache)',
                    }}
                  />
                ))}
              </div>
              <input
                aria-label="Simulation time"
                type="range"
                min="0"
                max="60"
                value={at}
                onChange={(e) => stop(+e.target.value)}
              />
              <div className="ga-line">
                <small>00:00 · Height shows traffic</small>
                <small>Warm bars indicate errors, stale prices or slow requests.</small>
              </div>
              <div className="ga-row">
                <button
                  onClick={() => {
                    save({ pin: v.edits })
                    tell('Saved comparison. Rewind and edit to try a different recovery.')
                    view(3)
                    expand(false)
                  }}
                >
                  <GitBranch size={15} /> Pin timeline
                </button>
                {toggle('Compare', 3)}
                {toggle('Customer & inbox', 2)}
                {toggle('Mission', 0)}
                {toggle('Configure', 1)}
              </div>
              <small>
                Simulation · Each tick represents five seconds. Edits replace later checkpoints.
                Only DuckDB timings are measured.
              </small>
            </section>
            {!focus && (
              <aside>
                <section className="gv-stack">
                  <div className="ga-row">
                    <b>
                      {
                        [
                          'Maya · Assignment ' + (stage + 1),
                          'Infrastructure',
                          'Customer reality',
                          'Timeline comparison',
                        ][side]
                      }
                    </b>
                    <input
                      type="range"
                      min="300"
                      max="430"
                      aria-label="Inspector width"
                      value={width}
                      onChange={(e) => size(+e.target.value)}
                    />
                  </div>
                  {side === 0 && (
                    <>
                      <h2>{missions[stage]}</h2>
                      <p>{hints[stage][hint]}</p>
                      <div className="ga-row">
                        <button onClick={() => setHint((hint + 1) % 3)}>Next hint</button>
                        <button onClick={() => open(stage)}>Open tools</button>
                      </div>
                      <div className="gv-note">
                        {ready
                          ? 'Ready to release'
                          : r.frames.some((x) => x.served < x.demand)
                            ? 'App capacity is short. Inspect the red bars and each server.'
                            : rules.find((x) => !x[1])?.[0]}
                      </div>
                      {stage === 1 && <button onClick={() => open(5)}>SQL challenge</button>}
                      <h3>Full replay checks</h3>
                      {rules.map(([label, ok]) => (
                        <small key={label}>
                          {ok ? '✓' : '○'} {label}
                        </small>
                      ))}
                      <small>
                        Peak P95 {n(r.ms)} ms · {n(r.errors)}% errors · {r.score}% satisfaction
                      </small>
                      <button className="ga-primary" disabled={!ready} onClick={launch}>
                        Release to {n(targets[stage])}
                      </button>
                      <details>
                        <summary>Technical debt · {r.debt.length}</summary>
                        {r.debt.map((x) => (
                          <p key={x}>{x}</p>
                        ))}
                        <small>
                          Outstanding risks follow this architecture into the next assignment.
                        </small>
                      </details>
                    </>
                  )}
                  {side === 1 && (
                    <>
                      <div className="ga-tabs ga-row">
                        {tools.map((x, i) => (
                          <button key={x} aria-pressed={tab === i} onClick={() => open(i)}>
                            {x}
                          </button>
                        ))}
                      </div>
                      <Desk
                        f={f}
                        tab={tab}
                        edit={edit}
                        save={(sql) => save({ sql })}
                        evidence={v.sql}
                      />
                    </>
                  )}
                  {side === 2 && <Reality f={f} open={open} />}
                  {side === 3 && (
                    <>
                      <p>
                        {v.pin ? 'Pinned run vs current run' : 'Starting design vs current run'}.
                        Same five minutes, same scheduled faults.
                      </p>
                      {alt.frames.some((x, i) => x.demand !== r.frames[i].demand) && (
                        <b>Traffic differs. Match the traffic slider for a fair comparison.</b>
                      )}
                      {(
                        [
                          ['Requests', alt.last.total, r.last.total],
                          ['Failures', alt.last.failed, r.last.failed],
                          ['Worst P95 (ms)', alt.ms, r.ms],
                          ['Price errors', alt.last.stale, r.last.stale],
                          ['Lost', alt.last.lost, r.last.lost],
                          ['Duplicates', alt.last.duplicates, r.last.duplicates],
                          ['Bookings', alt.last.orders, r.last.orders],
                          ['Gross ₹', alt.last.gross, r.last.gross],
                          ['Peak credits', alt.cost, r.cost],
                          ['Satisfaction', alt.score, r.score],
                        ] as const
                      ).map(([k, a, b]) => (
                        <div key={k} className="ga-line">
                          {k}
                          <b>
                            {n(a)} → {n(b)}
                          </b>
                        </div>
                      ))}
                      {v.pin && (
                        <button
                          onClick={() => {
                            save({ edits: v.pin, pin: v.edits })
                            stop(0)
                          }}
                        >
                          Swap timelines
                        </button>
                      )}
                    </>
                  )}
                  {side !== 0 && <button onClick={() => view(0)}>Check mission</button>}
                  <details>
                    <summary>Monthly cost · {n(f.spend)} credits</summary>
                    <p>
                      Base release {v.origin.cost}. Each additional server costs 210. Each tier
                      above one adds 240 per server. Cache units cost 4 each and workers cost 110
                      each.
                    </p>
                    <p>
                      Health checks 70 · shared refresh 85 · outbox 90 · pending payments 100. The
                      highest spend across the replay must stay within 5,000.
                    </p>
                  </details>
                </section>
              </aside>
            )}
          </div>
        </>
      )}
    </main>
  )
}
