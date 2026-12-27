import { useEffect, useMemo, useState, useRef } from 'react'
import {
  ArrowLeft,
  ChartNoAxesCombined,
  GitBranch,
  Pause,
  Play,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  SkipBack,
  SkipForward,
  Target,
  Waypoints,
} from 'lucide-react'
import {
  balance,
  blank,
  deadline,
  diff,
  firstOrder,
  faults,
  initialSaga,
  operations,
  passed,
  preset,
  protectedPlan,
  scenarios,
  simulateSaga,
  snapshot,
  totals,
  type Action,
  type Fault,
  type Policy,
  type Scenario,
  type Setup,
  type Step,
} from './saga'
import { MapView, Customer, Eye, Ledger, Comparison, money, ms } from './SagaViews'
import { SagaSettings } from './SagaSettings'
import './saga.css'

const tabs = ['Saga X-Ray', 'Money flow', 'Reconciliation', 'Failures'] as const
const steps: Step[] = ['Order', 'Payment', 'Inventory', 'Shipping', 'Cancel', 'Release', 'Refund']
type Command = keyof typeof operations
export default function SagaLab({
  exit,
  save,
  initial = initialSaga,
}: {
  exit: () => void
  save?: (s: Setup) => void
  initial?: Setup
}) {
  const [setup, configure] = useState(initial)
  const [plan, edit] = useState(initial.policy)
  const [actions, change] = useState<Action[]>([])
  const [branch, switchTo] = useState(false)
  const [id, focus] = useState(firstOrder)
  const [selected, select] = useState<Step>('Refund')
  const [fault, inject] = useState<Fault>('fail')
  const [tab, view] = useState<(typeof tabs)[number]>(tabs[0])
  const [customer, showCustomer] = useState(false)
  const [goal, challenge] = useState(true)
  const [playing, play] = useState(false)
  const [tick, setTick] = useState(0)
  const [speed, pace] = useState(initial.scenario === 'friday' ? 10 : 0.5)
  const [report, show] = useState(false)
  const [seed, setSeed] = useState(initial.seed)
  const inspector = useRef<HTMLElement>(null)
  const [onlyOpen, filter] = useState(true)
  const { scenario } = setup,
    level = scenarios[scenario]
  const a = useMemo(() => simulateSaga(setup), [setup])
  const b = useMemo(() => (actions.length ? simulateSaga(setup, actions) : null), [setup, actions])
  const delta = useMemo(() => (b ? diff(a, b) : -1), [a, b])
  const run = branch && b ? b : a
  const t = Math.min(tick, run.end),
    done = t === run.end
  const history = run.actions.filter((v) => v.at <= t)
  const limited = history.length >= 100 || t >= deadline
  const policy = history.reduce((p, v) => (v.type === 'policy' ? v.policy : p), setup.policy)
  const rows = useMemo(() => snapshot(run, t), [run, t])
  const metrics = totals(rows)
  const s = rows.find((r) => r.id === id) ?? blank(id)
  const log = useMemo(() => run.events.filter((e) => e.state.id === id), [run, id])
  const visible = log.filter((e) => e.at <= t)
  const times = useMemo(() => [0, ...new Set(run.events.map((e) => e.at)), run.end], [run])
  const pauseAt =
    goal && !branch && level.pause ? (run.events.find((e) => e.title === level.pause)?.at ?? 0) : 0
  const won = done && passed(run)
  const active = !['Fulfilled', 'Cancelled', 'Waiting'].includes(s.status)
  const ready = ['Uncertain', 'Stalled', 'Closed', 'Review'].includes(s.status)
  const scanned = history.some((v) => v.type === 'scan')
  useEffect(() => {
    if (!playing) return
    const next = Math.min(t + 40 * speed, run.end, pauseAt > t ? pauseAt : Infinity)
    const timer = setTimeout(() => {
      setTick(next)
      if (next === run.end || next === pauseAt) play(false)
    }, 40)
    return () => clearTimeout(timer)
  }, [playing, t, run, speed, pauseAt])
  function seek(n: number) {
    play(false)
    setTick(n)
  }
  function toggle() {
    if (done) setTick(0)
    play(!playing)
  }
  function reset(config: Setup) {
    configure(config)
    edit(config.policy)
    setSeed(config.seed)
    change([])
    switchTo(false)
    seek(0)
    focus(firstOrder)
    select('Refund')
    showCustomer(false)
    view(tabs[0])
    challenge(true)
    pace(config.scenario === 'friday' ? 10 : 0.5)
  }
  function fork(action: Action, resume = false) {
    change(action.at === -1 ? [action] : [...history, action])
    switchTo(true)
    setTick(Math.max(0, action.at))
    play(resume)
  }
  function command(type: Command) {
    fork({ type, at: t, id }, type === 'retry' || type === 'fix')
    if (type === 'scan') {
      view('Reconciliation')
      requestAnimationFrame(() => inspector.current?.scrollIntoView({ block: 'nearest' }))
    }
  }
  function first() {
    switchTo(true)
    seek(delta)
    show(false)
  }
  function protect() {
    const p: Policy = { ...protectedPlan, mode: plan.mode }
    edit(p)
    fork({ type: 'policy', at: -1, policy: p }, true)
  }
  const message =
    done && !won && metrics.open === 0
      ? 'The records balance, but the experiment skipped a required step. Restore the original service order and enable Shipping.'
      : won
        ? 'Every order is settled. Compare both runs to see the cost of recovery.'
        : scenario === 'friday' && done
          ? 'Inspect unresolved orders. A second credit or charge needs review. Replay with protections to prevent it.'
          : s.status === 'Closed' && s.refunds === 0
            ? 'The receipt says refunded. No money moved. Check the records, restart the service and recover the order.'
            : s.status === 'Offline'
              ? 'The coordinator crashed. A checkpoint must exist before the crash to restore progress.'
              : s.refunds > 1
                ? 'Two credits were posted. Recovery cannot erase a payment. Replay with a stable operation key.'
                : s.status === 'Uncertain' && s.refunds
                  ? 'The refund landed but its reply disappeared. Check the ledger before retrying.'
                  : s.status === 'Stalled'
                    ? 'The workflow stopped. Inspect the failed step, then reconcile or retry.'
                    : t === 0
                      ? 'Follow BR-1042. Watch what checkout tells the shopper and what the payment service actually records.'
                      : (visible.at(-1)?.why ?? 'Waiting for this order.')
  const controls: Record<Command, boolean> = {
    scan: true,
    fix:
      scanned &&
      rows.some(
        (r) =>
          !r.down && !balance(r).ok && !['Running', 'Recovering', 'Waiting'].includes(r.status),
      ),
    restart: s.down,
    crash:
      ['Running', 'Recovering', 'Uncertain'].includes(s.status) &&
      !s.down &&
      policy.mode === 'Orchestration',
    review: (active || (!balance(s).ok && s.status !== 'Waiting')) && s.status !== 'Review',
    retry: ready && !s.down,
    close: active && s.cancelled && s.status !== 'Closed',
  }
  const orders = useMemo(
    () =>
      Array.from({ length: a.metrics.orders }, (_, i) => (
        <option key={i} value={firstOrder + i}>
          BR-{firstOrder + i}
        </option>
      )),
    [a],
  )
  const targets = rows.filter((r) => !onlyOpen || !balance(r).ok)
  return (
    <main className="wrap br-studio lp sg" data-playing={playing}>
      <div className="fl-title">
        <button
          className="icon"
          aria-label={save ? 'Back to design' : 'Back to Studio'}
          onClick={exit}
        >
          <ArrowLeft />
        </button>
        <h1>{level.title}</h1>
        <span>Saga Lab</span>
        <div className="fl-right">
          <button className="btn" aria-pressed={goal} onClick={() => challenge(!goal)}>
            <Target />
            Challenge
          </button>
          <button
            className="btn"
            onClick={() => {
              play(false)
              show(true)
            }}
          >
            <ChartNoAxesCombined />
            Compare outcomes
          </button>
          <button className="btn primary" onClick={toggle}>
            {playing ? <Pause /> : done ? <RotateCcw /> : <Play />}
            {playing ? 'Pause' : done ? 'Replay' : t ? 'Resume' : 'Start incident'}
          </button>
        </div>
      </div>
      {goal && (
        <div className="fl-goal">
          <Target />
          {level.goal}
          <b aria-live="polite">
            {!done ? 'In progress' : won ? 'Challenge passed' : 'Try another policy'}
          </b>
        </div>
      )}
      <div className="st-frame">
        <div className="lp-stats">
          <div className="lp-product">
            <ScanLine />
            <span>
              <strong>
                {metrics.orders} order{metrics.orders === 1 ? '' : 's'}
              </strong>
              <small>{metrics.open} unresolved</small>
            </span>
          </div>
          <div>
            <small>Charged</small>
            <b>{money(metrics.charged)}</b>
          </div>
          <div>
            <small>Refunded</small>
            <b className="lp-green">{money(metrics.refunded)}</b>
          </div>
          <div>
            <small>Customer owed</small>
            <b className={metrics.owed ? 'lp-red' : ''}>{money(metrics.owed)}</b>
          </div>
          <div>
            <small>Excess refunds</small>
            <b className={metrics.excess ? 'lp-red' : ''}>{money(metrics.excess)}</b>
          </div>
        </div>
        <div className="lp-layout">
          <section className="lp-stage">
            <div className="lp-row lp-tabs">
              <button
                aria-pressed={!branch}
                onClick={() => {
                  seek(Math.min(t, a.end))
                  switchTo(false)
                }}
              >
                A · Original
              </button>
              <button
                aria-pressed={branch}
                disabled={!b}
                onClick={() => {
                  seek(t)
                  switchTo(true)
                }}
              >
                B · Intervention
              </button>
              <select
                value={id}
                aria-label="Order"
                onChange={(e) => {
                  play(false)
                  focus(Number(e.target.value))
                }}
              >
                {orders}
              </select>
              <button aria-pressed={!customer} onClick={() => showCustomer(false)}>
                Engineer view
              </button>
              <button aria-pressed={customer} onClick={() => showCustomer(true)}>
                Customer view
              </button>
            </div>
            {customer ? (
              <Customer s={s} />
            ) : (
              <MapView
                {...{ s, policy, selected }}
                log={visible}
                select={(k) => {
                  select(k)
                  view('Failures')
                  requestAnimationFrame(() =>
                    inspector.current?.scrollIntoView({ block: 'nearest' }),
                  )
                  play(false)
                }}
              />
            )}
            <div
              className={'lp-guide ' + (balance(s).mismatch || s.down || ready ? 'lp-danger' : '')}
            >
              <div className="lp-row">
                <Waypoints />
                <span>{message}</span>
                {!won && (
                  <button className="btn" onClick={protect}>
                    <ShieldCheck />
                    Protected replay
                  </button>
                )}
              </div>
            </div>
            <div className="lp-row lp-transport">
              <button
                className="icon"
                aria-label="Previous event"
                disabled={!t}
                onClick={() => seek(times.filter((n) => n < t).at(-1) ?? 0)}
              >
                <SkipBack />
              </button>
              <button
                className="icon"
                aria-label={playing ? 'Pause timeline' : 'Play timeline'}
                onClick={toggle}
              >
                {playing ? <Pause /> : <Play />}
              </button>
              <button
                className="icon"
                aria-label="Next event"
                disabled={done}
                onClick={() => seek(times.find((n) => n > t) ?? run.end)}
              >
                <SkipForward />
              </button>
              <input
                type="range"
                aria-label="Incident time"
                min="0"
                max={run.end}
                value={t}
                aria-valuetext={ms(t)}
                onChange={(e) => seek(e.target.valueAsNumber)}
              />
              <b>{ms(t)}</b>
              <select
                aria-label="Playback speed"
                value={speed}
                onChange={(e) => pace(Number(e.target.value))}
              >
                {[0.1, 0.2, 0.5, 1, 2, 5, 10, 20].map((v) => (
                  <option key={v} value={v}>
                    {v}×
                  </option>
                ))}
              </select>
            </div>
            <div className="lp-row sg-ops">
              {(Object.keys(controls) as Command[])
                .filter((k) => controls[k])
                .map((k) => (
                  <button className="btn" key={k} disabled={limited} onClick={() => command(k)}>
                    {operations[k]}
                  </button>
                ))}
            </div>
          </section>
          <aside className="lp-controls">
            <label className="lp-field">
              Experiment
              <select value={scenario} onChange={(e) => reset(preset(e.target.value as Scenario))}>
                {Object.entries(scenarios).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.title}
                  </option>
                ))}
              </select>
            </label>
            {scenario === 'friday' && (
              <details>
                <summary>Traffic seed · {setup.seed}</summary>
                <label className="lp-field">
                  Seed
                  <input
                    type="number"
                    min={1}
                    max={9999}
                    value={seed}
                    onChange={(e) => setSeed(Number(e.target.value))}
                  />
                </label>
                <button
                  className="btn"
                  disabled={!Number.isInteger(seed) || seed < 1 || seed > 9999}
                  onClick={() => reset({ ...setup, seed })}
                >
                  Restart with seed
                </button>
              </details>
            )}
            <SagaSettings {...{ plan, edit }} />
            {Object.keys(policy).some(
              (k) => plan[k as keyof Policy] !== policy[k as keyof Policy],
            ) && <small>Changes pending · Fork or apply to test this plan.</small>}
            <div className="sg-apply">
              <button
                className="btn primary"
                disabled={limited}
                onClick={() => fork({ at: t, type: 'policy', policy: plan })}
              >
                <GitBranch />
                Fork here · {ms(t)}
              </button>
              <button
                className="btn"
                onClick={() => fork({ at: -1, type: 'policy', policy: plan })}
              >
                Apply from start
              </button>
            </div>
            <p>
              Fork keeps earlier events. Apply from start replaces B. Protected replay runs the
              recommended plan in your chosen mode.
            </p>
            {limited && <p>Rewind before the time or action limit to fork again.</p>}
            {delta >= 0 && (
              <button className="btn" onClick={first}>
                First difference · {ms(delta)}
              </button>
            )}
            {save && (
              <>
                <button
                  className="btn"
                  onClick={() => {
                    save({ ...setup, policy: plan })
                    exit()
                  }}
                >
                  Save workflow to design
                </button>
                <p>
                  Stores the experiment, seed and planned settings on this component. Studio traffic
                  runs separately.
                </p>
              </>
            )}
          </aside>
        </div>
        <section className="lp-bottom" ref={inspector}>
          <div className="lp-row lp-tabs">
            {tabs.map((v) => (
              <button
                key={v}
                aria-pressed={v === tab}
                onClick={() => {
                  view(v)
                  play(false)
                }}
              >
                {v}
              </button>
            ))}
            <small>
              BR-{id} · {s.status} · {s.next ?? s.step}
              {s.due > t ? ' · Next in ' + ms(s.due - t) : ''}
            </small>
          </div>
          {tab === 'Saga X-Ray' ? (
            <Eye {...{ log, t, seek }} />
          ) : tab === 'Money flow' ? (
            <Ledger s={s} />
          ) : tab === 'Failures' ? (
            <div className="lp-row sg-inject">
              <label className="lp-field">
                Service
                <select value={selected} onChange={(e) => select(e.target.value as Step)}>
                  {steps.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              <label className="lp-field">
                Failure
                <select value={fault} onChange={(e) => inject(e.target.value as Fault)}>
                  {Object.entries(faults).map(([k, v]) => (
                    <option value={k} key={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="btn"
                disabled={limited || ['Cancelled', 'Fulfilled'].includes(s.status)}
                onClick={() => fork({ type: 'inject', at: t, step: selected, fault, id })}
              >
                Arm failure
              </button>
              <p>
                {s.fault
                  ? 'Armed for ' + s.fault
                  : 'Select a node and arm a failure before its next request. Rewind if the service already ran.'}
              </p>
            </div>
          ) : (
            <>
              <div className="lp-row sg-scan">
                <label className="lp-row">
                  <input type="checkbox" checked={onlyOpen} onChange={() => filter(!onlyOpen)} />
                  Unresolved only
                </label>
                <small>
                  {metrics.mismatch} receipt mismatches · {metrics.duplicates} duplicate charges ·{' '}
                  {metrics.stock} stranded reservations
                </small>
              </div>
              <p>
                {scanned
                  ? 'Live records after scan. Recovery skips work in progress. Restart offline services first. Extra charges or refunds go to review.'
                  : 'Run reconciliation to check the records before recovery.'}
              </p>
              <div className="sg-log">
                {targets.map((r) => (
                  <button
                    className="sg-record"
                    key={r.id}
                    onClick={() => {
                      focus(r.id)
                      view('Saga X-Ray')
                    }}
                  >
                    <strong>BR-{r.id}</strong>
                    <span>
                      {r.step} · {r.status}
                    </span>
                    <span>{r.receipt}</span>
                    <span>
                      {r.charges} charges · {r.refunds} refunds
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
      <p className="lp-foot">
        Local simulation · 60 simulated seconds · 100 interventions · Each new action replaces later
        changes in B. Reports include the full run.
      </p>
      {report && <Comparison {...{ a, b, delta, first }} close={() => show(false)} />}
    </main>
  )
}
