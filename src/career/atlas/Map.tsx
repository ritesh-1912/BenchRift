import { useMemo, useState } from 'react'
import { Globe2, Map as MapIcon, ZoomIn, ZoomOut } from 'lucide-react'
import land from './land.json'
import { points, regions, zones, bit } from './state'
import { n, instant, type Result } from './engine'
type Frame = Result['frames'][number]
const rad = Math.PI / 180
const flat = ([lon, lat]: number[]) => [(lon + 180) * 2.5, (84 - lat) * 2.5, 1]
function surface(center: number) {
  return ([lon, lat]: number[]) => {
    const x = (lon - center) * rad,
      y = lat * rad
    return [
      450 + 185 * Math.cos(y) * Math.sin(x),
      193 - 185 * Math.sin(y),
      Math.cos(y) * Math.cos(x),
    ]
  }
}
function outline(project: typeof flat) {
  return land
    .map((ring) =>
      ring.map((p) => {
        const [x, y, z] = project(p)
        if (z >= 0) return [x, y]
        const k = 185 / Math.hypot(x - 450, y - 193)
        return [450 + (x - 450) * k, 193 + (y - 193) * k]
      }),
    )
    .map((ring, j) =>
      land[j].some((p) => project(p)[2] >= 0)
        ? 'M' + ring.map(([x, y]) => x.toFixed(1) + ',' + y.toFixed(1)).join('L') + 'Z'
        : '',
    )
    .join('')
}
const world = outline(flat)
export function AtlasMap({
  f,
  id,
  select,
  open,
}: {
  f: Frame
  id: number
  select: (i: number) => void
  open: () => void
}) {
  const [globe, flip] = useState(false),
    [zoom, size] = useState(1),
    [layer, change] = useState(0),
    [longitude, turn] = useState(points[id][0])
  const project = useMemo(() => (globe ? surface(longitude) : flat), [globe, longitude])
  const path = useMemo(() => (globe ? outline(project) : world), [project, globe])
  const loc = points.map(project)
  function pick(j: number) {
    select(j)
    turn(points[j][0])
  }
  const [cx, cy] = loc[id],
    w = 900 / zoom,
    h = 390 / zoom
  const site = f.sites[id]
  const [probe, move] = useState([2, 48])
  const [px, py] = flat(probe)
  const estimates = points
    .map(([lon, lat], j) => {
      const angle =
        Math.sin(probe[1] * rad) * Math.sin(lat * rad) +
        Math.cos(probe[1] * rad) * Math.cos(lat * rad) * Math.cos((probe[0] - lon) * rad)
      return { j, ms: Math.round(15 + Math.acos(Math.max(-1, Math.min(1, angle))) * 6371 * 0.014) }
    })
    .filter((x) => f.d.fleet[x.j])
    .sort((a, b) => a.ms - b.ms)
  const best = estimates[0]
  const probeOn = !globe && layer === 1
  function point(e: React.PointerEvent<SVGSVGElement>) {
    if (!probeOn || (e.target as Element).closest('[role=button]')) return
    const svg = e.currentTarget,
      matrix = svg.getScreenCTM()
    if (!matrix) return
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
    move([
      Math.max(-180, Math.min(180, Math.round(p.x / 2.5 - 180))),
      Math.max(-72, Math.min(84, Math.round(84 - p.y / 2.5))),
    ])
  }
  return (
    <>
      <div className="ga-row">
        <div className="ga-row">
          {['Routes', 'Latency', 'Copies'].map((x, j) => (
            <button key={x} aria-pressed={layer === j} onClick={() => change(j)}>
              {x}
            </button>
          ))}
        </div>
        <button
          onClick={() => {
            flip(!globe)
            size(1)
            turn(points[id][0])
          }}
        >
          {globe ? (
            <>
              <MapIcon />
              Map
            </>
          ) : (
            <>
              <Globe2 />
              Globe
            </>
          )}
        </button>
        <button aria-label="Zoom in" disabled={zoom >= 3} onClick={() => size(zoom + 0.5)}>
          <ZoomIn />
        </button>
        <button aria-label="Zoom out" disabled={zoom === 1} onClick={() => size(zoom - 0.5)}>
          <ZoomOut />
        </button>
      </div>
      <div className="at-ocean">
        <svg
          className="at-world"
          style={probeOn ? { cursor: 'crosshair', touchAction: 'none' } : undefined}
          onPointerDown={point}
          onPointerMove={(e) => {
            if (e.buttons === 1) point(e)
          }}
          viewBox={[
            Math.max(0, Math.min(900 - w, cx - w / 2)),
            Math.max(0, Math.min(390 - h, cy - h / 2)),
            w,
            h,
          ].join(' ')}
          aria-label="Regional traffic map"
        >
          <defs>
            <pattern id="atlasgrid" width="45" height="45" patternUnits="userSpaceOnUse">
              <path d="M45 0H0V45" fill="none" stroke="#526f9b" strokeOpacity=".24" />
            </pattern>
            <radialGradient id="sea">
              <stop stopColor="#21507d" />
              <stop offset="1" stopColor="#0a1f3c" />
            </radialGradient>
          </defs>
          {globe ? (
            <circle cx="450" cy="193" r="186" fill="url(#sea)" stroke="#71ceff" />
          ) : (
            <rect width="900" height="390" fill="url(#atlasgrid)" />
          )}
          <path d={path} fill="#294c73" stroke="#567e9e" strokeWidth=".85" fillRule="evenodd" />
          {loc.map(([x, y, z], j) => {
            const k = layer === 2 ? 0 : f.sites[j].route,
              [u, v, z2] = loc[k]
            if (z < 0 || z2 < 0 || j === k || (layer === 2 && !bit(f.d.replicas, j))) return null
            return (
              <path
                key={j}
                d={
                  'M' +
                  x +
                  ' ' +
                  y +
                  ' Q' +
                  (x + u) / 2 +
                  ' ' +
                  Math.max(5, Math.min(y, v) - Math.abs(u - x) * 0.27) +
                  ' ' +
                  u +
                  ' ' +
                  v
                }
                className="at-flow"
                stroke={layer === 2 ? '#c2a6ff' : '#58dae9'}
              />
            )
          })}
          {loc.map(([x, y, z], j) => {
            if (z < 0) return null
            const s = f.sites[j],
              color = s.fail || s.ms >= 300 ? '#ff9079' : s.ms >= 200 ? '#ffd078' : '#53efcf'
            const dx = j === 5 || j === 0 ? -14 : 14
            return (
              <g
                key={j}
                transform={'translate(' + x + ' ' + y + ')'}
                role="button"
                aria-label={'Select ' + regions[j]}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (['Enter', ' '].includes(e.key)) {
                    e.preventDefault()
                    pick(j)
                  }
                }}
                onClick={() => pick(j)}
              >
                <circle
                  r={layer === 1 ? Math.min(49, 15 + s.ms / 10) : 17}
                  fill={color}
                  opacity=".18"
                />
                {id === j && <circle r="13" stroke="white" strokeWidth="2" fill="none" />}
                <circle r="7" fill={color} stroke="#0a1834" strokeWidth="2" />
                <text x={dx} y={j === 0 ? -13 : 5} textAnchor={dx < 0 ? 'end' : 'start'}>
                  {regions[j]}
                  {layer === 1 ? ' ' + s.ms + 'ms' : ''}
                </text>
              </g>
            )
          })}
          {probeOn && (
            <g pointerEvents="none">
              <path
                d={'M' + px + ' ' + py + ' L' + loc[best.j][0] + ' ' + loc[best.j][1]}
                stroke="#ffdc92"
                strokeDasharray="4 4"
              />
              <circle cx={px} cy={py} r="8" fill="#ffdc92" stroke="#1a273c" strokeWidth="3" />
            </g>
          )}
        </svg>
      </div>
      {probeOn && (
        <div className="at-box">
          <b>
            Customer probe · {best.ms} ms to {regions[best.j]}
          </b>
          <small>
            Move the gold dot to estimate a round trip by distance. This preview excludes server
            work.
          </small>
          {['Longitude', 'Latitude'].map((name, j) => (
            <label key={name}>
              {name} · {probe[j]}°
              <input
                type="range"
                aria-label={name}
                min={j ? -72 : -180}
                max={j ? 84 : 180}
                value={probe[j]}
                onChange={(e) => move(probe.map((v, i) => (i === j ? +e.target.value : v)))}
              />
            </label>
          ))}
          <small>
            {estimates
              .slice(1, 4)
              .map((x) => regions[x.j] + ' ' + x.ms + ' ms')
              .join(' · ')}
          </small>
        </div>
      )}
      {globe && (
        <label>
          Rotate globe
          <input
            type="range"
            min="-180"
            max="180"
            value={longitude}
            onChange={(e) => turn(+e.target.value)}
          />
        </label>
      )}
      <div className="at-sites">
        {regions.map((x, j) => (
          <button key={x} aria-pressed={j === id} onClick={() => pick(j)}>
            {x}
            <small>
              {f.sites[j].ms} ms · {f.d.fleet[j] ? 'Live' : 'Remote'}
            </small>
          </button>
        ))}
      </div>
      <div className="at-box">
        <div className="ga-row">
          <b>
            {regions[id]} → {regions[site.route]}
          </b>
          <small>
            {new Date(instant + f.i * 5000).toLocaleTimeString('en-GB', { timeZone: zones[id] })}{' '}
            local
          </small>
        </div>
        <p>
          {n(site.demand * 1000)} req/s · {site.ms} ms · {n(site.busy * 100)}% load ·{' '}
          {site.redirect
            ? 'Standby serving'
            : site.standby
              ? 'Buffering during promotion'
              : n(site.fail * 1000) + ' failed/s'}
        </p>
        <button onClick={open}>Inspect regional architecture</button>
      </div>
      <small>
        Land · Natural Earth. Colors show latency and failures. Routes and timings are simulated.
      </small>
    </>
  )
}
