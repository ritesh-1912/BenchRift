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
  architectures,
  descriptions,
  city,
  time,
  fmt,
  end,
  options,
  bounds,
  localBounds,
  routes,
  regionalPlan,
  type RegionalPolicy,
  type RegionPlan,
  type RegionAction,
} from './regionPlan'
import type { RegionResult } from './regions'
import { World, RegionalDiagram, RegionDetail } from './RegionMap'
import { Passport, Recovery, Replication, Promotion, explain } from './RegionViews'
import { RegionReport } from './RegionReport'
import { Range } from './Parts'
import './trace.css'
import './booking.css'
import './region.css'
type Props = {
  design?: { g: Graph; load: Load; target: string }
  exit: () => void
  save?: (p: RegionalPolicy) => void
}
const tabs = ['World map', 'Architecture', 'Replication', 'Order passport', 'Recovery']
export default function RegionLab(props: Props) {
  const [lesson, choose] = useState(0)
  const start = useMemo(() => {
    const m = regionalPlan(lesson)
    if (!props.design) return m
    const { g, load, target } = props.design
    const part = g.parts.find((v) => v.id === target)!
    const counts = Array<number>(10).fill(0)
    for (const r of simulate(g, load).requests) {
      const v = r.visits.find((x) => x.part === target)
      if (v) counts[(v.entry - 1) % 10]++
    }
    return { ...m, p: part.regional ?? m.p, custom: { name: part.name, counts } }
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
}: Props & { start: RegionPlan; choose: (i: number) => void }) {
  const { custom, lesson } = start
  const [runs, store] = useState<(RegionResult | null)[]>([null, null, null]),
    [slot, pick] = useState(0),
    [draft, set] = useState(start)
  const [at, move] = useState(0),
    [playing, play] = useState(false),
    [speed, rate] = useState(5),
    [guide, help] = useState(!custom)
  const [page, show] = useState('World map'),
    [panel, select] = useState('Plan'),
    [report, compare] = useState(false)
  const [site, pickSite] = useState(1),
    [kind, action] = useState<RegionAction['kind']>('Regional blackout'),
    [busy, work] = useState(true),
    [error, fail] = useState('')
  const worker = useRef<Worker | null>(null)
  useEffect(() => {
    const w = new Worker(new URL('./regions.worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    w.onmessage = ({ data }) => {
      work(false)
      if (data.error) {
        fail(data.error)
        return
      }
      store((old) => old.map((v, i) => (i === data.slot ? data.run : v)))
      pick(data.slot)
      move(data.at ?? 0)
      play(false)
    }
    w.onerror = () => {
      work(false)
      fail('Simulation stopped. Reopen the lab.')
    }
    w.postMessage({ input: start, slot: 0 })
    return () => w.terminate()
  }, [start])
  const run = runs[slot]
  const stop = guide && !run?.input.free ? lessons[lesson][2] : -1

  useEffect(() => {
    if (!playing) return
    const until = at < stop ? stop : end
    const t = setInterval(
      () => move((v) => Math.min(until, v + Math.max(1, speed))),
      speed === 0.5 ? 200 : 100,
    )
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
  function launch(slot: number, input: RegionPlan, clock = at) {
    if (busy) return
    play(false)
    work(true)
    fail('')
    worker.current?.postMessage({ slot, input, at: clock })
  }
  if (!run)
    return (
      <main className="wrap br-studio">
        <button className="btn" onClick={exit}>
          Back
        </button>
        <p>{error || 'Mapping regions…'}</p>
      </main>
    )

  const { input, stats } = run
  const frame = run.frames[at]
  const locked = busy || at >= end || input.actions.length >= 32
  const pickRegion = (i: number) => {
    play(false)
    pickSite(i)
  }
  const live = (kind: RegionAction['kind']) => {
    if (locked) return
    launch(
      2,
      { ...input, free: true, actions: [...input.actions, { kind, at: at + 1, site }] },
      at + 1,
    )
  }
  const stops = [...new Set([0, end, stop, ...run.events.map((e) => e.at)])]
    .filter((t) => t >= 0)
    .sort((a, b) => a - b)
  const p = draft.p,
    free = input.free || custom
  const title = custom?.name ?? lessons[lesson][0]
  const props = { frame, run, site, pick: pickRegion, seek, live, locked, tab }
  const edit = (patch: Partial<RegionalPolicy>) =>
    set({ ...draft, p: { ...p, ...patch }, free: draft.free || patch.people !== undefined })
  const flag = (
    k: 'auto' | 'safe' | 'sync' | 'returnHome' | 'dedupe' | 'degrade',
    label: string,
  ) => (
    <label className="bk-check">
      <input type="checkbox" checked={p[k]} onChange={(e) => edit({ [k]: e.target.checked })} />
      {label}
    </label>
  )
  function range(k: keyof typeof bounds, label: string, unit = ' s') {
    const [min, max, step] = bounds[k]
    return (
      <Range
        key={k}
        {...{ min, max, step, label, unit }}
        value={p[k]}
        change={(v) => edit({ [k]: v })}
      />
    )
  }
  function local(k: keyof typeof localBounds, label: string, unit = '') {
    const [min, max, step] = localBounds[k]
    return (
      <Range
        key={k}
        {...{ min, max, step, label, unit }}
        value={p.sites[site][k]}
        change={(v) => edit({ sites: p.sites.map((s, i) => (i === site ? { ...s, [k]: v } : s)) })}
      />
    )
  }
  function drill() {
    const id = Math.floor(Math.random() * 4)
    const failures: RegionAction['kind'][] = [
      'Regional blackout',
      'Network partition',
      'Corrupt database',
      'Zone outage',
    ]
    const m = regionalPlan(lesson, 2)
    const trial = {
      ...m,
      free: true,
      custom,
      drill: id,
      actions: [{ at: 250, site: 0, kind: failures[id] }],
    }
    launch(1, trial, 270)
    show('World map')
  }
  return (
    <main className="wrap br-studio lp tr bk rg">
      <div className="fl-title">
        <button
          className="icon"
          onClick={exit}
          aria-label={custom ? 'Back to design' : 'Back to Studio'}
        >
          <ArrowLeft />
        </button>
        <h1>{title}</h1>
        <span>Global Resilience Lab</span>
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
        {free ? 'Inspect availability, replica gaps and recovery.' : lessons[lesson][1]}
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
            [
              'Browsing',
              frame.browsed ? ((100 * frame.served) / frame.browsed).toFixed(1) + '%' : '–',
            ],
            ['Checkout down', time(frame.down)],
            ['Orders at risk', fmt(frame.risk)],
            ['Worst outage', time(frame.longest)],
            ['Switch gap', time(frame.maxGap)],
            ['Credits', frame.credits],
          ].map(([k, v], i) => (
            <div key={k}>
              <small>{k}</small>
              <b
                className={
                  (i === 1 && frame.down) || (i === 4 && frame.maxGap)
                    ? 'lp-red'
                    : i === 1
                      ? 'bk-purple'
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
                        : r.input.p.architecture}
                </button>
              ))}
              <small>
                {input.p.sites.length} regions · {input.p.architecture}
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
                aria-valuetext={time(at)}
                min={0}
                max={end}
                step={1}
                value={at}
                onChange={(e) => seek(+e.target.value)}
              />
              <b>{time(at)}</b>
              <select
                aria-label="Playback speed"
                value={speed}
                onChange={(e) => rate(+e.target.value)}
              >
                {[0.5, 1, 2, 5, 10, 20].map((v) => (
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
                        ? 'Follow Asha’s order BR-1042. Playback pauses at the decision point.'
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

            {page === 'World map' ? (
              <>
                <World {...props} playing={playing} />
                <div className="bk-pad">
                  <RegionDetail {...props} />
                  <Promotion {...props} />
                </div>
              </>
            ) : page === 'Architecture' ? (
              <RegionalDiagram {...props} edit={() => select('Region')} />
            ) : page === 'Replication' ? (
              <Replication {...props} />
            ) : page === 'Order passport' ? (
              <Passport {...props} />
            ) : (
              <Recovery {...props} />
            )}
            <div className="bk-pad">
              <div className="bk-between">
                <small role="status">
                  {busy
                    ? 'Simulating…'
                    : frame.transfer
                      ? 'Preparing ' +
                        city(frame.transfer.target) +
                        ' · ' +
                        fmt(frame.confirmed - frame.sites[frame.transfer.target].records) +
                        ' missing'
                      : frame.unavailable
                        ? 'Checkout paused'
                        : 'Writer · ' + city(frame.writer)}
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
              <p>{custom.name} · Studio arrivals repeat for 90 seconds.</p>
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
              {['Plan', 'Region', 'Routing', 'Faults'].map((s) => (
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

            <label className="lp-field">
              Selected region
              <select
                aria-label="Selected region"
                value={site}
                onChange={(e) => pickRegion(+e.target.value)}
              >
                {p.sites.map((_, i) => (
                  <option key={i} value={i}>
                    {city(i)}
                  </option>
                ))}
              </select>
            </label>
            {panel === 'Plan' ? (
              <>
                <div className="lp-row bk-presets">
                  {['Original', 'Fast', 'Protected'].map((s, i) => (
                    <button
                      className="btn"
                      key={s}
                      onClick={() => set(i ? { ...regionalPlan(lesson, i), custom } : start)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <label className="lp-field">
                  Architecture preset
                  <select
                    aria-label="Architecture preset"
                    value={p.architecture}
                    onChange={(e) => {
                      const architecture = e.target.value as RegionalPolicy['architecture']
                      edit({
                        architecture,
                        ...(architectures.indexOf(architecture) < 2 ? { sync: false } : {}),
                      })
                    }}
                  >
                    {architectures.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <p>{descriptions[architectures.indexOf(p.architecture)]}</p>
                {flag('auto', 'Automatic failover')}
                {flag('safe', 'Fence and verify before promotion')}
                {architectures.indexOf(p.architecture) >= 2 &&
                  flag('sync', 'Require a remote copy before confirming')}
                {flag('returnHome', 'Verified failback to Mumbai')}
                {flag('dedupe', 'Reuse payment keys')}
                {flag('degrade', 'Keep browsing during recovery')}
                <details>
                  <summary>Recovery objectives</summary>
                  {range('rto', 'RTO · downtime limit')}
                  {range('rpo', 'RPO · copy gap limit')}
                  {range('budget', 'Credit limit', '')}
                  {range('backup', 'Backup interval')}
                </details>
              </>
            ) : panel === 'Region' ? (
              <>
                {local('zones', 'Availability zones')}
                {local('servers', 'Servers per zone')}
                {local('rate', 'Requests per server', '/s')}
                {local('delay', 'Copy delay', ' ticks')}
                {local('bandwidth', 'Copy bandwidth', '/s')}
                {local('weight', 'Traffic weight')}
                <p>
                  One tick is 100 ms. A zone outage removes its servers. A slower replica can fall
                  behind even when its servers are healthy.
                </p>
              </>
            ) : panel === 'Routing' ? (
              <>
                <label className="lp-field">
                  Routing policy
                  <select
                    aria-label="Routing policy"
                    value={p.route}
                    onChange={(e) => edit({ route: e.target.value as RegionalPolicy['route'] })}
                  >
                    {routes.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                {range('checks', 'Failure detection')}
                {range('ttl', 'DNS cache lifetime')}
                {!custom && range('people', 'Customers', '')}
                <p>
                  Cached clients keep the old destination until expiry. Hybrid considers delay, load
                  and data freshness. Edit weights under Region.
                </p>
              </>
            ) : (
              <>
                <label className="lp-field">
                  Action
                  <select
                    aria-label="Regional action"
                    value={kind}
                    onChange={(e) => action(e.target.value as RegionAction['kind'])}
                  >
                    {options.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <button className="btn" disabled={locked} onClick={() => live(kind)}>
                  Inject now in C
                </button>
                <button
                  className="btn"
                  disabled={draft.actions.length >= 32 || at === end}
                  onClick={() =>
                    set({ ...draft, free: true, actions: [...draft.actions, { at, site, kind }] })
                  }
                >
                  Schedule at {time(at)}
                </button>
                <button className="btn" disabled={busy} onClick={drill}>
                  Surprise drill in B
                </button>
                <p>
                  Live actions use the displayed run. Scheduled changes affect the next draft
                  replay. Restore region reconnects a site. Corrupted records require a sync or
                  backup.
                </p>
                {draft.actions.map((a, i) => (
                  <div className="bk-between" key={i}>
                    <span>
                      {a.kind}
                      <br />
                      <small>
                        {city(a.site)} · {time(a.at)}
                      </small>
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
              <b>
                {p.architecture} · {p.route}
              </b>
              <small>
                {draft.actions.length} scheduled · RTO {p.rto}s · RPO {p.rpo}s
              </small>
              <div className="lp-row">
                {[1, 2].map((i) => (
                  <button
                    key={i}
                    className={i === 1 ? 'btn primary' : 'btn'}
                    disabled={busy}
                    onClick={() => launch(i, draft)}
                  >
                    Run as {'ABC'[i]}
                  </button>
                ))}
              </div>
              <button
                className="btn"
                disabled={busy || at === end || input.guard !== undefined}
                onClick={() => launch(2, { ...input, guard: at })}
              >
                Fork here into C
              </button>
              <p>
                Runs apply the draft from zero. A fork protects future switches and retries after{' '}
                {time(at)}. Earlier confirmations stay in history.
              </p>
            </div>
            <button className="btn" onClick={() => set(start)}>
              Reset draft
            </button>
            {save && (
              <button className="btn" onClick={() => save(p)}>
                Save regional policy
              </button>
            )}
          </aside>
        </div>
      </div>
      <p className="bk-caption">
        Regional simulation · Durations, traffic and credits are modeled locally. Export your report
        before leaving.
      </p>
      {report && <RegionReport runs={runs} close={() => compare(false)} />}
    </main>
  )
}
