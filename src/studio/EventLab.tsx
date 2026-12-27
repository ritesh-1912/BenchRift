import { useEffect, useMemo, useState, useRef } from 'react'
import {
  ArrowLeft,
  ChartNoAxesCombined,
  GitBranch,
  PackageOpen,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Target,
  Waypoints,
} from 'lucide-react'
import {
  basic,
  commands,
  firstId,
  horizon,
  presets,
  standard,
  simulateBroker,
  firstChange,
  snapshot,
  won,
  type Action,
  type Broker,
  type Level,
  type Policy,
  type Traffic,
} from './messaging'
import { Settings } from './MessageSettings'
import { Inspector, Journey, Pipeline, QueueView, Report, ms, type Focus } from './MessageViews'
import './messaging.css'

const start: Focus = { lane: 'Shipping', id: firstId }
const tabs = ['Message inspector', 'Queue X-Ray', 'Dead letters'] as const
const suggested: Record<Level, Policy> = {
  missing: { ...basic, outbox: true },
  double: { ...basic, dedup: true },
  poison: basic,
  backlog: { ...basic, workers: 4, batch: 2, pressure: true },
  chaos: { ...basic, workers: 4, batch: 2, pressure: true, outbox: true, dedup: true },
}
type Command = keyof typeof commands

export function EventLab({
  exit,
  initial = standard,
  save,
  name,
}: {
  exit: () => void
  initial?: Broker
  save?: (v: Broker) => void
  name?: string
}) {
  const [config, configure] = useState(initial)
  const [level, select] = useState<Level | ''>(save ? '' : 'missing')
  const [goal, challenge] = useState(!save)
  const [draft, edit] = useState(save ? initial.policy : suggested.missing)
  const [actions, change] = useState<Action[]>([])
  const [branch, switchTo] = useState(false)
  const [playing, play] = useState(false)
  const [tick, setTick] = useState(0)
  const [speed, pace] = useState(save ? 2 : 0.2)
  const [report, show] = useState(false)
  const [focus, choose] = useState(start)
  const [tab, view] = useState<(typeof tabs)[number]>(tabs[0])
  const bottom = useRef<HTMLElement>(null)
  const a = useMemo(() => simulateBroker(config), [config])
  const b = useMemo(
    () => (actions.length ? simulateBroker(config, actions) : null),
    [config, actions],
  )
  const delta = useMemo(() => (b ? firstChange(a, b) : -1), [a, b])
  const run = branch && b ? b : a
  const t = Math.min(tick, run.end),
    done = t === run.end
  const frame = useMemo(() => snapshot(run, t), [run, t])
  const { lane, id } = focus
  const m = frame.messages.find((v) => v.lane === lane && v.id === id)
  const history = run.actions.filter((v) => v.at <= t)
  const policy = history.reduce((p, v) => (v.type === 'policy' ? v.policy : p), config.policy)
  const log = useMemo(
    () => run.events.filter((e) => (!e.lane || e.lane === lane) && (!e.msg || e.msg.id === id)),
    [run, lane, id],
  )
  const steps = useMemo(() => [0, ...new Set(run.events.map((e) => e.at)), run.end], [run])
  const pauseAt =
    branch || !goal
      ? -1
      : level === 'missing'
        ? 150
        : level === 'double'
          ? 350
          : level === 'poison' || level === 'backlog'
            ? (run.events.find((e) => e.title === 'Dead letter' || e.title === 'Lost')?.at ?? -1)
            : -1
  useEffect(() => {
    if (!playing) return
    const next = Math.min(
      t + Math.max(1, Math.round(40 * speed)),
      run.end,
      pauseAt > t ? pauseAt : Infinity,
    )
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
  function reset(key: Level | '', traffic: Traffic) {
    select(key)
    challenge(!!key)
    configure({ traffic, policy: key ? basic : config.policy })
    if (key) edit(suggested[key])
    pace(traffic.orders > 50 ? 5 : 0.2)
    change([])
    switchTo(false)
    seek(0)
    choose(start)
    view(tabs[0])
  }
  function fork(action: Action, resume = false) {
    change(action.at === -1 ? [action] : [...history, action])
    switchTo(true)
    setTick(Math.max(action.at, 0))
    play(resume)
  }
  function first() {
    show(false)
    switchTo(true)
    seek(delta)
  }
  function pick(v: Focus, destination: (typeof tabs)[number] = tabs[0]) {
    play(false)
    choose(v)
    view(destination)
    bottom.current?.scrollIntoView({ block: 'nearest' })
  }
  const shipping = frame.messages.filter((v) => v.lane === 'Shipping')
  const dead = frame.messages.filter((v) => v.state === 'Dead letters')
  const dropped = frame.messages.filter((v) => v.state === 'Lost').length
  const limited = t >= horizon || history.length >= 100
  const commandAllowed: Record<Command, boolean> = {
    crash: !frame.down.has(lane),
    restart: frame.down.has(lane),
    pause: !frame.paused.has(lane),
    resume: frame.paused.has(lane),
    publisher: !frame.offline,
    add: policy.workers + history.filter((v) => v.type === 'add' && v.lane === lane).length < 10,
    stop: shipping.length < config.traffic.orders && !history.some((v) => v.type === 'stop'),
    poison:
      !!m &&
      !m.bad &&
      lane === 'Shipping' &&
      ['Pending', 'Waiting', 'In flight', 'Retrying'].includes(m.state) &&
      !m.effect,
    retry: m?.state === 'Retrying' || m?.state === 'Dead letters',
    repair: m?.state === 'Dead letters',
    all: dead.some((v) => v.lane === lane),
  }
  function command(key: Command) {
    const resume = key === 'all' || key === 'repair' || key === 'retry'
    fork({ at: t, type: key, lane, id }, resume)
    if (resume) view(tabs[0])
  }
  const passed = goal && done && level && won(run, level)
  const lostOrder =
    level === 'missing' && !!dropped && !frame.entries.some((e) => e.title === 'Published')
  const duplicateRisk = level === 'double' && t >= 350 && !branch
  const guide = passed
    ? 'Challenge passed. Open Compare outcomes to see the difference.'
    : lostOrder
      ? 'Checkout succeeded, but the event vanished before publication. Save both together in an outbox before the crash.'
      : duplicateRisk
        ? 'The parcel already shipped. Without an ACK the broker retries. Reuse the saved shipment on the next attempt.'
        : level === 'backlog' && dropped
          ? 'The queue filled up. Apply the planned settings from the start so the publisher waits for space and more workers share the load.'
          : dead.length
            ? dead.some((v) => v.bad)
              ? 'A message ran out of retries. Inspect its payload, repair the missing address and send it back.'
              : 'A message ran out of retries. Check processing time and the ACK deadline before retrying.'
            : done
              ? run.metrics.unfinished
                ? 'Time limit reached. Rewind to resume a paused queue or adjust the policy.'
                : 'Compare outcomes to see what was delivered, lost or repeated.'
              : t === 0
                ? 'Follow BR-' +
                  id +
                  ' from checkout to ' +
                  lane +
                  '. The broker holds messages until a worker can take them.'
                : (log.filter((e) => e.at <= t).at(-1)?.why ?? 'Waiting for this order to arrive.')
  return (
    <main className="wrap br-studio lp mq" data-playing={playing}>
      <div className="fl-title">
        <button
          className="icon"
          aria-label={save ? 'Back to design' : 'Back to Studio'}
          onClick={exit}
        >
          <ArrowLeft />
        </button>
        <h1>{level ? presets[level].title : name || 'Custom workload'}</h1>
        <span>Event Lab</span>
        <div className="fl-right">
          {level && (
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
            <ChartNoAxesCombined />
            Compare outcomes
          </button>
          <button className="btn primary" onClick={toggle}>
            {playing ? <Pause /> : done ? <RotateCcw /> : <Play />}
            {playing ? 'Pause' : done ? 'Replay' : t ? 'Resume' : 'Start incident'}
          </button>
        </div>
      </div>
      {goal && level && (
        <div className="fl-goal">
          <Target />
          {presets[level].goal}
          <b aria-live="polite">
            {!done ? 'In progress' : passed ? 'Challenge passed' : 'Try another policy'}
          </b>
        </div>
      )}
      <div className="st-frame">
        <div className="lp-stats">
          <div className="lp-product">
            <PackageOpen />
            <span>
              <strong>
                BR-{id} · {lane}
              </strong>
              <small>
                {m?.state ?? 'Awaiting order'} · Attempt {m?.attempt ?? 0}
              </small>
            </span>
          </div>
          <div>
            <small>Orders saved</small>
            <b>{shipping.length}</b>
          </div>
          <div>
            <small>Shipments</small>
            <b className="lp-green">{shipping.reduce((n, v) => n + v.effect, 0)}</b>
          </div>
          <div>
            <small>Redeliveries</small>
            <b>{frame.messages.reduce((n, v) => n + Math.max(0, v.attempt - 1), 0)}</b>
          </div>
          <div>
            <small>Dead / lost</small>
            <b className={dead.length + dropped ? 'lp-red' : ''}>
              {dead.length} / {dropped}
            </b>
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
              <small>
                Outbox {policy.outbox ? 'on' : 'off'} · {policy.early ? 'Early' : 'Late'} ACK ·
                Dedup {policy.dedup ? 'on' : 'off'}
              </small>
            </div>
            <Pipeline
              {...{ frame, run, t, focus, pick, policy }}
              open={(l) => pick({ lane: l, id }, tabs[1])}
            />
            <div
              className={
                'lp-guide ' + (lostOrder || duplicateRisk || dead.length ? 'lp-danger' : '')
              }
            >
              <div className="lp-row">
                <Waypoints />
                <span>{guide}</span>
                {lostOrder ? (
                  <button
                    className="btn"
                    onClick={() => {
                      const p = { ...draft, outbox: true }
                      edit(p)
                      fork({ at: -1, type: 'policy', policy: p }, true)
                    }}
                  >
                    Rewind & protect
                  </button>
                ) : duplicateRisk ? (
                  <button
                    className="btn"
                    disabled={limited}
                    onClick={() => {
                      const p = { ...draft, dedup: true }
                      edit(p)
                      fork({ at: t >= 600 ? -1 : t, type: 'policy', policy: p }, true)
                    }}
                  >
                    Protect retry
                  </button>
                ) : dead.length ? (
                  <button
                    className="btn"
                    onClick={() => pick({ lane: dead[0].lane, id: dead[0].id }, tabs[2])}
                  >
                    Inspect dead letters
                  </button>
                ) : null}
              </div>
            </div>
            <div className="lp-row lp-transport">
              <button
                className="icon"
                aria-label="Previous event"
                disabled={!t}
                onClick={() => seek(steps.filter((n) => n < t).at(-1) ?? 0)}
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
                onClick={() => seek(steps.find((n) => n > t) ?? run.end)}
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
                {[0.1, 0.2, 0.5, 1, 2, 5, 10].map((v) => (
                  <option key={v} value={v}>
                    {v}×
                  </option>
                ))}
              </select>
            </div>
            <div className="lp-timeline">
              <h2>
                Message timeline{' '}
                <small>
                  BR-{id} · {lane}
                </small>
              </h2>
              <Journey {...{ log, t, seek }} />
            </div>
          </section>
          <aside className="lp-controls">
            <label className="lp-field">
              Experiment
              <select
                value={level}
                onChange={(e) => {
                  const k = e.target.value as Level
                  reset(k, presets[k].traffic)
                }}
              >
                {!level && (
                  <option value="" disabled>
                    Custom workload
                  </option>
                )}
                {Object.entries(presets).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.title}
                  </option>
                ))}
              </select>
            </label>
            <h2>
              <SlidersHorizontal />
              Plan a change
            </h2>
            <Settings {...{ draft, edit, traffic: config.traffic }} reset={(w) => reset('', w)} />
            <button
              className="btn primary"
              disabled={limited}
              onClick={() => fork({ at: t, type: 'policy', policy: draft })}
            >
              <GitBranch />
              Fork here · {ms(t)}
            </button>
            <button className="btn" onClick={() => fork({ at: -1, type: 'policy', policy: draft })}>
              Apply from start
            </button>
            <p>
              Fork changes future work. Apply from start replaces B and replays checkout with your
              settings.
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
                    save({ policy: draft, traffic: config.traffic })
                    exit()
                  }}
                >
                  Save broker to design
                </button>
                <p>
                  Saves the planned policy and active workload for this queue’s Event Lab. Studio
                  traffic runs separately.
                </p>
              </>
            )}
          </aside>
        </div>
        <section className="lp-bottom" ref={bottom}>
          <div className="lp-row lp-tabs">
            {tabs.map((key) => (
              <button
                key={key}
                aria-pressed={tab === key}
                onClick={() => {
                  play(false)
                  view(key)
                }}
              >
                {key}
              </button>
            ))}
            <select
              aria-label="Order"
              value={id}
              onChange={(e) => {
                play(false)
                choose({ lane, id: Number(e.target.value) })
              }}
            >
              {Array.from({ length: config.traffic.orders }, (_, i) => (
                <option key={i} value={firstId + i}>
                  BR-{firstId + i}
                </option>
              ))}
            </select>
            <select
              aria-label="Subscription"
              value={lane}
              onChange={(e) => {
                play(false)
                choose({ lane: e.target.value as Focus['lane'], id })
              }}
            >
              {run.lanes.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </div>
          <div className="lp-row mq-actions">
            {(Object.keys(commands) as Command[])
              .filter((k) => commandAllowed[k])
              .map((k) => (
                <button className="btn" key={k} disabled={limited} onClick={() => command(k)}>
                  {commands[k]}
                </button>
              ))}
          </div>
          {tab === tabs[0] ? (
            <Inspector {...{ m, t, focus, log, seek }} />
          ) : (
            <QueueView {...{ frame, focus, pick, t, run, choose }} onlyDead={tab === tabs[2]} />
          )}
        </section>
      </div>
      <p className="lp-foot">
        Browser simulation · 30 simulated seconds · Up to 100 interventions · Select an event to
        seek. Actions replace later changes in B.
      </p>
      {report && <Report {...{ a, b, delta, first }} exit={() => show(false)} />}
    </main>
  )
}
