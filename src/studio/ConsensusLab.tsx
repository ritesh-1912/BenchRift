import { useEffect, useRef, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ChartNoAxesCombined,
  Lightbulb,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Crown,
  SlidersHorizontal,
  X,
  Eye,
} from 'lucide-react'
import { simulate } from './engine'
import { type Graph, type Load } from './graph'
import {
  actions,
  end,
  lessons,
  letter,
  limits,
  presets,
  step,
  times,
  trial,
  type Rules,
  type Trial,
  type Action,
} from './council'
import type { Result } from './consensus'
import { CouncilReport, Customer, Election, Logs, ms, explain } from './KingsEvidence'
import { KingsMap } from './KingsMap'
import { Range } from './Parts'
import './trace.css'
import './kings.css'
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
  return { ...m, p: node.consensus ?? m.p, custom: { name: node.name, load: counts } }
}
export default function ConsensusLab(props: Props) {
  const [lesson, choose] = useState(0)
  const start = useMemo(
    () => (props.design ? fromDesign(props.design) : trial(lesson)),
    [lesson, props.design],
  )
  if (start.custom && !start.custom.load.some(Boolean))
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
    [speed, rate] = useState(1),
    [guide, help] = useState(!custom)
  const [page, show] = useState('Cluster map'),
    [panel, select] = useState('Policy'),
    [report, compare] = useState(false)
  const [view, see] = useState(-1),
    [focus, inspect] = useState(0)
  const [kind, action] = useState<Action['kind']>('Crash'),
    [a, from] = useState(0),
    [b, to] = useState(1)
  const [busy, work] = useState(true),
    [error, fail] = useState('')
  const worker = useRef<Worker | null>(null)
  useEffect(() => {
    const w = new Worker(new URL('./consensus.worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    w.onmessage = ({ data }) => {
      work(false)
      if (data.error) {
        fail(data.error)
        return
      }
      store((old) => old.map((v, i) => (i === data.slot ? data.result : v)))
      pick(data.slot)
      see(-1)
      inspect(0)
    }
    w.onerror = () => {
      work(false)
      fail('Consensus worker stopped. Reopen the lab.')
    }
    w.postMessage({ input: start, slot: 0 })
    return () => w.terminate()
  }, [start])
  const run = runs[slot]
  const timeline = useMemo(() => {
    const points = new Map<number, string[]>([[0, []]])
    for (const e of run?.events ?? []) {
      const labels = points.get(e.at) ?? []
      labels.push(e.label)
      points.set(e.at, labels)
    }
    return [...points]
  }, [run])
  const stop = guide && !run?.input.free ? [3975, 3750, 4000, 2975, 4975][lesson] : -1
  useEffect(() => {
    if (!playing) return
    const until = at < stop ? stop : end
    const timer = setInterval(
      () => move((t) => Math.min(until, t + step * Math.max(1, speed))),
      step / Math.min(1, speed),
    )
    return () => clearInterval(timer)
  }, [playing, speed, stop])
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
  if (!run)
    return (
      <main className="wrap br-studio">
        <button className="btn" onClick={exit}>
          Back
        </button>
        <p>{error || 'Preparing the voters…'}</p>
      </main>
    )
  const f = run.frames[at / step],
    n = f.nodes.length,
    p = draft.p,
    quorum = run.majority,
    free = run.input.free || custom
  const leaders = f.nodes.filter((v) => v.up && v.frozen <= at && v.role === 'Leader')
  const current = run.events.filter((e) => e.at <= at)
  const stops = [...new Set([0, stop, ...run.events.map((e) => e.at), end])]
    .filter((v) => v >= 0)
    .sort((a, b) => a - b)
  function launch(i: number, fork = false) {
    if (!run) return
    play(false)
    work(true)
    fail('')
    const input = fork
      ? {
          ...run.input,
          p: {
            ...run.input.p,
            majority: p.majority,
            fresh: p.fresh,
            fence: p.fence,
            dedupe: p.dedupe,
          },
          fork: { at, before: run.input.p },
        }
      : { ...draft, fork: undefined }
    worker.current?.postMessage({ slot: i, input })
  }
  function stage(event: Action) {
    play(false)
    select('Faults')
    if (draft.faults.length >= 20 || event.a >= p.size || event.b >= p.size) {
      fail('Run the new cluster size first or remove a scheduled event.')
      return
    }
    fail('')
    set({ ...draft, free: true, faults: [...draft.faults, event].sort((x, y) => x.at - y.at) })
  }
  function edit(patch: Partial<Rules>, freePlay = false) {
    const size = patch.size ?? p.size
    if (patch.size) {
      from(0)
      to(1)
    }
    set({
      ...draft,
      p: { ...p, ...patch },
      free: draft.free || freePlay,
      faults: draft.faults.filter((e) => e.a < size && e.b < size),
    })
  }
  const range = (k: keyof typeof limits, label: string, unit = ' ms') => {
    const [min, max, step] = limits[k]
    return (
      <Range
        key={k}
        {...{ min, max, step, label, unit }}
        value={p[k]}
        change={(v) => edit({ [k]: v }, ['size', 'delay', 'rate', 'loss'].includes(k))}
      />
    )
  }
  const flag = (k: 'majority' | 'fence' | 'dedupe' | 'fresh', s: string) => (
    <label className="kg-check">
      <input type="checkbox" checked={p[k]} onChange={(e) => edit({ [k]: e.target.checked })} />
      {s}
    </label>
  )
  const pair = ['Cut link', 'Block one way', 'Restore link'].includes(kind)
  const single = !['Split regions', 'Heal network', 'Retry dispatch', 'Delayed command'].includes(
    kind,
  )
  const serverOptions = times(p.size).map((i) => (
    <option value={i} key={i}>
      Server {letter(i)}
    </option>
  ))
  const title = custom?.name ?? lessons[lesson][0]
  return (
    <main className="wrap br-studio lp tr kg">
      <div className="fl-title">
        <button
          className="icon"
          onClick={exit}
          aria-label={custom ? 'Back to design' : 'Back to Studio'}
        >
          <ArrowLeft />
        </button>
        <h1>{title}</h1>
        <span>Consensus Lab</span>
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
        <Crown />
        {free ? 'Explore leadership and recovery under custom conditions.' : lessons[lesson][1]}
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
            ['Leader claims', leaders.length],
            ['Majority', quorum + ' / ' + n],
            ['Elections', run.ballots.filter((b) => b.at <= at).length],
            ['Orders committed', f.confirmed.toLocaleString('en-US')],
            ['Couriers', f.decisions],
            ['Dropped messages', f.dropped.toLocaleString('en-US')],
          ].map(([s, v], i) => (
            <div key={s}>
              <small>{s}</small>
              <b
                className={
                  (i === 0 && v !== 1) || (i === 4 && +v > 1)
                    ? 'lp-red'
                    : i === 1
                      ? 'kg-violet'
                      : ''
                }
              >
                {v}
              </b>
            </div>
          ))}
        </div>
        <div className="lp-layout">
          <section className="lp-stage">
            <div className="lp-tabs lp-row kg-branches">
              {runs.map((r, i) => (
                <button
                  key={i}
                  disabled={!r || busy}
                  aria-pressed={i === slot}
                  onClick={() => {
                    play(false)
                    pick(i)
                    see(-1)
                    inspect(0)
                  }}
                >
                  {'ABC'[i]} ·{' '}
                  {!r
                    ? 'Empty'
                    : !i
                      ? 'Original'
                      : r.input.fork
                        ? 'Fork'
                        : !r.input.p.majority
                          ? 'Local'
                          : r.input.p.fence && r.input.p.dedupe
                            ? 'Resilient'
                            : 'Majority'}
                </button>
              ))}
              <small>Live at playhead · {n} voters</small>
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
                        ? 'Follow A’s heartbeats. Playback pauses at the decision point.'
                        : lessons[lesson][2]}
                  </span>
                  <button className="btn" onClick={() => seek(stop)}>
                    Decision point
                  </button>
                </div>
              </div>
            )}
            <div className="lp-tabs lp-row kg-tabs">
              {['Cluster map', 'Election room', 'Log', 'Customer'].map((s) => (
                <button
                  key={s}
                  aria-pressed={s === page}
                  onClick={() => {
                    show(s)
                    play(false)
                    see(-1)
                  }}
                >
                  {s}
                </button>
              ))}
              {page === 'Cluster map' && (
                <label>
                  <Eye size={15} />
                  <select
                    aria-label="Viewpoint"
                    value={view}
                    onChange={(e) => {
                      const i = +e.target.value
                      see(i)
                      inspect(Math.max(0, i))
                      play(false)
                    }}
                  >
                    <option value={-1}>Global</option>
                    {times(n).map((i) => (
                      <option key={i} value={i}>
                        Server {letter(i)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            {page === 'Cluster map' ? (
              <KingsMap
                snap={f}
                {...{ view, focus, inspect, stage, playing }}
                pause={() => play(false)}
              />
            ) : page === 'Election room' ? (
              <Election run={run} snap={f} seek={seek} />
            ) : page === 'Log' ? (
              <Logs run={run} snap={f} seek={seek} />
            ) : (
              <Customer run={run} snap={f} seek={seek} />
            )}
            <div className="kg-pad">
              <div className="kg-between">
                <h2>Incident timeline</h2>
                <button className="btn" onClick={() => seek(end)}>
                  Finish replay
                </button>
              </div>
              {view >= 0 ? (
                <p>
                  Server {letter(view)} viewpoint · switch to Global for the complete event history.
                </p>
              ) : (
                <>
                  <div className="kg-events">
                    {timeline.map(([t, labels]) => (
                      <button
                        className="kg-event"
                        key={t}
                        aria-pressed={t === (current.at(-1)?.at ?? 0)}
                        onClick={() => seek(t)}
                      >
                        <small>{ms(t)}</small>
                        <span>{labels.join(' · ') || 'A leads term 7'}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </section>
          <aside className="lp-controls">
            {custom ? (
              <p>{custom.name} · Repeat one second of component arrivals for 25 seconds.</p>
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
              {['Policy', 'Cluster', 'Faults'].map((v) => (
                <button key={v} aria-pressed={panel === v} onClick={() => select(v)}>
                  {v}
                </button>
              ))}
            </div>
            {panel === 'Policy' ? (
              <>
                <div className="lp-row kg-presets">
                  {presets.map((s, i) => (
                    <button
                      key={s}
                      className="btn"
                      onClick={() => {
                        set(i === 0 ? start : { ...trial(lesson, i), custom })
                        from(0)
                        to(1)
                        fail('')
                      }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <p>
                  {!p.majority
                    ? 'Local approval can send a courier before other voters agree.'
                    : 'Wait for a majority commit before dispatching a courier.'}
                </p>
                {flag('majority', 'Require majority commit')}
                {flag('fresh', 'Reject outdated candidates')}
                {flag('fence', 'Reject stale tokens')}
                {flag('dedupe', 'Deduplicate by order ID')}
                {range('timeout', 'Minimum timeout')}
                {range('spread', 'Timeout variation')}
                <p>
                  Each voter waits {p.timeout}–{p.timeout + p.spread} ms without a heartbeat before
                  calling an election. Variation helps prevent ties.
                </p>
              </>
            ) : panel === 'Cluster' ? (
              <>
                {range('size', 'Voting servers', '')}
                <p>
                  {Math.floor(p.size / 2) + 1} votes required. Changing the cluster starts free play
                  and removes actions for missing voters.
                </p>
                {range('heartbeat', 'Heartbeat interval')}
                {range('delay', 'One-way latency')}
                {range('loss', 'Packet loss', '%')}
                {!custom && range('rate', 'Background orders', '/s')}
                <p>
                  Background orders are grouped every 100 ms. BR-1042 is tracked separately. Each
                  run lasts 30 seconds.
                </p>
              </>
            ) : (
              <>
                <select
                  aria-label="Failure action"
                  value={kind}
                  onChange={(e) => action(e.target.value as Action['kind'])}
                >
                  {actions.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                {single && (
                  <select
                    aria-label="Source voter"
                    value={a}
                    onChange={(e) => from(+e.target.value)}
                  >
                    {serverOptions}
                  </select>
                )}
                {pair && (
                  <select
                    aria-label="Destination voter"
                    value={b}
                    onChange={(e) => to(+e.target.value)}
                  >
                    {serverOptions}
                  </select>
                )}
                <button
                  className="btn"
                  disabled={draft.faults.length >= 20 || (pair && a === b)}
                  onClick={() => stage({ kind, at, a, b })}
                >
                  Schedule at {ms(at)}
                </button>
                <p>
                  New actions enter free play. Stage up to 20, then run the draft. Heal network
                  restores all links.
                </p>
                {draft.faults.map((x, i) => (
                  <div className="kg-between" key={i}>
                    <small>
                      {ms(x.at)} · {x.kind}
                      {[
                        'Heal network',
                        'Split regions',
                        'Delayed command',
                        'Retry dispatch',
                      ].includes(x.kind)
                        ? ''
                        : ' ' +
                          letter(x.a) +
                          (['Cut link', 'Block one way', 'Restore link'].includes(x.kind)
                            ? ' → ' + letter(x.b)
                            : '')}
                    </small>
                    <button
                      className="icon"
                      aria-label={'Remove action ' + (i + 1)}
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
            {error && <p role="alert">{error}</p>}
            <div className="kg-draft">
              <b>
                {p.size} voters · {p.majority ? 'Majority' : 'Local approval'}
              </b>
              <small>
                {draft.faults.length} scheduled actions ·{' '}
                {draft.free || custom ? 'Free play' : 'Guided'}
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
                disabled={busy || !!run.input.fork || slot === 2 || at === end}
                onClick={() => launch(2, true)}
              >
                Fork here into C
              </button>
              <p>
                Runs recalculate from zero. Fork keeps A or B through {ms(at)} and applies only the
                four protection switches after this point.
              </p>
            </div>
            <button
              className="btn"
              onClick={() => {
                set(run.input)
                from(0)
                to(1)
              }}
            >
              Use displayed settings
            </button>
            {save && (
              <button className="btn" onClick={() => save(p)}>
                Save consensus policy
              </button>
            )}
          </aside>
        </div>
      </div>
      <p className="kg-caption">
        Raft-inspired simulation · The map shows local knowledge when a voter is selected. Counters
        stay global. Export before leaving.
      </p>
      {report && <CouncilReport runs={runs} close={() => compare(false)} />}
    </main>
  )
}
