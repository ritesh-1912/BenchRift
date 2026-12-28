import { useState, useMemo, useRef, useEffect, type CSSProperties } from 'react'
import { ArrowRight, Boxes, Network, Database, Search, Server, Route, Activity } from 'lucide-react'
import { ids, labels, position, size, unit, stable, moved, type Layout } from './placement'
import type { Frame, Run, Request } from './reshuffle'
export const fmt = (n: number) => n.toLocaleString('en-US')
export const ms = (n: number) => fmt(n) + ' ms'
export const pct = (v: number) => +v.toFixed(2) + '%'
export const sku = (k: number) => 'SKU-' + (1042 + k)
export const names = ['Ownership', 'Movement', 'Registry', 'Traffic', 'Trace']
const palette = [
  'var(--purple)',
  'var(--blue)',
  'var(--cache)',
  'var(--scan)',
  'var(--hm-pink)',
  'var(--hm-gold)',
]
export const color = (n: number) => palette[n] ?? 'var(--sub)'
export const owner = (n: number) => labels[n] ?? '–'
const routers = ['East', 'West']
type View = {
  run: Run
  f: Frame
  router: number
  selectRouter: (v: number) => void
  k: number
  choose: (k: number) => void
  now: Layout
  original: Layout
  seek: (at: number) => void
  tab: string
  open: (t: string) => void
  server: number
  inspect: (n: number) => void
  person: number
  follow: (r: Request) => void
}
const point = (turn: number, r: number) => [
  180 + Math.sin(turn * Math.PI * 2) * r,
  180 - Math.cos(turn * Math.PI * 2) * r,
]
const angle = (k: number) => position(k) / unit
const coords = Array.from({ length: size }, (_, k) => point(angle(k), 98 + (k % 29)))
function Ring({ now, original, k, choose, f, router, run, inspect }: View) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [highlight, toggle] = useState(true)
  const keyed = stable(run.input.p)
  const change = moved(original, now)
  const mask = f.routes[router]
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext('2d')!
    const draw = () => {
      const style = getComputedStyle(canvas)
      const tones = palette.map((s) => style.getPropertyValue(s.slice(4, -1)))
      ctx.setTransform(2, 0, 0, 2, 0, 0)
      ctx.clearRect(0, 0, 360, 360)
      if (!keyed) return
      // Plot all products at their fixed positions. Outer band shows current
      // owners and the thin inner band retains the original allocation.
      for (let i = 0; i < size; i++) {
        const n = now.owners[i],
          old = original.owners[i]
        const [x, y] = coords[i]
        ctx.globalAlpha = highlight && change && n === old ? 0.19 : 0.76
        ctx.fillStyle = tones[n] || style.getPropertyValue('--sub')
        ctx.fillRect(x - 1, y - 1, 2, 2)
        ctx.globalAlpha = 0.45
        ctx.fillStyle = tones[old] || style.getPropertyValue('--sub')
        const a = point(angle(i), 89)
        ctx.fillRect(a[0], a[1], 1.25, 1.25)
      }
    }
    draw()
    const app = canvas.closest('.app')
    const watch = new MutationObserver(draw)
    if (app) watch.observe(app, { attributes: true, attributeFilter: ['class'] })
    return () => watch.disconnect()
  }, [now, original, highlight, change, keyed])
  const isRing = run.input.p.method === 'Consistent hashing'
  const [x, y] = point(angle(k), 134)
  const order = ids(mask)
  const marks = new Map<number, number>()
  for (const [i, n] of order.entries()) {
    let tick = isRing ? run.input.p.points[n] : ((i + 0.5) * 100) / order.length
    while (
      [...marks.values()].some((a) => Math.min(Math.abs(tick - a), 100 - Math.abs(tick - a)) < 4)
    )
      tick = (tick + 1) % 100
    marks.set(n, tick)
  }
  return (
    <div className="hm-disc">
      <canvas aria-hidden="true" width="720" height="720" ref={ref} />
      <svg
        viewBox="0 0 360 360"
        role="img"
        aria-label={
          keyed
            ? fmt(change) +
              ' of 10,000 products changed server. ' +
              sku(k) +
              ' routes to ' +
              owner(now.owners[k])
            : 'Request-based routing has no permanent owner.'
        }
        onClick={(e) => {
          if (!keyed) return
          const box = e.currentTarget.getBoundingClientRect()
          const a =
            (Math.atan2(e.clientX - box.x - box.width / 2, box.y + box.height / 2 - e.clientY) /
              (Math.PI * 2) +
              1) %
            1
          let best = 0,
            d = 2
          for (let i = 0; i < size; i++) {
            const diff = Math.abs(angle(i) - a),
              gap = Math.min(diff, 1 - diff)
            if (gap < d) {
              best = i
              d = gap
            }
          }
          choose(best)
        }}
      >
        <circle cx="180" cy="180" r="133" fill="none" stroke="var(--rail)" strokeDasharray="1 5" />
        {isRing &&
          now.tokens.map(({ n, x }, i) => {
            const [u, v] = point(x / unit, 135),
              [a, b] = point(x / unit, 140)
            return <line key={i} x1={u} y1={v} x2={a} y2={b} stroke={color(n)} strokeWidth="1.5" />
          })}
        {keyed && change > 0 && (
          <g key={mask + '-' + router} className="hm-flight" aria-hidden="true">
            {order.flatMap((n) => {
              const [endX, endY] = point(marks.get(n)! / 100, 157)
              const dots = []
              for (let j = 0; j < size && dots.length < 10; j++) {
                if (now.owners[j] !== n || original.owners[j] === n) continue
                const [a, b] = coords[j]
                dots.push(
                  <circle
                    key={j}
                    cx={a}
                    cy={b}
                    r="2.8"
                    fill={color(n)}
                    style={
                      {
                        '--dx': endX - a + 'px',
                        '--dy': endY - b + 'px',
                        animationDelay: dots.length * 40 + 'ms',
                      } as CSSProperties
                    }
                  />,
                )
              }
              return dots
            })}
          </g>
        )}
        {keyed && (
          <>
            <line
              x1={point(angle(k), 84)[0]}
              y1={point(angle(k), 84)[1]}
              x2={x}
              y2={y}
              stroke="var(--text)"
              strokeWidth="2"
            />
            <circle cx={x} cy={y} r="5" fill="var(--text)" stroke="var(--bg)" strokeWidth="2" />
          </>
        )}
        {order.map((n) => {
          const [a, b] = point(marks.get(n)! / 100, 157)
          return (
            <g
              key={n}
              transform={'translate(' + a + ' ' + b + ')'}
              onClick={(e) => {
                e.stopPropagation()
                inspect(n)
              }}
            >
              <circle
                r="15"
                fill="var(--panel)"
                stroke={color(n)}
                strokeWidth={n === now.owners[k] ? 3 : 1.3}
              />
              <text y="5" textAnchor="middle" fill={color(n)} fontSize="14" fontWeight="600">
                {owner(n)}
              </text>
            </g>
          )
        })}
      </svg>
      <div className="hm-core">
        <small>{routers[router]} router</small>
        <strong>{keyed ? fmt(change) : fmt(f.incoming * 10)}</strong>
        <small>{keyed ? 'keys moved' : 'requests / s'}</small>
        {keyed && (
          <button className="btn" onClick={() => toggle(!highlight)} aria-pressed={highlight}>
            Highlight
          </button>
        )}
      </div>
    </div>
  )
}
function Product({ k, choose, now, original, run, open }: View) {
  const [value, set] = useState(String(k + 1042))
  useEffect(() => set(String(k + 1042)), [k])
  const p = run.input.p
  const key = stable(p)
  return (
    <div className="hm-product">
      <form
        className="lp-row"
        onSubmit={(e) => {
          e.preventDefault()
          choose(+value - 1042)
        }}
      >
        <label>
          SKU{' '}
          <input
            type="number"
            aria-label="Product number"
            value={value}
            required
            min={1042}
            max={11041}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <button className="icon" aria-label="Find product">
          <Search />
        </button>
      </form>
      <span className="lp-row">
        <b style={{ color: color(original.owners[k]) }}>
          {key ? 'Server ' + owner(original.owners[k]) : 'Dynamic'}
        </b>
        <ArrowRight />
        <b style={{ color: color(now.owners[k]) }}>
          {key ? 'Server ' + owner(now.owners[k]) : 'Per request'}
        </b>
      </span>
      <button className="btn" onClick={() => open('Trace')}>
        Follow {sku(k)} <Route />
      </button>
    </div>
  )
}
function Ownership(v: View) {
  const { f, now, original, run, router, server, inspect } = v
  const keyed = stable(run.input.p)
  const visible = ids(
    f.routes[router] |
      f.real |
      run.startMask |
      run.input.actions.reduce((m, a) => m | (1 << a.n), 0),
  )
  return (
    <>
      <div className="hm-split">
        <div className="hm-orbit">
          <Ring {...v} />
          <p>
            {keyed
              ? 'Inner ring · original   /   Outer · current   /   Dot · selected SKU'
              : 'Requests choose a server on arrival.'}
          </p>
        </div>
        <div className="hm-list">
          <div className="hm-between">
            <h2>
              <Server /> Server pool
            </h2>
            <small>{ids(f.real).length} ready</small>
          </div>
          {visible.map((n) => (
            <button
              key={n}
              onClick={() => inspect(n)}
              aria-pressed={n === server}
              style={{ '--node': color(n) } as CSSProperties}
            >
              <strong>{owner(n)}</strong>
              <span>
                <span className="hm-between">
                  <b>{run.input.design?.names[n] ?? 'Server ' + owner(n)}</b>
                  <small>{f.state[n]}</small>
                </span>
                <span className="hm-track">
                  <i
                    style={{
                      width:
                        (keyed
                          ? now.counts[n] / 100
                          : Math.min(100, (f.active[n] * 1000) / run.rates[n])) + '%',
                    }}
                  />
                </span>
                <small>
                  {keyed ? fmt(now.counts[n]) + ' keys' : 'Sent ' + f.load[n]} · {f.waiting[n]}{' '}
                  queued · {fmt(f.load[n] * 10)}/s
                </small>
              </span>
            </button>
          ))}
          <p>
            <b>Server {owner(server)}</b> · {fmt(f.cached[server])} cached ·{' '}
            {fmt(run.rates[server])}/s capacity
            {keyed ? ' · ' + fmt(original.counts[server]) + ' original keys' : ''}
          </p>
        </div>
      </div>
      <Product {...v} />
    </>
  )
}
function Movement(v: View) {
  const { original, now, k, choose, run, open } = v
  const cells = useMemo(() => {
    const res = Array.from({ length: 6 }, () => Array.from({ length: 6 }, () => [] as number[]))
    for (let i = 0; i < size; i++)
      if (now.owners[i] >= 0 && original.owners[i] >= 0)
        res[original.owners[i]][now.owners[i]].push(i)
    return res
  }, [now, original])
  const [page, setPage] = useState(0)
  if (!stable(run.input.p) || now.owners[0] < 0)
    return (
      <div className="hm-pad">
        <p>
          Movement needs a key-based policy and at least one known server. Open Traffic for
          request-based decisions.
        </p>
      </div>
    )
  const from = original.owners[k],
    to = now.owners[k],
    keys = cells[from][to]
  const slice = Math.min(page, Math.floor((keys.length - 1) / 16))
  return (
    <div className="hm-pad">
      <h2>Original owner → Current owner</h2>
      <p>
        Select a count to see its products. Diagonal cells kept the same owner. Copies stay in
        memory unless the machine stops or they expire.
      </p>
      <div
        className="hm-matrix"
        style={{
          gridTemplateColumns: 'repeat(' + (now.counts.filter(Boolean).length + 1) + ',1fr)',
        }}
      >
        <small>From</small>
        {now.counts.map(
          (count, n) =>
            !!count && (
              <b key={n} style={{ color: color(n) }}>
                {owner(n)}
              </b>
            ),
        )}
        {original.counts.flatMap((count, n) =>
          count
            ? [
                <b key={'n' + n} style={{ color: color(n) }}>
                  {owner(n)}
                </b>,
                ...cells[n].map(
                  (entries, j) =>
                    !!now.counts[j] && (
                      <button
                        className="btn"
                        key={n + '-' + j}
                        disabled={!entries.length}
                        aria-pressed={from === n && to === j}
                        onClick={() => {
                          choose(entries[0])
                          setPage(0)
                        }}
                        aria-label={owner(n) + ' to ' + owner(j) + ' · ' + entries.length + ' keys'}
                      >
                        {entries.length}
                      </button>
                    ),
                ),
              ]
            : [],
        )}
      </div>
      <div className="hm-between">
        <strong>
          {owner(from)} → {owner(to)} · {fmt(keys.length)} keys
        </strong>
        <div className="lp-row">
          <button className="btn" disabled={!slice} onClick={() => setPage(slice - 1)}>
            Previous
          </button>
          <button
            className="btn"
            disabled={(slice + 1) * 16 >= keys.length}
            onClick={() => setPage(slice + 1)}
          >
            Next
          </button>
        </div>
      </div>
      <div className="hm-keys">
        {keys.slice(slice * 16, slice * 16 + 16).map((i) => (
          <button
            key={i}
            className="btn"
            aria-pressed={i === k}
            onClick={() => {
              choose(i)
              open('Trace')
            }}
          >
            {1042 + i}
          </button>
        ))}
      </div>
      <Product {...v} />
    </div>
  )
}
function Registry({ run, f, seek }: View) {
  const bit = (m: number, n: number) => (m & (1 << n) ? 'Yes' : '–')
  return (
    <div className="hm-pad">
      <h2>Who knows about each server?</h2>
      <p>
        Health is what actually happened. The registry is the directory. East and West hold their
        own copies and can exclude failed servers locally.
      </p>
      <div className="hm-reg">
        <b>Node</b>
        <b>Health</b>
        <b>Beat</b>
        <b>Listed</b>
        <b>East</b>
        <b>West</b>
        {f.state.flatMap((s, n) => [
          <strong key={n} style={{ color: color(n) }}>
            {owner(n)}
          </strong>,
          <span key={'s' + n}>{s}</span>,
          <span key={'b' + n}>
            {!f.heartbeat[n] && s === 'Offline' ? '–' : f.heartbeat[n] / 1000 + 's'}
          </span>,
          ...[f.registry, ...f.routes].map((mask, i) => (
            <span key={n + '-' + i} className={bit(mask, n) !== bit(f.real, n) ? 'lp-red' : ''}>
              {bit(mask, n)}
            </span>
          )),
        ])}
      </div>
      <p>
        Beat shows the last heartbeat. Two missed beats remove a crashed server. {fmt(f.delta)}{' '}
        primary assignments differ between routers.
      </p>
      <div className="hm-between">
        <h2>Discovery history</h2>
        <button className="btn" disabled={run.firstSplit < 0} onClick={() => seek(run.firstSplit)}>
          First disagreement
        </button>
      </div>
      <div className="hm-events">
        {run.events.map((e, i) => (
          <button key={i} onClick={() => seek(e.at)} aria-pressed={f.at === e.at}>
            <small>{ms(e.at)}</small>
            {e.text}
          </button>
        ))}
        {!run.events.length && <p>Membership stays fixed in this replay.</p>}
      </div>
    </div>
  )
}
function Traffic({ f, run, follow }: View) {
  const requests = run.visits.filter((r) => r.at === f.at)
  return (
    <div className="hm-pad">
      <h2>
        <Activity /> Traffic at {ms(f.at)}
      </h2>
      <p>
        Each step covers 100 ms. A server processes up to one tenth of its per-second limit in each
        step. The database admits {run.input.p.db / 10} reads per step.
      </p>
      {run.rates.map(
        (rate, n) =>
          (f.state[n] !== 'Offline' || f.load[n] > 0) && (
            <div key={n} className="hm-flow">
              <b style={{ color: color(n) }}>{owner(n)}</b>
              <span className="hm-track">
                <i
                  style={{
                    background: color(n),
                    width: Math.min(100, (f.active[n] * 1000) / rate) + '%',
                  }}
                />
              </span>
              <small>
                {f.active[n]} / {rate / 10} served · {f.waiting[n]} waiting
              </small>
            </div>
          ),
      )}
      <p>
        DB · {f.demand} new reads · {f.reads} started · {f.queue} waiting
      </p>
      <div className="hm-between">
        <h2>Incoming requests</h2>
        <small>{requests.length} arrivals</small>
      </div>
      <div className="hm-events">
        {requests.map((r) => (
          <button key={r.id} onClick={() => follow(r)}>
            <small>#{r.id}</small>
            {sku(r.k)} · {routers[r.router]} → {owner(r.n)} ·{' '}
            {r.failed ? 'Failed' : r.db >= 0 ? 'Miss' : 'Hit'} · {ms(r.end - r.at)}
          </button>
        ))}
      </div>
    </div>
  )
}
function Trace(v: View) {
  const { run, k, person, follow, now, f, router } = v
  const rows = useMemo(() => run.visits.filter((r) => r.k === k), [run, k])
  const r = rows.find((r) => r.id === person) ?? rows.find((r) => r.at >= f.at) ?? rows.at(-1)
  const start = Math.max(0, rows.indexOf(r!) - 25)
  const p = run.input.p
  const mask = f.routes[router],
    pool = ids(mask)
  const rule = !pool.length
    ? 'No eligible server.'
    : p.method === 'Modulo'
      ? fmt(position(k)) +
        ' divided by ' +
        pool.length +
        ' leaves remainder ' +
        (position(k) % pool.length) +
        '. Count from zero in ' +
        pool.map(owner).join(', ') +
        '.'
      : p.method === 'Consistent hashing'
        ? 'Walk clockwise from ' +
          pct(100 * angle(k)) +
          ' around the ring to the next token on ' +
          owner(now.owners[k]) +
          '.'
        : p.method === 'Rendezvous'
          ? 'Each eligible server scores this key. The highest score belongs to ' +
            owner(now.owners[k]) +
            '.'
          : 'This policy chooses a destination for each arrival.'
  return (
    <div className="hm-pad">
      <Product {...v} />
      <h2>
        {routers[router]} at {ms(f.at)}
      </h2>
      <p>{rule}</p>
      <div className="lp-row">
        {['First miss', 'First failure', 'Slowest'].map((name, i) => {
          const target =
            i === 0
              ? rows.find((r) => r.db >= 0)
              : i === 1
                ? run.visits.find((r) => r.failed)
                : rows.reduce<Request | undefined>(
                    (a, b) => (!a || b.end - b.at > a.end - a.at ? b : a),
                    undefined,
                  )
          return (
            <button
              className="btn"
              key={name}
              disabled={!target}
              onClick={() => target && follow(target)}
            >
              {name}
            </button>
          )
        })}
      </div>
      {r ? (
        <>
          <h2>
            BR-{r.id} · {ms(r.end - r.at)} ·{' '}
            {r.failed ? 'Failed' : r.db >= 0 ? 'Cache miss' : 'Cache hit'}
          </h2>
          <p>
            {ms(r.at)} · {routers[r.router]} knows{' '}
            {ids(r.mask).map(owner).join(', ') || 'no servers'}. {r.reason} → {owner(r.n)}.{' '}
            {r.db >= 0
              ? 'The destination needs a fresh database lookup.'
              : !r.failed
                ? 'A copy is already in local memory.'
                : ''}
          </p>
          {[
            [r.at, r.start < 0 ? r.end : r.start, 'Server wait'],
            [r.start, r.db, 'Database wait'],
            [
              r.db >= 0 ? r.db : r.start,
              r.end,
              r.failed ? 'Failed' : r.db >= 0 ? 'Database read' : 'Memory hit',
            ],
          ].map(
            ([a, b, title], i) =>
              +a >= 0 &&
              +b > +a && (
                <div className="hm-trace" key={i}>
                  <span>{title}</span>
                  <span className="hm-track">
                    <i
                      style={{
                        background: color(i),
                        width: ((+b - +a) * 100) / (r.end - r.at) + '%',
                        marginLeft: ((+a - r.at) * 100) / (r.end - r.at) + '%',
                      }}
                    />
                  </span>
                  <small>{ms(+b - +a)}</small>
                </div>
              ),
          )}
          <div className="hm-events">
            {rows.slice(start, start + 60).map((q) => (
              <button key={q.id} aria-pressed={q.id === r.id} onClick={() => follow(q)}>
                <small>{ms(q.at)}</small>BR-{q.id} · {routers[q.router]} → {owner(q.n)} ·{' '}
                {ms(q.end - q.at)}
              </button>
            ))}
          </div>
        </>
      ) : (
        <p>No shopper asked for this product. Try SKU-1042.</p>
      )}
    </div>
  )
}
export function Stage(v: View) {
  const { f, open, tab, router, selectRouter, run } = v
  return (
    <>
      <div className="hm-path">
        {[
          [Boxes, fmt(f.incoming * 10) + '/s', 'Traffic'],
          [Network, routers[router] + ' router', 'Registry'],
          [Server, ids(f.routes[router]).length + ' servers', 'Ownership'],
          [Database, fmt(f.queue) + ' waiting', 'Traffic'],
        ].map(([Icon, label, target], i) => (
          <button className="btn" key={i} onClick={() => open(String(target))}>
            <Icon />
            {String(label)}
          </button>
        ))}
      </div>
      <div className="hm-between hm-nav">
        <div className="lp-row lp-tabs">
          {names.map((n) => (
            <button key={n} onClick={() => open(n)} aria-pressed={tab === n}>
              {n}
            </button>
          ))}
        </div>
        <select
          aria-label="Router viewpoint"
          value={router}
          onChange={(e) => selectRouter(+e.target.value)}
        >
          {routers.map((s, i) => (
            <option key={s} value={i}>
              {s} router
            </option>
          ))}
        </select>
      </div>
      {tab === 'Ownership' ? (
        <Ownership {...v} />
      ) : tab === 'Registry' ? (
        <Registry {...v} />
      ) : tab === 'Movement' ? (
        <Movement {...v} />
      ) : tab === 'Traffic' ? (
        <Traffic {...v} />
      ) : (
        <Trace {...v} />
      )}
      <Trend run={run} f={f} seek={v.seek} />
    </>
  )
}
function Trend({ run, f, seek }: Pick<View, 'run' | 'f' | 'seek'>) {
  const [view, set] = useState<'demand' | 'queue' | 'delta'>('demand')
  const peak = Math.max(...run.frames.map((t) => t[view]), 1)
  const width = Math.ceil(run.frames.length / 180)
  const chart = useMemo(
    () =>
      run.frames
        .filter((_, i) => i % width === 0)
        .map((s, i) => ({
          ...s,
          [view]: Math.max(...run.frames.slice(i * width, (i + 1) * width).map((v) => v[view])),
        })),
    [run, width, view],
  )
  return (
    <div className="hm-trend">
      <div className="hm-between">
        <div className="lp-row lp-tabs">
          {(['demand', 'queue', 'delta'] as const).map((v, i) => (
            <button key={v} aria-pressed={view === v} onClick={() => set(v)}>
              {['DB demand', 'DB queue', 'Disputed keys'][i]}
            </button>
          ))}
        </div>
        <small>Per step · {fmt(f[view])} now</small>
      </div>
      <div
        className="hm-plot"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          seek(Math.floor(((e.clientX - rect.x) / rect.width) * run.frames.length) * 100)
        }}
      >
        {chart.map((s) => (
          <i
            key={s.at}
            className={Math.floor(f.at / (width * 100)) * width * 100 === s.at ? 'hm-cursor' : ''}
            style={{ height: Math.max(2, (s[view] / peak) * 100) + '%' }}
          />
        ))}
      </div>
      <div className="hm-between">
        <small>0 s</small>
        <small>
          {run.events.filter((e) => e.at <= f.at).at(-1)?.text ?? 'Starting with warm copies'}
        </small>
        <small>{run.frames.at(-1)!.at / 1000} s</small>
      </div>
    </div>
  )
}
