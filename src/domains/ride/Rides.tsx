import { useState } from 'react'
import { CarFront, User, Activity } from 'lucide-react'
import { point, zones, route } from '../food/roads'
import { fresh, quotes, types, step, pin, type Command, type Ride } from './trip'
import { fmt, money, districts } from './model'
import { roads, services } from './Labs'
import { MapView } from './MapView'
import { Select, type View } from './Design'
export function Rides({
  v,
  frame,
  ride: o,
  set,
  go,
}: View & { ride: Ride; set: (r: Ride) => void }) {
  const [text, type] = useState('I am waiting at gate 2.'),
    [code, enter] = useState(''),
    [selected, show] = useState(-1)
  const d = v.d,
    p = o.phase,
    r = roads(frame),
    driver = o.queue[o.car],
    quote = p === 'Quote',
    closed = ['Cancelled', 'Complete'].includes(p)
  const run = (cmd: Command, value = '') => {
    show(-1)
    set(step(o, cmd, d, frame, r, value))
  }
  const button = (cmd: Command, enabled = true, value = '', label = cmd as string) => (
    <button disabled={!enabled} className="btn" onClick={() => run(cmd, value)}>
      {label}
    </button>
  )
  const connected = o.online && !frame.f.gateway
  const location = (time: number) =>
    o.path.length ? point(o.path, time - o.start, o.road) : undefined
  const entry = o.log[selected] ?? o.log.at(-1)
  return (
    <>
      <div className="ac-row">
        <b>
          DR-{o.id} · {p} · {fmt(o.time)} min
        </b>
        <small>One simulated ride · independent clock · prices lock at booking</small>
        {closed && (
          <button
            className="btn primary"
            onClick={() => {
              enter('')
              show(-1)
              set(fresh(o.from, o.id + 1))
            }}
          >
            New ride
          </button>
        )}
      </div>
      <div className="pl-three">
        <section className="ar-card ar-pad">
          <div className="ac-label">
            <User />
            Passenger
          </div>
          <MapView
            frame={frame}
            zone={o.from}
            t={o.time}
            path={o.path.length ? o.path : route(zones[o.from], zones[o.to], 'A*', r).path}
            spot={location(o.last)}
          />
          {quote ? (
            <>
              <div className="pl-fields">
                <Select
                  label="Pickup"
                  items={districts}
                  value={districts[o.from]}
                  change={(s) => {
                    const from = districts.indexOf(s)
                    set({ ...o, from, to: o.to === from ? o.from : o.to })
                  }}
                />
                <Select
                  label="Destination"
                  items={districts.filter((_, i) => i !== o.from)}
                  value={districts[o.to]}
                  change={(s) => set({ ...o, to: districts.indexOf(s) })}
                />
              </div>
              {quotes(o, d, frame).map((fare, i) => (
                <button
                  key={i}
                  className="ac-row ac-box"
                  disabled={i === 3 && !d.pooling}
                  onClick={() => set({ ...o, kind: i })}
                  aria-pressed={o.kind === i}
                >
                  <b>{types[i]}</b>
                  {i === 3 && !d.pooling ? 'Enable in Pooling' : money(fare)}
                </button>
              ))}
              <small>
                {money(d.base)} base × {fmt(frame.parts[o.from].surge)} surge × vehicle factor. Pool
                prices use your discount.
              </small>
              {button('Book ride', o.kind !== 3 || d.pooling)}
            </>
          ) : (
            <>
              <h2>
                {districts[o.from]} → {districts[o.to]}
              </h2>
              <b>
                {types[o.kind]} · {money(o.fare)}
              </b>
              {p === 'Pickup' && <b className="ar-notice">Trip PIN · {pin(o.id)}</b>}
              {['Offer', 'Pickup', 'Declined'].includes(p) && button('Cancel ride')}
              {p === 'Declined' && button('Find another')}
              {p === 'Due' && button('Pay fare')}
              {p === 'Uncertain' && button('Retry payment')}
              {o.charges && (
                <b>
                  {o.charges.charges} charge(s) · {money(o.charges.charges * o.fare)}
                </b>
              )}
              {p === 'Paid' && (
                <div className="ac-actions">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} className="btn" onClick={() => run('Rate', String(n))}>
                      {n}★
                    </button>
                  ))}
                </div>
              )}
              {!!o.rating && <b>{o.rating} stars</b>}
            </>
          )}
          <label>
            Orbit message
            <input
              className="pl-wide"
              maxLength={150}
              value={text}
              onChange={(e) => type(e.target.value)}
            />
          </label>
          {button('Send', !!text.trim() && !closed, text)}
          <small>Temporary chat. Blue shows the last position received.</small>
        </section>
        <section className="ar-card ar-pad">
          <div className="ac-label">
            <CarFront />
            Driver
          </div>
          <div className="ac-row">
            <h2>{driver?.name ?? 'Waiting'}</h2>
            {button('Toggle network', true, '', o.online ? 'Go offline' : 'Go online')}
          </div>
          <MapView
            frame={frame}
            zone={o.from}
            t={o.time}
            path={o.path.length ? o.path : driver?.leg.path}
            spot={location(o.time)}
            ghost={o.last < o.time ? location(o.last) : undefined}
          />
          {!connected && <b className="dr-warn">Offline · reconnect to confirm or start a trip.</b>}
          <b>Wallet · {money(['Paid', 'Complete'].includes(p) ? o.payout : 0)}</b>
          {p === 'Offer' && driver && (
            <>
              <b>Offer · {o.seconds} s remaining</b>
              <small>
                Pickup in {fmt(driver.leg.time)} min · expected payout {money(o.payout)}
              </small>
              <div className="ac-actions">
                {button('Accept offer', connected && o.seconds > 0)}
                {button('Reject offer', connected)}
                {button('Wait 5 s')}
                {button('Competing claim')}
              </div>
            </>
          )}
          {['Pickup', 'Riding'].includes(p) && (
            <>
              <b>{fmt(o.arrive - o.time)} min remaining</b>
              {o.time < o.arrive ? (
                <div className="ac-actions">
                  {button('Advance', true, '', '+1 min')}
                  {button('Advance', true, 'stop', 'Arrive')}
                  {button('Reroute', d.reroute)}
                </div>
              ) : p === 'Pickup' ? (
                <>
                  <label>
                    Passenger PIN
                    <input
                      value={code}
                      inputMode="numeric"
                      maxLength={4}
                      onChange={(e) => enter(e.target.value)}
                    />
                  </label>
                  {button('Start trip', connected, code)}
                </>
              ) : (
                button('End trip', connected)
              )}
            </>
          )}
          {quote && (
            <p>Book a ride to see the driver offer. Advance the clock manually to try an expiry.</p>
          )}
          {o.messages.map((m, i) => (
            <p className="ar-notice" key={i}>
              {m}
            </p>
          ))}
        </section>
        <section className="ar-card ar-pad">
          <div className="ac-label">
            <Activity />
            Ride X-Ray
          </div>
          {entry ? (
            <>
              <h2>{services[entry.i][0]}</h2>
              <b role="status">{entry.text}</b>
              <small>{services[entry.i][1]}</small>
            </>
          ) : (
            <p>
              Follow the request from booking through settlement. Select any event to inspect its
              service.
            </p>
          )}
          <div className="dr-list">
            {o.log
              .map((e, i) => (
                <button
                  className="ac-box"
                  key={i}
                  aria-pressed={entry === e}
                  onClick={() => show(i)}
                >
                  <small>
                    +{fmt(e.time)} min · {services[e.i][0]}
                  </small>
                  {e.text}
                </button>
              ))
              .reverse()}
          </div>
          <button className="btn" onClick={() => go('Architecture')}>
            Inject failures
          </button>
        </section>
      </div>
    </>
  )
}
