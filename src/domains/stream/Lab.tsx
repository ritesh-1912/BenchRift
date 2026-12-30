import { useEffect, useState, useMemo } from 'react'
import { ArrowLeft, Play, Pause, RotateCcw, Radio } from 'lucide-react'
import { create, recent, save, missions, type Project } from './projects'
import {
  report,
  run,
  events,
  clock,
  fmt,
  practice,
  regions,
  official,
  type Brief,
  type Design,
} from './model'
import { Contract, Controls, Plans, Select, StatsList } from './Design'
import { Feed, Mission, Friends, Strategies } from './Broadcast'
import { Pipeline, MapRoom, Trace } from './Network'
import { Battle, Journal } from './Evidence'
import '../../interviews/interview.css'
import '../../interviews/maya/maya.css'
import './pulse.css'
export default function Lab({ id, prompt }: { id?: string; prompt?: string }) {
  const [start, set] = useState(() => (id ? recent().find((x) => x.id === id) : undefined))
  function begin(b: Brief, d?: Design) {
    const v = create(b, d)
    if (save(v)) location.hash = '#architect/stream/' + v.id
    else set(v)
    window.scrollTo(0, 0)
  }
  return (
    <main className="wrap ar ac pg pl">
      <a className="ar-link" href="#architect">
        <ArrowLeft /> Architecture Playground
      </a>
      {start ? (
        <Studio initial={start} />
      ) : id && id !== 'brief' ? (
        <p>
          Save unavailable in this browser. <a href="#architect/stream">Start a final</a>
        </p>
      ) : (
        <Contract prompt={prompt} begin={begin} />
      )}
    </main>
  )
}
const tabs = [
  'Control room',
  'Architecture',
  'CDN map',
  'Segment X-Ray',
  'Friends',
  'Strategies',
  'Battle',
  'Journal',
  'Generate',
]
const times = [8, 95, 142, 215, 208]
function Studio({ initial }: { initial: Project }) {
  const [v, set] = useState(initial),
    [stored, status] = useState(true)
  const [page, go] = useState(0),
    [i, watch] = useState(0),
    [t, time] = useState(times[initial.mission]),
    [playing, play] = useState(false),
    [rate, speed] = useState(1)
  const { b, d, p, mission } = v
  const result = useMemo(() => report(b, d), [b, d])
  const r = useMemo(() => run(b, d, p), [b, d, p])
  const current = events.filter((e) => t >= e[0]).at(-1)!
  function update(patch: Partial<Project>) {
    set((old) => ({
      ...old,
      ...patch,
      ...(patch.d && patch.d !== old.d ? { history: [old.d, ...old.history].slice(0, 50) } : {}),
    }))
  }
  useEffect(() => status(save(v)), [v])
  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => time((x) => Math.min(316, x + rate / 4)), 250)
    return () => clearInterval(timer)
  }, [playing, rate])
  useEffect(() => {
    if (t >= 316) play(false)
  }, [t])
  function seek(n: number) {
    play(false)
    time(Math.min(316, Math.max(0, n)))
  }
  function select(j: number) {
    go(0)
    update({ mission: j })
    watch(j === 1 || j === 2 ? 1 : 0)
    seek(times[j])
  }
  const view = { v, r, update, go, t, i, watch, seek }
  const custom = JSON.stringify(p) !== JSON.stringify(practice)
  return (
    <>
      <div className="ac-row">
        <div>
          <div className="ac-label">
            <Radio /> Pulse / {b.viewers === official.viewers ? 'Live sports' : 'Custom audience'}
          </div>
          <h1>The Final Whistle</h1>
        </div>
        <div>
          <b>
            {v.records.filter(Boolean).length}/5 recorded · {fmt(result.stats.credits)} /{' '}
            {fmt(b.budget)} credits
          </b>
          <small>
            {stored ? 'Saved on this device' : 'Storage unavailable. Export before leaving.'} ·{' '}
            {fmt(b.viewers)} peak · {b.delay} s limit
          </small>
        </div>
      </div>
      <div className="ar-tabs" role="group" aria-label="Pulse views">
        {tabs.map((name, j) => (
          <button key={name} aria-pressed={page === j} onClick={() => go(j)}>
            {name}
          </button>
        ))}
      </div>
      {page !== 7 && page !== 8 && (
        <section className="ar-card ar-pad pl-timeline">
          <div className="ac-row">
            <div className="ac-actions">
              <button
                className="btn primary"
                aria-label={playing ? 'Pause' : 'Play'}
                onClick={() => {
                  if (t >= 316) time(0)
                  play(!playing)
                }}
              >
                {playing ? <Pause /> : <Play />}
              </button>
              <button className="icon" aria-label="Rewind match" onClick={() => seek(0)}>
                <RotateCcw />
              </button>
              <b>
                {clock(Math.min(300, t))} · {current[1]}
              </b>
              <Select
                label="Speed"
                items={['1×', '2×', '5×', '10×']}
                value={rate + '×'}
                change={(x) => speed(parseInt(x))}
              />
            </div>
            <small>
              {page === 6
                ? 'Battle · shared stadium clock'
                : fmt(r.nets[Math.floor(t)].viewers) +
                  ' viewers · ' +
                  regions[i] +
                  (custom ? ' · Practice faults' : ' · Scheduled events')}
              {t > 300 ? ' · Draining buffers' : ''}
            </small>
          </div>
          <input
            type="range"
            min="0"
            max="316"
            step=".25"
            aria-label="Stadium clock"
            style={{ '--at': (100 * t) / 316 + '%' } as React.CSSProperties}
            aria-valuetext={clock(t)}
            value={t}
            onChange={(e) => seek(+e.target.value)}
          />
          <div className="pl-marks">
            {events.map(([n, name]) => (
              <button key={n} aria-pressed={current[0] === n} onClick={() => seek(n)}>
                {clock(n)}
                <span>{name}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      {page === 0 && (
        <>
          <div className="pl-missions">
            {missions.map(([name], j) => (
              <button key={j} aria-pressed={j === mission} onClick={() => select(j)}>
                <span>{v.records[j] ? '✓' : '0' + (j + 1)}</span>
                {name}
              </button>
            ))}
          </div>
          <div className="pl-layout">
            <div className="ar-stack">
              <Feed {...view} />
              <Controls v={v} update={update} />
            </div>
            <div className="ar-stack">
              <Mission
                key={JSON.stringify([mission, d, v.proof?.key])}
                v={v}
                update={update}
                result={result}
                go={go}
                next={() => (mission === 4 ? go(7) : select(mission + 1))}
              />
              <section className="ar-card ar-pad">
                <div className="ac-row">
                  <h2>Match report</h2>
                  <b>{custom ? 'Practice' : result.pass + '/5 checks'}</b>
                </div>
                <StatsList s={r.stats} />
                <p>
                  These are modeled results for the whole replay. P95 is the time 95% of weighted
                  samples stay within. Unavailable measurements never count as fast starts.
                </p>
                <button className="btn" onClick={() => go(7)}>
                  Inspect SQL & journal
                </button>
              </section>
            </div>
          </div>
        </>
      )}
      {page === 1 && (
        <>
          <Pipeline {...view} />
          <div className="pl-layout">
            <Controls v={v} update={update} />
            <Feed {...view} />
          </div>
        </>
      )}
      {page === 2 && <MapRoom {...view} />}
      {page === 3 && (
        <div className="pl-layout">
          <Trace key={i} {...view} />
          <Feed {...view} />
        </div>
      )}
      {page === 4 && <Friends {...view} />}
      {page === 5 && <Strategies {...view} />}
      {page === 6 && <Battle {...view} />}
      {page === 7 && <Journal v={v} update={update} result={result} go={go} />}
      {page === 8 && (
        <Plans
          b={b}
          apply={(d) => {
            update({ d, p: practice })
            go(0)
          }}
        />
      )}
      <small>
        Simulated football and six regional viewer groups · Credits are teaching units ·{' '}
        <a className="ar-link" href="#architect/stream">
          New broadcast
        </a>
      </small>
    </>
  )
}
