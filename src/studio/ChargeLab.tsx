import { useRef, useState, useEffect, useMemo } from 'react'
import {
  ArrowLeft,
  ChartNoAxesCombined,
  Lightbulb,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { simulate } from './engine'
import type { Graph, Load } from './graph'
import {
  lessons,
  strategies,
  notes,
  disruptions,
  limits,
  ms,
  money,
  orderName,
  paymentPlan,
  bulk,
  type PaymentPlan,
  type PaymentRules,
  type Intervention,
} from './chargePlan'
import type { ChargeRun } from './charge'
import { ChargeViews } from './ChargeViews'
import { ChargeSQLLab } from './ChargeSQLLab'
import { ChargeReport, explain } from './ChargeReport'
import { Range } from './Parts'
import './trace.css'
import './booking.css'
import './charge.css'

type Props = {
  design?: { g: Graph; load: Load; target: string }
  exit: () => void
  save?: (p: PaymentRules) => void
}
const tabs = ['Checkout', 'Architecture', 'Request DNA', 'Key registry', 'Money ledger', 'SQL Lab']
export default function ChargeLab(props: Props) {
  const [lesson, choose] = useState(0)
  const start = useMemo(() => {
    const m = paymentPlan(lesson)
    if (!props.design) return m
    const { g, load, target } = props.design
    const part = g.parts.find((v) => v.id === target)!
    const counts = Array<number>(10).fill(0)
    for (const r of simulate(g, load).requests) {
      const v = r.visits.find((x) => x.part === target)
      if (v) counts[(v.entry - 1) % 10]++
    }
    return { ...m, p: part.payment ?? m.p, custom: { name: part.name, counts }, actions: [] }
  }, [lesson, props.design])
  if (start.custom && !start.custom.counts.some(Boolean))
    return (
      <main className="wrap br-studio">
        <button className="btn" onClick={props.exit}>
          Back to design
        </button>
        <p>No traffic reached this component. Check the upstream route.</p>
      </main>
    )
  return <Session key={lesson} {...props} start={start} choose={choose} />
}

function Session({
  start,
  choose,
  exit,
  save,
}: Props & { start: PaymentPlan; choose: (i: number) => void }) {
  const { custom, lesson } = start
  const [runs, store] = useState<(ChargeRun | null)[]>([null, null, null]),
    [slot, pick] = useState(0),
    [draft, set] = useState(start)
  const [at, move] = useState(0),
    [playing, play] = useState(false),
    [speed, rate] = useState(bulk(start) || lesson === 3 ? 5 : 0.25),
    [guide, help] = useState(!custom)
  const [page, show] = useState('Checkout'),
    [panel, select] = useState('Policy'),
    [report, compare] = useState(false)
  const [kind, action] = useState<(typeof disruptions)[number]>('Drop response'),
    [busy, work] = useState(true),
    [error, fail] = useState('')
  const worker = useRef<Worker | null>(null)
  useEffect(() => {
    const w = new Worker(new URL('./charge.worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    w.onmessage = ({ data }) => {
      work(false)
      if (data.error) {
        fail(data.error)
        return
      }
      store((old) => old.map((v, i) => (i === data.slot ? data.run : v)))
      pick(data.slot)
      move(data.time ?? 0)
      play(Boolean(data.resume))
    }
    w.onerror = () => {
      work(false)
      fail('Simulation stopped. Reopen the lab.')
    }
    w.postMessage({ input: start, slot: 0, focus: 0 })
    return () => w.terminate()
  }, [start])
  const run = runs[slot]
  const stop = guide && !run?.input.free ? lessons[lesson][2] : -1
  const end = run?.end ?? 10000
  useEffect(() => {
    if (!playing) return
    const until = at < stop ? stop : end
    const t = setInterval(() => move((v) => Math.min(until, v + 40 * speed)), 40)
    return () => clearInterval(t)
  }, [playing, speed, stop, end])
  useEffect(() => {
    if (at === end || at === stop) play(false)
  }, [at, stop, end])
  const seek = (v: number) => {
    move(v)
    play(false)
  }
  const toggle = () => {
    if (at === end) move(0)
    play(!playing)
  }
  const tab = (s: string) => {
    play(false)
    show(s)
  }
  function launch(slot: number, input: PaymentPlan, focus = 0, time = 0, resume = false) {
    if (busy) return
    play(false)
    work(true)
    fail('')
    worker.current?.postMessage({ slot, input, focus, time, resume })
  }
  if (!run)
    return (
      <main className="wrap br-studio">
        <button className="btn" onClick={exit}>
          Back
        </button>
        <p>{error || 'Preparing checkout…'}</p>
      </main>
    )
  const { focus, input, stats } = run
  const live = (kind: Intervention['kind'], count?: number) => {
    const time = Math.min(at + 10, end)
    const next = {
      ...input,
      free: true,
      actions: [...input.actions, { at: time, kind, order: focus, count }],
    }
    const instant = ['Reconcile', 'Refund extras', 'Expire key', 'Duplicate webhook'].includes(kind)
    launch(2, next, focus, time, !instant && time < end)
  }
  const stops = [...new Set([0, stop, end, ...run.trace.map((e) => e.at)])]
    .filter((t) => t >= 0)
    .sort((a, b) => a - b)
  let frame = 0
  while (frame + 1 < run.frames.length && run.frames[frame + 1].at <= at) frame++
  const now = run.frames[frame]?.at <= at ? run.frames[frame].values : undefined
  const free = input.free || custom
  const title = custom?.name ?? lessons[lesson][0]
  const p = draft.p
  function edit(patch: Partial<PaymentRules>, freePlay = false) {
    const next = { ...draft.p, ...patch }
    set({
      ...draft,
      p: next,
      actions: draft.actions.filter((f) => lesson !== 4 || f.order < next.buyers),
      free: draft.free || freePlay,
    })
  }
  const range = (k: keyof typeof limits, label: string, unit = ' ms') => {
    const [min, max, step] = limits[k]
    return (
      <Range
        key={k}
        {...{ min, max, step, label, unit }}
        value={p[k]}
        change={(v) => edit({ [k]: v }, ['buyers', 'duplicates', 'loss'].includes(k))}
      />
    )
  }
  const flag = (k: 'fresh' | 'provider' | 'recover' | 'wait', s: string) => (
    <label className="bk-check">
      <input type="checkbox" checked={p[k]} onChange={(e) => edit({ [k]: e.target.checked })} />
      {s}
    </label>
  )
  const locked = busy || input.actions.length >= 24
  return (
    <main className="wrap br-studio lp tr bk dc">
      <div className="fl-title">
        <button
          className="icon"
          onClick={exit}
          aria-label={custom ? 'Back to design' : 'Back to Studio'}
        >
          <ArrowLeft />
        </button>
        <h1>{title}</h1>
        <span>Idempotency Lab</span>
        <div className="fl-right">
          {!custom && (
            <button className="btn" aria-pressed={guide} onClick={() => help(!guide)}>
              <Lightbulb /> Guided
            </button>
          )}
          <button
            className="btn"
            onClick={() => {
              play(false)
              compare(true)
            }}
          >
            <ChartNoAxesCombined />
            Compare outcomes
          </button>
          <button className="btn primary" disabled={busy} onClick={toggle}>
            {playing ? <Pause /> : <Play />}
            {playing ? 'Pause' : at === end ? 'Replay' : at ? 'Resume' : 'Start incident'}
          </button>
        </div>
      </div>
      <div className="fl-goal">
        {free ? 'Follow the payment from checkout to the provider.' : lessons[lesson][1]}
        <b>
          {free
            ? 'Free play'
            : at < end
              ? 'Investigating'
              : stats.won
                ? 'Challenge passed'
                : 'Review needed'}
        </b>
      </div>
      <div className="st-frame">
        <div className="lp-stats">
          {[
            ['Requests', now?.requests ?? 0],
            ['Debits', now?.charges ?? 0],
            ['Duplicates', now?.duplicates ?? 0],
            ['Receipts', now?.receipts ?? 0],
            ['Excess debit', money(now?.extra ?? 0)],
            ['Refunded', money(now?.refunded ?? 0)],
          ].map(([k, v], i) => (
            <div key={k}>
              <small>{k}</small>
              <b
                className={
                  (i === 2 || i === 4) && now?.duplicates ? 'lp-red' : i === 1 ? 'bk-purple' : ''
                }
              >
                {v}
              </b>
            </div>
          ))}
        </div>
        <div className="lp-layout">
          <section className="lp-stage">
            <div className="lp-tabs lp-row bk-branches">
              {runs.map((r, i) => (
                <button
                  key={i}
                  disabled={!r || busy}
                  aria-pressed={i === slot}
                  onClick={() => {
                    if (r) {
                      seek(at)
                      pick(i)
                    }
                  }}
                >
                  {'ABC'[i]} ·{' '}
                  {!r
                    ? 'Empty'
                    : i === 0
                      ? 'Original'
                      : r.input.guard !== undefined
                        ? 'Fork'
                        : r.input.p.method}
                </button>
              ))}
              <small>
                {stats.count.toLocaleString('en-US')} order{stats.count === 1 ? '' : 's'} ·{' '}
                {input.p.method}
              </small>
            </div>
            <div className="lp-row lp-transport">
              <button
                className="icon"
                aria-label="Previous event"
                disabled={!at}
                onClick={() => seek(stops.filter((t) => t < at).at(-1) ?? 0)}
              >
                <SkipBack />
              </button>
              <button className="icon" aria-label="Play or pause" onClick={toggle}>
                {playing ? <Pause /> : <Play />}
              </button>
              <button
                className="icon"
                aria-label="Next event"
                disabled={at === end}
                onClick={() => seek(stops.find((t) => t > at) ?? end)}
              >
                <SkipForward />
              </button>
              <input
                type="range"
                aria-label="Incident time"
                aria-valuetext={ms(at)}
                min={0}
                max={end}
                step={10}
                value={at}
                onChange={(e) => seek(+e.target.value)}
              />
              <b>{ms(at)}</b>
              <select
                aria-label="Playback speed"
                value={speed}
                onChange={(e) => rate(+e.target.value)}
              >
                {[0.25, 0.5, 1, 2, 5, 10, 25].map((v) => (
                  <option key={v} value={v}>
                    {v}×
                  </option>
                ))}
              </select>
            </div>
            {guide && !free && (
              <div className="lp-guide">
                <div className="lp-row">
                  <Lightbulb />
                  <span>
                    {at === end
                      ? explain(run)
                      : at < stop
                        ? 'Follow BR-1042. Playback pauses at the decision point.'
                        : lessons[lesson][3]}
                  </span>
                  <button className="btn" onClick={() => seek(stop)}>
                    Decision point
                  </button>
                </div>
              </div>
            )}
            <div className="lp-tabs lp-row bk-tabs">
              {tabs.map((t) => (
                <button key={t} aria-pressed={page === t} onClick={() => tab(t)}>
                  {t}
                </button>
              ))}
            </div>
            {stats.count > 1 && page !== 'SQL Lab' && (
              <div className="bk-between dc-picker">
                <label>
                  Inspect order{' '}
                  <select
                    value={focus}
                    disabled={busy}
                    onChange={(e) => launch(slot, input, +e.target.value, at)}
                  >
                    {[
                      ...new Set([
                        focus,
                        ...Array.from({ length: Math.min(stats.count, 20) }, (_, i) => i),
                        ...run.problems.slice(0, 20),
                      ]),
                    ].map((i) => (
                      <option key={i} value={i}>
                        {orderName(i)}
                      </option>
                    ))}
                  </select>
                </label>
                <form
                  className="lp-row"
                  onSubmit={(e) => {
                    e.preventDefault()
                    const n = Number(new FormData(e.currentTarget).get('id'))
                    launch(slot, input, n - 1042, at)
                  }}
                >
                  <input
                    aria-label="Order number"
                    name="id"
                    type="number"
                    required
                    min={1042}
                    max={1041 + stats.count}
                    placeholder="1042"
                  />
                  <button disabled={busy} className="btn">
                    Find order
                  </button>
                </form>
                <button className="btn" onClick={() => seek(run.start)}>
                  Arrival · {ms(run.start)}
                </button>
              </div>
            )}
            {page === 'SQL Lab' ? (
              <ChargeSQLLab />
            ) : (
              <ChargeViews
                key={slot + '-' + focus}
                {...{ run, at, now, page, seek, tab, live, locked }}
                start={() => {
                  if (!playing) toggle()
                }}
              />
            )}
            <div className="bk-pad">
              <div className="bk-between">
                <small>
                  {orderName(focus)} · {ms(at)} {busy ? '· Replaying…' : ''}
                </small>
                <div className="lp-row">
                  <button className="btn" onClick={() => seek(0)}>
                    Rewind
                  </button>
                  <button className="btn" onClick={() => seek(end)}>
                    Finish replay
                  </button>
                </div>
              </div>
              {at === end && (!guide || free) && <p>{explain(run)}</p>}
              {error && <p role="alert">{error}</p>}
            </div>
          </section>
          <aside className="lp-controls">
            {custom ? (
              <p>{custom.name} · Arrivals repeat for 20 seconds.</p>
            ) : (
              <label className="lp-field">
                Challenge
                <select
                  aria-label="Challenge"
                  value={lesson}
                  onChange={(e) => choose(+e.target.value)}
                >
                  {lessons.map(([s], i) => (
                    <option key={s} value={i}>
                      {i + 1} · {s}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <h2>
              <SlidersHorizontal />
              Experiment draft
            </h2>
            <div className="lp-row lp-tabs">
              {['Policy', 'Load', 'Faults'].map((s) => (
                <button
                  className="btn"
                  key={s}
                  aria-pressed={panel === s}
                  onClick={() => select(s)}
                >
                  {s}
                </button>
              ))}
            </div>
            {panel === 'Policy' ? (
              <>
                <div className="lp-row bk-presets">
                  {['Original', 'Local', 'Protected'].map((s, i) => (
                    <button
                      className="btn"
                      key={s}
                      onClick={() => set(i ? { ...start, p: paymentPlan(lesson, i).p } : start)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <label className="lp-field">
                  Strategy
                  <select
                    aria-label="Strategy"
                    value={p.method}
                    onChange={(e) => edit({ method: e.target.value as PaymentRules['method'] })}
                  >
                    {strategies.map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </label>
                <p>{notes[strategies.indexOf(p.method)]}</p>
                {p.method !== 'End-to-end' && (
                  <>
                    {flag('fresh', 'New key on every retry')}
                    {p.method !== 'Provider keys' && flag('provider', 'Enable provider keys')}
                    {flag('recover', 'Check uncertain payments')}
                    {strategies.slice(2, 5).includes(p.method) &&
                      flag('wait', 'Join pending operation')}
                  </>
                )}
                {(p.provider ||
                  ['In-memory registry', 'Shared cache', 'Provider keys', 'End-to-end'].includes(
                    p.method,
                  )) &&
                  range('ttl', 'Temporary key lifetime', ' s')}
                {p.method === 'Shared cache' && range('capacity', 'Cache entries', '')}
              </>
            ) : panel === 'Load' ? (
              <>
                {range('servers', 'App servers', '')}
                {range('timeout', 'Request timeout')}
                {range('delay', 'Retry delay')}
                {range('retries', 'Retry limit', '')}
                {lesson === 4 && range('buyers', 'Customers', '')}
                {bulk(draft) && (
                  <>
                    {range('duplicates', 'Repeated requests', '%')}
                    {range('loss', 'Lost responses', '%')}
                  </>
                )}
                <p>
                  Timeout starts at checkout. A retry waits for the delay after a missing reply.
                </p>
              </>
            ) : (
              <>
                <label className="lp-field">
                  Failure action
                  <select
                    aria-label="Failure action"
                    value={kind}
                    onChange={(e) => action(e.target.value as typeof kind)}
                  >
                    {disruptions.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <button
                  className="btn"
                  disabled={locked || at >= end || at < run.start}
                  onClick={() => live(kind)}
                >
                  Inject now in C
                </button>
                <button
                  className="btn"
                  disabled={
                    draft.actions.length >= 24 ||
                    at < run.start ||
                    (lesson === 4 && focus >= p.buyers)
                  }
                  onClick={() =>
                    set({
                      ...draft,
                      free: true,
                      actions: [...draft.actions, { kind, at, order: focus }],
                    })
                  }
                >
                  Schedule at {ms(at)}
                </button>
                <p>
                  Inject uses the displayed run from the next tick. Schedule adds to the draft.
                  Target {orderName(focus)}. Cache outages and API restarts affect all orders.
                </p>
                {draft.actions.map((f, i) => (
                  <div className="bk-between" key={i}>
                    <span>
                      {f.kind} · {ms(f.at)}
                      <br />
                      {orderName(f.order)}
                    </span>
                    <button
                      className="icon"
                      aria-label={'Remove action ' + (i + 1)}
                      onClick={() =>
                        set({
                          ...draft,
                          free: true,
                          actions: draft.actions.filter((_, j) => j !== i),
                        })
                      }
                    >
                      <X />
                    </button>
                  </div>
                ))}
              </>
            )}
            <div className="bk-draft">
              <b>{p.method}</b>
              <small>
                {draft.actions.length} scheduled · {draft.free || custom ? 'Free play' : 'Guided'}
              </small>
              <div className="lp-row">
                {[1, 2].map((i) => (
                  <button
                    className={'btn ' + (i === 1 ? 'primary' : '')}
                    key={i}
                    disabled={busy}
                    onClick={() => launch(i, draft, 0, at)}
                  >
                    Run as {'ABC'[i]}
                  </button>
                ))}
              </div>
              <button
                className="btn"
                disabled={busy || at === end || input.guard !== undefined}
                onClick={() => launch(2, { ...input, guard: at }, focus, at)}
              >
                Fork here into C
              </button>
              <p>
                Runs replay the draft from zero. Fork keeps history through {ms(at)}, then checks
                the provider and protects future writes.
              </p>
            </div>
            <button className="btn" onClick={() => set(start)}>
              Reset draft
            </button>
            {save && (
              <button className="btn" onClick={() => save(p)}>
                Save payment policy
              </button>
            )}
          </aside>
        </div>
      </div>
      <p className="bk-caption">
        Simulated money · Live actions update C. Export your comparison before leaving. SQL Lab runs
        separately on your device.
      </p>
      {report && <ChargeReport runs={runs} close={() => compare(false)} />}
    </main>
  )
}
