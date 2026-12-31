import { useState } from 'react'
import { screen } from '../../screen'
import {
  cacheTrace,
  jobs,
  policies,
  bounds,
  type Design,
  type Result,
  type Evidence,
} from './model'
const Sql = screen(() => import('./Sql'))
export const tools = ['Scale', 'Cache', 'Route', 'Queue', 'Safety', 'SQL']
type Frame = Result['last']
export const n = (x: number) => x.toLocaleString('en-US', { maximumFractionDigits: 1 })
export function Desk({
  tab,
  f,
  edit,
  save,
  evidence,
}: {
  tab: number
  f: Frame
  edit: (q: Partial<Design>) => void
  save: (e: Evidence) => void
  evidence?: Evidence
}) {
  const d = f.d
  const range = (k: keyof typeof bounds, label: string, step = 1) => (
    <label>
      <b>
        {label} · {d[k]}
      </b>
      <input
        aria-label={label}
        type="range"
        min={bounds[k][0]}
        max={bounds[k][1]}
        step={step}
        value={d[k]}
        onChange={(e) => edit({ [k]: +e.target.value })}
      />
    </label>
  )
  const toggle = (k: keyof Design, label: string) => (
    <button aria-pressed={!!d[k]} onClick={() => edit({ [k]: !d[k] })}>
      {label}
    </button>
  )
  return (
    <div className="gv-stack">
      {tab === 0 && (
        <>
          <h3>Application fleet</h3>
          <p>More servers share the work. A larger server handles more requests on its own.</p>
          {range('servers', 'Servers')}
          {range('size', 'CPU and memory tier')}
          {toggle('auto', 'Auto scaling')}
          {d.auto && range('threshold', 'Scale above CPU %', 5)}
          <small>
            One tier serves 1,100 requests/s. Automatic capacity warms up for 10 seconds and shrinks
            below 30% load.
          </small>
          {range('traffic', 'Traffic %', 10)}
        </>
      )}
      {tab === 1 && (
        <>
          <h3>Redis simulator</h3>
          <p>
            Cache popular pages to spare the database. A shared refresh lets one request refill a
            missing entry for everyone.
          </p>
          {range('cache', 'Cache capacity', 5)}
          {range('ttl', 'TTL seconds', 10)}
          {toggle('invalidate', 'Refresh on price change')}
          {toggle('shield', 'Shared refresh')}
          {toggle('lru', 'Evict least recently used')}
          <details>
            <summary>Try eviction · two slots</summary>
            <p>Repeat visits move a key to the back only with LRU. Toggle the policy to compare.</p>
            {cacheTrace(2, d.lru).map((x, i) => (
              <small key={i}>
                #{x.key} · {x.found ? 'hit' : 'miss'} → {x.keys.join(' / ')}
              </small>
            ))}
          </details>
          <div className="gv-note">
            #1842 · {d.cache ? 'Cache aside' : 'Bypass'} · {d.lru ? 'LRU' : 'FIFO'}
            <p>
              ₹{f.old || f.i < 14 ? '999' : '1,499'} · {f.old ? 'Stale' : 'Fresh'} ·{' '}
              {n(f.hit * 100)}% hits
            </p>
            Source changes at 01:10. TTL is how long a copy lives. FIFO removes the oldest entry
            first.
          </div>
        </>
      )}
      {tab === 2 && (
        <>
          <h3>Load balancer</h3>
          <label>
            Routing policy
            <select value={d.route} onChange={(e) => edit({ route: +e.target.value })}>
              {policies.map((p, i) => (
                <option key={p} value={i}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          <p>
            {
              [
                'Equal turns.',
                'Reduce the share going to the smaller node.',
                'Approximate free connections using server capacity.',
                '128 partitions use rendezvous hashing. One partition carries 32 times the normal load.',
                'Route in proportion to current capacity.',
              ][d.route]
            }
          </p>
          {toggle('health', 'Health checks')}
          {toggle('weak', 'Weaken server 2')}
          {toggle('fault', 'Stop server 1')}
          {range('lag', 'Server 3 delay (ms)', 20)}
          <small>From assignment 3, server 2 is smaller and server 1 goes offline at 01:30.</small>
        </>
      )}
      {tab === 3 && (
        <>
          <h3>Booking pipeline</h3>
          <p>Reservation and payment stay in checkout. Move slow work below to the background.</p>
          <small>Click a task or drag it between lanes.</small>
          {[false, true].map((asyncJob) => (
            <div
              key={String(asyncJob)}
              className="gv-note gv-lane"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                const index = jobs.indexOf(e.dataTransfer.getData('text/plain'))
                if (index >= 0)
                  edit({
                    asyncMask: asyncJob ? d.asyncMask | (1 << index) : d.asyncMask & ~(1 << index),
                  })
              }}
            >
              <b>{asyncJob ? 'Background' : 'Checkout'}</b>
              {jobs.map(
                (job, i) =>
                  !!(d.asyncMask & (1 << i)) === asyncJob && (
                    <button
                      key={job}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData('text/plain', job)}
                      onClick={() => edit({ asyncMask: d.asyncMask ^ (1 << i) })}
                    >
                      {job} · {asyncJob ? 'Queued' : 'Immediate'}
                    </button>
                  ),
              )}
            </div>
          ))}
          {toggle('paused', 'Pause consumers')}
          <details>
            <summary>Inspect sample message</summary>
            <p>
              Order #BR-1842 · Email ·{' '}
              {f.offline
                ? d.retry
                  ? 'Held for retry'
                  : 'Provider offline'
                : d.paused
                  ? 'Paused'
                  : d.asyncMask & 1
                    ? 'Background'
                    : 'Checkout'}
            </p>
          </details>
          {range('workers', 'Workers')}
          {toggle('retry', 'Retry failed mail')}
          {toggle('outbox', 'Durable outbox')}
          <small>
            Each worker handles 110 tasks/s. An outbox saves a confirmation with the booking so a
            crash cannot erase it.
          </small>
          <div className="gv-note">
            {n(f.sent)} processed · {n(f.pending)} pending · {n(f.dead)} held for retry ·{' '}
            {n(f.lost)} lost
          </div>
        </>
      )}
      {tab === 4 && (
        <>
          <h3>Payment safety</h3>
          <p>
            During the slowdown, return a pending status while the payment completes. A unique key
            identifies retries of the same purchase.
          </p>
          {toggle('timeout', 'Pending payment response')}
          {toggle('dedup', 'Unique payment keys')}
          <div className="gv-note">
            {n(f.orders)} bookings · {n(f.duplicates)} duplicate charges
          </div>
        </>
      )}
      {tab === 5 && <Sql save={save} evidence={evidence} />}
    </div>
  )
}
export function Reality({ f, open }: { f: Frame; open: (i: number) => void }) {
  const [attempt, tryBuy] = useState(false)
  const issue =
    f.ok < f.demand
      ? 'Request timed out'
      : f.old
        ? 'Price changed at checkout'
        : f.slow && !f.d.timeout
          ? 'Payment is taking longer'
          : f.offline || f.pending || f.dead
            ? 'Email delayed'
            : f.slow
              ? 'Payment pending'
              : 'Tickets available'
  return (
    <div className="gv-stack">
      <div className="gv-phone">
        <small>NEXA / LIVE PREVIEW</small>
        <div className="gv-art">
          MIDNIGHT
          <br />
          FESTIVAL
        </div>
        <b>Mumbai · ₹{f.old || f.i < 14 ? '999' : '1,499'}</b>
        <p>{issue}</p>
        <button onClick={() => tryBuy(!attempt)}>
          {attempt ? 'Reset preview' : 'Try booking'}
        </button>
        {attempt && (
          <p role="status">
            {issue === 'Tickets available' ? 'Simulated confirmation · H12' : issue}
          </p>
        )}
      </div>
      <h3>Engineering inbox</h3>
      {(
        [
          [
            f.served < f.demand,
            'Meera · App servers are dropping traffic.',
            f.cap.includes(0) ? 2 : 0,
          ],
          [f.reads > f.db, 'Kabir · The database is saturated.', 1],
          [f.old, 'Isha · Customers see ₹999 at checkout.', 1],
          [f.offline || f.dead || f.pending, 'Isha · Confirmation emails are delayed.', 3],
          [(f.slow && !f.d.timeout) || f.duplicates, 'Kabir · Check payment retries.', 4],
          [f.lost, 'Meera · Some confirmations are missing.', 3],
          [true, 'Rohan · We’re trending. Check capacity before the next wave.', 0],
        ] as [unknown, string, number][]
      )
        .filter((x) => x[0])
        .map(([, message, i]) => (
          <button key={message} onClick={() => open(i)}>
            {message} →
          </button>
        ))}
    </div>
  )
}
