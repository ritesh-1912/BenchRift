import { memo } from 'react'
import { clock, colors, districts, events, paths, type Frame } from './model'
export const n = (v: number) => v.toLocaleString('en-US')
export function objects(f: Frame) {
  return [f.live, f.expired, f.entries, f.views, f.temp, 1]
}
export const label = ['active IDs', 'old IDs', 'bundles', 'listeners', 'MB buffers', 'runtime']
function tower(x: number, y: number, h: number, color: string, id: number) {
  return (
    <g key={id} transform={`translate(${x} ${y})`}>
      <path fill="#12182d" stroke={color} strokeOpacity=".38" d="M-15 0 0 8 15 0 0 -8Z" />
      {h > 0 && (
        <g fill={color}>
          <path d={`M-15 0V-${h}l15 8V8Z`} fillOpacity=".64" />
          <path d={`M15 0V-${h}l-15 8V8Z`} fillOpacity=".35" />
          <path
            transform={'translate(0 -' + h + ')'}
            d="M-15 0 0 8 15 0 0 -8Z"
            stroke="white"
            strokeOpacity=".36"
          />
          {Array.from({ length: Math.floor(h / 9) }, (_, i) => (
            <path
              key={i}
              transform={'translate(0 -' + (i * 9 + 4) + ')'}
              stroke="#0d1224"
              strokeWidth="2"
              opacity=".62"
              d="M-15 0 0 8 15 0"
            />
          ))}
        </g>
      )}
    </g>
  )
}
export const City = memo(function City({
  f,
  selected,
  onSelect,
}: {
  f: Frame
  selected: number
  onSelect?: (i: number) => void
}) {
  return (
    <svg
      className="mm-city"
      viewBox="0 0 720 364"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Memory City in modeled megabytes"
      role="img"
    >
      <defs>
        <pattern
          id={onSelect ? 'streets' : 'print-streets'}
          width="48"
          height="24"
          patternUnits="userSpaceOnUse"
        >
          <path d="M0 12 24 0 48 12 24 24Z" fill="none" stroke="#343957" strokeWidth=".65" />
        </pattern>
      </defs>
      <rect width="720" height="364" rx="12" fill="#101326" />
      <rect width="720" height="364" fill={onSelect ? 'url(#streets)' : 'url(#print-streets)'} />
      <path
        d="M120 113H600M120 279H600M120 113V279M360 113V279M600 113V279"
        stroke="#67668e"
        strokeWidth="2"
        strokeDasharray="4 5"
      />
      {districts.map((name, i) => {
        const c = colors[i],
          x = 120 + (i % 3) * 240,
          y = i < 3 ? 114 : 282
        return (
          <g
            key={i}
            transform={`translate(${x} ${y})`}
            onClick={() => onSelect?.(i)}
            style={{ cursor: onSelect ? 'pointer' : 'default' }}
          >
            <title>
              {name} · {f.mb[i]} MB
            </title>
            <path
              d="M-102 0 0 -49 102 0 0 49Z"
              fill="#131932"
              stroke={c}
              strokeWidth={selected === i ? 2 : 1}
              strokeOpacity={selected === i ? 1 : 0.45}
            />
            <path
              d="M-102 0 0 -49 102 0 0 49Z"
              fill={c}
              fillOpacity={selected === i ? 0.2 : 0.05}
            />
            {Array.from({ length: 16 }, (_, k) => {
              const a = k % 4,
                b = Math.floor(k / 4),
                rank = (k * 7) % 16,
                vol = f.mb[i]
              return tower(
                (a - b) * 19,
                (a + b - 3) * 10,
                rank >= Math.ceil(vol / 16)
                  ? 0
                  : Math.round(
                      Math.min(65, 6 + Math.sqrt(vol) * 1.3) * (0.45 + ((k * 3 + i) % 7) * 0.09),
                    ),
                c,
                k,
              )
            })}
            <text
              x="0"
              y="66"
              textAnchor="middle"
              fontFamily="system-ui"
              fontSize="14"
              fontWeight="600"
              fill="#eef0ff"
            >
              {name} <tspan fill={c}>{f.mb[i]} MB</tspan>
            </text>
          </g>
        )
      })}
    </svg>
  )
})
export function Graph({ f, index }: { f: Frame; index: number }) {
  const points = paths[index],
    attached = f.mb[index] > 0 && index !== 4
  return (
    <svg
      className="mm-path"
      viewBox="0 0 720 94"
      role="img"
      aria-label={points.join(' to ') + (attached ? ' reachable' : ' detached')}
    >
      {points.map((p, i) => (
        <g key={p} transform={`translate(${i * 185 + 4} 14)`}>
          {i !== 3 && (
            <path
              d="M154 22H184l-7 -5m7 5 -7 5"
              fill="none"
              stroke={attached ? colors[index] : '#8890a4'}
              strokeWidth="2"
              strokeDasharray={attached ? '' : '4 4'}
            />
          )}
          <rect width="154" height="44" rx="9" fill="#16192b" stroke={colors[index]} />
          <text x="77" y="27" fontSize="15" textAnchor="middle" fill="#fafaff">
            {p}
          </text>
        </g>
      ))}
      <text x="360" y="83" textAnchor="middle" fontSize="14" fill="currentColor">
        {attached
          ? 'Reachable · collection cannot release these objects'
          : 'No live path · detached or empty'}
      </text>
    </svg>
  )
}
export const Chart = memo(function Chart({
  frames,
  t,
  onSeek,
}: {
  frames: Frame[]
  t: number
  onSeek: (i: number) => void
}) {
  const pts = frames
    .map((f) => f.t * 2 + ',' + (100 - (94 * Math.min(f.used, 4500)) / 4500))
    .join(' ')
  return (
    <>
      <svg
        className="mm-plot"
        viewBox="0 0 576 104"
        preserveAspectRatio="none"
        role="img"
        aria-label={'Full day memory curve at ' + clock(t)}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          onSeek(Math.round((288 * (e.clientX - r.left)) / r.width))
        }}
      >
        {events.map((e) => (
          <path key={e[0]} d={`M${e[0] * 24} 0V104`} stroke="var(--edge)" />
        ))}
        <path d="M0 14.44H576" stroke="var(--scan)" strokeDasharray="4 5" />
        <polygon points={'0,100 ' + pts + ' 576,100'} fill="var(--purple)" opacity=".12" />
        <polyline points={pts} fill="none" stroke="var(--purple)" strokeWidth="2" />
        {frames
          .filter((f) => f.crashed)
          .map((f) => (
            <circle key={f.t} cx={f.t * 2} cy="14" r="4" fill="var(--scan)" />
          ))}
        <path d={`M${t * 2} 0V104`} stroke="var(--cache)" strokeWidth="2" />
      </svg>
      <input
        aria-label="Replay time"
        aria-valuetext={clock(t)}
        type="range"
        min="0"
        max="288"
        value={t}
        onChange={(e) => onSeek(+e.target.value)}
      />
      <div className="mm-between">
        {['00:00', '06:00', '12:00', '18:00', '24:00'].map((s) => (
          <small key={s}>{s}</small>
        ))}
      </div>
    </>
  )
})
