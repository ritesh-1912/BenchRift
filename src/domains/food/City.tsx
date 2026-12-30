import { memo, useId, useRef, useState } from 'react'
import { Minus, Plus, LocateFixed } from 'lucide-react'
import {
  key,
  minutes,
  nodes,
  streets,
  x,
  y,
  regions,
  zones,
  shops,
  names,
  starts,
  type Road,
} from './roads'
import { fmt, type Result } from './model'
const X = (n: number) => 43 + 62 * x(n),
  Y = (n: number) => 44 + 58 * y(n)
function tree(u: number, v: number) {
  return (
    <g transform={'translate(' + u + ' ' + v + ')'}>
      <ellipse cx="2" cy="4" rx="6" ry="4" fill="#101b20" opacity=".6" />
      <circle r="6" fill="#20574d" />
      <circle cy="-2" r="5" fill="#357c63" />
      <circle cx="-1" cy="-4" r="2" fill="#63a56e" />
    </g>
  )
}
const Blocks = memo(function Blocks() {
  return (
    <g>
      <rect width="830" height="552" fill="#132332" />
      {nodes
        .filter((n) => x(n) < 12 && y(n) < 8)
        .map((n) => {
          const park = [4, 15, 33, 42, 50, 59, 79, 97].includes(n)
          const pond = [8, 9, 21, 22, 65, 66, 78].includes(n)
          return (
            <g key={n} transform={'translate(' + X(n) + ' ' + Y(n) + ')'}>
              <rect
                x="6"
                y="6"
                width="50"
                height="46"
                rx="7"
                fill={park ? '#224b43' : pond ? '#184e66' : '#243548'}
              />
              {park ? (
                <>
                  <path
                    d="M10 20L23 30 43 10M33 20L50 38"
                    fill="none"
                    stroke="#579077"
                    strokeWidth="3"
                  />
                  {tree(18, 35)}
                  {tree(43, 23)}
                  {tree(28, 15)}
                  {tree(38, 43)}
                </>
              ) : pond ? (
                <path
                  d="M15 19q4 3 8 0t8 0m-5 15q4 3 8 0t8 0"
                  stroke="#4086a3"
                  strokeWidth="2"
                  fill="none"
                />
              ) : (
                [0, 1, 2, 3].map((i) => {
                  const w = 12 + ((n + i * 3) % 9),
                    h = 9 + ((n + i) % 7)
                  return (
                    <g
                      key={i}
                      transform={
                        'translate(' +
                        (11 + 21 * (i % 2)) +
                        ' ' +
                        (11 + 20 * Math.floor(i / 2)) +
                        ')'
                      }
                    >
                      <rect y="4" width={w} height={h} fill="#142131" rx="2" />
                      <rect
                        width={w}
                        height={h}
                        rx="2"
                        fill={['#445369', '#35495d', '#4f5667', '#3c4b62'][(n + i) % 4]}
                      />
                      <path d={'M2 2h' + (w - 4)} stroke="#ffffff30" strokeWidth="1.4" />
                      <rect
                        y={h + 1}
                        x="2"
                        height="1.5"
                        width="4"
                        fill={(n + i) % 6 === 0 ? '#ffc375' : '#67839c'}
                      />
                    </g>
                  )
                })
              )}
              {!pond && !park && n % 3 === 0 && tree(29, 28)}
            </g>
          )
        })}
    </g>
  )
})
export const layers = ['Live city', 'Demand', 'Coverage', 'Traffic', 'Delivery health']
type Frame = Result['end']
export function City({
  frame,
  t,
  road,
  shop = 0,
  home = 58,
  path = [],
  seen = [],
  select,
  choose,
  inspect,
  roadClick,
  position,
  reported,
  mini = false,
  layer = 0,
}: {
  frame: Frame
  t: number
  road: Road
  shop?: number
  home?: number
  path?: number[]
  seen?: number[]
  select?: (n: number) => void
  choose?: (n: number) => void
  inspect?: (n: number) => void
  roadClick?: (a: number, b: number) => void
  position?: number[]
  reported?: number[]
  mini?: boolean
  layer?: number
}) {
  const [zoom, set] = useState(1),
    [offset, pan] = useState([0, 0]),
    ref = useRef<SVGSVGElement>(null)
  const drag = useRef<number[]>([]),
    uid = useId().replaceAll(':', '')
  const w = 830 / zoom,
    h = 552 / zoom
  const clamp = (a: number, l: number) => Math.min(l, Math.max(0, a))
  const ox = clamp((830 - w) / 2 + offset[0], 830 - w),
    oy = clamp((552 - h) / 2 + offset[1], 552 - h)
  function marker(u: number, v: number, c: string, id: number) {
    return (
      <g
        key={id}
        transform={'translate(' + u + ' ' + v + ')'}
        onClick={() => !drag.current[4] && inspect?.(id)}
        style={{ cursor: inspect ? 'pointer' : 'default' }}
      >
        <title>{names[id] ?? 'Tracked rider'}</title>
        <ellipse rx="13" ry="5" cy="6" fill="#0b1727" opacity=".5" />
        <circle cx="-7" cy="5" r="3.7" fill="#152132" stroke="#bccbde" />
        <circle cx="7" cy="5" r="3.7" fill="#152132" stroke="#bccbde" />
        <path d="M-11 1H4L6 -4H9L11 3H-11Z" fill={c} />
        <rect x="-12" y="-8" width="8" height="8" rx="1.5" fill={c} />
        <path d="M-2 1L0 -6L6 -3" fill="none" stroke="#e0edfa" strokeWidth="3" />
        <circle cx="1" cy="-9" r="4.2" fill={c} />
        <path d="M1 -9h5" stroke="#132333" strokeWidth="1.5" />
      </g>
    )
  }
  return (
    <div className="ds-map">
      <svg
        ref={ref}
        viewBox={[ox, oy, w, h].join(' ')}
        aria-label="Schematic Bengaluru delivery map"
        role="img"
        style={{ touchAction: zoom > 1 ? 'none' : 'pan-y' }}
        onPointerDown={(e) => {
          drag.current = [e.clientX, e.clientY, ...offset, 0]
        }}
        onPointerMove={(e) => {
          if (!e.buttons || !drag.current.length || zoom === 1) return
          const [u, v, a, b] = drag.current,
            scale = w / e.currentTarget.clientWidth
          if (Math.hypot(u - e.clientX, v - e.clientY) > 4) drag.current[4] = 1
          pan([
            clamp(a + (u - e.clientX) * scale + (830 - w) / 2, 830 - w) - (830 - w) / 2,
            clamp(b + (v - e.clientY) * scale + (552 - h) / 2, 552 - h) - (552 - h) / 2,
          ])
        }}
      >
        <defs>
          <radialGradient id={uid}>
            <stop stopColor="#ff714e" />
            <stop offset="1" stopColor="#fb6254" stopOpacity="0" />
          </radialGradient>
        </defs>
        <Blocks />
        {streets.map(([a, b]) => {
          const big = x(a) === x(b) ? x(a) % 3 === 0 : y(a) % 4 === 0,
            closed = road.closed.includes(key(a, b)),
            slow = minutes(a, b, road) > 1.8
          return (
            <g
              key={key(a, b)}
              onClick={() => !drag.current[4] && roadClick?.(a, b)}
              style={{ cursor: roadClick ? 'pointer' : 'default' }}
            >
              <title>
                Road {a} to {b} · {closed ? 'Closed' : fmt(minutes(a, b, road)) + ' min'}
              </title>
              <path
                d={'M' + X(a) + ' ' + Y(a) + 'L' + X(b) + ' ' + Y(b)}
                strokeWidth={big ? 11 : 8}
                stroke={
                  closed
                    ? '#902e46'
                    : layer === 3
                      ? slow
                        ? '#c85845'
                        : '#27796f'
                      : big
                        ? '#59637a'
                        : '#39495d'
                }
              />
              <path
                d={'M' + X(a) + ' ' + Y(a) + 'L' + X(b) + ' ' + Y(b)}
                stroke={closed ? '#ffb1ae' : big ? '#c1c2a7' : '#718298'}
                strokeWidth={closed ? 3 : 1}
                strokeDasharray="5 5"
              />
              {road.oneWay.includes(key(a, b)) && (
                <text x={(X(a) + X(b)) / 2} y={(Y(a) + Y(b)) / 2} fill="white" fontSize="16">
                  {x(a) === x(b) ? '↓' : '→'}
                </text>
              )}
            </g>
          )
        })}
        {zones.map((n, j) => {
          const p = frame.parts[j],
            power = [0, p.orders / 100, 1 - p.assigned / (p.orders || 1), 0, p.eta / 40][layer]
          return (
            <g key={j}>
              <circle
                cx={X(n)}
                cy={Y(n)}
                r="155"
                fill={'url(#' + uid + ')'}
                opacity={Math.min(1, power)}
                pointerEvents="none"
              />
              <text
                x={X(n)}
                y={Y(n) - 84}
                fontSize="13"
                textAnchor="middle"
                letterSpacing="1"
                fontWeight="700"
                fill="#e5edf9"
                stroke="#172536"
                strokeWidth="4"
                paintOrder="stroke"
              >
                {regions[j].toUpperCase()}
              </text>
            </g>
          )
        })}
        {seen.map((n) => (
          <circle key={n} cx={X(n)} cy={Y(n)} r="12" fill="#9877ff99" />
        ))}
        <polyline
          points={path.map((n) => X(n) + ',' + Y(n)).join(' ')}
          fill="none"
          stroke="#121e29"
          strokeWidth="10"
          strokeLinejoin="round"
        />
        <polyline
          points={path.map((n) => X(n) + ',' + Y(n)).join(' ')}
          fill="none"
          stroke="#ffb64c"
          strokeWidth="5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {nodes.map((n) => (
          <circle
            key={n}
            cx={X(n)}
            cy={Y(n)}
            r="10"
            fill={seen.includes(n) ? '#b69dff' : 'transparent'}
            onClick={() => !drag.current[4] && select?.(n)}
            style={{ cursor: select ? 'crosshair' : 'default' }}
          >
            <title>Intersection {n}</title>
          </circle>
        ))}
        {zones.map((n, j) => (
          <g
            key={n}
            transform={'translate(' + X(n) + ' ' + Y(n) + ')'}
            onClick={() => !drag.current[4] && choose?.(j)}
            style={{ cursor: choose ? 'pointer' : 'default' }}
          >
            <title>{shops[j]}</title>
            <circle r="21" fill={shop === j ? '#ffb33e' : '#ff815b'} fillOpacity=".24" />
            <circle
              r="16"
              fill={frame.infra.f.down && j === 3 ? '#ff7584' : shop === j ? '#ffc25c' : '#f8ede2'}
            />
            <path d="M-8 -2H8V8H-8ZM-10 -2L-7 -8H7L10 -2Z" fill="#182b38" />
            <path d="M-5 -7v5m5 -5v5m5 -5v5M-4 8V2" stroke="#ff9e58" strokeWidth="3" />
            <rect x="-59" y="20" width="118" height="21" rx="7" fill="#0b1423" opacity=".95" />
            <text y="35" textAnchor="middle" fill="#fff6e8" fontSize="13" fontWeight="600">
              {shops[j]}
            </text>
          </g>
        ))}
        {starts.map((a, j) => {
          const dest = a + 1,
            dt = minutes(a, dest, road)
          const f = Number.isFinite(dt) ? Math.abs(((t / dt + j * 0.21) % 2) - 1) : 0
          return marker(X(a) + f * 62, Y(a), frame.utilization > 0.85 ? '#ff8a7b' : '#64ebcb', j)
        })}
        <g transform={'translate(' + X(home) + ' ' + Y(home) + ')'}>
          <circle r="15" fill="#ae9aff" stroke="#fff" strokeWidth="2" />
          <path d="M-9 0L0 -8L9 0H6V8H-6V0Z" fill="#211d46" />
        </g>
        {position && marker(43 + 62 * position[0], 44 + 58 * position[1], '#ffb945', -1)}
        {reported && (
          <circle
            cx={43 + 62 * reported[0]}
            cy={44 + 58 * reported[1]}
            r="18"
            stroke="#a3d5ff"
            fill="none"
            strokeDasharray="4 2"
            strokeWidth="3"
          />
        )}
        {road.rain && (
          <g pointerEvents="none" opacity=".38">
            {Array.from({ length: 155 }, (_, k) => (
              <path
                key={k}
                d={'M' + ((k * 173) % 830) + ' ' + ((k * 139 + t * 500) % 552) + 'l-4 11'}
                stroke="#aadaff"
                strokeWidth="1.5"
              />
            ))}
          </g>
        )}
      </svg>
      {!mini && (
        <div className="ds-zoom">
          {[
            ['Zoom in', Plus],
            ['Zoom out', Minus],
            ['Recenter', LocateFixed],
          ].map(([name, Icon], j) => (
            <button
              key={j}
              aria-label={String(name)}
              onClick={() => {
                if (j === 2) {
                  set(1)
                  pan([0, 0])
                } else set(Math.max(1, Math.min(3, zoom + (j ? -0.5 : 0.5))))
              }}
            >
              <Icon />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
