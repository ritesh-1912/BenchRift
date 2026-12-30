import { useEffect, useState, useMemo } from 'react'
import { ArrowLeft, CarFront, CloudRain, Play, Pause, RotateCcw } from 'lucide-react'
import { create, recent, save, missions, type Project } from './projects'
import { simulate, events, clock, fmt, type Brief, type Design, type Fault } from './model'
import { MapView, layers } from './MapView'
import { districts, money, incidents } from './model'
import { BriefForm, Controls, Mission, Plans, Stats, Select, Readings, groups } from './Design'
import { Architecture, Business, Fleet, Matching, Pooling, Pricing, roads } from './Labs'
import { fresh } from './trip'
import { Rides } from './Rides'
import { zones, route, point } from '../food/roads'
import { rank, cars } from './dispatch'
import { Journal, Battle, SQL } from './Evidence'
import '../../interviews/interview.css'
import '../../interviews/maya/maya.css'
import '../stream/pulse.css'
import './drift.css'
export default function Lab({ id, prompt }: { id?: string; prompt?: string }) {
  const [start, set] = useState(() => (id ? recent().find((x) => x.id === id) : undefined))
  function begin(b: Brief, d?: Design) {
    const v = create(b, d)
    if (save(v)) location.hash = '#architect/ride/' + v.id
    else set(v)
    window.scrollTo(0, 0)
  }
  return (
    <main className="wrap ar ac pg pl dr">
      <a className="ar-link" href="#architect">
        <ArrowLeft /> Architecture Playground
      </a>
      {start ? (
        <Studio initial={start} />
      ) : id && id !== 'brief' ? (
        <p>
          Save unavailable in this browser. <a href="#architect/ride">Start a rush</a>
        </p>
      ) : (
        <BriefForm prompt={prompt} begin={begin} />
      )}
    </main>
  )
}
const tabs = [
  'City',
  'Matching',
  'Pricing',
  'Fleet',
  'Rides',
  'Pooling',
  'Architecture',
  'Business',
  'Battle',
  'SQL lab',
  'Journal',
  'Plans',
]
const times = [12, 67, 145, 45, 164]
function Studio({ initial }: { initial: Project }) {
  const [v, set] = useState(initial),
    [stored, status] = useState(true),
    [tab, selectTab] = useState('City')
  const [t, time] = useState(times[initial.mission]),
    [playing, play] = useState(false),
    [rate, speed] = useState(1)
  const [layer, overlay] = useState(0),
    [zone, choose] = useState(0),
    [ride, setRide] = useState(() => fresh()),
    [faults, fail] = useState<Fault[]>([])
  const { b, d, mission } = v
  const result = useMemo(() => simulate(b, d), [b, d])
  const preview = useMemo(
    () => (faults.length ? simulate(b, d, 'Surge hour', faults) : result),
    [result, b, d, faults],
  )
  const frame = preview.frames[Math.floor(t)],
    f = frame.f,
    local = frame.parts[zone]
  const [car, inspect] = useState(-1)
  const road = useMemo(() => roads(frame), [frame])
  const driver = useMemo(() => {
    const list = rank(zone, d, road, d.preference)
    return list.find((c) => c.id === 482 + car) ?? list[0]
  }, [zone, d, road, car])
  const trip = useMemo(() => route(zones[zone], zones[(zone + 3) % 6], 'A*', road), [zone, road])
  const path = [...driver.leg.path, ...trip.path.slice(1)]
  const [free, mode] = useState(false)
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
    const timer = window.setInterval(
      () => time((x) => Math.min(240, Math.round((x + rate * 0.1) * 10) / 10)),
      100,
    )
    return () => clearInterval(timer)
  }, [playing, rate])
  useEffect(() => {
    if (t >= 240) play(false)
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
  const view = { v, update, frame, result, preview, t, go, zone, faults, inject }
  const showClock = !['SQL lab', 'Journal', 'Plans', 'Rides'].includes(tab)
  const current = events.filter(([start]) => start <= t).length - 1
  return (
    <>
      <div className="ac-row">
        <div>
          <div className="ac-label">
            <CarFront /> Drift / Bengaluru
          </div>
          <h1>The Surge Hour</h1>
        </div>
        <div>
          <b>
            {v.records.filter(Boolean).length}/5 recorded · {fmt(result.end.credits)} /{' '}
            {fmt(b.budget)} credits
          </b>
          <small>
            {stored ? 'Saved on this device' : 'Storage unavailable. Export before leaving.'} ·{' '}
            {fmt(b.rides)} requests · {fmt(b.drivers)} drivers
          </small>
        </div>
      </div>
      <div className="ar-tabs" role="group" aria-label="Drift views">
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
                  if (t >= 240) time(0)
                  play(!playing)
                }}
              >
                {playing ? <Pause /> : <Play />}
              </button>
              <button className="icon" aria-label="Rewind shift" onClick={() => seek(0)}>
                <RotateCcw />
              </button>
              <b>
                {clock(t)} · {tab === 'Battle' ? 'Battle' : events[current][1]}
              </b>
              <Select
                label="Speed"
                items={['1×', '2×', '5×', '10×']}
                value={rate + '×'}
                change={(s) => speed(parseInt(s))}
              />
            </div>
            {tab !== 'Battle' && (
              <small>
                {fmt(frame.n)} requests/min · {fmt(frame.gps)} GPS/s · {fmt(frame.active)} active ·{' '}
                {fmt(frame.completed)} complete
              </small>
            )}
          </div>
          <input
            type="range"
            min={0}
            max={240}
            step={1}
            value={Math.floor(t)}
            aria-label="City clock"
            aria-valuetext={clock(t)}
            onChange={(e) => seek(+e.target.value)}
            style={{ '--at': t / 2.4 + '%' } as React.CSSProperties}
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
      {tab === 'City' && (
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
                  <b>
                    {f.rain ? <CloudRain /> : <CarFront />} {districts[zone]} ·{' '}
                    {f.rain ? 'Rain' : 'Dry'}
                  </b>
                  <Select
                    label="Map layer"
                    items={layers}
                    value={layers[layer]}
                    change={(s) => overlay(layers.indexOf(s))}
                  />
                </div>
                <MapView
                  frame={frame}
                  t={t}
                  zone={zone}
                  layer={layer}
                  choose={(i) => {
                    inspect(-1)
                    choose(i)
                  }}
                  inspect={inspect}
                  focus={car}
                  path={path}
                  spot={point(path, t % Math.max(1, driver.leg.time + trip.time), road)}
                />
                <div className="ac-row">
                  <Select
                    label="District"
                    items={districts}
                    value={districts[zone]}
                    change={(s) => {
                      inspect(-1)
                      choose(districts.indexOf(s))
                    }}
                  />
                  <Select
                    label="Sample car"
                    items={['Auto', ...cars.map((c) => c.name)]}
                    value={cars[car]?.name ?? 'Auto'}
                    change={(s) => inspect(cars.findIndex((c) => c.name === s))}
                  />
                  <button
                    className="btn"
                    onClick={() => {
                      if (ride.phase === 'Quote') setRide(fresh(zone, ride.id))
                      go('Rides')
                    }}
                  >
                    {ride.phase === 'Quote' ? 'Ride from here' : 'Inspect ride'}
                  </button>
                </div>
                <small>
                  Gold dots represent pickup demand. Tap a district or a car. Cars illustrate
                  movement. The mint route follows a repeating sample trip.
                </small>
                <Readings
                  items={{
                    'Waiting estimate': local.wait + ' min',
                    'Free drivers': local.available,
                    'Local fare': money(local.surge * d.base),
                    'Sample driver': driver.name,
                    Surge: fmt(local.surge) + '×',
                    'Lost this minute': local.cancel,
                  }}
                />
                <div className="ac-actions">
                  <button className="btn" onClick={() => go('Matching')}>
                    Inspect drivers
                  </button>
                  <button className="btn" onClick={() => go('Fleet')}>
                    Reposition fleet
                  </button>
                </div>
              </section>
              <section className="ar-card ar-pad">
                <h2>Design your fleet</h2>
                {(Object.keys(groups) as (keyof typeof groups)[]).map((g, i) => (
                  <details key={g + mission} open={i === [0, 1, 4, 2, 4][mission]}>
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
                    Layer failures over the scheduled shift. Mission checks always use the original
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
                  <h2>At 22:00</h2>
                  <b>{faults.length ? 'Practice' : result.pass + '/5 checks'}</b>
                </div>
                <Stats r={preview} />
                <p>
                  Maya · {fmt(preview.end.priced)} people declined the fare.{' '}
                  {preview.byZone.slice().sort((a, b) => a.rate - b.rate)[0].name} has the lowest
                  completion rate. Compare its supply with the stadium before changing prices.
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
      {tab === 'Rides' && <Rides {...view} ride={ride} set={setRide} />}
      {tab === 'Matching' && <Matching {...view} />}
      {tab === 'Fleet' && <Fleet {...view} />}
      {tab === 'Pricing' && <Pricing {...view} />}
      {tab === 'Pooling' && <Pooling {...view} />}
      {tab === 'Architecture' && <Architecture {...view} />}
      {tab === 'Business' && <Business {...view} result={preview} />}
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
            go('City')
          }}
        />
      )}
      <small>
        Six simulated neighborhoods · Street examples and the sample ride are separate from grouped
        population results ·{' '}
        <a className="ar-link" href="#architect/ride">
          New shift
        </a>
      </small>
    </>
  )
}
