import { useRef, useState, useEffect, type CSSProperties, type PointerEvent } from 'react'
import {
  Users,
  Server,
  Database,
  Layers,
  CheckCheck,
  Network,
  ShoppingBag,
  GripVertical,
  ArrowRight,
  Lightbulb,
} from 'lucide-react'
import { cacheKind, controlKind, type Graph, type Part } from './graph'
import { ordered } from './engine'
import { clock, fmt, store, type Fault, type Plan } from './chaosPlan'
import type { Moment, ChaosRun } from './chaos'

export type Result = ChaosRun & { trials: { seed: number; stats: ChaosRun['stats'] }[] }
export const design = (x: Plan) => x.custom?.g ?? store
const points: Record<string, [number, number]> = {
  client: [9, 50],
  api: [29, 50],
  edge: [49, 50],
  cache: [69, 23],
  orders: [69, 77],
  db: [89, 77],
  reply: [89, 23],
}
function layout(g: Graph) {
  if (g === store) return { coords: points, w: 875, h: 325 }
  const cols: Part[][] = []
  const ranks = new Map<string, number>()
  for (const n of ordered(g)) {
    if (controlKind(n.kind)) continue
    const rank = Math.max(
      0,
      ...g.wires
        .filter((w) => w.to === n.id && w.port !== 'control')
        .map((w) => 1 + ranks.get(w.from)!),
    )
    ranks.set(n.id, rank)
    ;(cols[rank] ??= []).push(n)
  }
  const coords: typeof points = {}
  cols.forEach((col, c) =>
    col.forEach(
      (n, j) => (coords[n.id] = [((c + 0.5) * 100) / cols.length, ((j + 0.5) * 100) / col.length]),
    ),
  )
  return {
    coords,
    w: Math.max(660, cols.length * 180),
    h: Math.max(325, Math.max(...cols.map((c) => c.length)) * 142),
  }
}
function state(m: Moment['metrics'][string], prior?: Moment['metrics'][string]) {
  if (m.blocked || !m.cap) return 'Offline'
  if (m.open) return 'Read circuit open'
  if (m.errors) return 'Overloaded'
  if (m.backup) return 'Standby'
  if (m.delay || m.cap < m.base || m.miss > m.received / 2) return 'Under pressure'
  if (prior?.errors || prior?.blocked) return 'Recovering'
  return 'Healthy'
}
const tone = (s: string) =>
  s === 'Healthy'
    ? 'var(--cache)'
    : s === 'Offline' || s === 'Overloaded'
      ? 'var(--cr)'
      : s === 'Standby' || s === 'Recovering'
        ? 'var(--cb)'
        : 'var(--cy)'
type BoardProps = {
  r: Result
  at: number
  id: string
  select: (id: string) => void
  drop?: (id: string, k: Fault['kind']) => void
  mini?: boolean
}
export function Board({ r, at, id, select, drop, mini }: BoardProps) {
  const container = useRef<HTMLDivElement>(null)
  const [compact, fit] = useState(false)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      fit(entry.contentRect.width < (mini ? 400 : 755)),
    )
    observer.observe(container.current!)
    return () => observer.disconnect()
  }, [mini])
  const f = r.frames[at],
    g = design(r.input)
  const stack = compact && g === store
  const { coords, w, h } = stack
    ? {
        coords: {
          client: [25, 12],
          api: [75, 12],
          edge: [75, 37],
          cache: [25, 37],
          orders: [75, 62],
          db: [25, 62],
          reply: [25, 87],
        } as typeof points,
        w: 320,
        h: 510,
      }
    : layout(g)
  return (
    <div ref={container} className={'cx-board' + (mini ? ' mini' : '') + (stack ? ' stacked' : '')}>
      <div
        className="cx-map"
        style={{ minWidth: stack ? 0 : mini ? w * 0.45 : w * 0.86, height: mini ? h * 0.68 : h }}
      >
        <svg viewBox={'0 0 ' + w + ' ' + h} preserveAspectRatio="none" aria-hidden="true">
          {g.wires
            .filter((e) => e.port !== 'control')
            .map((e, i) => {
              const [a, b] = coords[e.from],
                [c, d] = coords[e.to],
                x = (w * a) / 100,
                y = (h * b) / 100,
                X = (w * c) / 100,
                Y = (h * d) / 100
              const hot = f.metrics[e.to].errors || f.metrics[e.to].blocked
              const path =
                stack && e.port === 'hit'
                  ? 'M80 188 H10 V444 H80'
                  : 'M' +
                    x +
                    ' ' +
                    y +
                    ' C' +
                    (x + X) / 2 +
                    ' ' +
                    y +
                    ' ' +
                    (x + X) / 2 +
                    ' ' +
                    Y +
                    ' ' +
                    X +
                    ' ' +
                    Y
              return (
                <g key={i} fill="none">
                  <path d={path} stroke="var(--rail)" strokeWidth={3} />
                  {!!f.flow[i] && (
                    <path
                      className="cx-packets"
                      d={path}
                      stroke={
                        hot ? 'var(--cr)' : e.port === 'hit' ? 'var(--cache)' : 'var(--purple)'
                      }
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeDasharray="4 12"
                    />
                  )}
                </g>
              )
            })}
        </svg>
        {g.parts
          .filter((n) => !controlKind(n.kind))
          .map((n) => {
            const [x, y] = coords[n.id],
              m = f.metrics[n.id],
              s = state(m, r.frames[at - 1]?.metrics[n.id])
            const Icon =
              n.kind === 'client'
                ? Users
                : n.kind === 'reply'
                  ? CheckCheck
                  : n.kind === 'api'
                    ? Server
                    : cacheKind(n.kind)
                      ? Layers
                      : n.kind === 'queue'
                        ? ShoppingBag
                        : n.kind === 'gateway'
                          ? Network
                          : Database
            return (
              <button
                key={n.id}
                className="cx-node"
                style={{ left: x + '%', top: y + '%', '--tone': tone(s) } as CSSProperties}
                aria-pressed={id === n.id}
                onClick={() => select(n.id)}
                title={n.name + ' · ' + s}
                onDragOver={(e) => {
                  if (drop && e.dataTransfer.types.includes('text/chaos')) e.preventDefault()
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  const k = e.dataTransfer.getData('text/chaos') as Fault['kind']
                  if (k && drop) drop(n.id, k)
                }}
              >
                <span>
                  <Icon />
                  {n.name}
                </span>
                <strong>
                  {fmt(m.received)}
                  <small> /s</small>
                </strong>
                <small>
                  <i />
                  {s}
                </small>
              </button>
            )
          })}
      </div>
    </div>
  )
}
export function Inspect({ r, at, id, select, hidden }: BoardProps & { hidden: boolean }) {
  const g = design(r.input),
    f = r.frames[at],
    m = f.metrics[id],
    n = g.parts.find((v) => v.id === id)!
  const [hints, hint] = useState(false)
  const sorted = g.parts
    .filter((v) => f.metrics[v.id])
    .sort((a, b) => f.metrics[b.id].errors - f.metrics[a.id].errors)
  return (
    <div className="cx-pad">
      <div className="cx-row">
        <h2>Blast radius</h2>
        <button className="btn" onClick={() => hint(!hints)}>
          <Lightbulb /> {hints ? 'Hide hint' : 'Show hint'}
        </button>
      </div>
      <p>
        Pick a service to inspect the current second. Affected attempts include downstream errors.
        One attempt can touch several services.
      </p>
      {sorted.map((v) => {
        const z = f.metrics[v.id],
          s = state(z)
        return (
          <button
            className="cx-impact"
            key={v.id}
            aria-pressed={id === v.id}
            onClick={() => select(v.id)}
          >
            <b>{v.name}</b>
            <span>
              <i
                style={{
                  width: (100 * z.affected) / Math.max(1, z.received) + '%',
                  background: tone(s),
                }}
              />
            </span>
            <small>
              {fmt(z.affected)} / {fmt(z.received)}
            </small>
          </button>
        )
      })}
      <div className="cx-call">
        <b>
          {n.name} · {state(m)}
        </b>
        <p>
          {m.received} attempts · {m.errors} local errors · {m.wait} queued · {m.delay} ms added
          delay
        </p>
        {cacheKind(n.kind) && (
          <p>
            {m.hits} local answers · {m.miss} misses sent onward
          </p>
        )}
        {Number.isFinite(m.cap) && (
          <p>
            Primary capacity {m.cap}/s · {m.reads} replica reads
          </p>
        )}
        <p>
          {m.reason ||
            (m.affected
              ? 'A downstream service rejected some requests.'
              : 'No local errors this second.')}
        </p>
        {!hidden &&
          m.list.map((f, i) => (
            <p key={i}>
              {f.kind} · {f.radius}% scope
            </p>
          ))}
        {hints && (
          <p>
            Check the first second where errors rise. Compare arrivals with retries, then follow a
            failed customer to the last service they reached.
          </p>
        )}
      </div>
    </div>
  )
}
export function Traces({ r, at, select }: BoardProps) {
  const g = design(r.input)
  return (
    <div className="cx-pad">
      <h2>Customer traces · {clock(at)}</h2>
      <p>One example of each outcome for browsing and checkout this second.</p>
      {r.frames[at].sample.map((s) => (
        <div className="cx-call" key={s.id}>
          <div className="cx-row">
            <b>
              #{s.id} · {s.buy ? 'Checkout' : 'Product page'}
            </b>
            <strong>{s.outcome}</strong>
          </div>
          <p>
            Arrived {clock(s.born)} · attempt {s.retry + 1} · {s.ms} ms{' '}
            {s.reason && ' · ' + s.reason}
          </p>
          <div className="cx-row">
            {s.path.map((k, i) => (
              <button className="cx-link" onClick={() => select(k)} key={k}>
                {i > 0 && <ArrowRight />}
                {g.parts.find((n) => n.id === k)?.name}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
export function Timeline({
  x,
  at,
  choose,
  change,
  seek,
  index,
}: {
  x: Plan
  at: number
  index: number
  choose: (i: number) => void
  change: (i: number, f: Fault) => void
  seek: (n: number) => void
}) {
  const drag = useRef<{ i: number; origin: number; size: number; mode: string; f: Fault } | null>(
    null,
  )
  function start(e: PointerEvent<HTMLButtonElement>, f: Fault, i: number, mode: string) {
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = {
      i,
      origin: e.clientX,
      size: e.currentTarget.closest('.cx-track')!.clientWidth,
      mode,
      f,
    }
    choose(i)
  }
  const shift = (e: PointerEvent) => {
    const d = drag.current
    if (!d) return
    const step = Math.round(((e.clientX - d.origin) / d.size) * 120)
    const { f, i } = d
    change(
      i,
      d.mode === 'size'
        ? { ...f, duration: Math.max(1, Math.min(120 - f.start, f.duration + step)) }
        : { ...f, start: Math.max(0, Math.min(120 - f.duration, f.start + step)) },
    )
  }
  return (
    <div
      className="cx-timeline"
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onPointerMove={shift}
    >
      <div className="cx-lane">
        <b>Fault schedule</b>
        <div className="cx-row">
          {[0, 30, 60, 90, 120].map((t) => (
            <button key={t} onClick={() => seek(Math.min(t, 119))}>
              {t}s
            </button>
          ))}
        </div>
      </div>
      {x.faults.map((f, i) => (
        <div className="cx-lane" key={i}>
          <button
            className="cx-name"
            aria-pressed={index === i}
            title={f.kind}
            onClick={() => choose(i)}
          >
            {f.on ? '' : 'Off · '}
            {f.kind}
          </button>
          <div
            className="cx-track"
            style={
              {
                '--tone': [
                  'var(--purple)',
                  'var(--cy)',
                  'var(--cr)',
                  'var(--cb)',
                  'var(--scan)',
                  'var(--cache)',
                ][i % 6],
              } as CSSProperties
            }
          >
            <div
              className="cx-segment"
              style={{
                left: f.start / 1.2 + '%',
                width: f.duration / 1.2 + '%',
                opacity: f.on ? 1 : 0.35,
              }}
            >
              <button
                aria-label={'Move ' + f.kind + ' ' + (i + 1) + ' · ' + f.duration + 's'}
                onPointerDown={(e) => start(e, f, i, 'move')}
                onClick={() => choose(i)}
              >
                <GripVertical />
                {f.duration >= 25 && f.duration + 's'}
              </button>
              <button
                aria-label={'Resize ' + f.kind + ' ' + (i + 1)}
                onPointerDown={(e) => start(e, f, i, 'size')}
                onClick={() => choose(i)}
              />
            </div>
            <i style={{ left: at / 1.2 + '%' }} />
          </div>
        </div>
      ))}
      <p>
        Drag a bar to move it or its right edge to resize. Select a name for precise controls.
        Changes apply on the next draft run.
      </p>
    </div>
  )
}
export function Signal({
  series,
  at,
  seek,
}: {
  series: number[]
  at: number
  seek?: (t: number) => void
}) {
  const max = Math.max(...series, 1)
  return (
    <svg
      className="cx-line"
      preserveAspectRatio="none"
      viewBox="0 0 120 32"
      aria-hidden="true"
      onClick={(e) => {
        const box = e.currentTarget.getBoundingClientRect()
        seek?.(Math.min(119, Math.floor((120 * (e.clientX - box.left)) / box.width)))
      }}
    >
      <polyline
        points={series.map((v, i) => i + ',' + (29 - (v / max) * 26)).join(' ')}
        stroke="currentColor"
        strokeWidth="1.6"
        vectorEffect="non-scaling-stroke"
        fill="none"
      />
      <line x1={at} x2={at} y1="0" y2="32" stroke="var(--text)" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
export function Monitor({
  r,
  at,
  seek,
  hidden,
}: {
  r: Result
  at: number
  seek: (n: number) => void
  hidden: boolean
}) {
  const vars = ['success', 'retrying', 'pending', 'p95', 'failed'] as const
  return (
    <div className="cx-pad">
      <h2>Signals · {clock(at)}</h2>
      <p>Click a chart to jump. Use the replay slider for single-second steps.</p>
      {vars.map((k, i) => (
        <div className="cx-signal" key={k}>
          <span>
            {['Attempt success %', 'Retries', 'Pending', 'P95 ms', 'Failures'][i]}
            <b>{Number(r.frames[at][k].toFixed(1))}</b>
          </span>
          <Signal at={at} series={r.frames.map((f) => f[k])} seek={seek} />
        </div>
      ))}
      <h2>Event stream</h2>
      {r.events
        .filter((e) => !hidden || !/(started|cleared)$/.test(e.label))
        .map((e, i) => (
          <button className="cx-log" key={i} onClick={() => seek(e.at)}>
            {clock(e.at)} <span>{e.label}</span>
          </button>
        ))}
    </div>
  )
}
