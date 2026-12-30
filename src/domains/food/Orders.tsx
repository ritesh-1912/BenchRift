import { useState } from 'react'
import { Bike, Store, User } from 'lucide-react'
import { ticket, transition, menu, type Ticket, type Command } from './ticket'
import { names, nodes, point, shops, zones, route, candidates } from './roads'
import { City } from './City'
import { Select, type View } from './Design'
import { fmt, money } from './model'
import { services } from './Experiments'
export function Orders(a: View & { order: Ticket; set: (t: Ticket) => void }) {
  const { order: o, set, v, manual, road, frame, t, faults, go, inspect } = a,
    d = v.d
  const [text, type] = useState('I am at the gate.')
  const run = (cmd: Command, val = '') => set(transition(o, cmd, d, road, faults, manual, val))
  const button = (cmd: Command, enable = true) => (
    <button className="btn" disabled={!enable} onClick={() => run(cmd)}>
      {cmd}
    </button>
  )
  const closed = ['Cancelled', 'Delivered'].includes(o.phase),
    moving = ['Assigned', 'On the way'].includes(o.phase)
  const candidatesNow = candidates(
    zones[o.shop],
    road,
    d.route,
    d.match,
    Math.max(0, o.ready - o.minutes),
    d.weight,
  )
  const next = manual < 0 ? candidatesNow[0] : candidatesNow.find((c) => c.id === manual)
  const ping = d.adaptive ? Math.max(1, Math.round(d.interval * 0.75)) : d.interval
  const gps = (Math.floor((o.last * 60) / ping) * ping) / 60
  const path = o.path
  const position = (n: number) =>
    path.length ? point(path, n - o.start, o.planned ?? road) : undefined
  const delivery = route(zones[o.shop], o.home, d.route, road)
  const eta =
    o.phase === 'Delivered'
      ? o.minutes
      : o.phase === 'On the way'
        ? o.arrive
        : Math.max(
            o.ready,
            o.phase === 'Assigned' ? o.arrive : o.minutes + (next?.trip.time ?? Infinity),
          ) + delivery.time
  return (
    <>
      <div className="ar-card ar-pad">
        <div className="ac-row">
          <h2>
            Order #DS-{o.id} · {o.phase}
          </h2>
          <b>
            +{fmt(o.minutes)} min · {closed ? 'Closed' : 'ETA +' + fmt(eta) + ' min'}
          </b>
        </div>
        <p>
          One practice order, one shared clock. Set the kitchen time, accept the order and then take
          the offer. Advance to pickup and delivery. Manual faults apply here. This receipt stays
          separate from population totals.
        </p>
        <div className="ac-actions">
          {[1, 5, 10].map((n) => (
            <button
              key={n}
              className="btn"
              disabled={closed || o.phase === 'Cart'}
              onClick={() => run('Advance', String(n))}
            >
              +{n} min
            </button>
          ))}
          <button
            className="btn"
            disabled={!moving || closed}
            onClick={() =>
              run(
                'Advance',
                String(
                  Math.max(
                    0.01,
                    (o.phase === 'Assigned' ? Math.max(o.ready, o.arrive) : o.arrive) - o.minutes,
                  ),
                ),
              )
            }
          >
            Advance to stop
          </button>
          <button className="ar-link" onClick={() => set(ticket(a.shop, a.home, o.id + 1))}>
            New sample order
          </button>
        </div>
      </div>
      <div className="pl-three">
        <section className="ar-card ar-pad">
          <div className="ac-label">
            <User />
            Customer
          </div>
          {o.phase === 'Cart' ? (
            <>
              <Select
                label="Restaurant"
                items={shops}
                value={shops[o.shop]}
                change={(s) => set({ ...o, shop: shops.indexOf(s) })}
              />
              <Select
                label="Deliver to"
                items={nodes}
                value={o.home}
                change={(s) => set({ ...o, home: +s })}
              />
            </>
          ) : (
            <b>
              {shops[o.shop]} → #{o.home}
            </b>
          )}
          <h2>{menu[o.shop]}</h2>
          <p>
            ₹500 meal · {money(d.fee)} fee · {money(d.promo)} discount
          </p>
          {o.phase === 'Cart' && button('Place order')}
          {o.phase === 'Uncertain' && button('Retry payment')}
          {o.receipt && (
            <b>
              NovaCart · {o.receipt.charges} charged · {o.receipt.refunds} refunded
            </b>
          )}
          {!closed && o.receipt && button('Cancel order')}
          {o.phase === 'Cancelled' && !o.receipt?.refunds && button('Refund')}
          {o.phase === 'Delivered' && (
            <Select
              label="Rate your delivery"
              value={o.rating}
              items={[0, 1, 2, 3, 4, 5]}
              change={(n) => set({ ...o, rating: +n })}
            />
          )}
        </section>
        <section className="ar-card ar-pad">
          <div className="ac-label">
            <Store />
            Kitchen
          </div>
          <h2>{shops[o.shop]}</h2>
          <small>Zone wait · {frame.parts[o.shop].wait} min</small>
          {['Cart', 'Placed'].includes(o.phase) ? (
            <Select
              label="Prep minutes"
              items={[5, 10, 12, 15, 20, 25]}
              value={o.ready}
              change={(s) => set({ ...o, ready: +s })}
            />
          ) : (
            <p>Ready at +{fmt(o.ready)} min</p>
          )}
          {button('Accept order', o.phase === 'Placed')}
          {button('Reject order', o.phase === 'Placed')}
          {button('Ready now', ['Preparing', 'Assigned'].includes(o.phase) && o.minutes < o.ready)}
        </section>
        <section className="ar-card ar-pad">
          <div className="ac-label">
            <Bike />
            Rider
          </div>
          <h2>{names[o.rider] ?? next?.name ?? 'No route'}</h2>
          <p>
            {o.online ? 'Online' : 'Offline'} ·{' '}
            {o.phase === 'Delivered'
              ? money(d.pay) + ' earned'
              : o.rider < 0
                ? 'Offer pending'
                : 'Assigned to DS-' + o.id}
          </p>
          {button('Accept delivery', o.phase === 'Preparing' && o.online && !!next)}
          {button(
            'Collect food',
            o.phase === 'Assigned' && o.online && o.minutes >= Math.max(o.ready, o.arrive),
          )}
          {button('Deliver', o.phase === 'On the way' && o.online && o.minutes >= o.arrive)}
          {button(o.online ? 'Disconnect' : 'Reconnect')}
          {button('Reroute', moving)}
          {button('Competing claim', moving)}
          {button('Replay old GPS', moving)}
        </section>
      </div>
      <div className="pl-layout">
        <section className="ar-card ar-pad">
          <h2>Live tracking</h2>
          <City
            road={road}
            t={t}
            frame={frame}
            shop={o.shop}
            home={o.home}
            path={path}
            position={position(o.minutes)}
            reported={position(gps)}
          />
          <small>
            Amber scooter · actual position. Blue ring · last reported position,{' '}
            {fmt((o.minutes - gps) * 60)} s old. Use Reroute after a street edit to replace the
            agreed path.
          </small>
          <h2>Orbit · rider chat</h2>
          <div className="ac-actions">
            <input
              className="pl-wide"
              aria-label="Message rider"
              maxLength={140}
              value={text}
              onChange={(e) => type(e.target.value)}
            />
            <button
              className="btn"
              disabled={!text.trim()}
              onClick={() => {
                run('Send', text)
                type('')
              }}
            >
              Send message
            </button>
          </div>
          {o.messages.slice(-4).map((s, j) => (
            <p key={j}>{s}</p>
          ))}
        </section>
        <section className="ar-card ar-pad">
          <h2>Order X-Ray</h2>
          {o.trail.length === 0 && (
            <p>Place an order to start the trace. Select an event to inspect its service.</p>
          )}
          {o.trail.map((s, i) => (
            <button
              key={i}
              className="ac-box"
              onClick={() => {
                inspect(s.node)
                go('Architecture')
              }}
            >
              <b>
                +{fmt(s.t)} min · {services[s.node]}
              </b>
              <small>{s.text}</small>
            </button>
          ))}
        </section>
      </div>
    </>
  )
}
