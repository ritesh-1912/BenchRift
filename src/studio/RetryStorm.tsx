import { cacheKind } from './graph.ts'
import { RecoveryLab } from './RecoveryLab'
import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  Activity,
  GitFork,
  ShieldCheck,
  Play,
  Pause,
  RotateCcw,
  StepForward,
  ChartNoAxesColumn,
  Target,
  Clock3,
  Download,
  Route,
  Settings2,
  Repeat2,
} from 'lucide-react'
import { Diagram } from './Diagram'
import { History } from './History'
import { Modal } from '../Details'
import { downloadJSON } from './projects'
import { processing, traffic, type Graph, type Load } from './graph'
import {
  chain,
  storm,
  summary,
  presets,
  policyName,
  scenarioFor,
  milliseconds as ms,
  type Policy,
  type Intervention,
  type Scenario,
  type StormRun,
} from './retry'

type Props = { graph: Graph; load: Load; exit: () => void; guided?: boolean }
const seconds = (t: number) => (t / 10).toFixed(1) + ' s'
const range = (n: number) => Array.from({ length: n }, (_, i) => i)
function description(p: Policy) {
  if (!p.max) return 'Send each request once. Slow work stays in the queue until it finishes.'
  return (
    'Set a timer for ' +
    ms(p.timeout) +
    ' with up to ' +
    p.max +
    (p.max === 1 ? ' retry.' : ' retries.') +
    (p.delay
      ? ' Add ' + ms(p.delay) + (p.exponential ? ' of initial backoff.' : ' before each retry.')
      : '') +
    (p.jitter ? ' Spread retries by 0–200 ms.' : '') +
    (p.budget
      ? ' Allow ' + p.budget + ' per 100 ms across all shoppers.'
      : ' No shared retry limit.')
  )
}
const same = (a: Policy, b: Policy) =>
  (Object.keys(a) as (keyof Policy)[]).every((k) => a[k] === b[k])
export function RetryStorm({ graph: g, load, guided, exit }: Props) {
  const [breaker, openBreaker] = useState(false)
  const [setup, configure] = useState(() => scenarioFor(g))
  const [policy, apply] = useState<Policy>(presets.Fast)
  const [draft, edit] = useState<Policy>(presets.Fast)
  const [fork, setFork] = useState<Intervention>()
  const [branch, switchTo] = useState(false)
  const [clock, tick] = useState(0)
  const [running, play] = useState(false)
  const [speed, setSpeed] = useState(0.25)
  const [challenge, goal] = useState(false)
  const [report, show] = useState(false)
  const [selection, select] = useState(0)
  const [attempt, pick] = useState(0)
  const [cue, hint] = useState('')
  const active = branch ? fork : undefined
  const base = useMemo(
    () => storm(g, load, setup, policy, undefined, true),
    [g, load, setup, policy],
  )
  const original = useMemo(() => storm(g, load, setup, policy), [g, load, setup, policy])
  const alternate = useMemo(
    () => (fork ? storm(g, load, setup, policy, fork) : undefined),
    [g, load, setup, policy, fork],
  )
  const run = branch && alternate ? alternate : original
  const events = useMemo(() => chain(g, setup, run, base, active), [g, setup, run, base, active])
  const first = events.find((e) => e.title === 'First retry')
  const frame = run.frames[clock]
  const end = run.frames.length - 1,
    finished = clock === end
  const target = g.parts.find((p) => p.id === setup.target)!
  const source = g.parts.find((p) => p.id === setup.source)!
  const current = active && clock >= active.at ? active.policy : policy
  const locked =
    guided &&
    setup.source === g.parts.find((p) => cacheKind(p.kind))?.id &&
    setup.start === 4 &&
    setup.end === 14 &&
    setup.deadline === 5 &&
    target.kind === 'db'
  const cut = locked && same(policy, presets.Fast) && !branch && first?.tick
  const changed = !same(draft, branch && fork ? fork.policy : policy)
  const pending = frame.arrived - frame.complete - frame.dropped
  const shopper = run.shoppers[selection - 1]
  const visible = shopper?.attempts.filter((a) => a.arrival < clock) ?? []
  const trace = visible[attempt] ?? visible[0]
  const state =
    clock < setup.start
      ? 'Scheduled'
      : clock < setup.end
        ? 'Active'
        : frame.waiting
          ? 'Catching up'
          : 'Restored'
  useEffect(() => {
    if (!running) return
    if (clock >= end) {
      play(false)
      return
    }
    const timer = setTimeout(() => {
      const next = clock + 1
      tick(next)
      if (next >= end || next === cut) {
        play(false)
        if (next === cut && first?.shopper) {
          select(first.shopper)
          pick(0)
        }
      }
    }, 100 / speed)
    return () => clearTimeout(timer)
  }, [running, clock, speed, cut, first, end])
  function seek(t: number) {
    play(false)
    tick(t)
    hint('')
    pick(0)
  }
  function toggle() {
    if (changed && (clock === 0 || finished || branch)) {
      reset(setup, draft)
      play(true)
      return
    }
    if (changed) {
      intervene()
      return
    }
    if (finished) seek(0)
    hint('')
    play(!running)
  }
  function reset(next: Scenario, p: Policy) {
    seek(0)
    select(0)
    configure(next)
    apply(p)
    edit(p)
    switchTo(false)
    setFork(undefined)
  }
  function choose(p: Policy) {
    play(false)
    hint('')
    if (clock === 0 && !fork) apply(p)
    edit(p)
  }
  function intervene() {
    setFork({ at: clock, policy: draft })
    switchTo(true)
    hint('')
    play(true)
  }
  function view(b: boolean) {
    seek(Math.min(clock, (b ? alternate! : original).frames.length - 1))
    switchTo(b)
    edit(b ? fork!.policy : policy)
  }
  function jump(e: (typeof events)[number]) {
    seek(e.tick)
    hint(e.detail)
    select(e.shopper ?? 0)
  }
  function inspect(id: string) {
    play(false)
    const n = g.parts.find((p) => p.id === id)!
    const s = frame.stats[id]
    hint(
      n.name +
        ' received ' +
        s.received +
        ' attempts. ' +
        s.sent +
        ' passed through, ' +
        s.waiting.length +
        ' waiting, ' +
        s.dropped +
        ' dropped.',
    )
  }
  const guide =
    cue ||
    (changed
      ? finished || !clock
        ? 'Apply this policy from the start to replay the incident.'
        : branch
          ? 'Return to A to fork a new intervention, or apply this policy from the start.'
          : 'Choose when to apply the new policy. A fork keeps the work already waiting.'
      : finished
        ? run.truncated
          ? 'The 10-second safety limit stopped playback with work still queued.'
          : frame.complete + ' served on time. Compare outcomes to see the cost of extra attempts.'
        : clock === cut
          ? 'Request #' +
            first?.shopper +
            ' has a second attempt. Select Limited, then fork here to reduce retries.'
          : clock < setup.start
            ? 'Watch what happens when ' +
              source.name +
              ' goes offline at ' +
              seconds(setup.start) +
              '. Each shopper has ' +
              ms(setup.deadline) +
              ' to get an answer.'
            : clock < setup.end
              ? (cacheKind(source.kind)
                  ? 'The cache is unavailable. All lookups take the miss path.'
                  : 'Processing has stopped at ' + source.name + '.') + ' Watch the waiting line.'
              : frame.waiting
                ? 'Service is back, but ' +
                  frame.retryQueue +
                  ' of the ' +
                  frame.waiting +
                  ' queued attempts are retries.'
                : 'Service is back. The waiting line is empty.')
  if (breaker)
    return (
      <RecoveryLab
        g={g}
        load={load}
        back="Retry Storm"
        exit={() => openBreaker(false)}
        stormSetup={setup}
        retry={draft}
      />
    )
  return (
    <main className="br-studio st-editor fl-lab rs" data-phase={state}>
      <div className="fl-title">
        <button
          className="icon"
          aria-label={guided ? 'Back to Studio' : 'Back to Failure Lab'}
          onClick={exit}
        >
          <ArrowLeft />
        </button>
        <h1>Failure Lab</h1>
        <span className="fl-divider">/</span>
        <span>Retry Storm</span>
        <small className="badge">{guided ? 'Guided incident' : g.name}</small>
        <div className="fl-right">
          <button
            className="btn"
            onClick={() => {
              play(false)
              openBreaker(true)
              window.scrollTo(0, 0)
            }}
          >
            <ShieldCheck />
            Circuit breakers
          </button>
          {guided && (
            <button className="btn" aria-pressed={challenge} onClick={() => goal(!challenge)}>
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
            {running ? <Pause /> : finished ? <RotateCcw /> : <Play />}
            {running
              ? 'Pause'
              : changed && (finished || !clock || branch)
                ? 'Apply & run'
                : changed && !branch
                  ? 'Fork & run'
                  : finished
                    ? 'Replay'
                    : clock
                      ? 'Resume'
                      : 'Run incident'}
          </button>
          <Activity />
          <span>{guide}</span>
          {fork && (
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
        {challenge && (
          <div className="fl-goal">
            <Target />
            Serve at least 190 of 200 shoppers within 500 ms. Keep the original outage and capacity.
            <b>
              {!locked
                ? 'Restore the guided settings'
                : !finished
                  ? 'In progress'
                  : frame.complete >= 190
                    ? 'Challenge passed'
                    : 'Try limiting retries'}
            </b>
            {!locked && (
              <button className="btn" onClick={() => reset(scenarioFor(g), presets.Fast)}>
                Reset scenario
              </button>
            )}
          </div>
        )}
        <div className="fl-metrics">
          {(
            [
              ['Served', frame.complete, frame.arrived + ' arrived · ' + pending + ' pending'],
              ['Retries', frame.retries, frame.blocked + ' blocked by policy'],
              ['Queued', frame.waiting, frame.retryQueue + ' repeat attempts'],
              ['Missed', frame.dropped, ms(setup.deadline) + ' deadline'],
            ] as const
          ).map(([key, value, hint]) => (
            <div key={key}>
              <span>{key}</span>
              <b>{value}</b>
              <small>{hint}</small>
            </div>
          ))}
        </div>
        <div className="fl-grid">
          <div className="fl-stage">
            <Diagram
              g={g}
              frame={frame}
              trace={trace}
              playing={running}
              tick={clock}
              issues={[]}
              lab={{
                target: source.id,
                select: inspect,
                state,
                fault: cacheKind(source.kind) ? 'Bypassed' : 'Offline',
                boost: false,
                retry: {
                  id: target.id,
                  count: frame.retries,
                  policy: policyName(current),
                  limited: !!current.budget || !current.max,
                },
              }}
            />
            <div className="rs-queue">
              <div>
                <strong>In line</strong>
                <span>{frame.waiting - frame.retryQueue} original</span>
                <span>{frame.retryQueue} retries</span>
                {frame.waiting > 64 && <small>First 64 shown</small>}
              </div>
              <div className="rs-cells" aria-hidden="true">
                {range(64).map((i) => (
                  <i
                    key={i}
                    className={
                      frame.queuedAttempts[i]
                        ? frame.queuedAttempts[i].number > 1
                          ? 'repeat'
                          : 'fresh'
                        : ''
                    }
                  />
                ))}
              </div>
            </div>
            <div className="fl-traces rs-trace">
              <div>
                <Route />
                <select
                  aria-label="Trace shopper"
                  value={selection}
                  onChange={(e) => {
                    select(Number(e.target.value))
                    pick(0)
                    play(false)
                  }}
                >
                  <option value={0}>Trace shopper</option>
                  {run.shoppers.map((s) => (
                    <option key={s.id} value={s.id}>
                      Shopper #{s.id}
                    </option>
                  ))}
                </select>
                {visible.map((a, i) => (
                  <button
                    className="btn"
                    key={i}
                    aria-pressed={a === trace}
                    onClick={() => pick(i)}
                  >
                    {i ? 'Retry ' + i : 'Original'}
                  </button>
                ))}
                <span>
                  {shopper
                    ? shopper.arrival >= clock
                      ? 'Arrives at ' + ms(shopper.arrival)
                      : shopper.finish && shopper.finish <= clock
                        ? 'Served in ' + ms(shopper.finish - shopper.arrival)
                        : shopper.expired && shopper.expired <= clock
                          ? 'Deadline missed'
                          : 'Waiting for a reply'
                    : 'Select a shopper to inspect each attempt.'}
                </span>
              </div>
              {trace && (
                <div className="fl-path">
                  {trace.visits
                    .filter((v) => v.entry <= clock)
                    .map((v) => g.parts.find((n) => n.id === v.part)?.name)
                    .join(' → ')}
                  {trace.timeoutAt !== undefined && trace.timeoutAt < clock && (
                    <span>Timer expired at {ms(trace.timeoutAt)}</span>
                  )}
                  <b>
                    {ms(trace.arrival)} ·{' '}
                    {trace.finish && trace.finish <= clock
                      ? (trace.winner ? 'Answered' : 'Late or duplicate') +
                        ' at ' +
                        ms(trace.finish)
                      : trace.dropped && trace.dropped <= clock
                        ? 'Dropped at queue'
                        : 'In progress'}
                  </b>
                </div>
              )}
            </div>
          </div>
          <div className="fl-settings rs-settings">
            <h2>
              <ShieldCheck />
              Retry protection
            </h2>
            <label>
              Retry at
              <select
                value={setup.target}
                onChange={(e) => reset({ ...setup, target: e.target.value }, policy)}
              >
                {g.parts
                  .filter((n) => processing(n.kind))
                  .map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name}
                    </option>
                  ))}
              </select>
            </label>
            <div className="rs-presets">
              {Object.entries(presets).map(([key, p]) => (
                <button key={key} aria-pressed={same(p, draft)} onClick={() => choose(p)}>
                  {key}
                </button>
              ))}
            </div>
            <p>{description(draft)}</p>
            <details>
              <summary>
                <Settings2 />
                Fine-tune retries
              </summary>
              <div className="rs-controls">
                <NumberChoice
                  label="Retry timer"
                  value={draft.timeout}
                  onChange={(timeout) => choose({ ...draft, timeout })}
                  values={range(5).map((i) => i + 1)}
                />
                <NumberChoice
                  label="Max retries"
                  value={draft.max}
                  onChange={(max) => choose({ ...draft, max })}
                  values={range(4)}
                  format={String}
                />
                <NumberChoice
                  label="Extra delay"
                  value={draft.delay}
                  onChange={(delay) => choose({ ...draft, delay })}
                  values={range(4)}
                />
                <NumberChoice
                  label="Per 100 ms"
                  value={draft.budget}
                  onChange={(budget) => choose({ ...draft, budget })}
                  values={range(11)}
                  format={(v) => (v ? String(v) : 'Unlimited')}
                />
              </div>
              <label className="rs-check">
                <input
                  type="checkbox"
                  checked={draft.exponential}
                  onChange={() => choose({ ...draft, exponential: !draft.exponential })}
                />
                Double the extra delay each retry
              </label>
              <label className="rs-check">
                <input
                  type="checkbox"
                  checked={draft.jitter}
                  onChange={() => choose({ ...draft, jitter: !draft.jitter })}
                />
                Jitter · add 0–200 ms
              </label>
            </details>
            <div className="rs-apply">
              <button
                className="btn primary"
                disabled={branch || !clock || finished || same(draft, policy)}
                onClick={intervene}
              >
                <GitFork />
                Fork here · {ms(clock)}
              </button>
              {changed && (
                <button className="btn" onClick={() => reset(setup, draft)}>
                  Apply from start
                </button>
              )}
              <small>
                {branch
                  ? 'Viewing B. Return to A to fork a different policy.'
                  : !clock
                    ? 'Choose a starting policy, then run the incident.'
                    : finished
                      ? 'Rewind to an event to fork this run.'
                      : changed
                        ? 'Changes affect future retries. Pending reads stay queued.'
                        : 'Select another policy to fork at this moment.'}
              </small>
            </div>
            <details>
              <summary>
                <Clock3 />
                Incident settings
              </summary>
              <label>
                Failed component
                <select
                  value={setup.source}
                  onChange={(e) => reset({ ...setup, source: e.target.value }, policy)}
                >
                  {g.parts
                    .filter((n) => processing(n.kind) || cacheKind(n.kind))
                    .map((n) => (
                      <option value={n.id} key={n.id}>
                        {n.name}
                      </option>
                    ))}
                </select>
              </label>
              <div className="rs-controls">
                <NumberChoice
                  label="Start at"
                  value={setup.start}
                  values={range(20)}
                  onChange={(v) =>
                    reset({ ...setup, start: v, end: v + setup.end - setup.start }, policy)
                  }
                />
                <NumberChoice
                  label="Duration"
                  value={setup.end - setup.start}
                  values={range(10).map((i) => i + 1)}
                  onChange={(v) => reset({ ...setup, end: setup.start + v }, policy)}
                />
              </div>
              <NumberChoice
                label="Shopper deadline"
                value={setup.deadline}
                values={range(9).map((i) => i + 2)}
                onChange={(deadline) => reset({ ...setup, deadline }, policy)}
              />
              <p>Changing the target, timing or deadline resets both runs.</p>
            </details>
            <div className="rs-status">
              <Repeat2 />
              {policyName(current)} active · {ms(setup.deadline)} deadline
            </div>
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
              disabled={finished}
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
              onChange={(e) => setSpeed(Number(e.target.value))}
            >
              {[0.1, 0.25, 0.5, 1, 2].map((s) => (
                <option key={s} value={s}>
                  {s}×
                </option>
              ))}
            </select>
            <div className="fl-key">
              <span>Queue · peak {Math.max(...run.frames.map((f) => f.waiting))}</span>
              <span>{branch ? 'Original' : 'Healthy'}</span>
              <span>Outage</span>
            </div>
          </div>
          <History
            run={run}
            base={branch ? original : base}
            tick={clock}
            seek={seek}
            plan={setup}
          />
          <h2>Failure chain</h2>
          <div className="fl-events">
            {events.map((e) => (
              <button
                key={e.title}
                aria-current={clock === e.tick ? 'step' : undefined}
                onClick={() => jump(e)}
              >
                {ms(e.tick)} <span>{e.title}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <p className="fl-caption">
        Local simulation · {traffic[load.pattern]} traffic · {load.count} shoppers/s for 2 s ·
        Earlier attempts keep running until processed. Export the report before leaving.
      </p>
      {report && (
        <Modal wide title="Resilience report" close={() => show(false)}>
          <StormReport {...{ g, load, setup, base, original, policy, fork, alternate }} />
        </Modal>
      )}
    </main>
  )
}
function NumberChoice({
  label,
  value,
  values,
  onChange,
  format = ms,
}: {
  label: string
  value: number
  values: number[]
  onChange: (v: number) => void
  format?: (n: number) => string
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {values.map((v) => (
          <option key={v} value={v}>
            {format(v)}
          </option>
        ))}
      </select>
    </label>
  )
}
function StormReport({
  g,
  load,
  setup,
  base,
  original,
  policy,
  fork,
  alternate,
}: {
  g: Graph
  load: Load
  setup: Scenario
  base: StormRun
  original: StormRun
  policy: Policy
  fork?: Intervention
  alternate?: StormRun
}) {
  const outcomes = [
    { name: 'Healthy', metrics: summary(base) },
    { name: 'A · ' + policyName(policy), metrics: summary(original) },
    ...(fork && alternate
      ? [{ name: 'B · ' + policyName(fork.policy), metrics: summary(alternate) }]
      : []),
  ]
  const a = outcomes[1].metrics,
    b = outcomes[2]?.metrics
  const table = outcomes.map(({ name, metrics: m }) => ({
    name,
    values: [
      m.served,
      m.missed,
      m.retries,
      m.amplification.toFixed(2) + '×',
      m.peak,
      m.blocked,
      m.wasted,
      m.p95 === null ? '—' : ms(m.p95),
      m.drained === null ? 'Capped' : ms(m.drained),
    ],
  }))
  return (
    <div className="fl-report rs-report">
      <p>
        {load.count * 2} shoppers · {g.parts.find((n) => n.id === setup.source)?.name} offline from{' '}
        {ms(setup.start)} to {ms(setup.end)} · {ms(setup.deadline)} deadline
      </p>
      <p>
        Healthy uses A’s policy without the outage.{' '}
        {fork
          ? 'B changes the retry rules at ' +
            ms(fork.at) +
            '. Timers already running keep their original expiry.'
          : 'Fork a different policy to compare the same incident.'}
      </p>
      <div className="rs-bars">
        {outcomes.map((o) => (
          <div key={o.name}>
            <span>{o.name}</span>
            <div>
              <i style={{ width: (100 * o.metrics.served) / (load.count * 2) + '%' }} />
            </div>
            <b>{o.metrics.served} served</b>
          </div>
        ))}
      </div>
      <table>
        <thead>
          <tr>
            <th>Full run</th>
            {table.map((r) => (
              <th key={r.name}>{r.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[
            'Served on time',
            'Missed deadline',
            'Retries sent',
            'Attempts per shopper',
            'Peak queued',
            'Retries blocked',
            'Late or duplicate replies',
            'P95 response',
            'Run finished',
          ].map((label, i) => (
            <tr key={label}>
              <th>{label}</th>
              {table.map((r) => (
                <td key={r.name}>{r.values[i]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        {b
          ? (b.served === a.served
              ? 'Both runs served the same number of shoppers.'
              : 'B served ' +
                Math.abs(b.served - a.served) +
                (b.served > a.served ? ' more' : ' fewer') +
                ' shoppers on time.') +
            ' Retries changed from ' +
            a.retries +
            ' to ' +
            b.retries +
            '.'
          : 'Each shopper can succeed only once. Repeated work can keep the queue busy after the outage ends.'}
      </p>
      <p>
        P95 is the time within which 95% of successful shoppers received an answer. The retry budget
        blocks excess attempts instead of postponing them.
      </p>
      {outcomes.some((o) => o.metrics.pending > 0) && (
        <p role="status">
          The 10-second safety limit stopped a run with work still queued. Late replies are counted
          only through that point.
        </p>
      )}
      <button
        className="btn primary"
        onClick={() =>
          downloadJSON(
            {
              version: 1,
              incident: 'Retry Storm',
              tickMs: 100,
              timing: 'Timing fields in ticks, including P95 and drain time',
              graph: g,
              load,
              setup,
              policy,
              fork,
              outcomes,
              originalEvents: chain(g, setup, original, base),
              interventionEvents: alternate ? chain(g, setup, alternate, base, fork) : [],
            },
            'benchrift-retry-storm',
          )
        }
      >
        <Download />
        Export report
      </button>
    </div>
  )
}
