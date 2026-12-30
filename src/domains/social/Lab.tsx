import { useRef, useEffect, useState, useMemo } from 'react'
import { ArrowLeft, Radio, Play, Pause, RotateCcw } from 'lucide-react'
import { create, recent, save, missions, type Project } from './projects'
import { simulate, events, clock, fmt, type Brief, type Design, type Fault } from './model'
import { Universe, layers, communities, group } from './Universe'
import { incidents, compact } from './model'
import { BriefForm, Controls, Mission, Plans, Stats, Select, Readings, groups } from './Design'
import { Architecture, Creator, Counters, Privacy, Distribution } from './Labs'
import { Feed, Ranking, Graph } from './Timeline'
import { seed } from './feed'
import { Journal, Battle, SQL } from './Evidence'
import '../../interviews/interview.css'
import '../../interviews/maya/maya.css'
import '../stream/pulse.css'
import './ripple.css'
export default function Lab({ id, prompt }: { id?: string; prompt?: string }) {
  const [start, set] = useState(() => (id ? recent().find((x) => x.id === id) : undefined))
  function begin(b: Brief, d?: Design) {
    const v = create(b, d)
    if (save(v)) location.hash = '#architect/social/' + v.id
    else set(v)
    window.scrollTo(0, 0)
  }
  return (
    <main className="wrap ar ac pg pl rp">
      <a className="ar-link" href="#architect">
        <ArrowLeft /> Architecture Playground
      </a>
      {start ? (
        <Studio initial={start} />
      ) : id && id !== 'brief' ? (
        <p>
          Save unavailable in this browser. <a href="#architect/social">Start a replay</a>
        </p>
      ) : (
        <BriefForm prompt={prompt} begin={begin} />
      )}
    </main>
  )
}
const tabs = [
  'Network',
  'Feed',
  'Graph',
  'Creator',
  'Distribution',
  'Ranking',
  'Counters',
  'Privacy',
  'Architecture',
  'Battle',
  'SQL lab',
  'Journal',
  'Plans',
]
const times = [60, 303, 180, 543, 214]
function Studio({ initial }: { initial: Project }) {
  const [v, set] = useState(initial),
    [stored, status] = useState(true),
    [tab, selectTab] = useState('Network')
  const [t, time] = useState(times[initial.mission]),
    [playing, play] = useState(false),
    [rate, speed] = useState(30)
  const [layer, overlay] = useState(0),
    [selected, choose] = useState(1),
    [space, setSpace] = useState(seed),
    [faults, fail] = useState<Fault[]>([])
  const { b, d, mission } = v
  const result = useMemo(() => simulate(b, d), [b, d])
  const preview = useMemo(
    () => (faults.length ? simulate(b, d, 'Viral post', faults) : result),
    [result, b, d, faults],
  )
  const frame = preview.frames[t]
  const cluster = group(frame, selected)
  const media = useRef(space.posts)
  media.current = space.posts
  useEffect(
    () => () => {
      for (const p of media.current) if (p.photo) URL.revokeObjectURL(p.photo)
    },
    [],
  )
  const [free, mode] = useState(false)
  function update(patch: Partial<Project>) {
    set((old) => ({
      ...old,
      ...patch,
      ...(patch.d && patch.d !== old.d ? { history: [old.d, ...old.history].slice(0, 50) } : {}),
    }))
  }
  // Coalesce edits during a drag. Flush the last one on navigation and on tab close.
  const latest = useRef(v)
  latest.current = v
  useEffect(() => {
    const flush = () => save(latest.current)
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [])
  useEffect(() => {
    const id = window.setTimeout(() => status(save(v)), 180)
    return () => window.clearTimeout(id)
  }, [v])
  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => time((x) => Math.min(720, x + 1)), 5000 / rate)
    return () => clearInterval(timer)
  }, [playing, rate])
  useEffect(() => {
    if (t >= 720) play(false)
  }, [t])
  function seek(n: number) {
    play(false)
    time(n)
  }
  function go(s: string) {
    play(false)
    selectTab(s)
    window.scrollTo(0, 0)
  }
  function select(j: number) {
    update({ mission: j })
    seek(times[j])
  }
  function inject(x: Fault) {
    fail((a) => (a.includes(x) ? a.filter((k) => x !== k) : [...a, x]))
  }
  const [service, inspect] = useState(7)
  const view = {
    service,
    inspect,
    v,
    update,
    frame,
    result,
    preview,
    t,
    go,
    selected,
    faults,
    inject,
  }
  const social = { ...view, s: space, set: setSpace }
  const showClock = [
    'Network',
    'Creator',
    'Distribution',
    'Counters',
    'Privacy',
    'Architecture',
    'Battle',
  ].includes(tab)
  const current = events.filter(([start]) => start <= t).length - 1
  return (
    <>
      <div className="ac-row">
        <div>
          <div className="ac-label">
            <Radio /> Ripple / Social media
          </div>
          <h1>The Viral Post</h1>
        </div>
        <div>
          <b>
            {v.records.filter(Boolean).length}/5 recorded · {fmt(result.credits)} / {fmt(b.budget)}{' '}
            credits
          </b>
          <small>
            {stored ? 'Saved on this device' : 'Storage unavailable. Export before leaving.'} ·{' '}
            {compact(b.active)} active readers
          </small>
        </div>
      </div>
      <div className="ar-tabs" role="group" aria-label="Ripple views">
        {tabs.map((s) => (
          <button key={s} aria-pressed={tab === s} onClick={() => go(s)}>
            {s}
          </button>
        ))}
      </div>
      {showClock && (
        <section className="ar-card ar-pad pl-timeline">
          <div className="ac-row">
            <div className="ac-actions">
              <button
                className="btn primary"
                aria-label={playing ? 'Pause' : 'Play'}
                onClick={() => {
                  if (t >= 720) time(0)
                  play(!playing)
                }}
              >
                {playing ? <Pause /> : <Play />}
              </button>
              <button className="icon" aria-label="Rewind hour" onClick={() => seek(0)}>
                <RotateCcw />
              </button>
              <b>
                {clock(t)} · {tab === 'Battle' ? 'Battle' : events[current][1]}
              </b>
              <Select
                label="Speed"
                items={['1×', '5×', '15×', '30×', '60×']}
                value={rate + '×'}
                change={(s) => speed(parseInt(s))}
              />
            </div>
            {tab !== 'Battle' && (
              <small>
                {compact(frame.reach)} reached · {compact(frame.likes)} likes ·{' '}
                {compact(frame.shares)} reposts · {frame.feed} ms feed
              </small>
            )}
          </div>
          <input
            type="range"
            min={0}
            max={720}
            step={1}
            value={Math.floor(t)}
            aria-label="Replay clock"
            aria-valuetext={clock(t)}
            onChange={(e) => seek(+e.target.value)}
            style={{ '--at': t / 7.2 + '%' } as React.CSSProperties}
          />
          <div className="pl-marks">
            {events.map(([start, name], j) => (
              <button key={j} aria-pressed={current === j} onClick={() => seek(start)}>
                {clock(start)}
                <span>{tab === 'Battle' ? '' : name}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      {faults.length > 0 && tab !== 'Battle' && (
        <div className="ac-row">
          <b>Practice · {faults.join(' · ')}</b>
          <button className="btn" onClick={() => fail([])}>
            Clear faults
          </button>
        </div>
      )}
      {tab === 'Network' && (
        <>
          <div className="ac-row">
            <div className="pl-missions">
              {missions.map(([name], j) => (
                <button
                  key={name}
                  aria-pressed={!free && mission === j}
                  onClick={() => {
                    mode(false)
                    select(j)
                  }}
                >
                  <span>{v.records[j] ? '✓' : '0' + (j + 1)}</span>
                  {name}
                </button>
              ))}
            </div>
            <button className="btn" aria-pressed={free} onClick={() => mode(!free)}>
              {free ? 'Guided mode' : 'Free play'}
            </button>
          </div>
          <div className="pl-layout">
            <div className="ar-stack">
              <section className="ar-card ar-pad">
                <div className="ac-row">
                  <div className="ac-label">
                    <Radio />
                    Viral universe
                  </div>
                  <Select
                    label="Network layer"
                    items={layers}
                    value={layers[layer]}
                    change={(x) => overlay(layers.indexOf(x))}
                  />
                </div>
                <Universe
                  frame={frame}
                  layer={layer}
                  selected={selected}
                  choose={choose}
                  playing={playing}
                />
                <div className="ac-row">
                  <Select
                    label="Community"
                    items={communities}
                    value={communities[selected]}
                    change={(x) => choose(communities.indexOf(x))}
                  />
                  <button className="btn" onClick={() => go('Feed')}>
                    Open practice feed
                  </button>
                </div>
                <small>
                  Each cluster represents a community. Choose a label to inspect its estimated
                  share. Zoom in to pan. Playback pulses follow the selected layer.
                </small>
                <Readings
                  items={{
                    'First exposure': clock(cluster.delay),
                    'Audience reached': cluster.reached,
                    'Reaction estimate': cluster.likes,
                    Reposts: cluster.shares,
                    'Current status':
                      t >= 540
                        ? 'Deleted'
                        : t >= 480
                          ? 'Followers only'
                          : t >= 420
                            ? 'Edited'
                            : 'Public',
                  }}
                />
                <p>
                  Aarav → {selected === 0 ? 'Friends' : 'Kabir’s repost → ' + communities[selected]}
                  . These are illustrative paths. Use Graph to trace individual follows.
                </p>
              </section>
              <section className="ar-card ar-pad">
                <h2>Design your network</h2>
                {(Object.keys(groups) as (keyof typeof groups)[]).map((g, i) => (
                  <details key={g + mission} open={i === mission}>
                    <summary>{g}</summary>
                    <Controls {...view} group={g} />
                  </details>
                ))}
              </section>
            </div>
            <div className="ar-stack">
              {free ? (
                <section className="ar-card ar-pad">
                  <h2>Free play</h2>
                  <p>
                    Layer failures over the scheduled hour. Mission checks always use the original
                    conditions.
                  </p>
                  <div className="ac-actions">
                    {incidents.map((x) => (
                      <button
                        key={x}
                        className="btn"
                        aria-pressed={faults.includes(x)}
                        onClick={() => inject(x)}
                      >
                        {x}
                      </button>
                    ))}
                  </div>
                </section>
              ) : (
                <Mission
                  {...view}
                  key={JSON.stringify([mission, d, v.proofs.map((p) => p?.key)])}
                  next={() => (mission === 4 ? go('Journal') : select(mission + 1))}
                />
              )}
              <section className="ar-card ar-pad">
                <div className="ac-row">
                  <h2>At 21:00</h2>
                  <b>{faults.length ? 'Practice' : result.pass + '/5 checks'}</b>
                </div>
                <Stats r={preview} />
                <p>
                  Maya · {fmt(preview.peak)} references at peak backlog.{' '}
                  {preview.p95 > 300
                    ? 'Feed reads are slow. Check the cache and read capacity.'
                    : preview.end.unsafe
                      ? 'Old references outlived permission. Try immediate access checks.'
                      : 'Compare the weakest delays in Battle before cutting workers.'}
                </p>
                <p>
                  {preview.why.find(Boolean) ||
                    'All checks passed. Compare a cheaper configuration in Battle.'}
                </p>
                <button className="btn" onClick={() => go('Plans')}>
                  Compare plans
                </button>
              </section>
            </div>
          </div>
        </>
      )}

      {tab === 'Feed' && <Feed {...social} />}
      {tab === 'Graph' && <Graph {...social} />}
      {tab === 'Creator' && <Creator {...view} />}
      {tab === 'Ranking' && <Ranking {...social} />}
      {tab === 'Distribution' && <Distribution {...view} />}
      {tab === 'Counters' && <Counters {...view} />}
      {tab === 'Privacy' && <Privacy {...social} />}
      {tab === 'Architecture' && <Architecture {...view} />}
      {tab === 'SQL lab' && <SQL {...view} />}
      {tab === 'Journal' && <Journal {...view} />}
      {tab === 'Battle' && <Battle {...view} />}
      {tab === 'Plans' && (
        <Plans
          b={b}
          apply={(d) => {
            update({ d })
            fail([])
            mode(false)
            go('Network')
          }}
        />
      )}
      <small>
        Fictional social graph · Practice feed changes stay separate from the population replay ·{' '}
        <a className="ar-link" href="#architect/social">
          New replay
        </a>
      </small>
    </>
  )
}
