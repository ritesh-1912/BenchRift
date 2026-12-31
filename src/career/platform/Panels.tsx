import { useState, useEffect, useRef } from 'react'
import {
  Database,
  Network,
  Ticket,
  CreditCard,
  Mail,
  Compass,
  Landmark,
  Heart,
  Utensils,
  Car,
  Video,
  MessageCircle,
  ShoppingBag,
  Boxes,
} from 'lucide-react'
import { partner as create, plans, scopes, type Policy, type Partner, type Design } from './state'
import {
  allowed,
  cap,
  fee,
  compatible,
  delivery,
  events,
  n,
  request,
  signature,
  stamp,
  times,
  type Run,
} from './engine'
import { localDatabase } from '../../benchmark/engine'
type Props = {
  a: Design
  r: Run
  f: Run['frames'][number]
  edit: (q: Partial<Design>) => void
  partner: (q: Partial<Partner>, j?: number) => void
  id: number
  select: (id: number) => void
  go: (i: number) => void
  jump: (i: number) => void
  stage: number
  mode: number
}
const icons = [Compass, Landmark, Heart, Utensils, Car, Video, MessageCircle, ShoppingBag]
const actions = [
  'Build trip',
  'Confirm payment',
  'Share concert',
  'Schedule meal',
  'Reserve ride',
  'Start stream',
  'Send receipt',
  'Bundle merch',
]
function Range({
  name,
  value,
  min = 0,
  max,
  step = 1,
  set,
}: {
  name: string
  value: number
  min?: number
  max: number
  step?: number
  set: (v: number) => void
}) {
  return (
    <label>
      {name} · {value}
      <input
        type="range"
        aria-label={name}
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => set(+e.target.value)}
      />
    </label>
  )
}
function Tenant({ a, edit }: Props) {
  const [note, set] = useState(''),
    [busy, wait] = useState(false)
  const ref = useRef<AbortController | null>(null)
  useEffect(() => () => ref.current?.abort(), [])
  async function run() {
    const c = new AbortController()
    ref.current = c
    wait(true)
    set('Generating synthetic orders…')
    try {
      const proof = await localDatabase(c.signal, async (db) => {
        const con = await db.connect()
        try {
          await con.query(
            'CREATE TABLE orders AS SELECT i AS id, i%8 AS tenant FROM range(80000) t(i)',
          )
          await con.query('CREATE TABLE private_orders AS SELECT * FROM orders WHERE tenant=0')
          await con.query('CREATE TABLE grouped AS SELECT * FROM orders ORDER BY tenant')
          const ms = []
          for (const table of ['orders', 'private_orders', 'grouped']) {
            const t = performance.now()
            const result = await con.query(
              'SELECT count(*)::INTEGER AS total, count(*) FILTER (WHERE tenant<>0)::INTEGER AS other FROM ' +
                table +
                (a.d.isolate ? ' WHERE tenant=0' : ''),
            )
            const row = result.toArray()[0].toJSON()
            if (row.other !== 0 || row.total !== 10000)
              throw Error(
                'Shared query returned ' +
                  row.other +
                  ' foreign rows. Enable tenant filtering and try again.',
              )
            ms.push(Math.round((performance.now() - t) * 100) / 100)
          }
          return ms
        } finally {
          await con.close()
        }
      })
      if (!c.signal.aborted) {
        edit({ proof })
        set('')
      }
    } catch (e) {
      if (!c.signal.aborted) set(String(e))
    } finally {
      wait(false)
    }
  }
  return (
    <div className="ps-box">
      <h3>Wanderly · tenant 0</h3>
      <p>
        Each tenant is a different company. Count only its own orders across 80,000 sample rows.
      </p>
      <pre>SELECT count(*) FROM orders{a.d.isolate ? ' WHERE tenant = 0' : ''}</pre>
      <button disabled={busy} onClick={run}>
        Run DuckDB
      </button>
      {busy && (
        <button
          onClick={() => {
            ref.current?.abort()
            set('Canceled')
          }}
        >
          Cancel
        </button>
      )}
      <div role="status">{note}</div>
      {a.proof.length === 3 && (
        <>
          <b>Verified · 10,000 own orders · 0 foreign</b>
          {['Shared', 'Separate table', 'Grouped by tenant'].map((x, i) => (
            <div className="ga-line" key={x}>
              {x}
              <b>{a.proof[i]} ms</b>
            </div>
          ))}
        </>
      )}
      <small>
        Real local query times include worker communication. One sample per layout. Grouping sorts
        the rows by tenant.
      </small>
    </div>
  )
}
function Api({ a, id, edit }: Props) {
  const [op, change] = useState(1),
    [body, type] = useState('{"event":42,"seat":"H12"}'),
    [key, enter] = useState('demo-' + id),
    [load, rate] = useState(1),
    [taken, book] = useState(false),
    [response, set] = useState('Ready · demo data only')
  function send() {
    const [code, result] = request(a, id, op, key, body, taken, load)
    if (code === 201) {
      book(true)
      if (id === 0) edit({ api: true })
    }
    if (code === 200 && op === 2) book(false)
    set(code + ' · ' + result)
  }
  return (
    <div className="ps-box">
      <label>
        Endpoint
        <select value={op} onChange={(e) => change(+e.target.value)}>
          {['GET /events', 'POST /bookings', 'DELETE /bookings/H12', 'GET /payments'].map(
            (x, i) => (
              <option value={i} key={x}>
                {x}
              </option>
            ),
          )}
        </select>
      </label>
      <label>
        Demo key · no real credentials
        <input value={key} onChange={(e) => enter(e.target.value)} />
      </label>
      <label>
        Requests per second
        <input type="number" min="1" value={load} onChange={(e) => rate(+e.target.value)} />
      </label>
      {(op === 1 || op === 2) && (
        <textarea aria-label="Request body" value={body} onChange={(e) => type(e.target.value)} />
      )}
      <div className="ga-row">
        <button className="ga-primary" disabled={load < 1} onClick={send}>
          Send request
        </button>
        <button
          onClick={() => {
            book(false)
            set('Seat reset')
          }}
        >
          Reset seat
        </button>
      </div>
      <pre aria-live="polite">{response}</pre>
      <small>
        Local exercise · seat resets when you leave this panel. GET reads, POST creates and DELETE
        cancels.
      </small>
    </div>
  )
}
function Journey({ a, f, select, go, r }: Props) {
  const [step, set] = useState(0)
  const order = [2, 0, 1, 6, 4, 3],
    id = order[step],
    row = f.rows[id]
  const failed = !row
    ? 'Partner has not joined yet'
    : row.errors > 0.01
      ? 'Eligible requests failing'
      : row.blocked
        ? 'Request rate above quota'
        : id === 6 && f.pending
          ? 'Receipt waiting'
          : !a.d.isolate
            ? 'Tenant check missing'
            : ''
  return (
    <div className="ps-box">
      <div className="ga-row">
        <h3>Follow Aarav · H12</h3>
        <small>{step + 1} / 6</small>
      </div>
      <div className="ga-row">
        {order.map((j, k) => (
          <button key={j} aria-pressed={step === k} onClick={() => set(k)}>
            {a.partners[j].name}
          </button>
        ))}
      </div>
      <b>
        {
          [
            'Discover concert',
            'Book a trip',
            'Pay ₹2,499',
            'Receive ticket',
            'Schedule pickup',
            'Order dinner',
          ][step]
        }{' '}
        · {failed || 'Available'}
      </b>
      <div className="ga-row">
        <button
          onClick={() => {
            select(id)
            go(id === 6 ? 5 : 1)
          }}
        >
          Inspect step
        </button>
        <button disabled={!!failed} onClick={() => set((step + 1) % 6)}>
          {step === 5 ? 'Start again' : 'Next step'}
        </button>
      </div>
      <small>
        This sample journey uses the selected tick and the receipt queue. All six partners
        participate from launch four.
      </small>
    </div>
  )
}
export function Panels(props: Props & { tab: number }) {
  const { a, edit, partner, id, select, go, f, r, stage, mode, jump, tab } = props,
    { d, partners } = a,
    p = partners[id]
  const [single, retryOne] = useState(false)
  const [units, quantity] = useState(1)
  const [name, type] = useState('CampusPass'),
    [industry, kind] = useState('Education'),
    [paused, pause] = useState(false),
    [offline, disconnect] = useState(true),
    [message, say] = useState(''),
    [poll, frequency] = useState(10)
  const cfg = (x: Partial<Policy>) =>
    edit({
      d: { ...d, ...x },
      ...('isolate' in x ? { proof: [] } : {}),
      ...('canary' in x || 'adapter' in x ? { contracts: '' } : {}),
    })
  const toggle = (key: keyof Policy, label: string) => (
    <button
      key={key}
      aria-pressed={!!d[key]}
      aria-label={label}
      onClick={() => cfg({ [key]: !d[key] })}
    >
      {d[key] ? '✓' : '○'} {label}
    </button>
  )
  const who = (
    <label>
      Partner
      <select
        value={id}
        onChange={(e) => {
          select(+e.target.value)
          say('')
        }}
      >
        {partners.map((x, i) => (
          <option key={i} value={i}>
            {x.name}
          </option>
        ))}
      </select>
    </label>
  )
  const plan = (
    <>
      <label>
        Subscription
        <select value={p.plan} onChange={(e) => partner({ plan: +e.target.value })}>
          {plans.map((x, i) => (
            <option value={i} key={x}>
              {x}
            </option>
          ))}
        </select>
      </label>
      {p.plan === 4 && (
        <>
          <Range
            name="Custom quota (k/s)"
            min={1}
            max={300}
            value={p.limit}
            set={(limit) => partner({ limit })}
          />
          <Range
            name="Monthly fee"
            max={60000}
            step={1000}
            value={p.price}
            set={(price) => partner({ price })}
          />
        </>
      )}
      <small>
        {n(cap(p) * 1000)}/s included · {n(fee(p))} credits per month
      </small>
    </>
  )
  const row = f.rows[id],
    Icon = icons[id] ?? Boxes
  const hooks = delivery(a, offline, paused)
  const report = (label: string, value: string | number) => (
    <div className="ga-line">
      {label}
      <b>{value}</b>
    </div>
  )
  return (
    <div className="ps-stack">
      {tab === 0 && (
        <>
          <div className="ps-map">
            <div className="ps-apps">
              {partners.map((x, j) => {
                const I = icons[j] ?? Boxes,
                  w = f.rows[j]
                return (
                  <button
                    key={j}
                    className={!w ? 'idle' : w.errors > 0.01 ? 'bad' : w.blocked ? 'limit' : ''}
                    onClick={() => {
                      select(j)
                      go(1)
                    }}
                  >
                    <I />
                    {x.name}
                    <small>{!w ? 'Upcoming' : n(w.load * 1000) + '/s'}</small>
                  </button>
                )
              })}
            </div>
            <svg viewBox="0 0 600 44" preserveAspectRatio="none" aria-hidden="true">
              {[75, 225, 375, 525].map((x) => (
                <path
                  key={x}
                  d={
                    'M' + x + ' 0 V12 Q' + x + ' 22 ' + (x + (x < 300 ? 10 : -10)) + ' 22 H300 V44'
                  }
                />
              ))}
            </svg>
            <button className="ps-gate" onClick={() => go(2)}>
              <Network />
              API gateway · {d.published ? 'Published' : 'Draft'}
            </button>
            <svg viewBox="0 0 600 44" preserveAspectRatio="none" aria-hidden="true">
              <path d="M300 0 V22 H75 V44 M300 22 H225 V44 M300 22 H375 V44 M300 22 H525 V44" />
            </svg>
            <div className="ps-apps">
              {[Ticket, CreditCard, Database, Mail].map((I, j) => (
                <button key={j} onClick={() => go([3, 6, 4, 5][j])}>
                  <I />
                  {['Bookings', 'Payments', 'Storage', 'Receipts'][j]}
                </button>
              ))}
            </div>
          </div>
          <div className="ps-duo">
            {report('Failures / s', n(f.errors * 1000))}
            {report('Over quota / s', n(f.rows.reduce((s, x) => s + x.blocked, 0) * 1000))}
          </div>
          {stage === 4 && (
            <div className="ga-row">
              {times.map((t, j) => (
                <button key={t} aria-pressed={f.t === t} onClick={() => jump(t / 5)}>
                  {stamp(t)} · {events[j]}
                </button>
              ))}
            </div>
          )}
          {stage >= 2 && (
            <button onClick={() => go(5)}>Receipts awaiting delivery · {n(f.pending)}</button>
          )}
          <Journey {...props} />
        </>
      )}
      {tab === 1 && (
        <>
          {who}
          <div className="ps-box">
            <div className="ga-tag">
              <Icon />
              {p.industry} / {p.name}
            </div>
            <div className="ps-preview">
              <small>Midnight Festival · {stamp(f.t)} · NX-42</small>
              <h3>{actions[id] ?? 'Connect to Nexa'}</h3>
              <strong>
                {[
                  n(units * 7499) + ' INR · trip',
                  n(units * 2499) + ' INR · checkout',
                  n(units * 1200) + ' views',
                  units + ' meal kits',
                  Math.ceil(units / 4) + ' cars',
                  units + ' stream passes',
                  units + ' confirmation messages',
                  n(units * 2999) + ' INR · bundle',
                ][id] ?? units + ' requests'}
              </strong>
            </div>
            <Range
              name="Guests"
              min={1}
              max={8}
              value={units}
              set={(v) => {
                quantity(v)
                say('')
              }}
            />
            <small>
              {row
                ? n(row.ok * 1000) + ' successful/s · ' + n(row.blocked * 1000) + ' over quota/s'
                : 'Awaiting onboarding'}{' '}
              · {allowed(p, id) ? 'Scopes ready' : 'Check permissions'}
            </small>
            <button
              onClick={() =>
                say(
                  !row
                    ? 'Awaiting launch'
                    : row.errors > 0.01 || row.blocked
                      ? 'Delivery at risk · inspect Traffic'
                      : id === 6 && f.pending
                        ? 'Receipt missing · open Webhooks'
                        : (actions[id] ?? 'Partner request') +
                          ' · NX-42 complete · ' +
                          units +
                          ' guests',
                )
              }
            >
              Test integration
            </button>
            {message && <b>{message}</b>}
            <button onClick={() => go(2)}>Inspect API</button>
          </div>
          {plan}
          {mode === 1 ? (
            <>
              <h3>Create a partner</h3>
              <label>
                App name
                <input maxLength={30} value={name} onChange={(e) => type(e.target.value)} />
              </label>
              <label>
                Industry
                <input maxLength={30} value={industry} onChange={(e) => kind(e.target.value)} />
              </label>
              <button
                disabled={
                  partners.length >= 12 ||
                  !name.trim() ||
                  !industry.trim() ||
                  partners.some((x) => x.name === name.trim())
                }
                onClick={() => {
                  edit({
                    partners: [
                      ...partners,
                      { ...create(name.trim(), partners.length), industry, plan: 2 },
                    ],
                  })
                  select(partners.length)
                  say('')
                  type('')
                }}
              >
                Launch partner
              </button>
              {id >= 8 && (
                <>
                  <Range
                    name="Expected customers"
                    min={50000}
                    max={2500000}
                    step={50000}
                    value={p.users}
                    set={(users) => partner({ users, demand: users / 10000 })}
                  />
                  <label>
                    Traffic pattern
                    <select
                      value={p.pattern}
                      onChange={(e) => partner({ pattern: +e.target.value })}
                    >
                      <option value={0}>Steady</option>
                      <option value={1}>Weekend spike</option>
                      <option value={2}>Opening rush</option>
                    </select>
                  </label>
                  <button
                    onClick={() => {
                      edit({ partners: partners.filter((_, i) => id !== i) })
                      select(0)
                    }}
                  >
                    Remove app
                  </button>
                </>
              )}
            </>
          ) : (
            <small>Open Sandbox to add your own apps.</small>
          )}
        </>
      )}
      {tab === 2 && (
        <>
          {who}
          <div className="ga-row">
            {toggle('published', 'Publish gateway')}
            <button aria-pressed={p.key} onClick={() => partner({ key: !p.key })}>
              {p.key ? 'Revoke key' : 'Issue key'}
            </button>
          </div>
          <small>
            Grant only event reads and booking creation. Finora also needs payment reads.
          </small>
          <div className="ga-row">
            {scopes.map((x, i) => (
              <button
                key={i}
                aria-pressed={!!(p.access & (1 << i))}
                onClick={() => partner({ access: p.access ^ (1 << i) })}
              >
                {x}
              </button>
            ))}
          </div>
          <Api key={id} {...props} />
        </>
      )}
      {tab === 3 && (
        <>
          <Range
            name="Capacity (k/s)"
            min={150}
            max={650}
            step={25}
            value={d.capacity}
            set={(capacity) => cfg({ capacity })}
          />
          <Range
            name="Login reserve (%)"
            max={60}
            value={d.reserve}
            set={(reserve) => cfg({ reserve })}
          />
          <div className="ga-row">
            {toggle('fair', 'Fair scheduling')}
            {toggle('share', 'Share spare capacity')}
            {toggle('breaker', 'Payment breaker')}
            {toggle('spread', 'Spread retries')}
            {toggle('shards', 'Rebalance shards')}
          </div>
          <small>
            Weights split the partner pool. Sharing sends unused capacity to busier partners.
            Inspect the ticket drop at 07:00.
          </small>
          <button onClick={() => jump(84)}>Inspect 07:00</button>
          {report('Nexa login / s', n(f.home * 1000) + ' / ' + n(f.native * 1000))}
          {f.rows.map((w, j) => (
            <div key={j} className="ps-box">
              <div className="ga-row">
                <b>{partners[j].name}</b>
                <button
                  onClick={() => {
                    select(j)
                    go(1)
                  }}
                >
                  Plan · {cap(partners[j])}k/s
                </button>
              </div>
              <progress max={w.load} value={w.ok} />
              <small>
                {n(w.ok * 1000)} served · {n(w.errors * 1000)} failed · {n(w.blocked * 1000)} over
                quota per second
              </small>
              <Range
                name={partners[j].name + ' weight'}
                min={1}
                max={50}
                value={partners[j].weight}
                set={(weight) => partner({ weight }, j)}
              />
            </div>
          ))}
          {report('Full replay · eligible failures', n(r.failed))}
          {report('Full replay · quota blocks', n(r.rejected))}
          {report('Within quotas', r.coverage.toFixed(3) + '%')}
        </>
      )}
      {tab === 4 && (
        <>
          {toggle('isolate', 'Filter by tenant')}
          <Tenant key={Number(d.isolate)} {...props} />
        </>
      )}
      {tab === 5 && (
        <>
          <p>
            A webhook sends an update when a booking changes. Test 100,000 receipts against a
            90-second outage.
          </p>
          <div className="ga-row">
            {toggle('queue', 'Durable queue')}
            {toggle('verify', 'Verify sender')}
            {toggle('dedupe', 'Ignore repeated IDs')}
            {toggle('ordered', 'Enforce order')}
          </div>
          <Range name="Retries" max={6} value={d.tries} set={(tries) => cfg({ tries })} />
          <Range
            name="First retry (s)"
            min={5}
            max={90}
            step={5}
            value={d.delay}
            set={(delay) => cfg({ delay })}
          />
          <div className="ga-row">
            <button aria-pressed={offline} onClick={() => disconnect(!offline)}>
              Disconnect destination
            </button>
            <button aria-pressed={paused} onClick={() => pause(!paused)}>
              Pause delivery
            </button>
          </div>
          <div className="ps-box">
            <b>EVT-843921 · booking.confirmed</b>
            {paused
              ? 'Paused'
              : hooks.attempts.slice(0, offline ? undefined : 1).map((t, i) => (
                  <div className="ga-line" key={i}>
                    +{t}s · Attempt {i + 1}
                    <b>{offline && t < 90 ? '503 unavailable' : '200 received'}</b>
                  </div>
                ))}
            {report('Unverified senders accepted in 100 test events', n(hooks.unverified))}
            {report('Delivered by 300s', hooks.timely + '%')}
            {report('Duplicates / stale', hooks.duplicates + ' / ' + hooks.stale)}
            {report(
              d.queue ? 'Dead letter queue' : 'Lost',
              n(hooks.lost - (single && d.queue && hooks.lost ? 1 : 0)),
            )}
            {d.queue && !!hooks.lost && !paused && (
              <button disabled={single} onClick={() => retryOne(true)}>
                {single ? 'EVT-843921 delivered' : 'Replay EVT-843921'}
              </button>
            )}
            <button
              disabled={!d.queue || !hooks.lost || paused}
              onClick={() => edit({ replayed: true })}
            >
              Replay batch at +120s
            </button>
            {a.replayed && hooks.at === 120 && <small>Recovered at +120s</small>}
          </div>
          <Range name="Polling interval (s)" min={1} max={60} value={poll} set={frequency} />
          <p>
            Polling 100,000 bookings every {poll}s makes {n(Math.floor(300 / poll) * 100000)} checks
            in five minutes. Webhooks make one initial send per booking plus retries. The campaign
            always tests the outage with delivery running.
          </p>
        </>
      )}
      {tab === 6 && (
        <>
          <div className="ps-duo">
            <pre>v1 · price 2499</pre>
            <pre>v2 · amount 249900 INR</pre>
          </div>
          <p>
            The new amount is in paise. An adapter translates it back to rupees for older clients.
          </p>
          <p>
            Launch deadline · day 72. Legacy clients need an adapter until their migration is
            complete. Translation costs 4,000 credits each month.
          </p>
          <Range
            name="v2 rollout (%)"
            max={100}
            step={5}
            value={d.canary}
            set={(canary) => cfg({ canary })}
          />
          <div className="ga-row">
            {toggle('adapter', 'Translate legacy prices')}
            <button onClick={() => cfg({ canary: 0 })}>Roll back</button>
            <button onClick={() => edit({ contracts: signature(a) })}>Test contracts</button>
          </div>
          {partners.map((x, j) => (
            <div key={j} className="ga-line">
              {x.name} ·{' '}
              {a.contracts !== signature(a)
                ? 'Untested'
                : compatible(a, j)
                  ? 'Compatible'
                  : 'Missing price'}
              <button aria-pressed={x.v2} onClick={() => partner({ v2: !x.v2 }, j)}>
                {x.v2 ? 'Restore v1' : 'Migrate ' + x.name}
              </button>
            </div>
          ))}
        </>
      )}
      {tab === 7 && (
        <>
          <p>Monthly projection · fictional credits</p>
          {report('Partner revenue', n(r.revenue))}
          {report('Infrastructure', n(r.cost))}
          {report('Support', n(r.support))}
          {report('Penalties', n(r.penalties))}
          {report('Net earnings', n(r.profit))}
          {report('Margin', r.revenue ? ((100 * r.profit) / r.revenue).toFixed(1) + '%' : '—')}
          {report('Partner satisfaction', r.satisfaction + '%')}
          <small>
            Failures, rejected traffic, missing receipts and fees above 45,000 reduce satisfaction.
            Each lost point costs 1,000 credits.
          </small>
          {who}
          {plan}
        </>
      )}
    </div>
  )
}
