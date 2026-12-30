import { useEffect, useState, useMemo } from 'react'
import { ArrowLeft, Bike, CloudRain, Play, Pause, RotateCcw } from 'lucide-react'
import { create, recent, save, missions, type Project } from './projects'
import { simulate, events, clock, fmt, type Brief, type Design, type Fault } from './model'
import {
  shops,
  names,
  zones,
  regions,
  route,
  point,
  candidates,
  clear,
  bridge,
  nodes,
  type Road,
} from './roads'
import { City, layers } from './City'
import { BriefForm, Mission, Plans, Settings, Stats, Select } from './Design'
import { Architecture, Business, Dispatch, RouteLab } from './Experiments'
import { Orders } from './Orders'
import { ticket } from './ticket'
import { Journal, Battle, SQL } from './Evidence'
import '../../interviews/interview.css'
import '../../interviews/maya/maya.css'
import '../stream/pulse.css'
import './dash.css'
export default function Lab({ id, prompt }: { id?: string; prompt?: string }) {
  const [start, set] = useState(() => (id ? recent().find((x) => x.id === id) : undefined))
  function begin(b: Brief, d?: Design) {
    const v = create(b, d)
    if (save(v)) location.hash = '#architect/food/' + v.id
    else set(v)
    window.scrollTo(0, 0)
  }
  return (
    <main className="wrap ar ac pg pl ds">
      <a className="ar-link" href="#architect">
        <ArrowLeft /> Architecture Playground
      </a>
      {start ? (
        <Studio initial={start} />
      ) : id && id !== 'brief' ? (
        <p>
          Save unavailable in this browser. <a href="#architect/food">Start a rush</a>
        </p>
      ) : (
        <BriefForm prompt={prompt} begin={begin} />
      )}
    </main>
  )
}
const tabs = [
  'City',
  'Orders',
  'Dispatch',
  'Routes',
  'Architecture',
  'Business',
  'Battle',
  'SQL lab',
  'Journal',
  'Generate',
]
const times = [48, 25, 66, 110, 135]
function Studio({ initial }: { initial: Project }) {
  const [v, set] = useState(initial),
    [stored, status] = useState(true),
    [tab, selectTab] = useState('City')
  const [t, time] = useState(times[initial.mission]),
    [playing, play] = useState(false),
    [rate, speed] = useState(1)
  const [layer, overlay] = useState(0),
    [shop, choose] = useState(0),
    [home, drop] = useState(58),
    [manual, assign] = useState(-1),
    [node, inspect] = useState(4)
  const [order, setOrder] = useState(() => ticket()),
    [custom, edit] = useState<Road>(clear),
    [faults, fail] = useState<Fault[]>([])
  const { b, d, mission } = v
  const result = useMemo(() => simulate(b, d), [b, d])
  const preview = useMemo(
    () => (faults.length ? simulate(b, d, 'Dinner rush', faults) : result),
    [result, b, d, faults],
  )
  const frame = preview.frames[Math.floor(t)],
    f = frame.infra.f
  const road = useMemo(
    () => ({
      ...custom,
      rain: f.rain,
      closed: f.closed ? [...custom.closed, bridge] : custom.closed,
    }),
    [f.rain, f.closed, custom],
  )
  const options = useMemo(
    () => candidates(zones[shop], road, d.route, d.match, 12, d.weight),
    [shop, d, road],
  )
  const leg = useMemo(() => route(zones[shop], home, d.route, road), [shop, home, d, road])
  const rider = manual < 0 ? options[0] : options.find((c) => c.id === manual)
  const elapsed = t % 40,
    pickup = Math.max(12, rider?.trip.time ?? Infinity)
  const pos =
    rider && elapsed < pickup
      ? point(rider.trip.path, elapsed, road)
      : rider && leg.path.length
        ? point(leg.path, elapsed - pickup, road)
        : undefined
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
  const view = {
    v,
    update,
    frame,
    result,
    t,
    road,
    go,
    shop,
    home,
    manual,
    assign,
    inspect,
    faults,
  }
  const showClock = ['City', 'Routes', 'Architecture', 'Dispatch', 'Business', 'Battle'].includes(
    tab,
  )
  const plot = tab === 'Battle' ? result.frames[Math.floor(t)] : frame
  return (
    <>
      <div className="ac-row">
        <div>
          <div className="ac-label">
            <Bike /> Dash / Bengaluru
          </div>
          <h1>The Dinner Rush</h1>
        </div>
        <div>
          <b>
            {v.records.filter(Boolean).length}/5 recorded · {fmt(result.end.credits)} /{' '}
            {fmt(b.budget)} credits
          </b>
          <small>
            {stored ? 'Saved on this device' : 'Storage unavailable. Export before leaving.'} ·{' '}
            {fmt(b.orders)} orders · {b.target} min promise
          </small>
        </div>
      </div>
      <div className="ar-tabs" role="group" aria-label="Dash views">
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
              <button className="icon" aria-label="Rewind rush" onClick={() => seek(0)}>
                <RotateCcw />
              </button>
              <b>
                {clock(t)} ·{' '}
                {tab === 'Battle' ? 'Battle' : events[Math.min(12, Math.floor(t / 15))]}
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
                {fmt(plot.incoming)} orders/min · {fmt(plot.infra.gps)} GPS/s · {fmt(plot.active)}{' '}
                open · {fmt(plot.delivered)} delivered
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
            {events.map((name, j) => (
              <button
                key={j}
                aria-pressed={Math.min(12, Math.floor(t / 15)) === j}
                onClick={() => seek(j * 15)}
              >
                {clock(j * 15)}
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
              <section className="ar-card ar-pad">
                <div className="ac-row">
                  <b>
                    {f.rain ? <CloudRain /> : <Bike />}
                    {regions[shop]} · {f.rain ? 'Rain' : 'Dry'}
                  </b>
                  <Select
                    label="Map layer"
                    value={layers[layer]}
                    items={layers}
                    change={(s) => overlay(layers.indexOf(s))}
                  />
                </div>
                <City
                  frame={frame}
                  t={t}
                  road={road}
                  layer={layer}
                  home={home}
                  shop={shop}
                  choose={choose}
                  select={drop}
                  inspect={(id) => id >= 0 && assign(id)}
                  path={[...(rider?.trip.path ?? []), ...leg.path.slice(1)]}
                  position={pos}
                />
                <p>
                  {
                    [
                      'Teal scooters illustrate city activity. The amber trip repeats every 40 minutes. Tap a kitchen, a rider or a drop intersection. Zoom to pan.',
                      'Warmer areas receive more admitted orders per minute.',
                      'Warmer areas have a larger unassigned share.',
                      'Orange roads take longer. Red dashes mark closures.',
                      'Warmer zones have longer projected deliveries.',
                    ][layer]
                  }
                </p>
                <div className="pl-fields">
                  <Select
                    label="Pickup"
                    items={shops}
                    value={shops[shop]}
                    change={(s) => choose(shops.indexOf(s))}
                  />
                  <Select label="Drop" value={home} items={nodes} change={(s) => drop(+s)} />
                  <Select
                    label="Rider"
                    value={names[manual] ?? 'Auto'}
                    items={['Auto', ...names]}
                    change={(s) => assign(names.indexOf(s))}
                  />
                </div>
                <b>
                  {rider?.name ?? 'No rider'} · {fmt(pickup + leg.time)} min trip ·{' '}
                  {frame.parts[shop].wait} min zone wait
                </b>
                <button
                  className="btn"
                  onClick={() => {
                    if (order.phase === 'Cart') setOrder(ticket(shop, home, order.id))
                    go('Orders')
                  }}
                >
                  {order.phase === 'Cart' ? 'Order here' : 'Inspect active order'}
                </button>
              </section>
              <section className="ar-card ar-pad">
                <h2>Design your network</h2>
                <Settings {...view} />
              </section>
            </div>
            <div className="ar-stack">
              <Mission
                {...view}
                key={JSON.stringify([mission, d, v.proofs.map((p) => p?.key)])}
                next={() => (mission === 4 ? go('Journal') : select(mission + 1))}
              />
              <section className="ar-card ar-pad">
                <div className="ac-row">
                  <h2>After reconciliation</h2>
                  <b>{faults.length ? 'Practice' : result.pass + '/5 checks'}</b>
                </div>
                <Stats r={preview} />
                <p>
                  {preview.why.find(Boolean) ||
                    'The shift meets every target. Compare a cheaper design in Battle.'}
                </p>
                <button className="btn" onClick={() => go('Generate')}>
                  Compare plans
                </button>
              </section>
            </div>
          </div>
        </>
      )}
      {tab === 'Dispatch' && <Dispatch {...view} />}
      {tab === 'Routes' && <RouteLab {...view} custom={custom} edit={edit} />}
      {tab === 'Orders' && <Orders {...view} order={order} set={setOrder} />}
      {tab === 'Architecture' && <Architecture {...view} node={node} inject={inject} />}
      {tab === 'Business' && <Business {...view} result={preview} />}
      {tab === 'SQL lab' && <SQL {...view} />}
      {tab === 'Journal' && <Journal {...view} />}
      {tab === 'Battle' && <Battle {...view} />}
      {tab === 'Generate' && (
        <Plans
          b={b}
          apply={(d) => {
            update({ d })
            fail([])
            go('City')
          }}
        />
      )}
      <small>
        Six simulated neighborhoods · Street examples and the sample order are separate from grouped
        population results ·{' '}
        <a className="ar-link" href="#architect/food">
          New rush
        </a>
      </small>
    </>
  )
}
