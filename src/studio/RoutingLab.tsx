import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  Network,
  ChartNoAxesColumn,
  Download,
  GitFork,
  Play,
  Pause,
  RotateCcw,
  StepForward,
  Target,
  Route,
  Activity,
} from 'lucide-react'
import { Modal } from '../Details'
import { Diagram } from './Diagram'
import { downloadJSON } from './projects'
import { type Graph, type Load } from './graph'
import { milliseconds as ms, presets } from './retry'
import {
  strategies,
  simulateRouting,
  defaults,
  incidentFor,
  destinations,
  type Routing,
  type RoutingRun,
  type Incident,
  type Action,
  type Route as Choice,
} from './routing'
import './routing.css'

const help = {
  fixed: 'Rotate through every destination, even after a missed health check.',
  healthy: 'Take turns among available replicas. Each gets the same share regardless of speed.',
  weighted: 'Divide traffic by weight. Initial weights follow the configured capacities.',
  least: 'Pick the available replica with the fewest unfinished calls. Rotate ties.',
  capacity:
    'Choose the soonest expected finish using queue length and speed. Hold excess work at the router.',
}
type Props = {
  g: Graph
  load: Load
  initial?: string
  guided?: boolean
  exit: () => void
  back: string
}
const list = (n: number) => Array.from({ length: n }, (_, i) => i + 1)
function firstDifference(a: RoutingRun, b: RoutingRun | null) {
  if (!b) return
  const old = new Map(a.router.traces.map((r) => [r.request + '-' + r.attempt, r.to]))
  return b.router.traces.find((r) => r.to && old.get(r.request + '-' + r.attempt) !== r.to)
}
export function RoutingLab({ g, load, initial, guided, back, exit }: Props) {
  const groups = g.parts.filter((p) => p.kind === 'balance')
  const [plan, configure] = useState(() => incidentFor(g, initial ?? groups[0].id))
  const [traffic, setTraffic] = useState(load)
  const baseline = useMemo(() => defaults(g, plan.group), [g, plan.group])
  const [draft, edit] = useState<Routing>({ ...baseline, strategy: 'capacity' })
  const [actions, update] = useState<Action[]>([])
  const [branch, switchTo] = useState(false)
  const [tick, setTick] = useState(0)
  const [running, play] = useState(false)
  const [speed, rate] = useState(0.5)
  const [report, show] = useState(false)
  const [goal, challenge] = useState(false)
  const [notice, hint] = useState('')
  const [selected, pick] = useState(0)
  const [attempt, inspect] = useState(1)
  const [focused, focus] = useState(plan.failed)
  const pool = destinations(g, plan.group)
  const name = (id: string) => g.parts.find((n) => n.id === id)?.name ?? 'Router'
  const a = useMemo(() => simulateRouting(g, traffic, plan, baseline), [g, traffic, plan, baseline])
  const b = useMemo(
    () => (actions.length ? simulateRouting(g, traffic, plan, baseline, actions) : null),
    [g, traffic, plan, baseline, actions],
  )
  const active = branch && b ? b : a
  const { router, run, metrics } = active
  const end = run.frames.length - 1,
    clock = Math.min(tick, end),
    done = clock === end
  const f = run.frames[clock],
    r = router.frames[clock]
  const actual = clock >= plan.start && clock < plan.end
  const phase = actual
    ? 'Active'
    : clock < plan.start
      ? 'Scheduled'
      : r.members.some((m) => m.share < 100 || m.excluded || m.waiting)
        ? 'Catching up'
        : 'Restored'
  const current = branch
    ? (actions.filter((ac) => ac.at <= clock).at(-1)?.rule ?? baseline)
    : baseline
  const different = useMemo(() => firstDifference(a, b), [a, b])
  const stop = guided ? (branch ? different?.tick : router.detected) : undefined
  const target = r.members.find((m) => m.id === focused)!
  const shopper = run.shoppers[selected - 1]
  const tries = shopper?.attempts.filter((at) => at.arrival < clock) ?? []
  const trace = tries.find((at) => at.number === attempt) ?? tries[0]
  const lookup = (v: RoutingRun, id: number, num: number) =>
    v.router.traces.filter((e) => e.request === id && e.attempt === num && e.tick <= clock).at(-1)
  const decision = trace ? lookup(active, selected, trace.number) : undefined
  const other = trace && b ? lookup(branch ? a : b, selected, trace.number) : undefined
  const clue =
    notice ||
    (done
      ? run.truncated
        ? 'Simulation capped at 10 s. Some work remains.'
        : 'Compare on-time replies, waiting lines and restoration times.'
      : clock === stop && !running
        ? branch
          ? 'The two policies chose different replicas. Inspect the same request below the canvas.'
          : 'The router detected the outage. Try Capacity-aware to protect the smaller replica, or resume the equal split.'
        : clock === 0
          ? 'Run an equal split first. Watch what happens when one replica drops out.'
          : (router.events.filter((e) => e.tick <= clock).at(-1)?.detail ??
            'The replicas are taking turns. Each number on a line counts calls over 100 ms.'))
  const locked =
    guided &&
    JSON.stringify(plan) === JSON.stringify(incidentFor(g, plan.group)) &&
    traffic.count === 120
  const passed =
    metrics.served >= 460 && metrics.peak <= 4 && metrics.restored != null && metrics.restored <= 38
  function seek(t: number, message = '', id = 0) {
    play(false)
    setTick(t)
    hint(message)
    pick(id)
    inspect(1)
  }
  function toggle() {
    if (done) seek(0)
    hint('')
    play(!running)
  }
  useEffect(() => {
    if (!running) return
    if (clock >= end) {
      play(false)
      return
    }
    const timer = setTimeout(() => {
      const next = clock + 1
      setTick(next)
      if (next === stop || next >= end) {
        play(false)
        if (next === stop && branch && different) {
          pick(different.request)
          inspect(different.attempt)
        }
      }
    }, 100 / speed)
    return () => clearTimeout(timer)
  }, [running, clock, stop, branch, end, speed, different])
  function reset(next: Incident, requests = traffic) {
    seek(0)
    switchTo(false)
    update([])
    configure(next)
    setTraffic(requests)
    focus(next.failed)
    if (next.group !== plan.group) edit({ ...defaults(g, next.group), strategy: 'capacity' })
  }
  function view(useB: boolean) {
    const t = Math.min(clock, (useB ? b! : a).run.frames.length - 1)
    switchTo(useB)
    seek(t, '', selected)
    edit(useB ? actions.at(-1)!.rule : { ...baseline, strategy: 'capacity' })
  }
  function apply(at: number, manual?: Action['manual']) {
    const rule = manual ? current : draft
    const earlier = at && branch ? actions.filter((ac) => ac.at < at) : []
    update([...earlier, { at, rule, manual }])
    switchTo(true)
    seek(at)
    play(true)
  }
  function tune(p: Partial<Routing>) {
    play(false)
    edit({ ...draft, ...p })
    hint('')
  }
  function select(id: string) {
    if (pool.some((n) => n.id === id)) focus(id)
    seek(
      clock,
      name(id) +
        ' · ' +
        f.stats[id].received +
        ' received, ' +
        f.stats[id].waiting.length +
        ' waiting.',
    )
  }
  const counters = [
    ['On time', f.complete, f.arrived + ' arrivals'],
    ['Redirected', r.redirected, 'Round-robin route skipped'],
    ['Waiting', f.waiting, r.held + ' at router'],
    ['Missed', f.dropped, '500 ms deadline or error'],
  ]
  return (
    <main className="br-studio st-editor fl-lab rs rt" data-phase={phase}>
      <div className="fl-title">
        <button className="icon" aria-label={'Back to ' + back} onClick={exit}>
          <ArrowLeft />
        </button>
        <h1>Failure Lab</h1>
        <span className="fl-divider">/</span>
        <span>{guided ? 'The Domino Effect' : 'Automatic failover'}</span>
        <small className="badge">{guided ? 'Guided incident' : g.name}</small>
        <div className="fl-right">
          {guided && (
            <button className="btn" aria-pressed={goal} onClick={() => challenge(!goal)}>
              <Target />
              Challenge
            </button>
          )}
          <button
            className="btn"
            onClick={() => {
              play(false)
              show(true)
            }}
          >
            <ChartNoAxesColumn />
            Compare outcomes
          </button>
        </div>
      </div>
      <div className="st-frame">
        <div className="fl-note">
          <button className="btn primary" onClick={toggle}>
            {running ? <Pause /> : done ? <RotateCcw /> : <Play />}
            {running ? 'Pause' : done ? 'Replay' : clock ? 'Resume' : 'Run incident'}
          </button>
          <Activity />
          <span>{clue}</span>
          {b && (
            <div className="fl-switch">
              <button aria-pressed={!branch} onClick={() => view(false)}>
                A · Original
              </button>
              <button aria-pressed={branch} onClick={() => view(true)}>
                B · Intervention
              </button>
            </div>
          )}
        </div>
        {goal && (
          <div className="fl-goal">
            <Target />
            Serve 460 of 480 on time, keep the peak queue at four or fewer and restore full capacity
            by 3800 ms.
            <b>
              {!locked
                ? 'Restore the guided settings'
                : !done
                  ? 'In progress'
                  : passed
                    ? 'Challenge passed'
                    : 'Try a different route'}
            </b>
            {!locked && (
              <button className="btn" onClick={() => reset(incidentFor(g, plan.group), load)}>
                Reset scenario
              </button>
            )}
          </div>
        )}
        <div className="fl-metrics">
          {counters.map(([label, value, sub]) => (
            <div key={label}>
              <span>{label}</span>
              <b>{value}</b>
              <small>{sub}</small>
            </div>
          ))}
        </div>
        <div className="fl-grid">
          <div className="fl-stage">
            <Diagram
              g={g}
              frame={f}
              trace={trace}
              playing={running}
              issues={[]}
              tick={clock}
              lab={{
                target: plan.failed,
                select,
                state: phase,
                fault: 'Offline',
                boost: false,
                routing: {
                  group: plan.group,
                  label: strategies[current.strategy],
                  members: r.members,
                  check: clock > 0 && clock % plan.interval === 0,
                },
              }}
            />
            <div className="rt-pool">
              {r.members.map((m, i) => {
                const n = pool[i],
                  pct = Math.round((m.served * 1000) / n.rate)
                return (
                  <button key={m.id} aria-pressed={m.id === focused} onClick={() => select(m.id)}>
                    <strong>{n.name}</strong>
                    <small
                      className={m.actual || m.excluded ? 'rt-red' : m.waiting ? 'rt-amber' : ''}
                    >
                      {m.actual ? 'Offline · ' : ''}
                      {m.actual && m.health === 'Healthy' ? 'Undetected' : m.health}
                      {m.health === 'Testing'
                        ? ' · ' + m.checks + '/' + plan.passes
                        : m.health === 'Suspect'
                          ? ' · ' + m.checks + '/' + plan.misses
                          : ''}
                    </small>
                    <span>
                      <b>
                        {m.calls} in · {m.waiting} queued
                      </b>
                      {pct}% used
                    </span>
                    <i>
                      <em style={{ width: Math.min(100, pct) + '%' }} />
                    </i>
                    <span>
                      {m.share < 100 && current.strategy !== 'fixed'
                        ? m.share + '% returning'
                        : n.rate +
                          '/s · ' +
                          (m.actual || m.excluded
                            ? 0
                            : Math.max(0, n.rate / 10 - m.served - m.waiting)) +
                          ' spare slots'}
                      {plan.breakers && ' · ' + m.breaker}
                    </span>
                  </button>
                )
              })}
            </div>
            <div className="rt-explain">
              <div>
                <Route />
                <h2>Why this server?</h2>
                <select
                  aria-label="Trace request"
                  value={selected <= f.arrived ? selected : 0}
                  onChange={(e) => seek(clock, '', +e.target.value)}
                >
                  <option value={0}>Choose request</option>
                  {list(f.arrived).map((i) => (
                    <option key={i} value={i}>
                      Request #{i}
                    </option>
                  ))}
                </select>
                {tries.length > 1 && (
                  <select
                    aria-label="Trace attempt"
                    value={trace.number}
                    onChange={(e) => {
                      play(false)
                      inspect(+e.target.value)
                    }}
                  >
                    {tries.map((t) => (
                      <option key={t.number} value={t.number}>
                        Attempt {t.number}
                      </option>
                    ))}
                  </select>
                )}
                {different && clock >= different.tick && (
                  <button
                    className="btn"
                    onClick={() => {
                      seek(different.tick, '', different.request)
                      inspect(different.attempt)
                    }}
                  >
                    First difference
                  </button>
                )}
              </div>
              {decision ? (
                <Reasons decision={decision} other={other} name={name} branch={branch} />
              ) : (
                <p>
                  {!selected
                    ? 'Select a request to inspect the routing decision.'
                    : 'This attempt has not reached the selected load balancer yet.'}
                </p>
              )}
            </div>
          </div>
          <div className="fl-settings rs-settings">
            <h2>
              <Network />
              Routing inspector
            </h2>
            <label>
              Routing strategy
              <select
                value={draft.strategy}
                onChange={(e) => tune({ strategy: e.target.value as Routing['strategy'] })}
              >
                {Object.entries(strategies).map(([v, n]) => (
                  <option key={v} value={v}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <p>{help[draft.strategy]}</p>
            {draft.strategy === 'weighted' && (
              <details>
                <summary>Replica weights</summary>
                {pool.map((n, i) => (
                  <label key={n.id}>
                    {n.name}
                    <select
                      value={draft.weights[i]}
                      onChange={(e) =>
                        tune({
                          weights: draft.weights.map((v, j) => (i === j ? +e.target.value : v)),
                        })
                      }
                    >
                      {list(100).map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </details>
            )}
            {draft.strategy !== 'fixed' && (
              <label>
                Restore traffic
                <select
                  value={draft.restore}
                  onChange={(e) => tune({ restore: e.target.value as Routing['restore'] })}
                >
                  <option value="Immediate">After one good check</option>
                  <option value="Verified">After verification</option>
                  <option value="Gradual">Gradually after verification</option>
                </select>
              </label>
            )}
            <label>
              When no route is available
              <select value={draft.buffer} onChange={(e) => tune({ buffer: +e.target.value })}>
                {[0, 12, 24, 48, 100].map((n) => (
                  <option key={n} value={n}>
                    {n ? 'Queue up to ' + n + ' attempts' : 'Fail fast'}
                  </option>
                ))}
              </select>
            </label>
            <div className="rt-actions">
              {clock > 0 && !done && (
                <button className="btn primary" onClick={() => apply(clock)}>
                  <GitFork />
                  Fork here · {ms(clock)}
                </button>
              )}
              <button
                className={'btn ' + (!clock || done ? 'primary' : '')}
                onClick={() => apply(0)}
              >
                Apply from start
              </button>
            </div>
            <div className="rt-live">Active · {strategies[current.strategy]}</div>
            <details>
              <summary>Health checks &amp; incident</summary>
              {groups.length > 1 && (
                <label>
                  Load balancer
                  <select
                    value={plan.group}
                    onChange={(e) => reset(incidentFor(g, e.target.value))}
                  >
                    {groups.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                Failed replica
                <select
                  value={plan.failed}
                  onChange={(e) => reset({ ...plan, failed: e.target.value })}
                >
                  {pool.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="rs-controls">
                <label>
                  Requests / second
                  <select
                    value={traffic.count}
                    onChange={(e) => reset(plan, { ...traffic, count: +e.target.value })}
                  >
                    {Array.from(new Set([...list(50).map((n) => n * 10), load.count]))
                      .sort((x, y) => x - y)
                      .map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                  </select>
                </label>
                {(
                  [
                    ['start', 'Outage at', list(20).map((i) => i - 1)],
                    ['end', 'Back at', list(30 - plan.start).map((i) => i + plan.start)],
                    ['interval', 'Check every', list(5)],
                    ['misses', 'Failed checks', list(5)],
                    ['passes', 'Good checks', list(5)],
                  ] as const
                ).map(([k, title, opts]) => (
                  <label key={k}>
                    {title}
                    <select
                      value={plan[k]}
                      onChange={(e) =>
                        reset({
                          ...plan,
                          [k]: +e.target.value,
                          ...(k === 'start'
                            ? { end: Math.max(plan.end, +e.target.value + 1) }
                            : {}),
                        })
                      }
                    >
                      {opts.map((i) => (
                        <option key={i} value={i}>
                          {k === 'misses' || k === 'passes' ? i : ms(i)}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <label>
                Retries at router
                <select
                  value={plan.retry}
                  onChange={(e) => reset({ ...plan, retry: e.target.value as Incident['retry'] })}
                >
                  {Object.keys(presets).map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              <label className="rs-check">
                <input
                  type="checkbox"
                  checked={plan.breakers}
                  onChange={(e) => reset({ ...plan, breakers: e.target.checked })}
                />
                Balanced circuit breakers
              </label>
              <p>
                These controls restart both runs. Probes check reachability. Breakers also watch for
                slow calls.
              </p>
            </details>
            <details>
              <summary>Manual intervention</summary>
              <label>
                Manage replica
                <select
                  value={focused}
                  onChange={(e) => {
                    play(false)
                    focus(e.target.value)
                  }}
                >
                  {pool.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="btn"
                disabled={done}
                onClick={() => apply(clock, { id: focused, hold: target.health !== 'Isolated' })}
              >
                {target.health === 'Isolated' ? 'Release replica' : 'Isolate replica'}
              </button>
              <p>
                Apply the current routing policy with this replica removed or returned to automatic
                checks. Rewind to change an earlier decision.
              </p>
            </details>
          </div>
        </div>
        <div className="fl-console">
          <div className="fl-play">
            <button className="icon" aria-label="Toggle timeline playback" onClick={toggle}>
              {running ? <Pause /> : <Play />}
            </button>
            <button className="icon" aria-label="Rewind incident" onClick={() => seek(0)}>
              <RotateCcw />
            </button>
            <button
              className="icon"
              aria-label="Next 100 ms"
              disabled={done}
              onClick={() => seek(clock + 1)}
            >
              <StepForward />
            </button>
            <strong>
              {ms(clock)} <small>/ {ms(end)}</small>
            </strong>
            <select
              aria-label="Incident speed"
              value={speed}
              onChange={(e) => rate(+e.target.value)}
            >
              {[0.1, 0.25, 0.5, 1, 2].map((n) => (
                <option key={n} value={n}>
                  {n}×
                </option>
              ))}
            </select>
            <div className="rt-key">
              Calls per 100 ms · <span>Outage</span>
              <span>Excluded</span>
              <span>Queue</span>
            </div>
          </div>
          <Lanes data={active} clock={clock} name={name} seek={seek} />
          <h2>Incident timeline</h2>
          <div className="fl-events">
            {router.events.map((e, i) => (
              <button
                key={i}
                aria-current={clock === e.tick ? 'step' : undefined}
                onClick={() => seek(e.tick, e.detail, e.shopper)}
              >
                {ms(e.tick)}
                <span>{e.title}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <p className="fl-caption">
        Local simulation · {traffic.count * 4} arrivals · {f.retries} retry attempts · Each line
        shows the last 100 ms. Export the report before leaving.
      </p>
      {report && (
        <Modal wide title="Failover report" close={() => show(false)}>
          <Report
            a={a}
            b={b}
            save={() =>
              downloadJSON(
                {
                  version: 1,
                  tickMs: 100,
                  timing: 'All event times and delays are measured in 100 ms steps.',
                  deadline: 5,
                  arrivalsEnd: 40,
                  incident: 'The Domino Effect',
                  graph: g,
                  load: traffic,
                  plan,
                  baseline,
                  actions,
                  outcomes: [a, ...(b ? [b] : [])].map((v, i) => ({
                    name: i ? 'B · Intervention' : 'A · Original',
                    selectedRequest: selected
                      ? v.router.traces.filter((e) => e.request === selected)
                      : [],
                    metrics: v.metrics,
                    events: v.router.events,
                    frames: v.router.frames,
                  })),
                },
                'benchrift-failover',
              )
            }
          />
        </Modal>
      )}
    </main>
  )
}
function Reasons({
  decision: d,
  other,
  name,
  branch,
}: {
  decision: Choice
  other?: Choice
  name: (id: string) => string
  branch: boolean
}) {
  const reason = {
    fixed: 'Next in rotation',
    healthy: 'Next available in rotation',
    least: 'Fewest unfinished calls',
    capacity: 'Earliest estimated finish',
    weighted: 'Next weighted turn',
  }
  return (
    <>
      <p>
        <strong>
          {ms(d.tick)} · {d.to ? name(d.to) : 'No available route'}
        </strong>{' '}
        · {d.to ? reason[d.strategy] : 'All destinations excluded or full'}
        {other && (
          <>
            {' '}
            · {branch ? 'A' : 'B'} chose {other.to ? name(other.to) : 'no route'}
          </>
        )}
      </p>
      <ul>
        {d.choices.map((c) => (
          <li key={c.id} data-picked={c.id === d.to}>
            <b>{name(c.id)}</b>{' '}
            {c.reason ||
              (d.strategy === 'weighted'
                ? 'Weight ' + c.weight
                : d.strategy === 'capacity'
                  ? c.room +
                    ' free · ' +
                    Math.round((1000 * (c.pending + 1)) / c.rate) +
                    ' ms estimate'
                  : c.pending + ' unfinished')}
          </li>
        ))}
      </ul>
    </>
  )
}
function Lanes({
  data,
  clock,
  name,
  seek,
}: {
  data: RoutingRun
  clock: number
  name: (id: string) => string
  seek: (t: number) => void
}) {
  const { frames } = data.router
  const peak = Math.max(1, ...frames.flatMap((f) => f.members.map((m) => m.calls)))
  const waiting = Math.max(1, ...data.run.frames.map((f) => f.waiting))
  const index = frames[0].members.findIndex((m) => m.id === data.router.plan.failed)
  const member = frames[clock].members[index]
  return (
    <div className="rt-lanes">
      {frames[0].members.map((n, j) => (
        <div key={n.id}>
          <span>{name(n.id)}</span>
          <div className="rt-lane" aria-hidden="true">
            {frames.map((frame, i) => {
              const m = frame.members[j]
              return (
                <i
                  key={i}
                  data-now={clock === i}
                  className={m.actual ? 'out' : m.excluded ? 'away' : ''}
                >
                  <em style={{ height: (m.calls * 100) / peak + '%' }} />
                </i>
              )
            })}
          </div>
          <small>{frames[clock].members[j].calls} in</small>
        </div>
      ))}
      <div>
        <span>{name(member.id)} limit</span>
        <div className="rt-lane limits" aria-hidden="true">
          {frames.map((frame, i) => {
            const m = frame.members[index]
            return (
              <i key={i} data-now={clock === i} className={m.excluded ? 'away' : ''}>
                <em style={{ height: (m.excluded ? 0 : m.share) + '%' }} />
              </i>
            )
          })}
        </div>
        <small>{member.excluded ? 'Blocked' : member.share + '%'}</small>
      </div>
      <div>
        <span>Waiting</span>
        <div className="rt-lane wait" aria-hidden="true">
          {data.run.frames.map((f, i) => (
            <i key={i} data-now={i === clock}>
              <em style={{ height: (f.waiting * 100) / waiting + '%' }} />
            </i>
          ))}
        </div>
        <small>{data.run.frames[clock].waiting}</small>
      </div>
      <div>
        <span>Time</span>
        <input
          type="range"
          aria-label="Incident time"
          value={clock}
          min="0"
          max={frames.length - 1}
          aria-valuetext={ms(clock)}
          onChange={(e) => seek(+e.target.value)}
        />
        <small>{ms(clock)}</small>
      </div>
    </div>
  )
}
function Report({ a, b, save }: { a: RoutingRun; b: RoutingRun | null; save: () => void }) {
  const rows: [Exclude<keyof RoutingRun['metrics'], 'utilization'>, string][] = [
    ['served', 'On time'],
    ['missed', 'Missed'],
    ['refused', 'Offline attempts'],
    ['redirected', 'Redirected'],
    ['overflow', 'Overflow drops'],
    ['peak', 'Peak waiting'],
    ['retries', 'Retries'],
    ['detectionDelay', 'Detection delay'],
    ['failoverDelay', 'Failover delay'],
    ['detected', 'Detected at'],
    ['diverted', 'First diversion'],
    ['restored', 'Full capacity at'],
    ['pending', 'Unfinished attempts'],
  ]
  return (
    <div className="fl-report rs-report">
      <p>
        {b
          ? 'B changed the number served on time by ' +
            (b.metrics.served - a.metrics.served) +
            ' and peak waiting from ' +
            a.metrics.peak +
            ' to ' +
            b.metrics.peak +
            '.'
          : 'Fork a routing decision to compare the same traffic in A and B.'}
      </p>
      <table>
        <thead>
          <tr>
            <th>Full run</th>
            <th>A · Original</th>
            {b && <th>B · Intervention</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map(([key, label]) => (
            <tr key={key}>
              <th>{label}</th>
              {[a, ...(b ? [b] : [])].map(({ metrics }, i) => {
                const value = metrics[key]
                return (
                  <td key={i}>
                    {value === null
                      ? '—'
                      : [
                            'detected',
                            'detectionDelay',
                            'failoverDelay',
                            'diverted',
                            'restored',
                          ].includes(key)
                        ? ms(value)
                        : value}
                  </td>
                )
              })}
            </tr>
          ))}
          {a.metrics.utilization.map((u, i) => (
            <tr key={i}>
              <th>{u.replica} used</th>
              <td>{u.percent}%</td>
              {b && <td>{b.metrics.utilization[i].percent}%</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Utilization averages each server’s work over the full replay, including queue drain.
        Redirected counts attempts that skipped an unavailable round-robin destination. Failed
        attempts may still get a successful retry. Each shopper counts once.
      </p>
      <p>
        Delays start at the outage. Detection uses the first breaker or failed-check threshold.
        Failover marks the first diverted request. Full capacity marks the end of health-based
        recovery. A dash means no such event.
      </p>
      {a.run.truncated || b?.run.truncated ? (
        <p>Work remains at the 10 second replay limit.</p>
      ) : null}
      <button className="btn primary" onClick={save}>
        <Download />
        Export report
      </button>
    </div>
  )
}
