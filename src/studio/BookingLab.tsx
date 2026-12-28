import { useEffect, useRef, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ChartNoAxesCombined,
  Lightbulb,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Ticket,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { simulate } from './engine'
import { type Graph, type Load } from './graph'

import {
  bookingPlan as trial,
  indices as times,
  cases as lessons,
  methods,
  descriptions,
  limits,
  disruptions,
  ms,
  seat,
  workerName,
  type BookingPlan as Trial,
  type Policy as Rules,
  type Fault,
} from './bookingPlan'
import type { BookingResult as Result } from './booking'
import { Arena, Journey, Detective, Race, inspectAt } from './BookingViews'
import { BookingSQLLab } from './BookingSQLLab'
import { BookingReport, explain } from './BookingReport'
const step = 10
import { Range } from './Parts'
import './trace.css'
import './booking.css'
type Props = {
  design?: { g: Graph; load: Load; target: string }
  exit: () => void
  save?: (p: Rules) => void
}
function fromDesign({ g, load, target }: NonNullable<Props['design']>): Trial {
  const node = g.parts.find((v) => v.id === target)!
  const counts = times(10).map(() => 0)
  for (const r of simulate(g, load).requests) {
    const v = r.visits.find((v) => v.part === target)
    if (v) counts[(v.entry - 1) % 10]++
  }
  const m = trial()
  return { ...m, p: node.booking ?? m.p, custom: { name: node.name, counts } }
}
export default function BookingLab(props: Props) {
  const [lesson, choose] = useState(0)
  const start = useMemo(
    () => (props.design ? fromDesign(props.design) : trial(lesson)),
    [lesson, props.design],
  )
  if (start.custom && !start.custom.counts.some(Boolean))
    return (
      <main className="wrap br-studio">
        <button className="btn" onClick={props.exit}>
          Back to design
        </button>
        <p>No traffic reached this component. Check the upstream route.</p>
      </main>
    )
  return <Room key={lesson} {...props} start={start} choose={choose} />
}
function Room({
  start,
  choose,
  exit,
  save,
}: Props & { start: Trial; choose: (v: number) => void }) {
  const { lesson, custom } = start
  const [runs, store] = useState<(Result | null)[]>([null, null, null]),
    [slot, pick] = useState(0),
    [draft, set] = useState(start)
  const [at, move] = useState(0),
    [playing, play] = useState(false),
    [speed, rate] = useState(lesson === 4 || custom ? 2 : 0.25),
    [guide, help] = useState(!custom)
  const [page, show] = useState('Arena'),
    [panel, select] = useState('Policy'),
    [report, compare] = useState(false)

  const [selected, seatId] = useState(start.target),
    [focus, inspect] = useState(0)
  const [kind, action] = useState<Fault['kind']>('Freeze worker'),
    [server, chooseServer] = useState(0)
  const [busy, work] = useState(true),
    [error, fail] = useState('')
  const worker = useRef<Worker | null>(null)
  useEffect(() => {
    const w = new Worker(new URL('./booking.worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    w.onmessage = ({ data }) => {
      work(false)
      if (data.error) {
        fail(data.error)
        return
      }

      if (data.tested) {
        fail(
          data.result
            ? 'Race found after ' + data.tested + ' schedule(s). Replaying the pair in C.'
            : 'No double booking in ' + data.tested + ' schedules.',
        )
        if (!data.result) return
        show('Race timeline')
        move(data.result.end)
      }
      move((t) => Math.min(t, data.result.end))
      seatId(data.result.input.target)
      inspect(0)
      store((old) => old.map((v, i) => (i === data.slot ? data.result : v)))
      pick(data.slot)
    }
    w.onerror = () => {
      work(false)
      fail('Booking worker stopped. Reopen the lab.')
    }
    w.postMessage({ input: start, slot: 0 })
    return () => w.terminate()
  }, [start])
  const run = runs[slot]

  const end = run?.end ?? 5000
  const stop = guide && !run?.input.free ? lessons[lesson][3] : -1
  const snapshot = useMemo(() => run && inspectAt(run, at), [run, at])
  useEffect(() => {
    if (!playing) return
    const until = at < stop ? stop : end
    const timer = setInterval(
      () => move((t) => Math.min(until, t + step * Math.max(1, speed * 4))),
      40,
    )
    return () => clearInterval(timer)
  }, [playing, speed, stop, end])
  useEffect(() => {
    if (at === end || at === stop) play(false)
  }, [at, stop])
  const seek = (t: number) => {
    move(t)
    play(false)
  }
  const toggle = () => {
    if (at === end) move(0)
    play(!playing)
  }
  if (!run || !snapshot)
    return (
      <main className="wrap br-studio">
        <button className="btn" onClick={exit}>
          Back
        </button>
        <p>{error || 'Preparing the arena…'}</p>
      </main>
    )

  const now = snapshot,
    p = draft.p,
    free = run.input.free || custom
  const stops = [
    ...new Set([
      0,
      stop,
      end,
      ...run.input.faults.map((f) => f.at),
      ...run.requests.slice(0, 2).flatMap((r) => r.ops.map((o) => o.at)),
      ...(run.requests[focus]?.ops.map((o) => o.at) ?? []),
    ]),
  ]
    .filter((v) => v >= 0)
    .sort((a, b) => a - b)
  function launch(i: number, search = false, fork = false) {
    if (!run) return
    play(false)
    work(true)
    fail('')
    const input = fork ? { ...run.input, guard: at } : { ...draft, guard: undefined }
    worker.current?.postMessage({ slot: i, input, search })
  }
  function edit(patch: Partial<Rules>, freePlay = false) {
    const size = patch.servers ?? p.servers
    if (patch.servers) chooseServer(0)
    set({
      ...draft,
      p: { ...p, ...patch },
      free: draft.free || freePlay,
      faults: draft.faults.filter((e) => e.worker < size),
    })
  }
  const range = (k: keyof typeof limits, label: string, unit = ' ms') => {
    const [min, max, step] = limits[k]
    return (
      <Range
        key={k}
        {...{ min, max, step, label, unit }}
        value={p[k]}
        change={(v) => edit({ [k]: v }, ['servers', 'buyers', 'hot', 'duplicates'].includes(k))}
      />
    )
  }
  const flag = (k: 'ordered' | 'detect' | 'dedupe', s: string) => (
    <label className="bk-check">
      <input type="checkbox" checked={p[k]} onChange={(e) => edit({ [k]: e.target.checked })} />
      {s}
    </label>
  )
  const tab = (s: string) => {
    play(false)
    show(s)
  }
  const follow = (id: number, who?: number) => {
    play(false)
    seatId(id)
    inspect(who ?? run.requests.find((r) => r.seats.includes(id))?.id ?? -1)
  }
  const props = { run, at, now, selected, focus, pick: follow, tab, seek }
  const lease = p.method === 'Timed lock' || p.method === 'Protected lease'
  const presets = ['Original', lesson === 3 ? 'Ordered' : 'Atomic', 'Protected']
  const title = custom?.name ?? lessons[lesson][0]
  return (
    <main className="wrap br-studio lp tr bk">
      <div className="fl-title">
        <button
          className="icon"
          onClick={exit}
          aria-label={custom ? 'Back to design' : 'Back to Studio'}
        >
          <ArrowLeft />
        </button>
        <h1>{title}</h1>
        <span>Concurrency Lab</span>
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
          <button className="btn primary" onClick={toggle}>
            {playing ? <Pause /> : <Play />}
            {playing ? 'Pause' : at === end ? 'Replay' : at ? 'Resume' : 'Start incident'}
          </button>
        </div>
      </div>
      <div className="fl-goal">
        <Ticket />
        {free ? 'Explore checkout races with custom conditions.' : lessons[lesson][1]}
        <b>
          {free
            ? 'Free play'
            : at < end
              ? 'Investigating'
              : run.stats.won
                ? 'Challenge passed'
                : 'Review needed'}
        </b>
      </div>
      <div className="st-frame">
        <div className="lp-stats">
          {[
            ['Active', now.active],
            ['Seats booked', now.booked],
            ['Tickets', now.tickets],
            ['Waiting', now.waits.length],
            ['Extra tickets', now.excess],
            ['Charges', now.charges],
          ].map(([s, v], i) => (
            <div key={s}>
              <small>{s}</small>
              <b className={i === 4 && +v > 0 ? 'lp-red' : i === 1 ? 'bk-purple' : ''}>{v}</b>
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
                    play(false)
                    pick(i)
                    if (!r) return
                    seatId(r.input.target)
                    move((t) => Math.min(t, r.end))
                    inspect(0)
                  }}
                >
                  {'ABC'[i]} ·{' '}
                  {!r
                    ? 'Empty'
                    : !i
                      ? 'Original'
                      : r.input.guard !== undefined
                        ? 'Fork'
                        : r.input.p.method}
                </button>
              ))}
              <small>
                {run.requests.length.toLocaleString('en-US')} buyers · {run.input.p.method}
              </small>
            </div>
            <div className="lp-row lp-transport">
              <button
                className="icon"
                aria-label="Previous event"
                disabled={!at}
                onClick={() => seek(stops.filter((v) => v < at).at(-1) ?? 0)}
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
                onClick={() => seek(stops.find((v) => v > at) ?? end)}
              >
                <SkipForward />
              </button>
              <input
                type="range"
                aria-label="Incident time"
                aria-valuetext={ms(at)}
                min={0}
                max={end}
                step={step}
                value={at}
                onChange={(e) => seek(+e.target.value)}
              />
              <b>{ms(at)}</b>
              <select
                aria-label="Playback speed"
                value={speed}
                onChange={(e) => rate(+e.target.value)}
              >
                {[0.25, 0.5, 1, 2, 5, 10].map((v) => (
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
                      : at < Math.min(stop, 3000)
                        ? 'Follow ' +
                          seat(run.input.target) +
                          '. Playback pauses before the outcome.'
                        : lessons[lesson][2]}
                  </span>
                  <button className="btn" onClick={() => seek(stop)}>
                    Decision point
                  </button>
                </div>
              </div>
            )}
            <div className="lp-tabs lp-row bk-tabs">
              {['Arena', 'Architecture', 'Race timeline', 'Locks', 'Customer', 'SQL Lab'].map(
                (v) => (
                  <button key={v} aria-pressed={page === v} onClick={() => tab(v)}>
                    {v}
                  </button>
                ),
              )}
            </div>
            {page === 'Arena' ? (
              <Arena {...props} draft={draft} set={set} />
            ) : page === 'Race timeline' ? (
              <Race
                {...props}
                draft={draft}
                set={set}
                pause={() => play(false)}
                search={() => launch(2, true)}
                busy={busy}
              />
            ) : page === 'Locks' ? (
              <Detective {...props} />
            ) : page === 'SQL Lab' ? (
              <BookingSQLLab />
            ) : (
              <Journey {...props} customer={page === 'Customer'} />
            )}
            <div className="bk-pad">
              <div className="bk-between">
                <h2>
                  {seat(selected)} · {ms(at)}
                </h2>
                <div className="lp-row">
                  <button
                    className="btn"
                    onClick={() => {
                      follow(run.input.target)
                      tab('Arena')
                    }}
                  >
                    Follow {seat(run.input.target)}
                  </button>
                  <button className="btn" onClick={() => seek(end)}>
                    Finish replay
                  </button>
                </div>
              </div>
              {error && <p role="status">{error}</p>}
              {at === end && <p>{explain(run)}</p>}
            </div>
          </section>
          <aside className="lp-controls">
            {custom ? (
              <p>{custom.name} · Studio arrivals repeat for 20 s.</p>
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
              {['Policy', 'Load', 'Faults'].map((v) => (
                <button key={v} aria-pressed={panel === v} onClick={() => select(v)}>
                  {v}
                </button>
              ))}
            </div>
            {panel === 'Policy' ? (
              <>
                <div className="lp-row bk-presets">
                  {presets.map((s, i) => (
                    <button
                      key={s}
                      className="btn"
                      onClick={() => {
                        set(i === 0 ? start : { ...trial(lesson, i), custom })
                        chooseServer(0)
                        fail('')
                      }}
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
                    onChange={(e) => edit({ method: e.target.value as Rules['method'] })}
                  >
                    {methods.map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </label>
                <p>{descriptions[methods.indexOf(p.method)]}</p>
                {lease && (
                  <>
                    {range('ttl', 'Lock lifetime')}
                    {range('renew', 'Renew every')}
                    <small>
                      Zero disables renewal. Renew before expiry. Frozen workers miss renewals.
                    </small>
                  </>
                )}
                {(lease || p.method === 'Row lock' || p.method === 'Local mutex') && (
                  <>
                    {range('timeout', 'Wait timeout')}
                    {range('retry', 'Retries', '')}
                    <small>Zero timeout allows indefinite waiting.</small>
                    {flag('ordered', 'Lock seats in order')}
                    {flag('detect', 'Roll back on deadlock')}
                  </>
                )}
                {!(p.method === 'Protected lease') &&
                  flag('dedupe', 'Deduplicate charges and tickets')}
              </>
            ) : panel === 'Load' ? (
              <>
                {range('servers', 'App servers', '')}
                {lesson === 4 && !custom && range('buyers', 'Customers', '')}
                {(lesson === 4 || custom) && (
                  <>
                    {range('hot', 'Premium demand', '%')}
                    {range('duplicates', 'Repeated requests', '%')}
                  </>
                )}
                <p>
                  Changing load starts free play. Choose a preset to reset. Use the race timeline to
                  adjust checkout timing.
                </p>
              </>
            ) : (
              <>
                <select
                  aria-label="Failure action"
                  value={kind}
                  onChange={(e) => action(e.target.value as Fault['kind'])}
                >
                  {disruptions.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
                {kind !== 'Lock service outage' && (
                  <select
                    aria-label="Target server"
                    value={server}
                    onChange={(e) => chooseServer(+e.target.value)}
                  >
                    {times(p.servers).map((i) => (
                      <option key={i} value={i}>
                        {workerName(i)}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  className="btn"
                  disabled={
                    draft.faults.length >= 16 || at > (custom || lesson === 4 ? 30000 : 5000)
                  }
                  onClick={() => {
                    play(false)
                    set({
                      ...draft,
                      free: true,
                      faults: [...draft.faults, { kind, at, worker: server }].sort(
                        (a, b) => a.at - b.at,
                      ),
                    })
                  }}
                >
                  Schedule at {ms(at)}
                </button>
                <p>
                  Schedule at the playhead, then run the draft. Duplicate request repeats the first
                  ticketed checkout on this worker.
                </p>
                {draft.faults.map((f, i) => (
                  <div className="bk-between" key={i}>
                    <small>
                      {f.kind} · {ms(f.at)}{' '}
                      {f.kind !== 'Lock service outage' && workerName(f.worker)}
                    </small>
                    <button
                      className="icon"
                      aria-label={'Remove fault ' + (i + 1)}
                      onClick={() =>
                        set({
                          ...draft,
                          free: true,
                          faults: draft.faults.filter((_, j) => i !== j),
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
              <b>
                {p.method} · {p.servers} servers
              </b>
              <small>
                {draft.faults.length} faults · {draft.free || custom ? 'Free play' : 'Guided'}
              </small>
              <small>
                Target · {seat(draft.target)}
                {draft.extra !== undefined
                  ? ' + ' + seat(draft.extra)
                  : draft.lesson === 3
                    ? ' + H11'
                    : ''}
              </small>
              <div className="lp-row">
                <button className="btn primary" disabled={busy} onClick={() => launch(1)}>
                  Run as B
                </button>
                <button className="btn" disabled={busy} onClick={() => launch(2)}>
                  Run as C
                </button>
              </div>
              <button
                className="btn"
                disabled={busy || at === end || run.input.guard !== undefined}
                onClick={() => launch(2, false, true)}
              >
                Fork here into C
              </button>
              <p>
                Runs apply the draft from zero. Fork keeps the displayed history through {ms(at)},
                then checks ownership, occupied seats and duplicate requests.
              </p>
            </div>
            <button
              className="btn"
              onClick={() => {
                set(start)
                chooseServer(0)
              }}
            >
              Reset draft
            </button>
            {save && (
              <button className="btn" onClick={() => save(p)}>
                Save booking policy
              </button>
            )}
          </aside>
        </div>
      </div>
      <p className="bk-caption">
        Simulation · SQL Lab runs separately on this device. Export your comparison before leaving.
      </p>
      {report && <BookingReport runs={runs} close={() => compare(false)} />}
    </main>
  )
}
