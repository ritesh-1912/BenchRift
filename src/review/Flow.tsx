import { useRef, useState, useEffect, useId } from 'react'
import {
  Database,
  Layers,
  Users,
  CheckCheck,
  Server,
  Network,
  HardDrive,
  Download,
  ShieldCheck,
} from 'lucide-react'
import { cacheKind, controlKind } from '../studio/graph'
import { ordered } from '../studio/engine'
import { componentCost, isDb, type Proof } from '../interviews/design'
import { fmt } from '../interviews/cases'
import { util, type Setup } from './model'

function download(svg: SVGSVGElement) {
  const clone = svg.cloneNode(true) as SVGSVGElement
  const css = getComputedStyle(svg)
  for (const key of [
    '--panel',
    '--text',
    '--sub',
    '--edge',
    '--purple',
    '--scan',
    '--cache',
    '--grid',
    '--bad',
    '--bg',
  ])
    clone.style.setProperty(key, css.getPropertyValue(key))
  clone.style.background = css.getPropertyValue('--bg')
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([clone.outerHTML], { type: 'image/svg+xml' }))
  a.download = 'benchrift-architecture.svg'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
export function Flow({
  d,
  v,
  selected,
  select,
}: {
  d: Setup
  v: Proof
  selected: string
  select: (id: string) => void
}) {
  const ref = useRef<SVGSVGElement>(null),
    pattern = useId()
  const [overlay, set] = useState('Utilization')
  const nodes = ordered(d.graph),
    links = d.graph.wires
  const db = nodes.find(isDb)!
  const positions = new Map<string, { x: number; y: number }>()
  const cols = new Map<string, number>()
  const ranks = new Map<number, number>()
  const classic = nodes.map((n) => n.kind).join(',') === 'client,api,cache,db,reply'
  for (const p of nodes) {
    const col = Math.max(
      0,
      ...links.filter((w) => w.to === p.id).map((w) => (cols.get(w.from) ?? 0) + 1),
    )
    const row = ranks.get(col) ?? 0
    cols.set(p.id, col)
    ranks.set(col, row + 1)
    positions.set(p.id, { x: 24 + col * 173, y: 55 + row * 121 })
  }
  if (classic) {
    positions.get(db.id)!.y = 204
    positions.get(db.id)!.x = 483
    positions.get(nodes[4].id)!.x = 699
  }
  const width = Math.max(865, ...nodes.map((p) => positions.get(p.id)!.x + 164))
  const bottom = Math.max(...nodes.map((p) => positions.get(p.id)!.y))
  const standby = d.fleet.standby
  const standbyX = classic ? 246 : positions.get(db.id)!.x
  const standbyY = classic ? 204 : bottom + 118
  const height = Math.max(310, standby && !classic ? standbyY + 115 : bottom + 116)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const rect = positions.get(selected)
    if (rect && box.current && ref.current) {
      const scale = ref.current.clientWidth / width
      box.current.scrollLeft = (rect.x + 70) * scale - box.current.clientWidth / 2
      box.current.scrollTop = rect.y * scale - 100
    }
  }, [selected, width])
  return (
    <>
      <div className="ar-line ar-mapbar">
        <b>
          <Network />
          Request path
        </b>
        <div className="ar-actions">
          <select aria-label="Map overlay" value={overlay} onChange={(e) => set(e.target.value)}>
            {['Utilization', 'Traffic', 'Latency', 'Cost', 'Risk'].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <button
            className="icon"
            aria-label="Download diagram"
            title="Download SVG"
            onClick={() => download(ref.current!)}
          >
            <Download />
          </button>
        </div>
      </div>
      <div
        className="ar-map"
        ref={box}
        tabIndex={0}
        role="region"
        aria-label="Interactive architecture"
      >
        <svg
          ref={ref}
          viewBox={'0 0 ' + width + ' ' + height}
          width={width}
          height={height}
          fontFamily="Geist, sans-serif"
          style={{ minWidth: width * 0.84 }}
        >
          <defs>
            <pattern id={pattern} width="17" height="17" patternUnits="userSpaceOnUse">
              <circle cx={2} cy={2} r="1.1" fill="var(--grid)" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={'url(#' + pattern + ')'} />
          {links.map((w, i) => {
            const a = positions.get(w.from)!,
              b = positions.get(w.to)!
            const source = a.x + 137,
              end = b.x,
              mid = (source + end) / 2
            const danger = v.rows.some((r) => r.id === w.to && util(r) > 1)
            const color = danger
              ? 'var(--bad)'
              : w.port === 'hit'
                ? 'var(--cache)'
                : 'var(--purple)'
            const path =
              classic && w.port === 'miss'
                ? 'M ' +
                  (a.x + 69) +
                  ' ' +
                  (a.y + 87) +
                  ' V 219 Q ' +
                  (a.x + 69) +
                  ' 247 ' +
                  (a.x + 97) +
                  ' 247 H ' +
                  end
                : classic && w.port === 'out' && w.from === db.id
                  ? 'M ' + source + ' 247 Q 666 247 666 205 V 129 Q 666 109 699 109'
                  : 'M ' +
                    source +
                    ' ' +
                    (a.y + 43) +
                    ' C ' +
                    mid +
                    ' ' +
                    (a.y + 43) +
                    ' ' +
                    mid +
                    ' ' +
                    (b.y + 43) +
                    ' ' +
                    end +
                    ' ' +
                    (b.y + 43)
            return (
              <g key={i}>
                <path d={path} fill="none" stroke={color} strokeOpacity={0.45} strokeWidth={2} />
                <path
                  d={path}
                  fill="none"
                  stroke={color}
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeDasharray="3 18"
                  className="ar-moving"
                />
                {classic && w.port === 'hit' && (
                  <text x={590} y={85} fontSize={12} fill={color} textAnchor="middle">
                    Cache hits
                  </text>
                )}
                {classic && w.port === 'miss' && (
                  <text x={451} y={177} fontSize={12} fill={color}>
                    Misses + writes
                  </text>
                )}
              </g>
            )
          })}
          {standby && (
            <g>
              <path
                d={
                  classic
                    ? 'M 483 247 H 383'
                    : 'M ' +
                      (standbyX + 69) +
                      ' ' +
                      (positions.get(db.id)!.y + 88) +
                      ' V ' +
                      standbyY
                }
                stroke="var(--sub)"
                strokeDasharray="5 6"
                fill="none"
              />
              <g transform={'translate(' + standbyX + ' ' + standbyY + ')'}>
                <rect width={137} height={87} rx={11} fill="var(--panel)" stroke="var(--edge)" />
                <ShieldCheck x={12} y={12} color="var(--purple)" size={19} />
                <text x={38} y={27} fontSize={14} fill="var(--text)">
                  Standby
                </text>
                <text
                  x={12}
                  y={55}
                  fontSize={13}
                  fill={d.fleet.guard ? 'var(--cache)' : 'var(--bad)'}
                >
                  {d.fleet.guard ? 'Checked switch' : 'Unsafe switch'}
                </text>
                <text x={12} y={73} fontSize={11} fill="var(--sub)">
                  {overlay === 'Cost' ? '100 credits' : 'Singapore'}
                </text>
              </g>
            </g>
          )}
          {nodes.map((n) => {
            const p = positions.get(n.id)!,
              r = v.rows.find((r) => r.id === n.id),
              ratio = r ? util(r) : 0
            const tone =
              ratio > 1
                ? 'var(--bad)'
                : ratio >= 0.9
                  ? 'var(--scan)'
                  : r?.cap != null
                    ? 'var(--cache)'
                    : 'var(--purple)'
            const Icon =
              n.kind === 'client'
                ? Users
                : n.kind === 'reply'
                  ? CheckCheck
                  : cacheKind(n.kind)
                    ? Layers
                    : isDb(n)
                      ? Database
                      : n.kind === 'api'
                        ? Server
                        : HardDrive
            const value = !r
              ? 'Control only'
              : overlay === 'Cost'
                ? componentCost(n, d.fleet) + ' credits'
                : overlay === 'Latency'
                  ? r.serviceMs + ' ms / hop'
                  : overlay === 'Traffic'
                    ? fmt(r.demand) + '/s'
                    : overlay === 'Risk'
                      ? ratio > 1
                        ? 'Overloaded'
                        : ratio >= 0.9
                          ? 'Low reserve'
                          : r.cap === null
                            ? 'Unmetered'
                            : 'Within limit'
                      : cacheKind(n.kind)
                        ? n.hits + '% hits'
                        : r.cap === null
                          ? fmt(r.demand) + '/s'
                          : !isFinite(ratio)
                            ? 'Offline'
                            : fmt(ratio * 100) + '% used'
            const sub = isDb(n)
              ? d.fleet.shards + ' partitions'
              : n.kind === 'api' || n.kind === 'worker'
                ? d.fleet.servers + ' copies'
                : n.kind === 'client'
                  ? 'Incoming'
                  : n.kind === 'reply'
                    ? 'Completed'
                    : controlKind(n.kind)
                      ? 'Policy'
                      : 'Read path'
            return (
              <g
                key={n.id}
                role="button"
                tabIndex={0}
                aria-pressed={selected === n.id}
                className="ar-node"
                transform={'translate(' + p.x + ' ' + p.y + ')'}
                onClick={() => select(n.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    select(n.id)
                  }
                }}
              >
                {selected === n.id && (
                  <rect
                    x={-5}
                    y={-5}
                    width={147}
                    height={97}
                    rx={15}
                    fill={tone}
                    fillOpacity={0.14}
                    stroke={tone}
                    strokeOpacity={0.45}
                  />
                )}
                <rect
                  rx={11}
                  width={137}
                  height={87}
                  fill="var(--panel)"
                  stroke={selected === n.id || ratio >= 0.9 ? tone : 'var(--edge)'}
                  strokeWidth={1.5}
                />
                <Icon x={11} y={12} size={19} color={tone} />
                <text x={36} y={26} fontSize={13} fontWeight={600} fill="var(--text)">
                  {n.name.length > 13 ? n.name.slice(0, 12) + '…' : n.name}
                </text>
                <text x={12} y={53} fontSize={14} fontWeight={600} fill={tone}>
                  {value}
                </text>
                <text x={12} y={73} fontSize={12} fill="var(--sub)">
                  {sub}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
    </>
  )
}
