import { useMemo, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { clear, bridge, type Road } from '../food/roads'
import { assign, matrix, pool, rank } from './dispatch'
import { MapView } from './MapView'
import { Controls, Readings, Select, type View } from './Design'
import { districts, simulate, incidents, fmt, money, clock, price, type Result } from './model'

export function roads(frame: Result['end']): Road {
  return { ...clear, rain: frame.f.rain, closed: frame.f.closed ? [bridge] : [] }
}
export function Matching(v: View) {
  const { frame, zone, t, go } = v,
    d = v.v.d
  const [times, set] = useState(matrix),
    [choice, pick] = useState(-1),
    [batch, toggle] = useState(true)
  const greedy = assign(times, false),
    pair = assign(times, true)
  const list = rank(zone, d, roads(frame), d.preference)
  const selected = list.find((c) => c.id === 482 + choice) ?? list[0]
  const ids = batch ? pair.ids : greedy.ids
  return (
    <div className="pl-layout">
      <section className="ar-card ar-pad">
        <div className="ac-label">Matching arena / 01</div>
        <h2>One car for each passenger</h2>
        <p>
          Change the pickup times in minutes. First come gives the first passenger their fastest
          car. Batch searches every legal pairing for the lowest total.
        </p>
        <div className="pl-fields">
          {times.map((row, i) =>
            row.map((x, j) => (
              <Select
                key={i + '-' + j}
                label={'Passenger ' + (i + 1) + ' · ' + 'AB'[j]}
                value={x}
                items={Array.from({ length: 20 }, (_, k) => k + 1)}
                change={(s) =>
                  set(times.map((a, r) => a.map((y, c) => (i === r && j === c ? +s : y))))
                }
              />
            )),
          )}
        </div>
        <div className="pl-two">
          {[greedy, pair].map((a, i) => (
            <button
              key={i}
              className="ac-box"
              aria-pressed={Boolean(i) === batch}
              onClick={() => toggle(!!i)}
            >
              {i ? 'Batch' : 'First come'}
              <strong>{a.sum} min</strong>
            </button>
          ))}
        </div>
        <svg
          viewBox="0 0 430 155"
          className="dr-lines"
          role="img"
          aria-label={ids.map((j, i) => 'Passenger ' + (i + 1) + ' gets car ' + 'AB'[j]).join(', ')}
        >
          {ids.map((j, i) => (
            <g key={i}>
              <path
                key={j}
                className="dr-edge"
                d={
                  'M105 ' +
                  (37 + 80 * i) +
                  ' C202 ' +
                  (37 + 80 * i) +
                  ' 228 ' +
                  (37 + 80 * j) +
                  ' 325 ' +
                  (37 + 80 * j)
                }
                fill="none"
                stroke={i ? '#60f4ba' : '#45ceff'}
                strokeWidth="4"
              />
              <text x="12" y={42 + i * 80} fill="white">
                P{i + 1} · {times[i][j]} min
              </text>
              <text x="343" y={42 + i * 80} fill="white">
                Car {'AB'[i]}
              </text>
            </g>
          ))}
        </svg>
        <p>
          {fmt((100 * (greedy.sum - pair.sum)) / greedy.sum)}% less travel time before batching
          delay. If both passengers wait the entire {d.window} s window, the combined wait is{' '}
          {fmt(pair.sum + d.window / 30)} min. The SQL exercise uses the original matrix.
        </p>
        <button className="btn" onClick={() => set(matrix)}>
          Reset times
        </button>
        <Controls {...v} group="Matching" />
        <p>
          Smart balances travel time, probability of refusal and past jobs. The distance penalty
          lowers willingness on longer pickups. The window affects Batch and Smart in the city
          replay.
        </p>
        <button className="btn" onClick={() => go('City')}>
          Back to mission
        </button>
      </section>
      <section className="ar-card ar-pad">
        <h2>{districts[zone]} · one request</h2>
        <MapView
          frame={frame}
          zone={zone}
          t={t}
          path={selected.leg.path}
          inspect={pick}
          focus={choice}
        />
        <b>
          {selected.name} · {fmt(selected.leg.time)} min · {fmt(selected.leg.km)} km
        </b>
        <small>
          Inspect any parked car. For a single request Batch also picks the fastest car. Acceptance
          is a modeled probability.
        </small>
        <div className="dr-list">
          {list.map((c, i) => (
            <button
              key={c.id}
              className="ac-row ac-box"
              aria-pressed={c.id === selected.id}
              onClick={() => pick(c.id - 482)}
            >
              <b>
                {i + 1} · {c.name}
              </b>
              <small>
                {fmt(c.km)} km direct · {fmt(c.leg.time)} min · {fmt(c.accept)}% · {c.jobs} jobs
              </small>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
export function Pricing(v: View) {
  const { zone, frame, t, preview, go } = v,
    { b, d } = v.v
  const [pressure, slide] = useState(2.435)
  const base = useMemo(() => simulate(b, { ...d, policy: 'Demand-based' }), [b, d])
  const path = (r: Result) =>
    r.frames
      .map(
        (f) => (f.t ? 'L' : 'M') + (20 + f.t * 2.3) + ' ' + (166 - 45 * (f.parts[zone].surge - 1)),
      )
      .join(' ')
  const now = frame.parts[zone]
  const quote = price(d, pressure, 1, 0)
  return (
    <div className="pl-layout">
      <section className="ar-card ar-pad">
        <div className="ac-label">Fare history / {districts[zone]}</div>
        <div className="ac-row">
          <h2>
            {money(now.surge * d.base)} · {fmt(now.surge)}×
          </h2>
          <b>{clock(t)}</b>
        </div>
        <svg
          viewBox="0 0 600 200"
          className="dr-lines"
          role="img"
          aria-label="Surge over time. Amber is instant demand on the reference shift. Mint is this replay."
        >
          {[1, 2, 3, 4].map((i) => (
            <g key={i}>
              <path
                stroke="#345467"
                strokeDasharray="3 6"
                d={'M20 ' + (166 - 45 * (i - 1)) + 'h550'}
              />
              <text x="26" y={160 - 45 * (i - 1)} fill="#cfdeeb" fontSize="13">
                {i}×
              </text>
            </g>
          ))}
          <path d={path(base)} fill="none" stroke="#ffbb66" strokeWidth="2" />
          <path d={path(preview)} fill="none" stroke="#68ffca" strokeWidth="3" />
          <path d={'M' + (20 + t * 2.3) + ' 12v162'} stroke="white" />
          {[0, 60, 120, 180, 240].map((h) => (
            <text key={h} fontSize="13" textAnchor="middle" x={25 + 2.28 * h} y="190" fill="white">
              {clock(h)}
            </text>
          ))}
        </svg>
        <small>
          Mint shows your replay. Amber shows instant demand without practice faults. Move the city
          clock to compare any minute.
        </small>
        <Controls {...v} group="Pricing" />
        <p>
          Fixed stays at 1×. Demand-based responds instantly up to 4×. Capped respects the ceiling.
          Smoothed closes 32% of the gap each cooldown. Incentive-first offsets up to ₹100 of bonus
          per unit of surge.
        </p>
        <button className="btn" onClick={() => go('City')}>
          Back to mission
        </button>
      </section>
      <section className="ar-card ar-pad">
        <h2>The ₹900 Ride</h2>
        <p>
          Test one pricing decision starting at 1×. Pressure compares six minutes of requests with
          idle cars.
        </p>
        <label>
          Pressure · {pressure.toFixed(3)}
          <input
            type="range"
            min=".1"
            max="4"
            step=".005"
            value={pressure}
            onChange={(e) => slide(+e.target.value)}
          />
        </label>
        <Readings
          items={{
            'Instant fare': money(price({ ...d, policy: 'Demand-based' }, pressure, 1, 0) * d.base),
            'Your fare': money(quote * d.base),
            'Priced out per 100': Math.min(95, Math.round((quote - 1) * d.sensitivity)),
            'Driver payout': money(quote * d.base * (1 - d.commission / 100) + d.bonus),
          }}
        />
        <h2>City outcome</h2>
        <Readings
          items={{
            'Priced out': preview.end.priced,
            'Total lost': preview.end.cancel,
            'Peak multiplier': fmt(preview.end.maxPrice) + '×',
            Contribution: money(preview.end.profit),
          }}
        />
        <p>
          Increasing the bonus can attract drivers. The platform pays the bonus on each dispatched
          car, even if the price stays fixed.
        </p>
      </section>
    </div>
  )
}
function Airport() {
  const [queue, set] = useState([482, 483, 484, 485])
  const [log, record] = useState('First arrival gets the next airport offer.')
  const [next, advance] = useState(486)
  return (
    <section className="ac-box">
      <div className="ac-label">Airport / sample queue</div>
      <b>{queue.map((x) => '#' + x).join(' → ') || 'No cars at the terminal'}</b>
      <small>{log}</small>
      <div className="ac-actions">
        <button
          className="btn"
          disabled={!queue.length}
          onClick={() => {
            record('Driver #' + queue[0] + ' left with a passenger.')
            set(queue.slice(1))
          }}
        >
          Dispatch first
        </button>
        <button
          className="btn"
          disabled={queue.length < 2}
          onClick={() => {
            record('Driver #' + queue[0] + ' declined and moved to the back.')
            set([...queue.slice(1), queue[0]])
          }}
        >
          Decline offer
        </button>
        <button
          className="btn"
          disabled={queue.length >= 8}
          onClick={() => {
            record('New arrival joined at the back.')
            set([...queue, next])
            advance(next + 1)
          }}
        >
          Join queue
        </button>
      </div>
    </section>
  )
}
export function Fleet(v: View) {
  const { frame, zone, t, go } = v
  return (
    <div className="pl-layout">
      <section className="ar-card ar-pad">
        <h2>Where will cars be needed?</h2>
        <MapView frame={frame} zone={zone} layer={3} t={t} />
        <p>
          The forecast uses a typical evening with a scheduled stadium exit. Overtime shifts actual
          demand by 30 minutes. Scrub to 18:45 and inspect the next 15 minutes.
        </p>
        <Controls {...v} group="Fleet" />
        <p>
          Every five minutes a fraction of the surplus can move. The reserve protects part of each
          district’s initial supply. Cars take eight minutes to arrive.
        </p>
        <button className="btn" onClick={() => go('Architecture')}>
          Test overtime <ArrowRight />
        </button>
        <Airport />
      </section>
      <section className="ar-card ar-pad">
        <h2>{fmt(frame.transit)} cars moving</h2>
        <small>
          Requests per minute now → expected in 15 min · arrivals dispatched this minute
        </small>
        {frame.parts.map((p) => (
          <div key={p.name} className="ac-box">
            <div className="ac-row">
              <b>{p.name}</b>
              <span>
                {p.count} → {p.expected}
              </span>
            </div>
            <div className="dr-bars">
              {[p.count, p.expected].map((n, i) => (
                <div
                  key={i}
                  style={{
                    width:
                      (n * 100) /
                        Math.max(1, ...frame.parts.flatMap((x) => [x.count, x.expected])) +
                      '%',
                  }}
                />
              ))}
            </div>
            <small>
              {fmt(p.available)} idle · {fmt(p.sent)} inbound offers
            </small>
          </div>
        ))}
        <button className="btn" onClick={() => go('City')}>
          Back to mission
        </button>
      </section>
    </div>
  )
}
export function Pooling(v: View) {
  const { frame, zone, t } = v,
    d = v.v.d
  const list = useMemo(() => pool(d, roads(frame)), [d, frame.f.rain, frame.f.closed])
  const [at, choose] = useState(0),
    best = list[at] ?? list[0]
  const order = (a: number[]) =>
    a.map((i) => (i > 0 ? 'Pick ' : 'Drop ') + String.fromCharCode(64 + Math.abs(i))).join(' → ')
  const fare = d.base * d.seats * (1 - d.discount / 100),
    payout = fare * (1 - d.commission / 100) + d.bonus
  return (
    <div className="pl-layout">
      <section className="ar-card ar-pad">
        <h2>Share the journey</h2>
        <MapView frame={frame} t={t} zone={zone} path={best.path} />
        <b>{order(best.order)}</b>
        <Controls {...v} group="Pooling" />
        <p>
          Each passenger must board before their own drop. Extra minutes include waiting at pickup.
          Detour measures distance inside the car. Try tightening either limit.
        </p>
        <Readings
          items={{
            Route: fmt(best.km) + ' km',
            'Distance saved': fmt(best.saved) + '%',
            'Extra minutes A / B / C': best.delay.map((x) => fmt(x)).join(' / '),
            'Estimated fuel saved at 12 km/L':
              fmt((best.km * best.saved) / (100 - best.saved) / 12) + ' L',
            'Discounted fares': money(fare),
            'Driver receives': money(payout),
            'Platform after ₹15 per person': money(fare - payout - 15 * d.seats),
          }}
        />
        <small>
          Prices assume 1×. The city uses the dry route test as a proxy for which trips can share a
          car. This example follows current weather.
        </small>
      </section>
      <section className="ar-card ar-pad">
        <h2>
          {list.filter((r) => r.reason === 'Eligible').length} of {list.length} routes work
        </h2>
        <div className="dr-list">
          {list.map((r, i) => (
            <button className="ac-box" aria-pressed={r === best} onClick={() => choose(i)} key={i}>
              {order(r.order)}
              <small>
                {fmt(r.time)} min · {r.reason}
              </small>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
export const services = [
  ['API Gateway', 'Accepts requests. Each worker admits 240 requests per minute.'],
  ['WebSocket Gateway', 'Pushes status updates. A broken connection delays offers.'],
  ['Location Service', 'Drains GPS samples. Rain and delayed GPS can coincide.'],
  ['Spatial Index', 'Groups available cars by district to narrow the search.'],
  ['Matching Engine', 'Chooses cars. Each worker checks 205 requests per minute.'],
  ['Pricing Service', 'Quotes each district from demand and available supply.'],
  ['Forecasting Service', 'Estimates demand 15 minutes ahead using a typical shift.'],
  ['Reservation Service', 'Claims one driver and expires unaccepted offers.'],
  ['Trip Service', 'Keeps each pickup active until the car returns.'],
  ['Routing Service', 'Finds detours around the road closure.'],
  ['Pooling Engine', 'Combines eligible journeys in a shared car.'],
  ['Notification Service', 'Reassigns declined or expired offers.'],
  ['Payment Service', 'Reuses the trip ID to recover a lost reply.'],
  ['Driver Wallet', 'Adds a payout and the platform-funded bonus.'],
  ['Event Queue', 'Buffers events. A delay reduces capacity per partition from 255 to 80.'],
  ['Analytics Service', 'Reconciles completed trips against original requests.'],
]
export function Architecture(v: View) {
  const [selected, select] = useState(4)
  const { faults, inject, frame: f, go } = v,
    d = v.v.d
  const info = [
    f.n + ' / min',
    f.f.gateway ? 'Offline' : 'Connected',
    f.stale ? 'Stale' : 'Fresh',
    fmt(f.available) + ' idle',
    d.match,
    d.policy,
    d.predict ? '15 min' : 'Reactive',
    f.duplicates + ' clashes',
    fmt(f.active) + ' active',
    f.f.closed ? 'Closure' : 'Open',
    fmt(f.pooled) + ' shared',
    d.timeout + ' s offer',
    f.charges + ' extra',
    money(f.earnings),
    f.f.delay ? 'Slow' : 'Ready',
    fmt(f.completed) + ' served',
  ]
  return (
    <div className="pl-layout">
      <section className="ar-card ar-pad">
        <h2>Inside Drift</h2>
        <div className="dr-grid">
          {services.map(([s], i) => (
            <button
              className="ac-box"
              key={s}
              onClick={() => select(i)}
              aria-pressed={i === selected}
            >
              <small>{String(i + 1).padStart(2, '0')}</small>
              {s}
              <b>{info[i]}</b>
            </button>
          ))}
        </div>
        <p>
          <b>{services[selected][0]} · </b>
          {services[selected][1]}
        </p>
        <Controls {...v} group="Infrastructure" />
        <button className="btn" onClick={() => go('City')}>
          Back to mission
        </button>
      </section>
      <section className="ar-card ar-pad">
        <h2>Combine failures</h2>
        <p>
          Overrides apply across the practice replay. Switch them off to return to the scheduled
          incidents.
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
        <Readings
          items={{
            'GPS per second': f.gps,
            'Location capacity': f.gpsCap,
            'Bookings per minute': f.capacity,
            'Current demand': f.n,
            'Final completion': fmt(v.preview.end.success) + '%',
            'Lost requests': v.preview.end.cancel,
            'Stale minutes': v.preview.end.staleMinutes,
          }}
        />
        <b>
          Maya ·{' '}
          {f.capacity < f.n
            ? 'Add capacity at the smallest processing limit. If a writer is down, enable its backup.'
            : f.stale
              ? 'GPS is delayed. Compare location workers against the update rate.'
              : 'There is room at the gateway. Inspect driver supply in Fleet before adding more servers.'}
        </b>
      </section>
    </div>
  )
}
export function Business(v: View) {
  const { preview: r } = v,
    e = r.end,
    d = v.v.d,
    net = (d.base * d.commission) / 100 - 15 - d.bonus
  return (
    <div className="pl-layout">
      <section className="ar-card ar-pad">
        <h2>Who gets a ride?</h2>
        <small>Completion · mean pickup · estimated earnings per starting driver-hour</small>
        {r.byZone.map((z) => (
          <div className="ac-box" key={z.name}>
            <div className="ac-row">
              <b>{z.name}</b>
              <span>
                {fmt(z.rate)}% · {fmt(z.wait)} min · {money(z.hourly)}
              </span>
            </div>
            <div className="dr-bars">
              <div style={{ width: z.rate + '%' }} />
            </div>
            <small>
              {fmt(z.cancel)} lost · {fmt(z.priced)} priced out · {fmt(z.empty)} unpaid km
            </small>
          </div>
        ))}
        <p>
          District earnings are credited to the pickup area. Dividing by its starting drivers gives
          an estimate. Individual drivers can cross district boundaries.
        </p>
      </section>
      <section className="ar-card ar-pad">
        <h2>Shift ledger</h2>
        <Readings
          items={{
            Fares: money(e.fare),
            Payouts: money(e.earnings),
            Operations: money(e.assigned * 15),
            'Worker credits at ₹1': money(e.credits),
            Contribution: money(e.profit),
            'Idle hours': fmt((e.drivers * 240 - e.busy - e.relocated * 8) / 60),
            'Unpaid km': fmt(e.empty),
            'Shared rides': fmt(e.pooled),
          }}
        />
        <Controls {...v} group="Pricing" />
        <b>One solo ride at 1×</b>
        <Readings
          items={{
            Fare: money(d.base),
            'Driver before bonus': money(d.base * (1 - d.commission / 100)),
            Incentive: money(d.bonus),
            'Processing + operations': '₹6 + ₹9',
            'Contribution before credits': money(net),
          }}
        />
        <small>
          Fictional amounts. Raising commission also raises the chance a driver declines.
        </small>
      </section>
    </div>
  )
}
