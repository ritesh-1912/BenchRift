import { memo, useId, useRef, useState } from 'react'
import { Minus, Plus, LocateFixed } from 'lucide-react'
import { compact, type Result } from './model'

export const communities = ['Friends', 'Match fans', 'Creators', 'Travel', 'Design', 'Campus']
const locations = [
  [154, 114],
  [392, 70],
  [609, 122],
  [606, 322],
  [371, 362],
  [143, 313],
]
const hues = ['#70e6ff', '#ff91ae', '#c4a1ff', '#ffac77', '#ff74ce', '#74f3bc']
export const layers = ['Reach', 'Reactions', 'Reposts', 'Delivery lag', 'Cleanup']
const sizes = [0.04, 0.47, 0.19, 0.07, 0.11, 0.12]
export function group(f: Result['end'], i: number) {
  const delay = [0, 60, 96, 135, 145, 170][i]
  const reached = f.t < delay ? 0 : Math.floor(f.reach * sizes[i])
  return {
    reached,
    likes: Math.min(reached, Math.round(f.likes * sizes[i])),
    shares: Math.min(reached, Math.round(f.shares * sizes[i])),
    delay,
  }
}
// Fixed coordinates prevent the graph from jumping between replay samples.
const clusters = locations.map(([x, y], i) =>
  Array.from({ length: [22, 68, 42, 26, 31, 35][i] }, (_, j) => {
    const a = j * 2.4 + i,
      r = 10 + Math.sqrt(j) * 10
    return {
      x: x + Math.cos(a) * r,
      y: y + Math.sin(a) * r * 0.74,
      r: j % 9 === 0 ? 4.2 : 1.3 + (j % 4) * 0.49,
    }
  }),
)
const stars = Array.from({ length: 190 }, (_, i) => (
  <circle
    key={i}
    cx={(i * 83) % 756}
    cy={(i * i * 127) % 427}
    r={i % 3 === 0 ? 1 : 0.6}
    fill="#c5b7ff"
    opacity={0.12 + (i % 6) / 19}
  />
))
const Cloud = memo(function Cloud({ index, tone }: { index: number; tone: string }) {
  const dots = clusters[index],
    [x, y] = locations[index]
  return (
    <g>
      {dots.map((p, j) => (
        <g key={j}>
          <line
            x1={j % 3 === 0 ? x : dots[Math.floor(j / 2)].x}
            y1={j % 3 === 0 ? y : dots[Math.floor(j / 2)].y}
            x2={p.x}
            y2={p.y}
            stroke={tone}
            opacity=".45"
          />
          <circle cx={p.x} cy={p.y} r={p.r} fill={tone} />
        </g>
      ))}
    </g>
  )
})
export const Universe = memo(function Universe({
  frame: f,
  layer = 0,
  selected = 1,
  choose,
  playing = false,
}: {
  frame: Result['end']
  layer?: number
  selected?: number
  choose?: (i: number) => void
  playing?: boolean
}) {
  const id = useId().replace(/[^a-z0-9]/gi, '')
  const [zoom, setZoom] = useState(1),
    [offset, move] = useState([0, 0])
  const drag = useRef<number[]>([])
  const active = !!choose
  const scale = (next: number) => {
    setZoom(next)
    move(next === 1 ? [0, 0] : [380 - locations[selected][0], 215 - locations[selected][1]])
  }
  return (
    <div className={'rp-universe' + (playing ? ' rp-playing' : '')}>
      <svg
        viewBox="0 0 760 430"
        role={active ? 'group' : 'img'}
        aria-label={'Post 482 · ' + layers[layer]}
        style={{ touchAction: zoom > 1 ? 'none' : 'pan-y', cursor: zoom > 1 ? 'grab' : undefined }}
        onPointerDown={(e) => {
          if (zoom > 1) {
            drag.current = [e.clientX, e.clientY, ...offset]
            e.currentTarget.setPointerCapture(e.pointerId)
          }
        }}
        onPointerMove={(e) => {
          if (!drag.current.length) return
          const [x, y, u, v] = drag.current,
            k = 760 / e.currentTarget.clientWidth / zoom
          move([
            Math.max(-315, Math.min(315, u + (e.clientX - x) * k)),
            Math.max(-170, Math.min(170, v + (e.clientY - y) * k)),
          ])
        }}
        onLostPointerCapture={() => (drag.current = [])}
      >
        <defs>
          <radialGradient id={id + 'core'}>
            <stop stopColor="#f5e4ff" />
            <stop offset=".35" stopColor="#c491ff" />
            <stop offset="1" stopColor="#853bf9" />
          </radialGradient>
          {hues.map((h, i) => (
            <radialGradient id={id + i} key={i}>
              <stop stopColor={h} stopOpacity=".28" />
              <stop offset="1" stopColor={h} stopOpacity="0" />
            </radialGradient>
          ))}
        </defs>
        {stars}
        <g
          transform={
            'translate(380 215) scale(' +
            zoom +
            ') translate(' +
            (-380 + offset[0]) +
            ' ' +
            (-215 + offset[1]) +
            ')'
          }
        >
          {[55, 98, 161, 242, 322].map((r) => (
            <circle
              key={r}
              cx="380"
              cy="215"
              r={r}
              stroke="#a691ff"
              opacity=".16"
              fill="none"
              strokeDasharray="3 5"
            />
          ))}
          {locations.map(([x, y], i) => {
            const info = group(f, i),
              color =
                layer === 3 && f.backlog
                  ? '#ff865e'
                  : layer === 4 && f.t >= 540
                    ? f.copies
                      ? '#ffc579'
                      : '#73ffc4'
                    : layer === 1
                      ? '#ff88aa'
                      : layer === 2
                        ? '#69e7ff'
                        : hues[i]
            const metric =
              layer === 3
                ? compact(f.backlog * sizes[i]) + ' queued'
                : layer === 4
                  ? f.t < 540
                    ? 'Live'
                    : f.copies
                      ? 'Purging'
                      : 'Cleared'
                  : compact([info.reached, info.likes, info.shares][layer])
            const on = !!info.reached
            const path =
              'M380 215 Q' + ((380 + x) / 2 + 40) + ' ' + ((215 + y) / 2 - 40) + ' ' + x + ' ' + y
            return (
              <g
                key={i}
                onClick={() => choose?.(i)}
                style={{ cursor: active ? 'pointer' : 'inherit' }}
                {...(active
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
                <g opacity={on ? 1 : 0.24}>
                  <path d={path} stroke={color} fill="none" opacity=".34" strokeWidth="2" />
                  {on && (
                    <path
                      d={path}
                      stroke={color}
                      fill="none"
                      className="rp-pulse"
                      strokeDasharray="3 13"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                  )}
                  <ellipse cx={x} cy={y} rx={115} ry={90} fill={'url(#' + id + i + ')'} />
                  <Cloud index={i} tone={color} />
                  <circle
                    cx={x}
                    cy={y}
                    r={selected === i ? 16 : 11}
                    fill="#100c2c"
                    stroke={color}
                    strokeWidth="2"
                  />
                  <circle cx={x} cy={y} r={selected === i ? 9 : 6} fill={color} />
                </g>
                <g transform={'translate(' + x + ' ' + (y + (i === 4 ? -65 : 32)) + ')'}>
                  <rect
                    x="-77"
                    y="-3"
                    width="154"
                    height="43"
                    rx="12"
                    fill="#0c0a22ed"
                    stroke={selected === i ? color : '#403755'}
                  />
                  <text textAnchor="middle" y="14" fill="white" fontSize="15" fontWeight="600">
                    {communities[i]}
                  </text>
                  <text textAnchor="middle" y="31" fill={color} fontSize="14">
                    {metric}
                  </text>
                </g>
              </g>
            )
          })}
          <circle cx="380" cy="215" r="53" fill={'url(#' + id + '2)'} />
          <circle cx="380" cy="215" r="32" fill="#160c36" stroke="#a770f9" strokeWidth="2" />
          <circle cx="380" cy="215" r="25" fill={'url(#' + id + 'core)'} />
          <path
            d="M367 213l27-10-9 25-6-10zM379 218l15-15"
            stroke="#231143"
            strokeWidth="2"
            fill="none"
            strokeLinejoin="round"
          />
          <text x="380" y="268" textAnchor="middle" fontSize="13" fontWeight="700" fill="#ebdcff">
            #482
          </text>
        </g>
      </svg>
      {active && (
        <div className="rp-zoom">
          {[Minus, LocateFixed, Plus].map((Icon, i) => (
            <button
              key={i}
              aria-label={['Zoom out', 'Reset network', 'Zoom in'][i]}
              disabled={(i === 0 && zoom === 1) || (i === 2 && zoom >= 2.5)}
              onClick={() => scale(i === 1 ? 1 : zoom + (i - 1) * 0.5)}
            >
              <Icon />
            </button>
          ))}
        </div>
      )}
    </div>
  )
})
