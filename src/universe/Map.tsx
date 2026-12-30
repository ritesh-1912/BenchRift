import { useState } from 'react'
import {
  Link2,
  Ticket,
  ShoppingBag,
  MessagesSquare,
  Play,
  Utensils,
  CarFront,
  Heart,
  Layers3,
} from 'lucide-react'
import { names, compact, routes, type Frame } from './model'
export const icons = [Link2, Ticket, ShoppingBag, MessagesSquare, Play, Utensils, CarFront, Heart]
const points = [
  [384, 69],
  [619, 117],
  [692, 240],
  [604, 369],
  [384, 417],
  [164, 369],
  [76, 240],
  [149, 117],
]
const colors = [
  '#53eaff',
  '#a39cff',
  '#ffc57b',
  '#64f5ca',
  '#fd828f',
  '#ff9c65',
  '#6abfff',
  '#ff96d8',
]
const tower = (x: number, y: number, h: number, c: string, w = 17) => (
  <g transform={'translate(' + x + ' ' + y + ')'}>
    <path d={`M0 0l-${w} -${w / 2}v-${h}l${w} ${w / 2}z`} fill="#191938" stroke={c} />
    <path d={`M0 0l${w} -${w / 2}v-${h}l-${w} ${w / 2}z`} fill={c} opacity=".52" />
    <path d={`M0 -${h}l-${w} -${w / 2} ${w} -${w / 2} ${w} ${w / 2}z`} fill={c} />
    {Array.from({ length: Math.floor(h / 7) }, (_, i) => (
      <path key={i} d={`M-12 -${11 + i * 7}l8 4m7 0l9 -4`} stroke={c} strokeWidth="2" />
    ))}
  </g>
)
export function City({
  f,
  selected,
  choose,
  moving,
}: {
  f: Frame
  selected: number
  choose: (i: number) => void
  moving: boolean
}) {
  const [mode, set] = useState('Traffic')
  return (
    <div className={'nx-city ' + (moving ? 'nx-play' : '')}>
      <svg viewBox="0 0 768 500" aria-label="Nexa city and request routes" role="group">
        <defs>
          <pattern id="nxgrid" width="76" height="38" patternUnits="userSpaceOnUse">
            <path d="M0 0L76 38 M0 38L76 0" stroke="#7066bb" opacity=".22" />
          </pattern>
          <radialGradient id="nxlight">
            <stop stopColor="#8359ff" stopOpacity=".44" />
            <stop offset="1" stopColor="#8a72ff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="768" height="500" fill="url(#nxgrid)" />
        <ellipse cx="384" cy="250" rx="300" ry="210" fill="url(#nxlight)" />
        {Array.from({ length: 70 }, (_, i) => {
          const x = (i * 197) % 767,
            y = (i * i * 61) % 500
          return (
            <g key={i} opacity=".19">
              {tower(x, y, 7 + (i % 22), '#807bda', 7)}
            </g>
          )
        })}
        {points.map(([x, y], i) => (
          <g key={i}>
            <path d={`M384 250L${x} ${y}`} stroke="#393068" strokeWidth="9" />
            <path
              className="nx-path"
              d={`M384 250L${x} ${y}`}
              stroke={f.late[i] ? '#ff785b' : colors[i]}
              strokeWidth={selected === i ? 4 : 2}
              strokeDasharray="8 7"
            />
          </g>
        ))}
        {routes.map(([a, b], i) =>
          f.flow[i] > 0 && (a === selected || b === selected) ? (
            <path
              key={i}
              className="nx-path"
              d={`M${points[a].join(' ')} Q384 188 ${points[b].join(' ')}`}
              fill="none"
              stroke="#fff"
              opacity=".75"
              strokeWidth="2"
              strokeDasharray="3 7"
            />
          ) : null,
        )}
        {[90, 77, 64].map((rx) => (
          <ellipse
            key={rx}
            cx="384"
            cy="249"
            rx={rx}
            ry={rx * 0.5}
            stroke="#aa88ff"
            fill="#271757"
            opacity=".84"
          />
        ))}
        {tower(350, 254, 35, '#7562fb')}
        {tower(418, 254, 35, '#7562fb')}
        {tower(384, 269, 73, '#bb98ff', 26)}
        <text x="384" y="317" textAnchor="middle" fill="#e6dfff" fontSize="14" letterSpacing="3">
          NEXA CORE
        </text>
        {points.map(([x, y], i) => {
          const Icon = icons[i],
            c = colors[i],
            sel = i === selected
          return (
            <g
              key={i}
              role="button"
              tabIndex={0}
              aria-pressed={sel}
              transform={`translate(${x} ${y})`}
              onClick={() => choose(i)}
              onKeyDown={(e) => {
                if (['Enter', ' '].includes(e.key)) {
                  e.preventDefault()
                  choose(i)
                }
              }}
            >
              <ellipse cy="2" rx="62" ry="26" fill="#100e27" stroke={c} strokeWidth={sel ? 3 : 1} />
              {tower(-28, 3, 22, c)}
              {tower(27, 2, 29, c)}
              {tower(0, 14, 48, c, 22)}
              <Icon x="-9" y="-53" width="18" height="18" color="#17142e" strokeWidth={3} />
              <rect
                x="-66"
                y="19"
                width="132"
                height="50"
                rx="12"
                fill={sel ? '#342750' : '#111128'}
                stroke={sel ? 'white' : c}
                strokeWidth={sel ? 2 : 1}
              />
              <circle cx="-53" cy="35" r="4" fill={f.late[i] ? '#ff947f' : '#5ef1c4'} />
              <text y="40" fontSize="16" textAnchor="middle" fontWeight="650" fill="white">
                {names[i]}
              </text>
              <text y="59" fontSize="14" textAnchor="middle" fill={f.late[i] ? '#ffab93' : c}>
                {mode === 'Traffic' ? compact(f.demand[i]) + '/min' : compact(f.late[i]) + ' late'}
              </text>
            </g>
          )
        })}
      </svg>
      <div className="nx-switch">
        <span className="nx-pan">Swipe map ↔</span>
        <Layers3 size={15} />
        {['Traffic', 'Delays'].map((x) => (
          <button key={x} aria-pressed={mode === x} onClick={() => set(x)}>
            {x}
          </button>
        ))}
      </div>
    </div>
  )
}
