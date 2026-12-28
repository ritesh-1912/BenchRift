import { cacheKind } from './graph.ts'
import { useState, useMemo, useEffect } from 'react'
import {
  Activity,
  ArrowLeft,
  ChartNoAxesColumn,
  Download,
  GitFork,
  Play,
  Pause,
  RotateCcw,
  ShieldCheck,
  StepForward,
  Target,
} from 'lucide-react'
import { Modal } from '../Details'
import { Diagram } from './Diagram'
import { downloadJSON } from './projects'
import { wireId, type Graph, type Load } from './graph'
import { canCache, guards, protectable, type Change, type Guard, type Protection } from './breaker'
import { recover, monitor, type Recovery } from './recovery'
import { milliseconds as ms, presets, policyName, type Scenario, type Policy } from './retry'
import './recovery.css'

type Props = {
  g: Graph
  load: Load
  exit: () => void
  back: string
  guided?: boolean
  initial?: string
  stormSetup?: Scenario
  retry?: Policy
}
const fields = [
  ['failures', 'Failures to open', 10],
  ['wait', 'Cooldown', 15],
  ['passes', 'Checks to close', 5],
  ['probes', 'Probe limit', 3],
  ['timeout', 'Call timeout', 5],
] as const
const equal = (a: Guard, b: Guard) =>
  Object.keys(a).every((k) => a[k as keyof Guard] === b[k as keyof Guard])
export function RecoveryLab({
  g,
  load,
  exit,
  back,
  guided,
  initial,
  stormSetup,
  retry = presets.Off,
}: Props) {
  const links = protectable(g).filter((w) => !stormSetup || w.to === stormSetup.target)
  const [edge, attach] = useState(
    () =>
      initial ??
      wireId(links.find((w) => g.parts.find((p) => p.id === w.to)?.kind === 'db') ?? links[0]),
  )
  const target = links.find((w) => wireId(w) === edge)!.to
  const name = (id: string) => g.parts.find((p) => p.id === id)!.name
  const setup = useMemo(
    () => stormSetup ?? { source: target, target, start: 4, end: 18, deadline: 5 },
    [stormSetup, target],
  )
  const flash = !stormSetup
  const [retries, setRetry] = useState(retry)
  const [changes, update] = useState<Change[]>([])
  const [branch, switchTo] = useState(false)
  const [draft, edit] = useState<Guard>(guards.Balanced)
  const [tick, seek] = useState(0)
  const [running, play] = useState(false)
  const [speed, rate] = useState(0.25)
  const [report, show] = useState(false)
  const [challenge, goal] = useState(false)
  const [note, hint] = useState('')
  const base = useMemo(() => monitor(edge, flash), [edge, flash])
  const alternate = useMemo(() => ({ ...base, changes }), [base, changes])
  const a = useMemo(() => recover(g, load, setup, retries, base), [g, load, setup, retries, base])
  const b = useMemo(
    () => (changes.length ? recover(g, load, setup, retries, alternate) : null),
    [g, load, setup, retries, alternate],
  )
  const current = branch && b ? b : a
  const { run, events, results } = current
  const frames = run.frames,
    end = frames.length - 1,
    clock = Math.min(tick, end),
    done = clock === end
  const frame = frames[clock],
    gate = frame.guard!
  const pauseAt =
    guided && !branch ? events.find((e) => e.title === 'Failure threshold')?.tick : undefined
  const paused = clock === pauseAt
  const choice =
    guided && branch && clock === 10 && gate.state === 'Half-open' && gate.passed === 1 && !running
  const source = g.parts.find((p) => p.id === setup.source)!
  const offline = (n: number) => n >= setup.start && n < setup.end && (!flash || n !== 9)
  const phase = offline(clock)
    ? 'Active'
    : clock < setup.start
      ? 'Scheduled'
      : frame.waiting
        ? 'Catching up'
        : 'Restored'
  const status =
    gate.state === 'Open'
      ? ms(gate.remaining) + ' to next test'
      : gate.state === 'Half-open'
        ? gate.passed + ' / ' + gate.rule.passes + ' checks passed'
        : gate.state === 'Closed'
          ? gate.streak + ' / ' + gate.rule.failures + ' failures'
          : 'Traffic unprotected'
  const event = events.filter((e) => e.tick <= clock).at(-1)
  const guidance =
    note ||
    (choice ? 'The first probe passed. Is one good response enough to restore traffic?' : '') ||
    (done
      ? run.truncated
        ? 'Stopped at the 10 s limit. Some work remains.'
        : 'Replay complete. Compare the cost of blocked calls against failed calls.'
      : paused
        ? 'Three calls failed. Let traffic through or fork with Balanced to test the next recovery.'
        : clock === 0
          ? flash
            ? 'Watch for a brief return before the real repair. Run without protection or apply a breaker.'
            : 'Replay Retry Storm with the same traffic and outage. Protect the link where retries start.'
          : (event?.detail ?? 'The breaker counts failed or slow calls on the selected line.'))
  const locked = guided && target === g.parts.find((p) => p.kind === 'db')?.id && !retries.max
  const success =
    results.failed <= 8 &&
    results.early === 0 &&
    results.restored !== null &&
    results.restored <= 23 &&
    results.served >= 340
  useEffect(() => {
    if (!running) return
    if (clock >= end) {
      play(false)
      return
    }
    const timer = setTimeout(() => {
      seek(clock + 1)
      if (
        clock + 1 === pauseAt ||
        clock + 1 >= end ||
        (guided &&
          branch &&
          clock + 1 === 10 &&
          frames[10]?.guard?.state === 'Half-open' &&
          frames[10].guard?.passed === 1)
      )
        play(false)
    }, 100 / speed)
    return () => clearTimeout(timer)
  }, [running, clock, end, speed, pauseAt, guided, branch, frames])
  function jump(n: number, message = '') {
    play(false)
    seek(n)
    hint(message)
  }
  function toggle() {
    if (done) seek(0)
    hint('')
    play(!running)
  }
  function clear() {
    jump(0)
    update([])
    switchTo(false)
  }
  function choose(id: string) {
    if (!links.some((w) => wireId(w) === id)) {
      jump(
        clock,
        'Choose a line into a processing component' + (flash ? '.' : ' at the retry target.'),
      )
      return
    }
    if (id === edge) {
      jump(clock, 'Use the circuit inspector to adjust the selected connection.')
      return
    }
    clear()
    attach(id)
    edit(guards.Balanced)
  }
  function apply(at: number, action?: Change['action']) {
    const rule = action ? gate.rule : draft
    update([...(branch ? changes.filter((c) => c.at < at) : []), { at, rule, action }])
    switchTo(true)
    jump(at)
    play(true)
  }
  function view(useB: boolean) {
    switchTo(useB)
    jump(Math.min(clock, (useB ? b! : a).run.frames.length - 1))
    edit(useB ? changes.at(-1)!.rule : guards.Balanced)
  }
  function tune(r: Guard) {
    play(false)
    hint('')
    edit(r)
  }
  const rows = [
    ['On time', frame.complete, frame.arrived + ' requests arrived'],
    ['Blocked', gate.rejected, gate.calls + ' calls admitted'],
    ['Saved prices', frame.cached, 'Older fallback data'],
    ['Errors', frame.dropped, gate.failed + ' failed or slow calls'],
  ]
  return (
    <main className="br-studio st-editor fl-lab rs cb" data-phase={phase}>
      <div className="fl-title">
        <button className="icon" aria-label={'Back to ' + back} onClick={exit}>
          <ArrowLeft />
        </button>
        <h1>Failure Lab</h1>
        <span className="fl-divider">/</span>
        <span>{flash ? 'False Recovery' : 'Retry Storm'}</span>
        <small className="badge">{guided ? 'Guided incident' : 'Circuit breakers'}</small>
        <div className="fl-right">
          {guided && (
            <button className="btn" aria-pressed={challenge} onClick={() => goal(!challenge)}>
              <Target /> Challenge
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
          <span>{guidance}</span>
          {b && (
            <div className="fl-switch">
              <button aria-pressed={!branch} onClick={() => view(false)}>
                A · Original
              </button>
              <button aria-pressed={branch} onClick={() => view(true)}>
                B · Protection
              </button>
            </div>
          )}
        </div>
        {choice && (
          <div className="fl-goal cb-choice">
            <Target />
            Choose the next step
            <button className="btn" onClick={() => apply(clock, 'close')}>
              Trust one probe
            </button>
            <button className="btn" onClick={toggle}>
              Keep testing
            </button>
          </div>
        )}
        {challenge && (
          <div className="fl-goal">
            <Target />
            Keep at least 340 on time, allow at most 8 failed calls and close by 2300 ms with no
            early closes.
            <b>
              {!locked
                ? 'Use the database link with retries off'
                : !done
                  ? 'In progress'
                  : success
                    ? 'Challenge passed'
                    : 'Try a different policy'}
            </b>
          </div>
        )}
        <div className="fl-metrics">
          {rows.map(([key, v, sub]) => (
            <div key={key}>
              <span>{key}</span>
              <b>{v}</b>
              <small>{sub}</small>
            </div>
          ))}
        </div>
        <div className="fl-grid">
          <div className="fl-stage">
            <Diagram
              g={g}
              frame={frame}
              playing={running}
              issues={[]}
              tick={clock}
              lab={{
                target: source.id,
                select: (id) => {
                  const s = frame.stats[id]
                  jump(
                    clock,
                    name(id) +
                      ' received ' +
                      s.received +
                      ' attempts. ' +
                      s.waiting.length +
                      ' waiting, ' +
                      s.dropped +
                      ' refused or dropped.',
                  )
                },
                state: phase,
                fault: cacheKind(source.kind) ? 'Bypassed' : 'Offline',
                boost: false,
                retry: retries.max
                  ? {
                      id: target,
                      count: frame.retries,
                      policy: policyName(retries),
                      limited: !!retries.budget,
                    }
                  : undefined,
                gate: { edge, state: gate.state, choose },
              }}
            />
            <div className="cb-strip" data-state={gate.state} aria-live="polite">
              <ShieldCheck />
              <div>
                <b>{gate.state}</b>
                <small>{status}</small>
              </div>
              <div className="cb-evidence">
                <b>
                  {gate.good} passed · {gate.bad} failed
                </b>
                <small>
                  {gate.tests} {gate.tests === 1 ? 'probe' : 'probes'} sent
                </small>
              </div>
              {gate.rule.enabled && !done && (
                <button
                  className="btn"
                  onClick={() => apply(clock, gate.state === 'Open' ? 'test' : 'open')}
                >
                  {gate.state === 'Open' ? 'Probe now' : 'Open now'}
                </button>
              )}
            </div>
          </div>
          <div className="fl-settings rs-settings">
            <h2>
              <ShieldCheck />
              Circuit inspector
            </h2>
            <label>
              Protected connection
              <select value={edge} onChange={(e) => choose(e.target.value)}>
                {links.map((w) => (
                  <option key={wireId(w)} value={wireId(w)}>
                    {name(w.from)} → {name(w.to)}
                  </option>
                ))}
              </select>
            </label>
            <div className="rs-presets">
              {Object.entries(guards).map(([k, r]) => (
                <button
                  key={k}
                  aria-pressed={equal({ ...draft, cached: false }, r)}
                  onClick={() => tune({ ...r, cached: r.enabled && draft.cached })}
                >
                  {k}
                </button>
              ))}
            </div>
            <p>
              {draft.enabled
                ? 'Plan · Open after ' +
                  draft.failures +
                  (draft.failures === 1 ? ' failure. Wait ' : ' failures. Wait ') +
                  ms(draft.wait) +
                  ', then require ' +
                  draft.passes +
                  (draft.passes === 1 ? ' successful test.' : ' successful tests.')
                : 'Monitor failures and allow every call through.'}
            </p>
            <details>
              <summary>Fine-tune breaker</summary>
              <div className="rs-controls">
                {fields.map(([field, title, n]) => (
                  <label key={field}>
                    {title}
                    <select
                      value={draft[field]}
                      onChange={(e) =>
                        tune({ ...draft, enabled: true, [field]: Number(e.target.value) })
                      }
                    >
                      {Array.from({ length: n }, (_, i) => (
                        <option key={i} value={i + 1}>
                          {field === 'wait' || field === 'timeout' ? ms(i + 1) : i + 1}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <p>
                Probes are real simulated lookups. A failed probe starts the cooldown again. A
                timeout counts as a failure even if work finishes later.
              </p>
            </details>
            <label>
              When blocked
              <select
                disabled={!draft.enabled}
                value={draft.cached ? 'cache' : 'error'}
                onChange={(e) => tune({ ...draft, cached: e.target.value === 'cache' })}
              >
                <option value="error">Fail fast</option>
                <option value="cache" disabled={!canCache(g, edge)}>
                  Use saved price if available
                </option>
              </select>
            </label>
            {draft.cached ? (
              <p>
                Three of every four product IDs have an older price. Other blocked lookups fail
                fast.
              </p>
            ) : !canCache(g, edge) ? (
              <p>Saved prices require a cache miss line into a database.</p>
            ) : null}
            <div className="cb-actions">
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
            <details>
              <summary>Traffic &amp; retries · {policyName(retries)}</summary>
              <label>
                Retry strategy
                <select
                  value={policyName(retries)}
                  onChange={(e) => {
                    clear()
                    setRetry(
                      e.target.value === 'Custom'
                        ? retry
                        : presets[e.target.value as keyof typeof presets],
                    )
                  }}
                >
                  {[
                    ...Object.keys(presets),
                    ...(policyName(retry) === 'Custom' ? ['Custom'] : []),
                  ].map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              <p>
                {load.count}/s · {ms(setup.deadline)} deadline. Changing retries or the connection
                resets both runs. Applying a policy replaces B from the chosen time.
              </p>
            </details>
          </div>
        </div>
        <div className="fl-console">
          <div className="fl-play">
            <button className="icon" aria-label="Toggle timeline playback" onClick={toggle}>
              {running ? <Pause /> : <Play />}
            </button>
            <button className="icon" aria-label="Rewind incident" onClick={() => jump(0)}>
              <RotateCcw />
            </button>
            <button
              className="icon"
              aria-label="Next 100 ms"
              disabled={done}
              onClick={() => jump(clock + 1)}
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
            <div className="cb-key">
              <span>Online / closed</span>
              <span>Offline / open</span>
              <span>Testing</span>
              <span>Monitoring</span>
            </div>
          </div>
          <Tracks
            current={current}
            clock={clock}
            jump={jump}
            offline={offline}
            source={source.name}
          />
          <h2>Recovery decisions</h2>
          <div className="fl-events">
            {events.map((e, i) => (
              <button
                key={i}
                aria-current={clock === e.tick ? 'step' : undefined}
                onClick={() =>
                  jump(e.tick, e.detail + (e.shopper ? ' Request #' + e.shopper + '.' : ''))
                }
              >
                {ms(e.tick)} <span>{e.title}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <p className="fl-caption">
        Local simulation · {name(setup.source)} outage · {load.count * (flash ? 4 : 2)} arrivals ·{' '}
        {frame.retries} retry attempts · Export before leaving. The design stays unchanged.
      </p>
      {report && (
        <Modal wide title="Recovery report" close={() => show(false)}>
          <Report
            a={a}
            b={b}
            plan={alternate}
            save={() =>
              downloadJSON(
                {
                  version: 1,
                  tickMs: 100,
                  incident: flash ? 'False Recovery' : 'Retry Storm',
                  timing:
                    'Timing fields are in 100 ms steps, including intervention and recovery times.',
                  fallback:
                    'Simulated older copy for product IDs not divisible by four on eligible price lookups.',
                  scenario: setup,
                  design: g,
                  load,
                  retries,
                  plan: alternate,
                  outcomes: [a, ...(b ? [b] : [])].map(({ events, results }, i) => ({
                    name: i ? 'B · Protection' : 'A · Original',
                    events,
                    results,
                  })),
                },
                'benchrift-recovery',
              )
            }
          />
        </Modal>
      )}
    </main>
  )
}
function Tracks({
  current,
  clock,
  jump,
  offline,
  source,
}: {
  current: Recovery
  clock: number
  jump: (t: number) => void
  offline: (n: number) => boolean
  source: string
}) {
  const f = current.run.frames
  const now = f[clock].guard!
  const diff = (i: number, k: 'calls' | 'rejected' | 'good' | 'bad') =>
    f[i].guard![k] - (f[i - 1]?.guard?.[k] ?? 0)
  const peak = Math.max(1, ...f.flatMap((_, i) => [diff(i, 'calls'), diff(i, 'rejected')]))
  return (
    <div className="cb-tracks">
      {['Service', 'Breaker', 'Admitted', 'Blocked', 'Probes'].map((title, k) => (
        <div key={title}>
          <span>{title}</span>
          <div className="cb-lane" aria-hidden="true">
            {f.map((v, i) => {
              const s = v.guard!,
                state = [
                  offline(i) ? 'Open' : 'Closed',
                  s.state,
                  'admitted',
                  'blocked',
                  diff(i, 'bad') ? 'Open' : diff(i, 'good') ? 'Closed' : '',
                ][k]
              const height =
                k === 2 || k === 3
                  ? (100 * diff(i, k === 2 ? 'calls' : 'rejected')) / peak
                  : state
                    ? 100
                    : 0
              return (
                <i key={i} className={i === clock ? 'cb-now' : ''}>
                  <em data-state={state} style={{ height: height + '%' }} />
                </i>
              )
            })}
          </div>
          <small>
            {
              [
                offline(clock) ? 'Offline' : 'Online',
                now.state,
                diff(clock, 'calls'),
                diff(clock, 'rejected'),
                diff(clock, 'bad') + ' fail · ' + diff(clock, 'good') + ' pass',
              ][k]
            }
          </small>
        </div>
      ))}
      <div>
        <span>Time</span>
        <input
          type="range"
          min="0"
          max={f.length - 1}
          value={clock}
          onChange={(e) => jump(+e.target.value)}
          aria-label="Incident time"
          aria-valuetext={
            ms(clock) +
            ' · ' +
            source +
            (offline(clock) ? ' offline' : ' online') +
            ' · ' +
            now.state
          }
        />
        <small>{ms(clock)}</small>
      </div>
    </div>
  )
}
function Report({
  a,
  b,
  save,
  plan,
}: {
  a: Recovery
  b: Recovery | null
  save: () => void
  plan: Protection
}) {
  const rows: [keyof Recovery['results'], string][] = [
    ['served', 'On time'],
    ['cached', 'Saved prices'],
    ['errors', 'Errors'],
    ['fastErrors', 'Immediate errors'],
    ['calls', 'Calls admitted'],
    ['failed', 'Failed or slow calls'],
    ['rejected', 'Blocked calls'],
    ['peak', 'Peak queued'],
    ['retries', 'Retry attempts'],
    ['tests', 'Probes'],
    ['passed', 'Passed probes'],
    ['failedTests', 'Failed probes'],
    ['early', 'Early closes'],
    ['restored', 'Closed after repair'],
  ]
  return (
    <div className="fl-report rs-report">
      <p>
        {b
          ? 'B changes protection at ' +
            ms(plan.changes[0].at) +
            '. Both runs use the same arrivals, retries and outage.'
          : 'Apply a breaker policy to compare its effects against A.'}
      </p>
      <table>
        <thead>
          <tr>
            <th>Full run</th>
            <th>A · Original</th>
            {b && <th>B · Protection</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map(([key, title]) => (
            <tr key={key}>
              <th>{title}</th>
              {[a, ...(b ? [b] : [])].map(({ results: r }, i) => (
                <td key={i}>
                  {key === 'restored' ? (r.restored === null ? '—' : ms(r.restored)) : r[key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        On time includes normal cache hits. Saved prices are older fallback values. Blocked calls
        include retries, so they can outnumber affected shoppers.
      </p>
      <p>
        Early closes resume traffic before the final repair. A dash means there was no closing
        transition after repair. The timeline shows calls per 100 ms. A call counts as slow once it
        exceeds the breaker timeout, even if the shopper gets an answer later.
      </p>
      {[a, b].some((r) => r?.run.truncated) && (
        <p>Run capped at 10 seconds with unfinished work.</p>
      )}
      <button className="btn primary" onClick={save}>
        <Download />
        Export report
      </button>
    </div>
  )
}
