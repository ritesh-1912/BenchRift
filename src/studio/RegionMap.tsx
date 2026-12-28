import { useRef, useState, type CSSProperties } from 'react'
import {
  Plus,
  Minus,
  Maximize2,
  Globe2,
  Layers,
  Server,
  Database,
  Route,
  Network,
} from 'lucide-react'
import { land } from './earth'
import { cities, city, fmt, time } from './regionPlan'
import type { Frame, RegionResult } from './regions'
export type Places = { frame: Frame; run: RegionResult; site: number; pick: (i: number) => void }
export function status(f: Frame, i: number) {
  const r = f.sites[i]
  return r.down
    ? 'Offline'
    : r.broken
      ? 'Corrupt'
      : r.cut
        ? 'Isolated'
        : f.split === i
          ? 'Rival writer'
          : r.fenced && f.writer === i
            ? 'Fenced'
            : r.overload || r.zone || r.crash
              ? 'Degraded'
              : f.writer === i
                ? 'Primary'
                : r.frozen
                  ? 'Paused'
                  : r.throttle
                    ? 'Throttled'
                    : r.ready
                      ? 'Active'
                      : 'Standby'
}
const point = (i: number) => [(cities[i][2] + 180) * 2.5, (90 - cities[i][3]) * 2.5 + 16]
const color = (s: string) =>
  ['Offline', 'Corrupt', 'Isolated', 'Rival writer'].includes(s)
    ? 'var(--fl-red)'
    : s === 'Primary'
      ? 'var(--purple)'
      : s === 'Active'
        ? 'var(--cache)'
        : s === 'Standby'
          ? 'var(--blue)'
          : 'var(--gold)'
export function World({ frame: f, site, pick, run, playing }: Places & { playing: boolean }) {
  const [zoom, scale] = useState(1),
    [center, move] = useState([450, 215]),
    [layer, view] = useState('Both'),
    [heat, toggle] = useState(false)
  const drag = useRef<number[] | null>(null)
  const clamp = (x: number, y: number, z: number) => [
    Math.max(450 / z, Math.min(900 - 450 / z, x)),
    Math.max(215 / z, Math.min(430 - 215 / z, y)),
  ]
  const pan = (x: number, y: number) => move(clamp(x, y, zoom))
  function change(z: number) {
    scale(z)
    move(clamp(...((z === 1 ? [450, 215] : point(site)) as [number, number]), z))
  }
  function screen(i: number) {
    const [x, y] = point(i)
    return [(x - center[0]) * zoom + 450, (y - center[1]) * zoom + 215]
  }
  const shown = f.sites.map((_, i) => i)
  const traffic = f.paths.flatMap((row, i) =>
    row.flatMap((v, j) => (v && i !== j ? [{ i, j, v }] : [])),
  )
  function arc(i: number, j: number, v: number, data = false) {
    const [x, y] = screen(i),
      [a, b] = screen(j),
      r = f.sites[j],
      o = f.sites[i]
    const offline = r.cut || r.down || o.cut || o.down || (data && (r.frozen || r.broken))
    const bend = Math.min(105, Math.hypot(x - a, y - b) * 0.23)
    const d =
      'M' +
      x +
      ' ' +
      y +
      'Q' +
      (x + a) / 2 +
      ' ' +
      ((y + b) / 2 + (data ? bend * 0.63 : -bend)) +
      ' ' +
      a +
      ' ' +
      b
    return (
      <g
        key={String(data) + i + '-' + j}
        style={{ color: offline ? 'var(--fl-red)' : data ? 'var(--blue)' : 'var(--purple)' }}
      >
        <path
          d={d}
          fill="none"
          stroke="currentColor"
          strokeWidth={data ? 1.6 : Math.min(5, 1.2 + v * 0.11)}
          strokeDasharray={offline ? '5 6' : data ? '3 4' : undefined}
          opacity={offline ? 0.56 : 0.82}
        />
        {!offline && v > 0 && (
          <path
            d={d}
            fill="none"
            stroke="currentColor"
            className="rg-packet"
            pathLength="100"
            strokeDasharray="1.5 23.5"
            strokeLinecap="round"
            strokeWidth={3}
          />
        )}
      </g>
    )
  }
  return (
    <div className="rg-world" data-moving={playing}>
      <div className="bk-between rg-tools">
        <div className="lp-row">
          <h2>
            <Globe2 />
            Global network
          </h2>
          <select aria-label="Map layer" value={layer} onChange={(e) => view(e.target.value)}>
            {['Both', 'Traffic', 'Replication'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <button className="btn" aria-pressed={heat} onClick={() => toggle(!heat)}>
            Heatmap
          </button>
        </div>
        <div className="lp-row">
          <button
            className="icon"
            aria-label="Zoom out"
            disabled={zoom === 1}
            onClick={() => change(zoom - 0.5)}
          >
            <Minus />
          </button>
          <small>{zoom}×</small>
          <button
            className="icon"
            aria-label="Zoom in"
            disabled={zoom === 3}
            onClick={() => change(zoom + 0.5)}
          >
            <Plus />
          </button>
          <button className="icon" aria-label="Reset map" onClick={() => change(1)}>
            <Maximize2 />
          </button>
        </div>
      </div>
      <div
        className="rg-viewport"
        style={{ touchAction: zoom > 1 ? 'none' : 'pan-y' }}
        onPointerDown={(e) => {
          if (zoom === 1 || (e.target instanceof HTMLElement && e.target.closest('button'))) return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = [e.clientX, e.clientY, ...center]
        }}
        onPointerMove={(e) => {
          if (!drag.current) return
          const [x, y, a, b] = drag.current,
            k = 900 / e.currentTarget.clientWidth / zoom
          pan(a + (x - e.clientX) * k, b + (y - e.clientY) * k)
        }}
        onLostPointerCapture={() => (drag.current = null)}
        onPointerUp={() => (drag.current = null)}
      >
        <svg
          viewBox="0 0 900 430"
          aria-label="World map with regional traffic and replication links"
          role="img"
        >
          <defs>
            <pattern id="rg-dots" width="4.5" height="4.5" patternUnits="userSpaceOnUse">
              <circle cx="2.25" cy="2.25" r="1.45" fill="var(--rg-land)" />
            </pattern>
            <radialGradient id="rg-heat">
              <stop stopColor="var(--gold)" stopOpacity=".58" />
              <stop offset="1" stopColor="var(--gold)" stopOpacity="0" />
            </radialGradient>
          </defs>
          <g
            transform={
              'translate(450 215) scale(' +
              zoom +
              ') translate(' +
              -center[0] +
              ' ' +
              (16 - center[1]) +
              ')'
            }
          >
            <path d={land} fill="var(--rg-base)" fillRule="evenodd" />
            <path d={land} fill="url(#rg-dots)" fillRule="evenodd" />
          </g>
          {heat &&
            shown.map((i) => {
              const [x, y] = screen(i)
              return (
                <circle
                  key={i}
                  cx={x}
                  cy={y}
                  r={f.sites[i].sent ? 24 + Math.min(105, f.sites[i].sent * 3) : 0}
                  fill="url(#rg-heat)"
                />
              )
            })}
          {layer !== 'Replication' && traffic.map(({ i, j, v }) => arc(i, j, v))}
          {layer !== 'Traffic' &&
            run.input.p.architecture !== 'Single region' &&
            shown.map((i) => i !== f.writer && arc(f.writer, i, f.sites[i].copied, true))}
        </svg>
        {shown.map((i) => {
          const [x, y] = screen(i),
            s = status(f, i)
          if (x < 0 || y < 0 || x > 900 || y > 430) return null
          return (
            <button
              key={i}
              aria-label={'Select ' + city(i) + ' ' + s}
              title={city(i) + ' · ' + s}
              className={'rg-node ' + (x > 760 || i === 0 || i === 4 ? 'rg-left' : '')}
              aria-pressed={i === site}
              style={{ left: x / 9 + '%', top: y / 4.3 + '%', '--node': color(s) } as CSSProperties}
              onClick={() => pick(i)}
            >
              <i />
              <span>
                <b>{city(i)}</b> <small>{s}</small>
              </span>
            </button>
          )
        })}
      </div>
      <div className="rg-foot">
        <span>━━ Traffic</span>
        <span>┅┅ Replication</span>
        <span>┄┄ Interrupted</span>
        <small>Natural Earth · Simulated routes</small>
      </div>
      <div className="rg-list">
        {shown.map((i) => (
          <button
            key={i}
            aria-pressed={i === site}
            onClick={() => {
              pick(i)
              if (zoom > 1) pan(point(i)[0], point(i)[1])
            }}
          >
            <b>
              <i style={{ background: color(status(f, i)) }} />
              {city(i)}
            </b>
            <small>
              {status(f, i)} · {fmt(f.sites[i].sent * 10)}/s
            </small>
          </button>
        ))}
      </div>
    </div>
  )
}
export function RegionDetail({ frame: f, run, site: i }: Places) {
  const r = f.sites[i]
  return (
    <>
      <div className="bk-between">
        <h2>
          <Network />
          {city(i)} · {status(f, i)}
        </h2>
        <small>
          {r.known ? 'Router sees healthy' : 'Removed from rotation'} · {run.input.p.sites[i].zones}{' '}
          zones
        </small>
      </div>
      <div className="bk-values">
        {[
          ['Traffic / s', fmt(r.sent * 10)],
          ['Capacity / s', fmt(r.cap * 10)],
          ['Saved orders', fmt(r.records)],
          ['Copy gap', time(r.lag)],
        ].map(([name, v]) => (
          <div key={name}>
            <small>{name}</small>
            <b>{v}</b>
          </div>
        ))}
      </div>
    </>
  )
}
export function RegionalDiagram(props: Places & { edit: () => void }) {
  const { frame: f, site: i, run, pick } = props,
    c = run.input.p.sites[i],
    r = f.sites[i]
  return (
    <div className="bk-pad">
      <div className="bk-between">
        <h2>
          <Layers />
          Regional architecture
        </h2>
        <button className="btn" onClick={props.edit}>
          Edit selected region
        </button>
      </div>
      <div className="rg-list">
        {f.sites.map((s, j) => (
          <button key={j} aria-pressed={i === j} onClick={() => pick(j)}>
            <b>{city(j)}</b>
            <small>
              {status(f, j)} · {fmt(s.records)} orders
            </small>
          </button>
        ))}
      </div>
      <div className="rg-stack">
        <div>
          <Route />
          <b>{run.input.p.route} routing</b>
          <small>
            {fmt(r.sent * 10)} requests/s → {city(i)}
          </small>
        </div>
        <span>↓</span>
        <div>
          <Network />
          <b>Regional gateway</b>
          <small>{fmt(r.load * 10)} requests/s admitted</small>
        </div>
        <span>↓</span>
        <div className="rg-zones">
          {Array.from({ length: c.zones }, (_, j) => (
            <div key={j}>
              <Server />
              <b>Zone {String.fromCharCode(65 + j)}</b>
              <small>
                {r.down || (!j && r.zone)
                  ? 'Offline'
                  : c.servers - Number(r.crash && j === c.zones - 1) + ' servers'}
              </small>
            </div>
          ))}
        </div>
        <span>↓</span>
        <div>
          <Database />
          <b>{r.fenced ? 'Read replica' : 'Write authority'}</b>
          <small>
            {fmt(r.records)} orders · {r.frozen ? 'Stream paused' : time(r.lag) + ' behind'}
          </small>
        </div>
      </div>
      <RegionDetail {...props} />
      <p>
        Only the elected database can confirm purchases when protection is on. Other gateways
        forward writes. Choose Region to change zones and server capacity in the draft.
      </p>
    </div>
  )
}
