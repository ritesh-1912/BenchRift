import { useId, useState } from 'react'
import { x, y, zones, streets, nodes } from '../food/roads'
import { cars } from './dispatch'
import { fmt, type Result } from './model'
export const layers = ['Demand', 'Supply', 'Surge', 'Forecast +15', 'GPS']
const xy = (u: number, v: number) => [
  60 + u * 50 + 12 * Math.sin(v * 0.8) + 5 * Math.sin(u * 1.4),
  50 + v * 47 + 10 * Math.cos(u * 0.82) + v * Math.sin(u),
]
const pos = (n: number) => xy(x(n), y(n))
const line = (path: number[]) => path.map((n) => pos(n).join(',')).join(' ')
const circuit = [
  27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 49, 62, 75, 88, 87, 86, 85, 84, 83, 82, 81, 80, 79, 66,
  53, 40,
]
const detour = [27, 14, 15, ...circuit.slice(1)]
export function MapView({
  frame,
  t,
  zone = 0,
  layer = 2,
  path = [],
  spot,
  choose,
  inspect,
  ghost,
  focus = -1,
}: {
  frame: Result['end']
  t: number
  zone?: number
  layer?: number
  path?: number[]
  spot?: number[]
  ghost?: number[]
  choose?: (i: number) => void
  inspect?: (i: number) => void
  focus?: number
}) {
  const uid = useId().replace(/[^a-z0-9]/gi, '')
  const ref = (s: string) => 'url(#' + uid + s + ')'
  const [zoom, toggle] = useState(false)
  const [cx, cy] = pos(zones[zone])
  const values = frame.parts.map(
    (p) => [p.count, p.available, p.surge, p.expected, frame.stale ? 1 : 0][layer],
  )
  const max = Math.max(...values, 1)
  const color = layer === 1 ? '#5bfaca' : layer === 3 ? '#b6a1ff' : '#35dafa'
  const loop = frame.f.closed ? detour : circuit
  const interactive = !!choose
  return (
    <div className="dr-map">
      <svg
        viewBox={zoom ? [cx - 180, cy - 118, 360, 236].join(' ') : '0 0 720 476'}
        role={interactive ? 'group' : 'img'}
        aria-label={'Bengaluru schematic · ' + layers[layer]}
      >
        <defs>
          <pattern
            id={uid + 'tile'}
            width="45"
            height="36"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-16)"
          >
            <rect width="45" height="36" fill="#0c2134" />
            <path d="M1 1h18v15H1zm21 0h21v26H22zM1 19h18v13H1z" fill="#132d43" />
            <rect x="23" y="29" width="20" height="3" fill="#1b3547" />
          </pattern>
          {frame.parts.map((p, i) => (
            <radialGradient key={i} id={uid + 'z' + i}>
              <stop
                stopColor={
                  layer === 4 && !frame.stale
                    ? '#52ffb5'
                    : (layer === 2 && p.surge > 1.3) ||
                        (layer === 0 && p.count === max) ||
                        layer === 4
                      ? '#ff8352'
                      : color
                }
                stopOpacity=".65"
              />
              <stop offset="1" stopColor={color} stopOpacity="0" />
            </radialGradient>
          ))}
          <pattern width="79" height="100" patternUnits="userSpaceOnUse" id={uid + 'rain'}>
            <path
              d="M15 0l-6 13m63 22-7 16M27 73l-5 12"
              stroke="#90deff"
              opacity=".25"
              strokeWidth="1.3"
            />
          </pattern>
        </defs>
        <rect x="-100" y="-100" width="920" height="676" fill={ref('tile')} />
        <path
          d="M0 215 Q200 270 244 170T420 207 T720 197"
          stroke="#105879"
          strokeWidth="18"
          fill="none"
        />
        <path d="M275 476Q245 350 127 367T0 334L0 476M338 0Q294 104 448 81L473 0" fill="#12403f" />
        {nodes.map((n) => {
          const [u, v] = pos(n)
          return (
            <path
              key={n}
              d={'M' + u + ' ' + v + 'l58 53m-32 -50v50'}
              stroke="#28435b"
              strokeWidth=".9"
            />
          )
        })}
        {[7, 4].map((w, i) => (
          <g
            key={w}
            fill="none"
            stroke={i ? '#37576c' : '#0a1c2e'}
            strokeWidth={w}
            strokeLinecap="round"
          >
            {streets.map(([a, b]) => (
              <polyline key={a + '-' + b} points={line([a, b])} />
            ))}
          </g>
        ))}
        {frame.parts.map((p, i) => {
          const [u, v] = pos(zones[i])
          return (
            <ellipse
              key={i}
              cx={u}
              cy={v}
              rx="155"
              ry="123"
              opacity={0.22 + (0.78 * values[i]) / max}
              fill={ref('z' + i)}
            />
          )
        })}
        <g transform="translate(84,104) rotate(-21)">
          <ellipse rx="31" ry="21" fill="#135948" stroke="#71e8bc" strokeWidth="6" />
          <rect x="-11" y="-2" width="22" height="4" fill="#b8d593" />
        </g>
        <g transform="translate(619,96) rotate(-32)" stroke="#81a6bc" strokeWidth="6">
          <path d="M-41 -7h82M-41 7h82" />
          <path stroke="#15334b" strokeWidth="2" strokeDasharray="5 3" d="M-41 -7h82M-41 7h82" />
        </g>
        {frame.f.closed && (
          <polyline
            points={line([27, 28])}
            stroke="#ff7758"
            strokeWidth="7"
            strokeDasharray="8 4"
          />
        )}
        {frame.f.rain && <rect width="720" height="476" fill={ref('rain')} />}
        {path.length > 0 && (
          <>
            <polyline
              points={line(path)}
              stroke="#032d42"
              strokeWidth="11"
              fill="none"
              strokeLinejoin="round"
            />
            <polyline
              points={line(path)}
              stroke="#5cfce2"
              strokeWidth="5"
              fill="none"
              strokeLinejoin="round"
            />
            {path.slice(-1).map((n) => (
              <circle
                key={n}
                cx={pos(n)[0]}
                cy={pos(n)[1]}
                r="8"
                fill="#081627"
                stroke="#ffda78"
                strokeWidth="4"
              />
            ))}
          </>
        )}
        {frame.parts.map((p, i) => {
          const [u, v] = pos(zones[i])
          return (
            <g
              key={i}
              onClick={() => choose?.(i)}
              style={{ cursor: interactive ? 'pointer' : 'default' }}
              transform={'translate(' + u + ' ' + v + ')'}
            >
              {Array.from({ length: Math.min(10, Math.ceil(p.count / 32)) }, (_, k) => (
                <circle
                  key={k}
                  cx={Math.cos(k * 2.4) * (52 + 3 * k)}
                  cy={Math.sin(k * 2.4) * (36 + 2 * k)}
                  r="3.5"
                  fill="#ffdb81"
                  stroke="#433726"
                />
              ))}
              <circle
                r={zone === i ? 14 : 8}
                fill="#0b2a37"
                stroke={zone === i ? '#6ffedd' : '#a0dbff'}
                strokeWidth="2"
              />
              <circle r="4" fill="white" />
            </g>
          )
        })}
        {cars.map((c, i) => {
          const a = (i * 2.13 + t * 0.32) % loop.length,
            k = Math.floor(a),
            fraction = a - k,
            [x0, y0] = pos(loop[k]),
            [x1, y1] = pos(loop[(k + 1) % loop.length])
          const [u, v] =
            inspect && (!interactive || i === focus)
              ? pos(c.n)
              : [x0 + (x1 - x0) * fraction, y0 + (y1 - y0) * fraction]
          return (
            <g
              key={i}
              transform={
                'translate(' +
                u +
                ' ' +
                v +
                ') rotate(' +
                (inspect && !interactive
                  ? (i % 2) * 90
                  : (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI) +
                ')'
              }
              onClick={() => inspect?.(i)}
              style={{ cursor: inspect ? 'pointer' : 'default' }}
            >
              <title>
                {c.name} · #{c.id}
              </title>
              <rect x="-16" y="-14" width="32" height="28" fill="transparent" />
              <rect
                x="-11"
                y="-6"
                width="22"
                height="12"
                rx="4"
                fill={focus === i ? '#ffe076' : i % 3 ? '#b9f7ff' : '#53e6be'}
                stroke="#051528"
                strokeWidth="1.5"
              />
              <path d="M-7 -4h12v8H-7z" fill="#132e46" />
              <path d="M-4 -4h6v8h-6z" fill="#65c9e5" />
            </g>
          )
        })}
        {frame.parts.map((p, i) => {
          if (zoom && i !== zone) return null
          const [u, v] = pos(zones[i])
          return (
            <g
              key={p.name}
              transform={'translate(' + u + ' ' + (v + (i < 3 ? 52 : 59)) + ')'}
              style={{ cursor: interactive ? 'pointer' : 'default' }}
              onClick={() => choose?.(i)}
              {...(interactive
                ? {
                    role: 'button',
                    tabIndex: 0,
                    onKeyDown: (e: React.KeyboardEvent) => {
                      if (['Enter', ' '].includes(e.key)) {
                        e.preventDefault()
                        choose(i)
                      }
                    },
                  }
                : {})}
            >
              <rect
                x="-68"
                y="-18"
                width="136"
                height="50"
                rx="12"
                fill="#06192cf5"
                stroke={zone === i ? '#63ffdb' : '#476179'}
                strokeWidth="1.6"
              />
              <text
                fontFamily="Geist,sans-serif"
                textAnchor="middle"
                fontSize="16"
                fontWeight="600"
                fill="white"
              >
                {p.name}
              </text>
              <text textAnchor="middle" y="21" fontSize="15" fill="#8cf9e2">
                {layer === 4
                  ? frame.stale
                    ? 'Delayed'
                    : 'Live'
                  : layer === 2
                    ? values[i].toFixed(2) + '×'
                    : fmt(values[i]) + (layer === 1 ? ' free' : ' / min')}
              </text>
            </g>
          )
        })}
        {ghost && (
          <circle
            cx={xy(ghost[0], ghost[1])[0]}
            cy={xy(ghost[0], ghost[1])[1]}
            r="15"
            fill="none"
            stroke="#ffab65"
            strokeDasharray="4 3"
            strokeWidth="4"
          />
        )}
        {spot && (
          <circle
            cx={xy(spot[0], spot[1])[0]}
            cy={xy(spot[0], spot[1])[1]}
            r="9"
            stroke="white"
            fill="#039bc4"
            strokeWidth="4"
          />
        )}
      </svg>
      {interactive && (
        <button className="dr-zoom" onClick={() => toggle(!zoom)}>
          {zoom ? 'Show city' : 'Zoom to zone'}
        </button>
      )}
    </div>
  )
}
