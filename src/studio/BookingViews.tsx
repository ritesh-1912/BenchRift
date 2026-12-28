import { useMemo, useState, type CSSProperties } from 'react'
import {
  Armchair,
  Ticket,
  ArrowRight,
  LockKeyhole,
  ArrowLeftRight,
  Server,
  ScanLine,
  TriangleAlert,
  Timer,
} from 'lucide-react'
import {
  indices,
  seat,
  person,
  workerName,
  widths,
  ms,
  isSale,
  type BookingPlan,
  type Timing,
} from './bookingPlan'
import type { BookingResult, Request } from './booking'
export function inspectAt(run: BookingResult, at: number) {
  const rows = run.owners.map(() => ({
    owner: -1,
    last: -1,
    count: 0,
    pending: 0,
    arrivals: 0,
    locks: 0,
  }))
  let charges = 0,
    tickets = 0,
    booked = 0,
    active = 0
  const holds = run.holds.filter((h) => h.start <= at && (h.end < 0 || h.end > at))
  const waits = run.waits.filter((h) => h.start <= at && (h.end < 0 || h.end > at))
  for (const h of holds) rows[h.seat].locks++
  for (const r of run.requests) {
    if (r.at > at) continue
    const pending = r.end < 0 || r.end > at
    const copies = pending || !r.ticket ? 0 : r.again >= 0 && r.again <= at ? 2 : 1
    charges += copies
    if (pending) active++
    for (const id of r.seats) {
      const s = rows[id]
      s.arrivals++
      if (pending) s.pending++
      if (!copies) continue
      if (!s.count) booked++
      if (r.order > s.last) {
        s.owner = r.id
        s.last = r.order
      }
      s.count += copies
      tickets += copies
    }
  }
  return { holds, waits, rows, charges, tickets, booked, excess: tickets - booked, active }
}
type Props = {
  run: BookingResult
  at: number
  now: ReturnType<typeof inspectAt>
  selected: number
  focus: number
  pick: (id: number, who?: number) => void
  seek: (n: number) => void
  tab: (s: string) => void
}
function state(s: Props['now']['rows'][number], unavailable: boolean) {
  return s.count > 1
    ? 'Conflict'
    : s.count
      ? 'Sold'
      : s.pending > 1
        ? 'Contested'
        : s.locks
          ? 'Held'
          : s.pending
            ? 'Checkout'
            : unavailable
              ? 'Unavailable'
              : 'Available'
}
export function Arena({
  run,
  now,
  selected,
  pick,
  tab,
  focus,
  at,
  draft,
  set,
}: Props & { draft: BookingPlan; set: (m: BookingPlan) => void }) {
  const [zoom, enlarge] = useState(false)
  const [heat, toggle] = useState(false)
  const page = Math.floor(selected / 100),
    sale = isSale(run.input)
  const related = useMemo(
    () => run.requests.filter((r) => r.seats.includes(selected)),
    [run, selected],
  )
  const s = now.rows[selected]
  const peak = Math.max(1, ...now.rows.map((r) => r.arrivals))
  const cycle = run.cycles.some(
    (c) => c.at <= at && c.ids.every((i) => now.waits.some((w) => w.who === i)),
  )
  return (
    <>
      <div className="bk-arena">
        <div className="bk-between">
          <h2>
            <Armchair /> Rift Arena
          </h2>
          <div className="lp-row">
            {sale && (
              <select
                aria-label="Section"
                value={page}
                onChange={(e) => pick(+e.target.value * 100 + (selected % 100))}
              >
                {indices(10).map((i) => (
                  <option key={i} value={i}>
                    {i ? 'Section ' + (i + 1) : 'Premium'}
                  </option>
                ))}
              </select>
            )}
            <button className="btn" aria-pressed={zoom} onClick={() => enlarge(!zoom)}>
              Zoom
            </button>
            <button className="btn" aria-pressed={heat} onClick={() => toggle(!heat)}>
              Heatmap
            </button>
          </div>
        </div>
        <div className="bk-stage">S T A G E</div>
        <div className={zoom ? 'bk-hall zoom' : 'bk-hall'}>
          {widths.map((width, row) => {
            const start = page * 100 + (row < 6 ? row * 12 : 72 + (row - 6) * 14)
            return (
              <div className="bk-row" key={row}>
                <small>{'ABCDEFGH'[row]}</small>
                {indices(width).map((j) => {
                  const id = start + j,
                    x = now.rows[id]
                  const status = state(
                    x,
                    !sale && !run.requests.slice(0, 2).some((r) => r.seats.includes(id)),
                  )
                  return (
                    <button
                      key={id}
                      className={
                        'bk-seat ' +
                        status +
                        (j === width / 2 ? ' aisle' : '') +
                        (heat ? ' heat' : '')
                      }
                      style={
                        {
                          '--heat': (100 * Math.log1p(x.arrivals)) / Math.log1p(peak) + '%',
                        } as CSSProperties
                      }
                      aria-pressed={selected === id}
                      onClick={() => pick(id)}
                      aria-label={
                        (status === 'Conflict' ? '! ' : status === 'Held' ? '◆ ' : '') +
                        'Seat ' +
                        seat(id) +
                        ' · ' +
                        status +
                        ' · ' +
                        x.arrivals +
                        ' requests' +
                        (zoom ? ' · ' + (j + 1) : '')
                      }
                      title={seat(id) + ' · ' + status + ' · ' + x.arrivals + ' requests'}
                    >
                      {status === 'Conflict' ? '!' : status === 'Held' ? '◆' : zoom ? j + 1 : null}
                    </button>
                  )
                })}
                <small>{'ABCDEFGH'[row]}</small>
              </div>
            )
          })}
        </div>
        <div className="bk-key">
          {heat ? (
            <span>Requests per seat · dim 0 → bright {peak}</span>
          ) : (
            ['Available', 'Checkout', 'Held', 'Contested', 'Sold', 'Conflict', 'Unavailable'].map(
              (s) => (
                <span className={s} key={s}>
                  <i />
                  {s}
                </span>
              ),
            )
          )}
        </div>
      </div>
      <div className="bk-pad">
        <div className="bk-between">
          <h2>
            <ScanLine />
            {seat(selected)} · ₹2,499
          </h2>
          <b className={s.count > 1 ? 'lp-red' : 'bk-purple'}>
            {state(s, !sale && !related.length)}
          </b>
        </div>
        <div className="bk-values">
          {[
            ['Record owner', s.owner < 0 ? '–' : person(s.owner)],
            ['Tickets', s.count],
            ['Active locks', s.locks],
            ['Contenders', s.pending],
          ].map(([k, v]) => (
            <div key={k}>
              <small>{k}</small>
              <b>{v}</b>
            </div>
          ))}
        </div>
        {s.count > 1 && (
          <p className="lp-red">
            Capacity exceeded. The seat record can display just one name. Check every issued ticket.
          </p>
        )}
        {cycle && (
          <button className="btn" onClick={() => tab('Locks')}>
            <TriangleAlert />
            Deadlock detected · inspect cycle
          </button>
        )}
        <div className="lp-row">
          {related.length > 0 && (
            <select
              aria-label="Inspect booking"
              value={focus}
              onChange={(e) => pick(selected, +e.target.value)}
            >
              {related.map((r) => (
                <option value={r.id} key={r.id}>
                  {person(r.id)} · {r.at > at ? 'Upcoming' : workerName(r.server)}
                </option>
              ))}
            </select>
          )}
          {!related.length && run.input.lesson !== 3 && selected < (isSale(draft) ? 1000 : 100) && (
            <button
              className="btn"
              onClick={() => set({ ...draft, target: selected, extra: undefined, free: true })}
            >
              Stage race here
            </button>
          )}
          {draft.lesson !== 3 &&
            selected !== draft.target &&
            selected < (isSale(draft) ? 1000 : 100) && (
              <button
                className="btn"
                onClick={() =>
                  set({
                    ...draft,
                    extra: draft.extra === selected ? undefined : selected,
                    free: true,
                  })
                }
              >
                {draft.extra === selected
                  ? 'Remove second seat'
                  : 'Pair with ' + seat(draft.target)}
              </button>
            )}
          <button className="btn" onClick={() => tab('Race timeline')}>
            Inspect race <ArrowRight />
          </button>
        </div>
      </div>
    </>
  )
}
const operation = (r: Request, at: number) =>
  r.ops.filter((o) => o.at <= at).at(-1)?.label ?? (r.at > at ? 'Upcoming' : 'Starting')
export function Journey({
  run,
  at,
  focus,
  selected,
  pick,
  seek,
  tab,
  customer,
}: Props & { customer: boolean }) {
  const r = run.requests[focus]
  if (!r || !r.seats.includes(selected))
    return (
      <div className="bk-pad">
        <p>No customer selected for this seat.</p>
        <button className="btn" onClick={() => pick(run.input.target)}>
          Follow {seat(run.input.target)}
        </button>
      </div>
    )
  const history = r.ops.filter((o) => o.at <= at)
  const valid = r.ticket && r.end <= at
  const copies = valid ? (r.again >= 0 && r.again <= at ? 2 : 1) : 0
  const claims = run.holds.filter((h) => h.who === focus && h.start <= at)
  const active = claims.filter((h) => h.end < 0 || h.end > at)
  const others = run.requests.filter((q) => q.seats.includes(selected))
  return (
    <div className="bk-pad">
      <div className="bk-between">
        <h2>
          {customer ? <Ticket /> : <Server />}
          {person(r.id)} · {r.seats.map(seat).join(' + ')}
        </h2>
        <select
          aria-label="Follow customer"
          value={focus}
          onChange={(e) => pick(selected, +e.target.value)}
        >
          {others.map((q) => (
            <option key={q.id} value={q.id}>
              {person(q.id)}
            </option>
          ))}
        </select>
      </div>
      {customer ? (
        <div className="bk-ticket">
          <span>RIFT ARENA　·　BR-{1042 + r.id}</span>
          <strong>{operation(r, at)}</strong>
          <div className="bk-between">
            <b>
              {copies * r.seats.length} tickets · ₹
              {(copies * 2499 * r.seats.length).toLocaleString('en-IN')} charged
            </b>
            <Ticket />
          </div>
        </div>
      ) : (
        <div className="bk-route">
          {[
            [person(r.id), r.at <= at ? 'Checkout' : 'Upcoming'],
            ['Load balancer', workerName(r.server)],
            [workerName(r.server), operation(r, at)],
            [
              'Locks',
              active.length
                ? active.map((h) => seat(h.seat) + (h.token ? ' #' + h.token : '')).join(', ')
                : claims.length
                  ? 'No active hold'
                  : 'No claim yet',
            ],
            [
              'Booking DB',
              history.some((o) => o.label.startsWith('Read'))
                ? 'Read v' + r.versions.join(' / v')
                : 'No read',
            ],
            [
              'Payment',
              copies
                ? copies + ' captured'
                : r.end >= 0 && r.end <= at
                  ? 'No charge'
                  : history.some((o) => o.label === 'Payment authorized')
                    ? 'Authorized'
                    : 'Pending',
            ],
            ['Tickets', copies * r.seats.length + ' issued'],
          ].map(([title, value], i) => (
            <button
              key={i}
              onClick={() => tab(i === 3 ? 'Locks' : i < 3 ? 'Race timeline' : 'Customer')}
            >
              <small>{title}</small>
              <b>{value}</b>
            </button>
          ))}
        </div>
      )}
      <p>
        Authorization checks the payment. This model captures funds only when issuing a ticket. A
        rejected or timed-out checkout leaves no charge.
      </p>
      <h2>
        <Timer />
        Transaction history
      </h2>
      {r.ops.map((o, i) => (
        <button className="bk-op" key={i} aria-pressed={o.at === at} onClick={() => seek(o.at)}>
          <small>{ms(o.at)}</small>
          {o.label}
          {o.at > at ? ' · upcoming' : ''}
        </button>
      ))}
    </div>
  )
}
export function Detective({ run, now, at, selected, pick, seek, tab }: Props) {
  const [all, expand] = useState(false)
  const waits = now.waits.filter(
    (w) => all || w.seat === selected || run.requests[w.who].seats.includes(selected),
  )
  const locks = now.holds.filter(
    (h) => all || h.seat === selected || run.requests[h.who].seats.includes(selected),
  )
  const cycle = run.cycles.filter((c) => c.at <= at).at(-1)
  const live =
    cycle &&
    cycle.ids.every((id) => now.waits.some((w) => w.who === id && cycle.ids.includes(w.owner)))
  return (
    <div className="bk-pad">
      <div className="bk-between">
        <h2>
          <LockKeyhole />
          Deadlock Detective
        </h2>
        <button className="btn" aria-pressed={all} onClick={() => expand(!all)}>
          All seats
        </button>
      </div>
      {cycle && (
        <button className="bk-op" onClick={() => seek(cycle.at)}>
          <TriangleAlert />
          <strong className={live ? 'lp-red' : 'lp-green'}>
            {live ? 'Circular wait' : 'Cycle resolved'} · {ms(cycle.at)}
          </strong>
        </button>
      )}
      <h2>Who is waiting for whom?</h2>
      {waits.slice(0, 30).map((w, i) => (
        <button className="bk-edge" key={i} onClick={() => pick(w.seat, w.who)}>
          <b>{person(w.who)}</b>
          <span>
            {seat(w.seat)} · {ms(at - w.start)} <ArrowRight />
          </span>
          <b>{person(w.owner)}</b>
        </button>
      ))}
      {!waits.length && <p>No blocked checkouts here at {ms(at)}.</p>}
      {cycle && (
        <p>
          Each buyer needed a seat held by the other. Sort the locks so both start with the lower
          seat number, or cancel one transaction and retry.
        </p>
      )}
      {run.input.lesson === 3 && (
        <button className="btn" onClick={() => tab('Race timeline')}>
          Change acquisition order <ArrowLeftRight />
        </button>
      )}
      <h2>Holds · {locks.length}</h2>
      {!locks.length && (
        <p>No active hold. Try a row lock, an atomic reservation or a shared lease.</p>
      )}
      {locks.slice(0, 30).map((h, i) => {
        const renewed = h.renewals.filter((t) => t <= at)
        const left = h.token ? (renewed.at(-1) ?? h.start) + run.input.p.ttl - at : -1
        return (
          <button key={i} className="bk-op" onClick={() => pick(h.seat, h.who)}>
            {h.token ? (
              <i
                aria-hidden="true"
                className="bk-clock"
                style={{
                  background:
                    'conic-gradient(var(--purple) ' +
                    (100 * left) / run.input.p.ttl +
                    '%, var(--rail) 0)',
                }}
              />
            ) : (
              <LockKeyhole />
            )}
            {seat(h.seat)} · {person(h.who)} · {workerName(run.requests[h.who].server)}
            <b>
              {h.token
                ? 'Token ' + h.token + ' · ' + ms(left) + ' left · ' + renewed.length + ' renewals'
                : 'Until release'}
            </b>
          </button>
        )
      })}
      {(locks.length > 30 || waits.length > 30) && (
        <p>Showing up to 30 entries per list. Select a seat on the map to narrow the results.</p>
      )}
      <p>
        Local locks protect one server. A lease is shared across servers but expires. A token
        identifies which lease a writer holds.
      </p>
    </div>
  )
}
type EditorProps = Props & {
  draft: BookingPlan
  set: (m: BookingPlan) => void
  search: () => void
  busy: boolean
  pause: () => void
}
export function Race({
  run,
  at,
  seek,
  draft,
  set,
  pick,
  focus,
  selected,
  search,
  busy,
  pause,
}: EditorProps) {
  const sample = run.requests.filter((r) => r.seats.includes(selected))
  const traces = [...new Set([run.requests[focus], ...sample.slice(0, 2)])]
    .filter((r) => r && sample.includes(r))
    .slice(0, 2)
  const size = 1500
  const left = Math.max(...draft.timing.map((t) => t.read)),
    right = Math.min(...draft.timing.map((t) => t.write))
  const percent = (v: number) => (v / size) * 100 + '%'
  function edit(i: number, k: keyof Timing, v: number) {
    pause()
    const timing = draft.timing.map((t) => ({ ...t }))
    const t = timing[i]
    if (k === 'read') {
      const diff = Math.min(v - t.read, 1500 - t.write)
      t.read += diff
      t.pay += diff
      t.write += diff
    }
    if (k === 'pay') {
      const next = Math.max(t.read + 10, Math.min(v, 1490))
      t.write = Math.min(1500, t.write + next - t.pay)
      t.pay = next
    }
    if (k === 'write') t.write = Math.min(1500, Math.max(t.pay + 10, v))
    set({ ...draft, timing })
  }
  return (
    <div className="bk-pad">
      <div className="bk-between">
        <h2>
          <Timer />
          Race timeline · {seat(selected)}
        </h2>
        <button className="btn" disabled={busy} onClick={search}>
          Find a race
        </button>
      </div>
      <p>
        Actual events · select a step to jump to its time. Waits, freezes and retries can move the
        steps later than planned. Find a race tries up to 40 timings for one seat with the draft
        strategy and no faults. Passing those checks cannot prove every timing is safe.
      </p>
      {traces.map((r) => (
        <div className="bk-track" key={r.id}>
          <button onClick={() => pick(selected, r.id)} aria-pressed={focus === r.id}>
            {person(r.id)} · {workerName(r.server)}
          </button>
          <div className="lp-row">
            {r.ops.map((o, i) => (
              <button
                key={i}
                className="bk-step"
                aria-pressed={o.at === at}
                onClick={() => seek(o.at)}
              >
                <small>{ms(o.at)}</small>
                {o.label}
              </button>
            ))}
          </div>
        </div>
      ))}
      {!traces.length && (
        <p>No operations for this seat. Select {seat(run.input.target)} to follow Asha.</p>
      )}
      {!draft.custom && (
        <>
          <div className="bk-between">
            <h2>Plan the first two checkouts</h2>
            <small>0 — {ms(size)}</small>
          </div>
          <p>
            Drag the handles or use the arrow keys. Moving an earlier operation shifts later ones.
            Run B or C to replay. Edits affect Asha and Dev.
          </p>
          <div className="bk-strip">
            <div className="bk-between">
              <strong>Overlapping checkouts · {ms(Math.max(0, right - left))}</strong>
              <small>Planned times</small>
            </div>
            {draft.timing.map((t, i) => (
              <div className="bk-span" key={i}>
                <small>{person(i)}</small>
                <div>
                  <i style={{ left: percent(t.read), width: percent(t.write - t.read) }} />
                  {right > left && (
                    <em style={{ left: percent(left), width: percent(right - left) }} />
                  )}
                  <b style={{ left: percent(t.pay) }} />
                </div>
                <small>{ms(t.write)}</small>
              </div>
            ))}
            <p>
              Stripes show overlap. The marker shows payment authorization. Overlap becomes risky
              when each writer trusts its own earlier read.
            </p>
          </div>
          {draft.timing.map((t, i) => (
            <div className="bk-editor" key={i}>
              <b>{person(i)}</b>
              {(['read', 'pay', 'write'] as const).map((k) => (
                <label key={k}>
                  <span>{k === 'read' ? 'Start' : k === 'pay' ? 'Pay' : 'Write'}</span>
                  <input
                    aria-label={person(i) + ' ' + k}
                    type="range"
                    step={10}
                    min={0}
                    max={Math.min(1500, size)}
                    value={t[k]}
                    onChange={(e) => edit(i, k, e.target.valueAsNumber)}
                  />
                  <small>{ms(t[k])}</small>
                </label>
              ))}
            </div>
          ))}
        </>
      )}
      {(draft.lesson === 3 || draft.extra !== undefined) && (
        <div className="bk-editor">
          <h2>Group booking order</h2>
          <p>
            Asha · {seat(draft.extra !== undefined ? draft.target : draft.target - 1)} →{' '}
            {seat(draft.extra ?? draft.target)}
          </p>
          <div className="lp-row">
            {[true, false].map((v) => (
              <button
                key={String(v)}
                className="btn"
                draggable
                onDragStart={(e) => e.dataTransfer.setData('text/plain', String(v))}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  set({ ...draft, reverse: v, p: { ...draft.p, ordered: false } })
                }}
                aria-pressed={draft.reverse === v && !draft.p.ordered}
                onClick={() => set({ ...draft, reverse: v, p: { ...draft.p, ordered: false } })}
              >
                Dev ·{' '}
                {(v
                  ? [
                      draft.extra ?? draft.target,
                      draft.extra !== undefined ? draft.target : draft.target - 1,
                    ]
                  : [
                      draft.extra !== undefined ? draft.target : draft.target - 1,
                      draft.extra ?? draft.target,
                    ]
                )
                  .map(seat)
                  .join(' → ')}
              </button>
            ))}
          </div>
        </div>
      )}
      <p>
        Find a race tests up to 40 schedules for two buyers on one seat with the draft policy. A
        match opens as an isolated free-play run in C. A clean search is not a proof of safety.
      </p>
    </div>
  )
}
