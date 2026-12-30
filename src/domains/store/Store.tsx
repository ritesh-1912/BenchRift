import { useState } from 'react'
import {
  Users,
  Globe,
  Server,
  Layers,
  ShoppingCart,
  ShoppingBag,
  Boxes,
  CreditCard,
  ReceiptText,
  Mail,
  Truck,
  Database,
  ScanLine,
  ArrowRight,
} from 'lucide-react'
import { fmt, clock, money, price, type Frame, type Design } from './model'
import { action, buy, nodes, type Props, type Receipt } from './projects'
import { Phones } from './Design'
const icons = [
  Users,
  Globe,
  Server,
  Layers,
  ShoppingCart,
  ShoppingBag,
  Boxes,
  CreditCard,
  ReceiptText,
  Mail,
  Truck,
  Database,
]
const coords = [
  [14, 18],
  [198, 18],
  [382, 18],
  [566, 18],
  [566, 147],
  [382, 147],
  [198, 147],
  [14, 147],
  [14, 276],
  [198, 276],
  [382, 276],
  [566, 276],
]
export function MapView({
  r,
  d,
  node,
  pick,
}: {
  r: Frame
  d: Design
  node: number
  pick: (v: number) => void
}) {
  const info: [string, string, boolean][] = [
    [
      fmt(r.users) + ' active',
      'These are concurrent users. One visitor can send several requests.',
      false,
    ],
    [
      d.cdn ? '60% at edge' : 'Bypassed',
      'A nearby copy keeps product traffic away from the gateway. Stock claims still use the writer.',
      false,
    ],
    [
      fmt(r.origin) + '/s',
      'The API fleet accepts ' +
        fmt(r.cap) +
        ' requests/s. Each copy accepts 10,000. Scale adds 50% after demand spikes.',
      r.origin > r.cap,
    ],
    [
      fmt(r.misses) + ' reads/s',
      (r.cached
        ? 'Fast copies answer 95% of product lookups. '
        : 'Reads reach storage directly. ') +
        'Catalog capacity is ' +
        fmt(r.dbCap) +
        '/s.',
      r.misses > r.dbCap,
    ],
    [
      fmt(r.checkouts) + '/s',
      'Checkout attempts include shoppers without an invitation. They do not all see a payment form.',
      false,
    ],
    [
      fmt(r.laneDemand) + '/s',
      'Each lane accepts 2,000 attempts/s. The waiting room lets invited shoppers through first.',
      r.laneDemand > r.laneCap,
    ],
    [
      fmt(r.remaining) + ' left',
      'One invitation per unit. A hold expires on failure. Atomic updates prevent two owners.',
      r.race && !d.atomic,
    ],
    [
      r.slow ? (d.breaker ? 'Alternate' : 'Slow bank') : 'Connected',
      'A lost response can hide a successful charge. A payment key identifies the retry.',
      r.slow && (!d.key || !d.breaker),
    ],
    [
      fmt(r.orders) + ' paid',
      'This counts legitimate confirmed orders. Conflicting claims and uncertain payments are tracked separately.',
      !!r.extra || !!r.unknown,
    ],
    [
      d.queue ? fmt(r.backlog) + ' waiting' : 'Synchronous',
      'An outbox stores events during broker outages. Workers deliver at most 25 jobs each second.',
      !!r.lost || !!r.backlog,
    ],
    [
      fmt(r.done) + ' sent',
      'One job represents the email, invoice and shipping request. Queued jobs can finish after checkout.',
      r.paused,
    ],
    [
      r.offline ? 'Offline' : r.down ? 'Standby' : 'Primary',
      'The primary stores the order. This exercise assumes an immediate, synchronized standby.',
      r.offline,
    ],
  ]
  return (
    <section className="ar-card nc-map">
      <div className="ac-row lk-strip">
        <b>Request path</b>
        <small>Inspect a service · {fmt(r.reads)} reads/s</small>
      </div>
      <div
        className="lk-scroll"
        tabIndex={0}
        role="region"
        aria-label="Interactive commerce architecture"
      >
        <svg viewBox="0 0 740 370">
          {[
            'M172 58h26',
            'M356 58h26',
            'M540 58h26',
            'M645 98v49',
            'M566 187h-26',
            'M382 187h-26',
            'M198 187h-26',
            'M93 227v49',
            'M172 316h26',
            'M356 316h26',
            'M172 296H181V251H645V276',
            'M705 98H731V316H724',
          ].map((path, i) => (
            <g key={i}>
              <path d={path} fill="none" stroke="var(--rail)" strokeWidth={2} />
              {(r.reads || (i === 9 && r.backlog)) &&
              !(r.offline && i >= 6) &&
              !(r.paused && i === 9) ? (
                <path
                  className="ar-moving"
                  d={path}
                  fill="none"
                  stroke={i < 4 ? 'var(--purple)' : i < 8 ? 'var(--scan)' : 'var(--cache)'}
                  strokeWidth={3}
                  strokeDasharray="2 12"
                  strokeLinecap="round"
                />
              ) : null}
            </g>
          ))}
          <text x={14} y={129} fill="var(--sub)" fontSize={12}>
            01 BROWSE →
          </text>
          <text x={566} y={129} fill="var(--sub)" fontSize={12}>
            ← 02 CHECKOUT
          </text>
          {nodes.map((name, i) => {
            const Icon = icons[i],
              tone = info[i][2]
                ? 'var(--bad)'
                : node === i
                  ? 'var(--purple)'
                  : i > 7
                    ? 'var(--cache)'
                    : i >= 4
                      ? 'var(--scan)'
                      : 'var(--purple)'
            return (
              <g
                key={name}
                className="ar-node"
                role="button"
                tabIndex={0}
                aria-pressed={node === i}
                onClick={() => pick(i)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    pick(i)
                  }
                }}
                transform={'translate(' + coords[i].join(' ') + ')'}
              >
                <rect
                  width={158}
                  height={80}
                  rx={13}
                  strokeWidth={2}
                  fill="var(--panel)"
                  stroke={info[i][2] || node === i ? tone : 'var(--edge)'}
                />
                <Icon x={13} y={14} size={18} color={tone} />
                <text x={39} y={28} fontSize={14} fill="var(--text)" fontWeight={600}>
                  {name}
                </text>
                <text x={13} y={59} fontSize={14} fill={tone}>
                  {info[i][0]}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
      <div className="ac-dna" aria-live="polite">
        <b>{nodes[node]}</b>
        <p>{info[node][1]}</p>
      </div>
    </section>
  )
}
export function Storefront({
  p,
  update,
  r,
  inspect,
}: { r: Frame; inspect: (step: number) => void } & Props) {
  const [finish, set] = useState('Graphite'),
    [selected, select] = useState(0)
  const order = p.receipts.find((o) => o.id === selected) ?? p.receipts[0]
  function submit() {
    const o = buy(p.seq + 1, p.cart, r, p.design)
    update({ seq: o.id, receipts: [o, ...p.receipts].slice(0, 30), cart: '' })
    select(o.id)
  }
  function apply(op: Parameters<typeof action>[1]) {
    update({ receipts: p.receipts.map((v) => (v.id === order.id ? action(v, op) : v)) })
  }
  return (
    <div className="nc-layout">
      <div className="ac-stack">
        <section className="ar-card ar-pad">
          <div className="ac-row">
            <h2>
              <ShoppingBag />
              NovaCart
            </h2>
            <b>
              <ShoppingCart />
              Cart · {p.cart ? 1 : 0}
            </b>
          </div>
          <div className="nc-product">
            <div className="nc-studio">
              <Phones blue={finish === 'Cobalt'} />
            </div>
            <div className="ac-stack">
              <div className="ac-label">Black Friday · 50% off</div>
              <h2>Nova X Pro</h2>
              <small>256 GB · Dual SIM · {finish}</small>
              <div className="ac-actions">
                {['Graphite', 'Cobalt'].map((f) => (
                  <button
                    className="ac-tag"
                    aria-pressed={f === finish}
                    key={f}
                    onClick={() => set(f)}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <h2>
                {money(price)}{' '}
                <small>
                  <s>₹59,999</s>
                </small>
              </h2>
              <b>{r.t >= 150 ? 'Sale closed' : fmt(r.remaining) + ' units left'}</b>
              <meter
                aria-label="Inventory remaining"
                value={r.remaining}
                min={0}
                max={p.brief.units}
              />
              <button
                className="btn primary"
                disabled={!r.remaining || r.t >= 150}
                onClick={() => update({ cart: finish })}
              >
                <ShoppingCart />
                Add to cart
              </button>
            </div>
          </div>
          <small>
            {r.page || '—'} ms page P95 · {r.cached ? 'Cached product' : 'Origin lookup'} ·{' '}
            {fmt(r.rejected)} reads dropped/s
          </small>
          {p.cart && (
            <div className="ac-box">
              <div className="ac-row">
                <b>Nova X Pro · {p.cart} × 1</b>
                <button className="ar-link" onClick={() => update({ cart: '' })}>
                  Remove item
                </button>
              </div>
              <button className="btn primary" onClick={submit}>
                Simulate payment · {money(price)}
                <ArrowRight />
              </button>
            </div>
          )}
          <p>
            Try one invited shopper at this second. The two finishes share one stock pool. No real
            payment is made. Sample receipts are separate from crowd totals.
          </p>
        </section>
        {order && (
          <section className="ar-card ar-pad">
            <div className="ac-row">
              <h2>Order history</h2>
              <select
                aria-label="Sample order"
                value={order.id}
                onChange={(e) => select(+e.target.value)}
              >
                {p.receipts.map((v) => (
                  <option key={v.id} value={v.id}>
                    #{v.id} · {v.state}
                  </option>
                ))}
              </select>
            </div>
            <b role="status">
              {order.state} · {order.finish} · {money((order.charges - order.refunds) * price)} net
            </b>
            <p>
              {order.charges} charges · {order.refunds} refunds ·{' '}
              {order.held
                ? 'Stock reserved'
                : order.state === 'Confirmed'
                  ? 'Unit sold'
                  : 'No active hold'}
            </p>
            {order.state === 'Uncertain' && (
              <p className="ar-notice">
                The bank took payment but the reply never arrived. A retry{' '}
                {order.protected ? 'will reuse this receipt.' : 'can create another charge.'}
              </p>
            )}
            <div className="ac-actions">
              {(['Retry payment', 'Reconcile', 'Cancel order', 'Request refund'] as const).map(
                (op) =>
                  ((order.state === 'Uncertain' && op !== 'Request refund') ||
                    (order.state === 'Confirmed' &&
                      (op === 'Request refund' || op === 'Cancel order'))) && (
                    <button className="btn" key={op} onClick={() => apply(op)}>
                      {op}
                    </button>
                  ),
              )}
            </div>
            <small>The last 30 receipts preserve their original protection settings.</small>
          </section>
        )}
      </div>
      <section className="ar-card ar-pad">
        <h2>
          <ScanLine />
          Customer X-Ray
        </h2>
        {order ? (
          <Trace order={order} inspect={inspect} />
        ) : (
          <>
            <p>
              Pick a finish, add the phone to your cart and pay to see each stop in the request
              path.
            </p>
            <p>
              Try Double Payment at 01:03 with enough API capacity. Compare retrying the payment
              with looking up the receipt.
            </p>
          </>
        )}
      </section>
    </div>
  )
}
function Trace({ order, inspect }: { order: Receipt; inspect: (step: number) => void }) {
  let time = 0
  return (
    <>
      <b>
        #{order.id} · {clock(order.time)}
      </b>
      <small>Sample step times · select a service to inspect it on the current design.</small>
      {order.steps.map((s, i) => {
        time += s.ms
        return (
          <button key={i} className="nc-step" onClick={() => inspect(s.node)}>
            <b>
              {nodes[s.node]} · +{fmt(time)} ms
            </b>
            <span>{s.label}</span>
          </button>
        )
      })}
    </>
  )
}
