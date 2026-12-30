import { useState, useMemo } from 'react'
import { City } from './City'
import { Select, Readings, Settings, type View } from './Design'
import {
  shops,
  zones,
  regions,
  x,
  y,
  starts,
  names,
  route,
  modes,
  streets,
  bridge,
  clear,
  key,
  batches,
  candidates,
  nodes,
  indexes,
  sample,
  cell,
  search,
  type Road,
} from './roads'
import { fmt, incidents, price, money } from './model'
export function RouteLab({
  road: setRoad,
  ...a
}: View & { custom: Road; edit: (r: Road) => void }) {
  const { custom, edit, v, update, frame, t } = a
  const [from, start] = useState(27),
    [to, end] = useState(28),
    [step, count] = useState(999),
    [tool, pick] = useState('Destination')
  const d = v.d,
    r = setRoad
  const results = useMemo(
    () =>
      modes.map((m) => {
        const t = performance.now(),
          trip = route(from, to, m, r)
        return { ...trip, ms: performance.now() - t }
      }),
    [from, to, r],
  )
  const current = results[modes.indexOf(d.route)]
  function street(a: number, b: number) {
    const id = key(a, b),
      k = tool === 'One-way' ? 'oneWay' : 'closed'
    if (tool === 'Destination' || tool === 'Origin') return
    edit({
      ...custom,
      [k]: custom[k].includes(id) ? custom[k].filter((x) => x !== id) : [...custom[k], id],
    })
  }
  return (
    <div className="pl-layout">
      <section className="ar-card ar-pad">
        <div className="ac-row">
          <h2>Route inspector</h2>
          <b>
            {from} → {to}
          </b>
        </div>
        <div className="ac-actions">
          {['Origin', 'Destination', 'Close road', 'One-way'].map((s) => (
            <button className="btn" aria-pressed={s === tool} key={s} onClick={() => pick(s)}>
              {s}
            </button>
          ))}
        </div>
        <City
          frame={frame}
          t={t}
          road={r}
          home={to}
          path={step >= current.visited.length ? current.path : []}
          seen={current.visited.slice(0, step)}
          select={(n) =>
            tool === 'Origin' ? start(n) : tool === 'Destination' ? end(n) : undefined
          }
          roadClick={street}
        />
        <div className="ac-actions">
          <button className="btn" onClick={() => count(0)}>
            Restart search
          </button>
          <button className="btn" onClick={() => count(Math.min(step + 1, current.visited.length))}>
            Next intersection
          </button>
          <button className="btn" onClick={() => count(999)}>
            Show path
          </button>
        </div>
        <p>
          {Math.min(step, current.visited.length)} / {current.visited.length} visited ·{' '}
          {step >= current.visited.length
            ? current.path.join(' → ') || 'No route. Restore a connection.'
            : 'Searching…'}
        </p>
        <p>
          Click an intersection to set an endpoint or select a tool and tap a street. One-way
          streets run east or south. A scheduled closure stays in force until 20:30.
        </p>
      </section>
      <section className="ar-card ar-pad">
        <h2>Same roads, different goals</h2>
        <div className="pl-fields">
          <Select label="From" value={from} items={nodes} change={(s) => start(+s)} />
          <Select label="To" value={to} items={nodes} change={(s) => end(+s)} />
          <Select
            label="Travel time (%)"
            items={[75, 100, 125, 150, 200]}
            value={custom.traffic}
            change={(s) => edit({ ...custom, traffic: +s })}
          />
        </div>
        {results.map((p, i) => (
          <button
            key={i}
            className="ac-box"
            aria-pressed={d.route === modes[i]}
            onClick={() => {
              update({ d: { ...d, route: modes[i] } })
              count(999)
            }}
          >
            <b>
              {modes[i]} · {fmt(p.time)} min
            </b>
            <small>
              {fmt(p.km)} km · {p.visited.length} visited · {p.ms.toFixed(3)} ms locally
            </small>
            <small>
              {
                [
                  'Fewest blocks, ignoring their speed.',
                  'Lowest travel time, expanding the cheapest known trip.',
                  'Lowest time with a straight-line estimate to guide the search.',
                ][i]
              }
            </small>
          </button>
        ))}
        <Select
          label="Street"
          items={['Choose street', ...streets.map(([a, b]) => a + ' → ' + b)]}
          value="Choose street"
          change={(s) => {
            if (s !== 'Choose street') {
              const [a, b] = s.split(' → ').map(Number)
              street(a, b)
            }
          }}
        />
        <small>
          Choose Close road or One-way before selecting a street. Click again to undo.{' '}
          {custom.closed.length} closures · {custom.oneWay.length} one-way
        </small>
        <button className="btn" onClick={() => edit(clear)}>
          Reset street edits
        </button>
      </section>
    </div>
  )
}
export function Dispatch(a: View) {
  const { road, shop, home, v, update, manual, assign, frame, t } = a,
    d = v.d
  const [prep, set] = useState(12),
    [radius, range] = useState(8),
    [priority, first] = useState(false)
  const hub = zones[shop]
  const list = candidates(hub, road, d.route, d.match, prep, d.weight).filter(
    (c) => c.direct <= radius,
  )
  const nearest = search(hub, d.index)
  const stops = [home, (home + 1) % 117, (home + 2) % 117].slice(0, d.batch)
  const variants = batches(hub, stops, road, d.route, prep, v.b.target, d.extra, d.detour, d.fresh)
  const best = variants.find((x) => x.ok && (!priority || x.order[0] === 0))
  const selected = list.find((c) => c.id === manual) ?? list[0]
  return (
    <>
      <section className="ar-card ar-pad">
        <h2>Match a rider · {shops[shop]}</h2>
        <Settings {...a} kind="dispatch" />
        <div className="ac-actions">
          <Select
            label="Kitchen prep (min)"
            value={prep}
            items={[5, 10, 12, 15, 20, 25]}
            change={(x) => set(+x)}
          />
          <Select
            label="Radius (km)"
            value={radius}
            items={[1, 2, 3, 5, 8]}
            change={(x) => range(+x)}
          />
          <button className="btn" onClick={() => assign(-1)}>
            Auto assign
          </button>
        </div>
        <p>
          Lower scores win. Smart combines travel and lateness with waiting, distance and prior
          jobs. The weight sets how much speed matters. Manual selection also sets the offer in
          Orders.
        </p>
        <div className="pl-layout">
          <City
            frame={frame}
            t={t}
            shop={shop}
            home={home}
            road={road}
            path={selected?.trip.path}
            inspect={assign}
          />
          <div className="ds-list">
            {!list.length && <b>No candidate in range. Expand the radius.</b>}
            {list.map((c) => (
              <button
                key={c.id}
                className="ac-box"
                aria-pressed={selected === c}
                onClick={() => assign(c.id)}
              >
                <b>
                  {c.name} · {fmt(c.trip.time)} min · score {fmt(c.score)}
                </b>
                <small>
                  {fmt(c.direct)} km direct · {fmt(c.trip.km)} km by road · {fmt(c.wait)} min prep
                  gap · {c.load} prior jobs
                </small>
              </button>
            ))}
          </div>
        </div>
      </section>
      <div className="pl-two">
        <section className="ar-card ar-pad">
          <h2>Search 2,400 GPS fixes</h2>
          <p>
            1,800 are available. Search the closest cell first. Stop when no other cell can contain
            a closer match. The hex grid is a local teaching model.
          </p>
          <svg
            viewBox="0 0 480 260"
            className="ds-cloud"
            role="img"
            aria-label="Available GPS samples, searched cells highlighted"
          >
            {sample
              .filter((s) => s.available)
              .map((s) => (
                <circle
                  key={s.id}
                  cx={12 + s.u * 38}
                  cy={10 + s.v * 30}
                  r={s.id === nearest.rider ? 6 : 1.6}
                  fill={
                    s.id === nearest.rider
                      ? 'white'
                      : nearest.seen.includes(cell(d.index, s.u, s.v))
                        ? '#ffc05d'
                        : '#405c77'
                  }
                />
              ))}
            <circle
              cx={12 + x(hub) * 38}
              cy={10 + y(hub) * 30}
              r="8"
              fill="none"
              stroke="#ff8297"
              strokeWidth="2"
            />
          </svg>
          <b>
            Rider #{nearest.rider} · {fmt(nearest.km)} km · {nearest.seen.length} cells visited
          </b>
          <Readings
            items={Object.fromEntries(
              indexes.map((m) => [m + ' candidates', search(hub, m).count]),
            )}
          />
        </section>
        <section className="ar-card ar-pad">
          <h2>Bundle planner</h2>
          <p>
            One pickup, up to three stops. Check each possible order against the promise, extra
            minutes, detour and freshness. Select a drop on the city map to change the first
            destination.
          </p>
          <label>
            <input type="checkbox" checked={priority} onChange={() => first(!priority)} />
            Deliver to the first customer first
          </label>
          <b>
            {best
              ? 'Save ' + fmt(best.saved) + ' km · ' + fmt(best.total) + ' min on road'
              : 'Keep these orders separate.'}
          </b>
          {variants.map((z) => (
            <div className="ac-box" key={z.order.join()}>
              <b>
                {z === best
                  ? 'Selected'
                  : z.ok && (!priority || z.order[0] === 0)
                    ? 'Feasible'
                    : 'Skip'}{' '}
                · {z.order.map((i) => stops[i]).join(' → ')}
              </b>
              <small>
                {fmt(z.km)} km · arrival after {z.legs.map((l) => fmt(l.eta)).join(', ')} min
              </small>
            </div>
          ))}
        </section>
      </div>
    </>
  )
}
export const services = [
  'Gateway',
  'Restaurant',
  'Orders',
  'Payment',
  'Dispatch',
  'Location',
  'Routing',
  'Spatial index',
  'Event broker',
  'Cache',
  'Notifications',
  'Database',
  'WebSocket',
  'ETA',
  'Monitoring',
]
export function Architecture(
  a: View & { node: number; inject: (x: (typeof incidents)[number]) => void },
) {
  const { v, frame: f, inspect, node, inject, faults } = a,
    d = v.d,
    n = f.infra
  const live = [
    fmt(f.incoming) + ' / min',
    fmt(v.b.shops) + ' kitchens',
    fmt(f.active) + ' open',
    fmt(f.double) + ' repeats',
    fmt(n.matching) + ' / min',
    fmt(n.gps) + ' GPS/s',
    d.route,
    d.index,
    fmt(n.broker) + ' / min',
    n.stale ? 'Old position' : 'Current',
    n.f.socket ? 'Waiting' : 'Online',
    n.f.db && !d.reserve ? 'Down' : d.reserve ? 'Replicated' : 'Single',
    n.f.socket ? 'Offline' : 'Online',
    fmt(f.average) + ' min',
    fmt(f.overload) + ' busy min',
  ]
  const help = [
    'Admits orders within available worker capacity.',
    'Kitchens queue meals above their hourly rate.',
    'Every accepted request must be open, cancelled or delivered.',
    'Use a stable ID when a reply goes missing.',
    'Choose riders using distance, time or workload.',
    'GPS updates compete with order events for broker capacity.',
    'Closed roads force detours. Dynamic routing reduces the extra minutes.',
    'Nearby cells let workers evaluate fewer candidates.',
    'Each order needs four events after GPS traffic.',
    'A heartbeat marks old positions before reassignment.',
    'Checkout and order changes trigger updates.',
    'Standby storage protects writes during an outage.',
    'A live channel carries location changes to the phone.',
    'Compare estimated travel and waiting with the promised time.',
    'Watch admission limits and follow rejected requests.',
  ]
  return (
    <>
      <section className="ar-card ar-pad">
        <div className="ac-row">
          <h2>Delivery architecture</h2>
          <b>{fmt(n.limit)} orders/min capacity</b>
        </div>
        <div className="ds-pipe">
          {services.map((name, j) => (
            <button
              key={name}
              className="ac-box"
              aria-pressed={j === node}
              onClick={() => inspect(j)}
            >
              <small>#{j + 1}</small>
              <b>{name}</b>
              <small>{live[j]}</small>
            </button>
          ))}
        </div>
        <div className="ar-notice">
          <b>
            {services[node]} · {live[node]}
          </b>
          <p>{help[node]}</p>
        </div>
        <h2>Inject practice faults</h2>
        <div className="ac-actions">
          {incidents.map((k) => (
            <button
              key={k}
              className="btn"
              aria-pressed={faults.includes(k)}
              onClick={() => inject(k)}
            >
              {k}
            </button>
          ))}
        </div>
        <p>
          These switches add to scheduled events. Clear a switch to return to that event schedule. A
          database failure stops admission unless a standby is available.
        </p>
        <Settings {...a} kind="architecture" />
      </section>
    </>
  )
}
export function Business(a: View) {
  const { v, frame: f, result: r } = a
  const d = v.d,
    p = price(d, f.t, 1)
  return (
    <>
      <section className="ar-card ar-pad">
        <h2>Who pays for the trip?</h2>
        <Settings {...a} kind="business" />
        <p>
          Illustrative rupees for a ₹500 meal. At this minute a solo trip earns the platform{' '}
          {money(p.income)} and costs {money(p.spend)} including ₹10 processing and ₹5 operations.
          Shared trips divide rider costs. Each cancellation costs ₹20. One infrastructure credit
          costs ₹1 in this exercise.
        </p>
      </section>
      <div className="pl-two">
        <section className="ar-card ar-pad">
          <h2>Shift economics</h2>
          <Readings
            items={{
              'Delivered order value': money(r.end.delivered * 500),
              'Platform income': money(r.end.delivered * p.income),
              'Rider payouts': money(r.end.payout),
              Infrastructure: money(r.end.credits),
              'Cancellation costs': money(r.end.cancel * 20),
              'Processing, operations and offers': money(r.end.delivered * (15 + d.promo)),
              Contribution: money(r.end.profit),
            }}
          />
          <small>
            Contribution excludes fixed company expenses. Pending refunds are shown separately and
            prevent a clean result.
          </small>
        </section>
        <section className="ar-card ar-pad">
          <h2>Workload & fairness</h2>
          <Readings
            items={{
              'Solo base pay': money(d.pay),
              'Customer fee': money(d.fee),
              'Peak rider utilization': fmt(r.end.peak * 100) + '%',
              'Distance per delivery': fmt(r.end.km / Math.max(1, r.end.delivered)) + ' km',
              ...Object.fromEntries(
                r.byZone.map((z, j) => [
                  regions[j] + ' served',
                  fmt((100 * z.served) / Math.max(1, z.offered)) + '%',
                ]),
              ),
            }}
          />
          <p>
            Target at least ₹60 base pay, at most ₹60 delivery fee and no shift above 100% rider
            capacity. Zone percentages use admitted orders.
          </p>
        </section>
      </div>
    </>
  )
}
