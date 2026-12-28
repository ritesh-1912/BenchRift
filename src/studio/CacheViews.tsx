import { useMemo, useState } from 'react'
import {
  ArrowRight,
  Database,
  HardDrive,
  Layers3,
  Server,
  Store,
  Users,
  Pin,
  Search,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import {
  cacheTrace,
  price,
  stores,
  kb,
  sku,
  pct,
  type CacheRun,
  type Snapshot,
  type Entry,
  type Action,
  type Visit,
} from './cacheModel'
import { Waterfall } from './TraceViews'
import { full, ms } from './tracing'
import { Shoe } from './ConsistencyLab'
import { fmt, mb, rupees } from './CacheControls'

export const views = ['Memory', 'Follow this key', 'Database', 'Storefront', 'Trace Lab'] as const
export type View = (typeof views)[number]
export type Context = {
  run: CacheRun
  s: Snapshot
  t: number
  k: number
  node: number
  choose: (k: number) => void
  layer: (n: number) => void
  view: (v: View) => void
  seek: (t: number) => void
  act: (type: Action['type']) => void
  pin: (txt: string) => void
  person: Visit
  follow: (v: Visit) => void
  busy: boolean
}
const status = (e: Entry | undefined, v: number, t: number, busy: boolean) => {
  if (busy) return 'Loading'
  if (!e) return 'Empty'
  if (e.v !== v) return 'Stale'
  if (e.until <= t) return 'Expired'
  if (e.until - t <= 500) return 'Expiring'
  return 'Fresh'
}
const states = ['Fresh', 'Expiring', 'Expired', 'Stale', 'Loading', 'Empty']
export function Path({ ctx }: { ctx: Context }) {
  const { run, s, view } = ctx
  const p = run.input.p
  const nodes = [
    [Users, 'Shoppers', fmt(run.stats.total) + ' total', 'Storefront'],
    [Server, 'API', p.read === 'Cache-aside' ? 'Loads on miss' : 'Forwards reads', 'Trace Lab'],
    [Layers3, p.topology, fmt(s.mem.size) + ' copies', 'Memory'],
    [Database, 'Database', s.running + ' / ' + run.slots + ' busy', 'Database'],
  ] as const
  return (
    <div className="ca-path">
      {nodes.map(([Icon, name, value, tab]) => (
        <button
          key={name}
          onClick={() => view(tab)}
          className={tab === 'Database' && s.waiting ? 'hot' : ''}
        >
          <Icon />
          <span>
            {name}
            <small>{value}</small>
          </span>
        </button>
      ))}
    </div>
  )
}
export function Memory({ ctx }: { ctx: Context }) {
  const { run, s, t, k, node, choose, layer, view } = ctx
  const [sort, order] = useState('Key'),
    [page, go] = useState(Math.floor(k / 100))
  const size = 100
  const ids = useMemo(() => {
    const all = Array.from({ length: run.size }, (_, i) => i)
    const rank = (n: number) => {
      const e = s.mem.get(n * 4 + node)
      return sort === 'Popularity'
        ? -(e?.count ?? 0)
        : sort === 'Size'
          ? e
            ? -kb(n)
            : 0
          : (e?.until ?? Infinity)
    }
    if (sort !== 'Key') all.sort((a, b) => rank(a) - rank(b))
    return all
  }, [run, s, node, sort])
  const first = Math.min(page * size, Math.floor((ids.length - 1) / size) * size)
  const selected = s.mem.get(k * 4 + node),
    v = s.db.get(k) ?? 17
  const live = run.reads.filter((q) => q.k === k && q.at <= t && q.end > t)
  const info = status(selected, v, t, s.busy.has(k))
  return (
    <div className="ca-memory">
      <div className="ca-pad">
        <div className="lp-row ca-gridbar">
          <h2>
            <HardDrive />
            Cache memory
          </h2>
          <select aria-label="Memory layer" value={node} onChange={(e) => layer(+e.target.value)}>
            {run.layers.map((n) => (
              <option key={n} value={n}>
                {stores[n]}
              </option>
            ))}
          </select>
          <select
            aria-label="Sort entries"
            value={sort}
            onChange={(e) => {
              order(e.target.value)
              go(0)
            }}
          >
            {['Key', 'Popularity', 'Size', 'Expiry'].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </div>
        <div className="ca-cells">
          {ids.slice(first, first + size).map((i) => {
            const entry = s.mem.get(i * 4 + node),
              state = status(entry, s.db.get(i) ?? 17, t, s.busy.has(i))
            const title =
              sku(i) +
              ' · ' +
              state +
              (entry ? ' · v' + entry.v + ' · ' + entry.count + ' hits' : '')
            return (
              <button
                key={i}
                aria-pressed={i === k}
                aria-label={title}
                title={title}
                data-state={state}
                onClick={() => choose(i)}
              >
                {1042 + i}
              </button>
            )
          })}
        </div>
        <div className="ca-key">
          {states.map((state) => (
            <small key={state}>
              <i data-state={state} />
              {state}
            </small>
          ))}
        </div>
        <div className="lp-row ca-pages">
          <button
            className="icon"
            disabled={first === 0}
            aria-label="Previous keys"
            onClick={() => go(page - 1)}
          >
            <ChevronLeft />
          </button>
          <small>
            {fmt(first + 1)}–{fmt(Math.min(run.size, first + size))} of {fmt(run.size)}
          </small>
          <button
            className="icon"
            aria-label="Next keys"
            disabled={first + size >= run.size}
            onClick={() => go(page + 1)}
          >
            <ChevronRight />
          </button>
          <form
            className="lp-row"
            onSubmit={(e) => {
              e.preventDefault()
              const key = Number(new FormData(e.currentTarget).get('key')) - 1042
              choose(key)
              order('Key')
              go(Math.floor(key / size))
            }}
          >
            <input
              key={k}
              aria-label="Product number"
              type="number"
              required
              min={1042}
              max={1041 + run.size}
              defaultValue={1042 + k}
              name="key"
            />
            <button className="icon" aria-label="Find product">
              <Search />
            </button>
          </form>
        </div>
      </div>
      <div className="ca-item ca-pad">
        <small>
          {stores[node]} · {info}
        </small>
        <h2>{sku(k)}</h2>
        <strong>{selected ? rupees(price(k, selected.v)) : 'No copy'}</strong>
        <div className="ca-meter">
          <i
            style={{
              width: !selected
                ? '0'
                : Math.max(
                    0,
                    (100 * (selected.until - t)) / Math.max(1, selected.until - selected.at),
                  ) + '%',
            }}
          />
        </div>
        <small>
          {selected ? ms(Math.max(0, selected.until - t)) + ' remaining' : 'Waiting for a fill'}
        </small>
        <dl>
          {[
            ['Database', rupees(price(k, v))],
            ['Versions', (selected ? 'v' + selected.v : '—') + ' / v' + v],
            ['Size', selected ? kb(k) + ' KB' : '—'],
            ['Hits', fmt(selected?.count ?? 0)],
            ['In flight', fmt(live.length)],
            ['Created', selected ? ms(selected.at) : '—'],
            ['Last hit', selected?.count ? ms(selected.last) : '—'],
          ].map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <button className="btn" onClick={() => view('Follow this key')}>
          Follow key <ArrowRight />
        </button>
      </div>
    </div>
  )
}

export function Track({ ctx }: { ctx: Context }) {
  const { run, t, k, s, seek, layer, pin } = ctx
  const history = useMemo(() => run.events.filter((e) => e.k === k && !e.touch), [run, k])
  const [offset, move] = useState(0)
  const from = Math.min(offset, Math.max(history.length - 1, 0))
  const truth = s.db.get(k) ?? 17
  return (
    <div className="ca-pad ca-stack">
      <div className="lp-row">
        <h2>
          {sku(k)} · Copies at {ms(t)}
        </h2>
        <button
          className="btn"
          onClick={() =>
            pin(
              sku(k) +
                ' at ' +
                ms(t) +
                ' · DB v' +
                truth +
                ' · ' +
                run.layers
                  .map(
                    (n) =>
                      stores[n] +
                      ' ' +
                      (s.mem.get(k * 4 + n) ? 'v' + s.mem.get(k * 4 + n)!.v : 'empty'),
                  )
                  .join(' · '),
            )
          }
        >
          <Pin /> Pin evidence
        </button>
      </div>
      <div className="ca-copies">
        {[-1, ...run.layers].map((n) => {
          const e = s.mem.get(k * 4 + n),
            v = n === -1 ? truth : e?.v
          return (
            <button
              key={n}
              disabled={n < 0}
              className={v && v !== truth ? 'hot' : ''}
              onClick={() => {
                layer(n)
                ctx.view('Memory')
              }}
            >
              <small>{stores[n] ?? 'Database'}</small>
              <strong>{v ? rupees(price(k, v)) : 'Empty'}</strong>
              <small>
                {v
                  ? 'v' +
                    v +
                    (v !== truth ? ' · Outdated' : e && e.until <= t ? ' · Expired' : ' · Current')
                  : 'No copy'}
              </small>
            </button>
          )
        })}
      </div>
      <p>
        Full history · Select an event to inspect its time. The simulator compares copies with the
        database. Each cache learns about a change only when its update arrives.
      </p>
      <div className="ca-log">
        {history.slice(from, from + 8).map((e, i) => (
          <button key={i} onClick={() => seek(e.at)} aria-pressed={t === e.at}>
            <b>{ms(e.at)}</b>
            <span>{stores[e.node] ?? 'Database'}</span>
            <span>
              {e.label}
              {e.v ? ' · v' + e.v : ''}
            </span>
          </button>
        ))}
      </div>
      {!history.length && <p>This product has no recorded copies yet.</p>}
      {history.length > 8 && (
        <div className="lp-row">
          <button className="btn" disabled={!from} onClick={() => move(Math.max(0, from - 8))}>
            Previous events
          </button>
          <button
            className="btn"
            disabled={from + 8 >= history.length}
            onClick={() => move(from + 8)}
          >
            More events
          </button>
          <button className="btn" onClick={() => move(Math.max(0, history.length - 8))}>
            Latest
          </button>
        </div>
      )}
    </div>
  )
}

export function DatabaseView({ ctx }: { ctx: Context }) {
  const { run, k, t, seek, s } = ctx
  const rows = run.reads.filter((q) => q.k === k)
  const [filter, show] = useState('All')
  const filtered = rows.filter(
    (q) =>
      filter === 'All' ||
      (filter === 'Active' ? q.at <= t && q.end > t : filter === 'Failed' ? q.failed : q.duplicate),
  )
  const [page, move] = useState(0),
    start = Math.min(page * 8, Math.max(0, Math.floor((filtered.length - 1) / 8) * 8))
  return (
    <div className="ca-pad ca-stack">
      <div className="lp-row">
        <h2>
          {sku(k)} · {fmt(rows.length)} database reads
        </h2>
        <select
          aria-label="Filter reads"
          value={filter}
          onChange={(e) => {
            show(e.target.value)
            move(0)
          }}
        >
          {['All', 'Active', 'Failed', 'Duplicate'].map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
      </div>
      <p>
        {fmt(rows.filter((q) => q.duplicate).length)} overlapping lookups ·{' '}
        {fmt(rows.reduce((a, q) => a + q.joined, 0))} callers joined a refresh · {fmt(s.waiting)}{' '}
        queued across all products now.
      </p>
      <div className="ca-log">
        {filtered.slice(start, start + 8).map((q) => (
          <button key={q.id} onClick={() => seek(q.start)} aria-pressed={q.start <= t && t < q.end}>
            <b>
              #{q.id + 1} · {ms(q.start)}
            </b>
            <span>{q.failed ? 'Failed' : q.purpose + ' · v' + q.v}</span>
            <span>
              {ms(q.start - q.at)} in line · {q.joined} joined
            </span>
          </button>
        ))}
      </div>
      {!filtered.length && <p>No matching reads for this key.</p>}
      {filtered.length > 8 && (
        <div className="lp-row">
          <button className="btn" disabled={!start} onClick={() => move(page - 1)}>
            Earlier reads
          </button>
          <small>
            {start + 1} / {filtered.length}
          </small>
          <button
            className="btn"
            disabled={start + 8 >= filtered.length}
            onClick={() => move(page + 1)}
          >
            Later reads
          </button>
        </div>
      )}
    </div>
  )
}
export function Shopper({ ctx, trace }: { ctx: Context; trace: boolean }) {
  const { run, person: r, seek, follow, view, pin } = ctx
  const [selected, select] = useState('root'),
    [cart, add] = useState(false),
    [review, check] = useState(false)
  const tr = cacheTrace(run, r)
  const stale = r.v > 0 && r.v !== r.truth
  return (
    <>
      <div className="ca-pad ca-stack">
        <div className="lp-row ca-find">
          <form
            className="lp-row"
            onSubmit={(e) => {
              e.preventDefault()
              follow(run.visits[Number(new FormData(e.currentTarget).get('request')) - 1])
            }}
          >
            <input
              key={r.id}
              type="number"
              aria-label="Request ID"
              name="request"
              min={1}
              max={run.visits.length}
              defaultValue={r.id}
              required
            />
            <button className="btn">Find request</button>
          </form>
          {(
            [
              ['First stale', run.visits.find((v) => v.v && v.v !== v.truth)],
              ['First late', run.visits.find((v) => v.end - v.at > 500)],
              ['First checkout', run.visits.find((v) => v.checkout)],
              [
                'Selected key',
                run.visits.find((v) => v.k === ctx.k && v.at >= ctx.t) ??
                  run.visits.find((v) => v.k === ctx.k),
              ],
            ] as const
          ).map(([name, v]) => (
            <button className="btn" key={name} disabled={!v} onClick={() => v && follow(v)}>
              {name}
            </button>
          ))}
        </div>
        <p>
          BR-{r.id} · {sku(r.k)} · {stores[r.node]} · {r.source} · Arrived at {ms(r.at)} · Reply at{' '}
          {ms(r.end)}
        </p>
        {!trace && (
          <div className="ca-shop">
            <div className="ca-shopcard">
              <h2>
                <Store />
                Rift Store
              </h2>
              <div className="lp-product">
                <Shoe />
                <span>
                  {r.k === 0 ? 'Midnight Runner' : sku(r.k)}
                  <strong>{r.v ? rupees(price(r.k, r.v)) : 'Unavailable'}</strong>
                </span>
              </div>
              <button
                className="btn primary"
                disabled={!r.v || review}
                onClick={() => (cart ? check(true) : add(true))}
              >
                {review ? 'Checkout reviewed' : cart ? 'Try checkout' : 'Add to cart'}
              </button>
              {review && (
                <p role="status">
                  {r.checkout ??
                    (run.input.p.verify && stale
                      ? 'Confirm new price ' + rupees(price(r.k, r.truth))
                      : stale
                        ? 'Would charge the old price'
                        : 'Price matches')}{' '}
                  · Preview only
                </p>
              )}
            </div>
            <div className="ca-stack">
              <h2>At reply time</h2>
              <strong className={stale || !r.v ? 'lp-red' : 'lp-green'}>
                {!r.v ? 'Refresh failed' : stale ? 'Price mismatch' : 'Price matches'}
              </strong>
              <p>
                Database v{r.truth} · {rupees(price(r.k, r.truth))}.{' '}
                {r.checkout
                  ? 'Scripted checkout · ' + r.checkout + '. Stock before purchase ' + r.stock + '.'
                  : 'Previewing checkout leaves the replay unchanged.'}
              </p>
              <button className="btn" onClick={() => view('Trace Lab')}>
                Trace request <ArrowRight />
              </button>
            </div>
          </div>
        )}
      </div>
      {trace && (
        <Waterfall
          scope={{
            r: tr,
            lens: full,
            list: tr.spans,
            t: ctx.t,
            selected,
            pick: (v) => {
              select(v.key)
              seek(v.start)
            },
            pin: (v) => pin('BR-' + r.id + ' · ' + v.label),
          }}
        />
      )}
    </>
  )
}

export function Trend({ ctx }: { ctx: Context }) {
  const { run, t, seek } = ctx
  const [metric, set] = useState<'DB reads' | 'Fresh hits' | 'Stale replies'>('DB reads')
  const bins = useMemo(() => {
    const cells = Array.from({ length: 100 }, () => ({ total: 0, hits: 0, stale: 0, reads: 0 }))
    const at = (ms: number) => cells[Math.min(99, Math.floor((ms / run.end) * 100))]
    for (const v of run.visits) {
      const cell = at(v.end)
      cell.total++
      if (v.v && v.v !== v.truth) cell.stale++
      if (v.v === v.truth && v.source.endsWith('hit')) cell.hits++
    }
    for (const r of run.reads) at(r.at).reads++
    return cells
  }, [run])
  const vals = bins.map((b) =>
    metric === 'DB reads'
      ? b.reads
      : metric === 'Fresh hits'
        ? (100 * b.hits) / Math.max(1, b.total)
        : b.stale,
  )
  const max = Math.max(0, ...vals)
  return (
    <div className="ca-trend">
      <div className="lp-row">
        {(['DB reads', 'Fresh hits', 'Stale replies'] as const).map((v) => (
          <button key={v} aria-pressed={metric === v} onClick={() => set(v)}>
            {v}
          </button>
        ))}
        <small>
          Peak {metric === 'Fresh hits' ? pct(max) : fmt(max)} · {+(run.end / 100).toFixed(1)} ms
          bins
        </small>
      </div>
      <div
        className="ca-bars"
        aria-hidden="true"
        onClick={(e) => {
          const box = e.currentTarget.getBoundingClientRect()
          seek(Math.round(((e.clientX - box.left) / box.width) * run.end))
        }}
      >
        {vals.map((v, i) => (
          <i key={i} style={{ height: (100 * v) / Math.max(1, max) + '%' }} />
        ))}
        <em style={{ left: (100 * t) / run.end + '%' }} />
      </div>
    </div>
  )
}
