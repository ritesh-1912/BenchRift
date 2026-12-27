import { useMemo, useState } from 'react'
import {
  Activity,
  Boxes,
  ChevronRight,
  CreditCard,
  Database,
  Layers,
  Pin,
  Server,
  Timer,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import {
  duration,
  ms,
  occupants,
  waiting,
  unaccounted,
  series,
  logs,
  pinSpan,
  leasePin,
  type Run,
  type Trace,
  type Span,
  type Lens,
  type Pin as Evidence,
} from './tracing'
import type { Graph } from './graph'

export type Scope = {
  run: Run
  r: Trace
  list: Span[]
  lens: Lens
  t: number
  seek: (t: number) => void
  selected: string
  pick: (s: Span) => void
  pin: (v: Evidence) => void
  g?: Graph
}
const tone = (s: Span) =>
  s.kind === 'wait'
    ? 'var(--scan)'
    : s.kind === 'retry'
      ? 'var(--fl-red)'
      : s.kind === 'query' || s.key === 'pay'
        ? 'var(--cache)'
        : s.key === 'root' || s.kind === 'pricing'
          ? 'var(--purple)'
          : 'var(--blue)'

export function ServiceMap({ scope, open }: { scope: Scope; open: () => void }) {
  const { r, list, t, run, pick, selected, g, lens } = scope
  const activeSlots = occupants(run, t)
  const busy = activeSlots.length
  function tile(k: string, label: string) {
    const s = list.find((x) => x.key === k)
    const Icon =
      k === 'sql'
        ? Database
        : k === 'inv'
          ? Boxes
          : k === 'pay'
            ? CreditCard
            : k === 'gateway'
              ? Server
              : Layers
    const current = s && t >= s.start && t < s.end
    return (
      <button
        key={k}
        className={'tr-node ' + (current ? 'active' : '')}
        aria-pressed={k === selected}
        onClick={() => s && pick(s)}
        disabled={!s}
      >
        <Icon />
        <span>
          <b>{label}</b>
          <small>{s ? ms(duration(s)) : 'Unobserved'}</small>
        </span>
        <i aria-hidden="true" />
      </button>
    )
  }
  return (
    <div className="tr-map">
      <div className="lp-row tr-head">
        <b>Service map</b>
        <small>{g ? 'Studio path · 100 ms ticks' : 'Health probes passing'}</small>
        <small>
          BR-{r.id} · {r.error ? 'Failed' : 'Success'}
        </small>
      </div>
      {g ? (
        <div className="tr-custom">
          {r.spans.slice(1).map((s, i) => (
            <div key={s.key}>
              {i > 0 && <ChevronRight />}
              {tile(s.key, s.name)}
            </div>
          ))}
        </div>
      ) : (
        <div className="tr-network">
          {tile('gateway', 'Gateway')}
          <svg viewBox="0 0 100 160" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 80 C50 80 50 38 100 38 M0 80 C50 80 50 122 100 122" />
          </svg>
          <div>
            {tile('pay', 'Payment')}
            {tile('inv', 'Inventory')}
          </div>
          <svg viewBox="0 0 100 160" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 122 C50 122 50 80 100 80" />
          </svg>
          {tile('sql', 'Database')}
        </div>
      )}
      {run.size > 0 && lens.pool && (
        <button className="tr-pool" onClick={open}>
          <Database /> Pool{' '}
          <span>
            {Array.from({ length: run.size }, (_, i) => (
              <i key={i} className={activeSlots.some((v) => v.slot === i) ? 'occupied' : ''} />
            ))}
          </span>
          <b>
            {busy}/{run.size} busy
          </b>
          <small>{waiting(run, t)} waiting</small>
          <ChevronRight />
        </button>
      )}
    </div>
  )
}

export function Waterfall({
  scope,
  compact = false,
  scale,
}: {
  scope: Pick<Scope, 'r' | 'list' | 't' | 'pick' | 'selected' | 'pin' | 'lens'>
  compact?: boolean
  scale?: number
}) {
  const { r, list, t, pick, selected, pin } = scope
  const [zoom, setZoom] = useState(1),
    [collapsed, collapse] = useState(false),
    [critical, highlight] = useState(false)
  const current = list.find((s) => s.key === selected) ?? list[0]
  if (!list.length)
    return (
      <p className="tr-empty">
        BR-{r.id} was not sampled. Choose a captured trace or adjust the sampling strategy.
      </p>
    )
  const extent = scale ?? duration(r)
  const windowSize = extent / zoom
  const left = Math.min(r.start + extent - windowSize, Math.max(r.start, t - windowSize / 2))
  const pos = (n: number) => ((n - left) * 100) / windowSize
  const inv = list.find((s) => s.key === 'inv')
  const missing = inv ? unaccounted(list, inv) : unaccounted(list, list[0])
  const visible = list.filter((s) => !collapsed || s.parent !== 'inv')
  return (
    <div className="tr-water">
      {!compact && (
        <div className="lp-row tr-tools">
          {inv && (
            <button className="btn" onClick={() => collapse(!collapsed)}>
              {collapsed ? 'Expand' : 'Collapse'} Inventory
            </button>
          )}
          <button className="btn" aria-pressed={critical} onClick={() => highlight(!critical)}>
            Critical path
          </button>
          <button
            className="icon"
            aria-label="Zoom out"
            disabled={zoom === 1}
            onClick={() => setZoom(zoom / 2)}
          >
            <ZoomOut />
          </button>
          <span>{zoom}×</span>
          <button
            className="icon"
            aria-label="Zoom in"
            disabled={zoom >= 16}
            onClick={() => setZoom(zoom * 2)}
          >
            <ZoomIn />
          </button>
        </div>
      )}
      <div className="tr-line tr-axis">
        <small>Span</small>
        <div>
          {[0, 0.5, 1].map((x) => (
            <small key={x}>{ms(Math.round(left - r.start + x * windowSize))}</small>
          ))}
        </div>
        <small>Duration</small>
      </div>
      {visible.map((s) => {
        const x = Math.max(0, pos(s.start)),
          w = Math.max(0, Math.min(100, pos(s.end)) - x)
        return (
          <button
            key={s.key}
            className={
              'tr-line ' +
              (s.parent === 'inv' ? 'nested ' : '') +
              (critical && s.critical ? 'on-path' : '')
            }
            disabled={compact}
            title={s.name + ' · ' + ms(duration(s))}
            aria-pressed={compact ? undefined : current === s}
            onClick={() => {
              pick(s)
            }}
          >
            <span>{s.name}</span>
            <span className="tr-track">
              {s.end >= left && s.start <= left + windowSize && (
                <i
                  className={s.kind === 'wait' ? 'tr-wait' : ''}
                  style={{
                    left: Math.min(99, x) + '%',
                    width: w + '%',
                    backgroundColor: critical && !s.critical ? 'var(--rail)' : tone(s),
                  }}
                />
              )}
              {pos(t) >= 0 && pos(t) <= 100 && <em style={{ left: pos(t) + '%' }} />}
            </span>
            <b>{ms(duration(s))}</b>
          </button>
        )
      })}
      {!compact && (
        <>
          {missing > 0 && (
            <p className="tr-gap">
              <Timer />
              {ms(missing)} unexplained in {inv ? 'Inventory' : list[0].name}.{' '}
              {r.broken && !scope.lens.propagate
                ? 'A downstream trace has no parent ID. Enable context propagation.'
                : 'Try another lens.'}
            </p>
          )}
          <div className="lp-row tr-detail">
            <span>
              <b>
                {current.name} · {ms(duration(current))}
              </b>
              <p>
                {current.detail}{' '}
                {current.critical ? 'On the critical path.' : 'Overlaps a longer operation.'}
              </p>
            </span>
            <button className="btn" onClick={() => pin(pinSpan(r, current))}>
              <Pin />
              Pin span
            </button>
          </div>
        </>
      )}
    </div>
  )
}

export function Pool({ scope }: { scope: Scope }) {
  const { t, run, pin, r, lens } = scope
  const [slot, select] = useState(0)
  if (!run.size) return <p className="tr-empty">This Studio replay has no simulated export pool.</p>
  if (!lens.pool)
    return <p className="tr-empty">Enable Connection tracing in the lens to inspect pool usage.</p>
  const held = occupants(run, t)
  const c = held.find((v) => v.slot === slot)
  const owner = lens.owners && lens.workers
  return (
    <div className="tr-pane">
      <div className="lp-row">
        <h2>Connection pool</h2>
        <small>
          {held.length} occupied · {waiting(run, t)} requests waiting at {ms(t)}
        </small>
      </div>
      <div className="tr-slots">
        {Array.from({ length: run.size }, (_, i) => (
          <button key={i} aria-pressed={slot === i} onClick={() => select(i)}>
            <b>#{i + 1}</b>
            <small>{held.some((v) => v.slot === i) ? 'Busy' : 'Free'}</small>
          </button>
        ))}
      </div>
      {c ? (
        <div className="lp-row tr-detail">
          <span>
            <b>
              {c.id || owner ? c.owner : 'Unknown owner'} · {ms(t - c.start)} held
            </b>
            <p>
              {owner || c.id
                ? t >= c.queryEnd
                  ? 'Query finished at ' +
                    ms(c.queryEnd) +
                    '. File upload still holds the connection.'
                  : 'Database read in progress.'
                : 'Enable Background workers and Resource ownership to see which task is holding this slot.'}
            </p>
          </span>
          <button
            className="btn"
            disabled={!owner && !c.id}
            onClick={() => pin(leasePin(c, t, r.id))}
          >
            <Pin />
            Pin owner
          </button>
        </div>
      ) : (
        <p>This connection is available. Move the playhead to a busy interval.</p>
      )}
    </div>
  )
}

export function Metrics({ scope }: { scope: Scope }) {
  const { t, run, seek, lens, g } = scope
  const points = useMemo(() => series(run), [run])
  const i = Math.min(48, Math.round((t / run.end) * 48))
  const [lo, hi] = [0, run.end]
  const hist = [500, 1000, 2000, 5000, Infinity]
  if (!lens.metrics) return <p className="tr-empty">Enable Metrics in the lens.</p>
  return (
    <div className="tr-pane">
      <div className="lp-row">
        <h2>
          <Activity />
          At {ms(points[i].t)}
        </h2>
        <small>Trailing second · Hover to seek, or use the arrow keys</small>
      </div>
      <div className="tr-charts">
        {(
          ['p95', 'rps', ...(g ? (['errors'] as const) : (['busy', 'waiting'] as const))] as const
        ).map((k) => {
          const peak = Math.max(1, ...points.map((p) => p[k]))
          const label = {
            p95: 'P95 latency',
            rps: 'Completed / s',
            busy: 'Busy slots',
            waiting: 'Waiting',
            errors: 'Errors',
          }[k]
          return (
            <button
              key={k}
              onMouseMove={(e) => {
                const box = e.currentTarget.getBoundingClientRect()
                const n = Math.max(
                  0,
                  Math.min(48, Math.round(((e.clientX - box.left) * 48) / box.width)),
                )
                if (t !== points[n].t) seek(points[n].t)
              }}
              onClick={() => seek(points[i].t)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                  e.preventDefault()
                  seek(points[Math.max(0, Math.min(48, i + (e.key === 'ArrowRight' ? 1 : -1)))].t)
                }
              }}
            >
              <small>{label}</small>
              <b>{k === 'p95' ? ms(points[i][k]) : points[i][k]}</b>
              <svg viewBox="0 0 240 74" preserveAspectRatio="none" aria-hidden="true">
                <polyline
                  points={points
                    .map((p, j) => [j * 5, 70 - (p[k] * 65) / peak].join(','))
                    .join(' ')}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                />
                <line
                  x1={i * 5}
                  x2={i * 5}
                  y1={0}
                  y2={74}
                  stroke="var(--text)"
                  strokeDasharray="3 3"
                />
              </svg>
            </button>
          )
        })}
      </div>
      <input
        className="tr-slider"
        type="range"
        aria-label="Chart time"
        min={lo}
        max={hi}
        value={t}
        onChange={(e) => seek(e.target.valueAsNumber)}
      />
      <h2>Latency distribution · full run</h2>
      {hist.map((v, j) => {
        const count = run.traces.filter(
          (r) => duration(r) >= (hist[j - 1] ?? 0) && duration(r) < v,
        ).length
        return (
          <div className="tr-bin" key={v}>
            <small>{['< 500 ms', '0.5–1 s', '1–2 s', '2–5 s', '≥ 5 s'][j]}</small>
            <div>
              <i style={{ width: (count * 100) / run.traces.length + '%' }} />
            </div>
            <b>{count}</b>
          </div>
        )
      })}
      {g && (
        <div className="lp-chips">
          {g.parts
            .filter((n) => n.monitor?.metrics !== false)
            .map((n) => (
              <small key={n.id}>
                {n.name} · {run.traces.filter((r) => r.spans.some((s) => s.node === n.id)).length}{' '}
                visits
              </small>
            ))}
        </div>
      )}
    </div>
  )
}

export function LogView({
  scope,
  jump,
}: {
  scope: Scope
  jump: (id: number, key: string, t: number) => void
}) {
  const { run, lens, g, pin } = scope
  const data = useMemo(() => logs(run, lens, g), [run, lens, g])
  const [filter, search] = useState({ text: '', service: '', level: '', from: '', to: '' })
  const [page, move] = useState(0)
  const found = data.filter(
    (l) =>
      (!filter.level || l.level === filter.level) &&
      (!filter.service || l.service === filter.service) &&
      l.at >= Number(filter.from) &&
      (!filter.to || l.at <= Number(filter.to)) &&
      ('br-' + l.id + ' ' + l.text.toLowerCase()).includes(filter.text.toLowerCase()),
  )
  const change = (k: keyof typeof filter, v: string) => {
    search({ ...filter, [k]: v })
    move(0)
  }
  const at = Math.min(page, Math.max(0, Math.ceil(found.length / 30) - 1))
  return (
    <div className="tr-pane">
      <div className="lp-row tr-filter">
        <input
          aria-label="Search logs"
          placeholder="Trace ID or keyword"
          value={filter.text}
          onChange={(e) => change('text', e.target.value)}
        />
        <select
          aria-label="Log service"
          value={filter.service}
          onChange={(e) => change('service', e.target.value)}
        >
          <option value="">All services</option>
          {[...new Set(data.map((l) => l.service))].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <select
          aria-label="Severity"
          value={filter.level}
          onChange={(e) => change('level', e.target.value)}
        >
          <option value="">All levels</option>
          {['INFO', 'WARN', 'ERROR'].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        {(['from', 'to'] as const).map((k) => (
          <input
            aria-label={k + ' ms'}
            key={k}
            type="number"
            min={0}
            placeholder={k + ' ms'}
            value={filter[k]}
            onChange={(e) => change(k, e.target.value)}
          />
        ))}
      </div>
      <div className="lp-row">
        <small>
          {found.length} events · Page {at + 1}
        </small>
        <button className="btn" disabled={!at} onClick={() => move(at - 1)}>
          Previous
        </button>
        <button
          className="btn"
          disabled={(at + 1) * 30 >= found.length}
          onClick={() => move(at + 1)}
        >
          Next
        </button>
      </div>
      {!found.length && <p>Check the filters, sampling and correlated log settings.</p>}
      <div className="tr-events">
        {found.slice(at * 30, at * 30 + 30).map((l, i) => (
          <div key={i}>
            <button onClick={() => jump(l.id, l.key, l.at)}>
              <small>
                {ms(l.at)} · BR-{l.id}
              </small>
              <b className={l.level === 'ERROR' ? 'lp-red' : l.level === 'WARN' ? 'tr-warn' : ''}>
                {l.level}
              </b>
              <span>
                {l.service} · {l.text}
              </span>
            </button>
            <button
              className="icon"
              aria-label={'Pin log ' + (at * 30 + i + 1)}
              onClick={() =>
                pin({
                  id: l.id,
                  at: l.at,
                  label: l.service + ' · ' + l.text,
                  cause: l.key.startsWith('retry')
                    ? 'retry'
                    : l.key === 'pricing' && l.text.includes('Legacy')
                      ? 'pricing'
                      : undefined,
                })
              }
            >
              <Pin />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
