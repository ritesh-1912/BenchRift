import { useState, useRef, useEffect, type CSSProperties } from 'react'
import { Crown, Server, Radio, PowerOff, Unplug, Move } from 'lucide-react'
import { letter, times, type Action } from './council'
import type { Snap } from './consensus'
type Point = { x: number; y: number }
type Props = {
  snap: Snap
  view: number
  focus: number
  inspect: (n: number) => void
  stage: (a: Action) => void
  pause: () => void
  playing: boolean
}
function place(i: number, n: number, split: boolean, small: boolean) {
  const east = Math.floor(n / 2),
    left = i < east
  if (small) {
    const col = i % 2
    return {
      x: i === n - 1 && n % 2 ? 50 : col ? 74 : 26,
      y: (100 * (Math.floor(i / 2) + 0.5)) / Math.ceil(n / 2),
    }
  }
  const count = split ? (left ? east : n - east) : n
  const idx = split && !left ? i - east : i
  const angle = (idx * 2 * Math.PI) / count - Math.PI / 2
  return {
    x: (split ? (left ? 24 : 76) : 50) + (split ? 14 : 34) * Math.cos(angle),
    y: 50 + (count === 1 ? 0 : 34) * Math.sin(angle),
  }
}
export function KingsMap({ snap, view, focus, inspect, stage, pause, playing }: Props) {
  const { nodes, at, links } = snap
  const box = useRef<HTMLDivElement>(null)
  const [width, measure] = useState(900)
  const small = width < (nodes.length > 6 ? 820 : 620)
  useEffect(() => {
    const observer = new ResizeObserver(([e]) => measure(e.contentRect.width))
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])
  const n = nodes.length,
    ids = times(n),
    east = Math.floor(n / 2),
    local = view >= 0
  const split =
    !local &&
    ids.slice(0, east).every((i) => ids.slice(east).every((j) => !links[i][j] && !links[j][i]))
  const [positions, set] = useState<Record<string, Point>>({})
  const moving = useRef<{ i: number; x: number; y: number; start: Point } | null>(null)
  const key = (i: number) => [small, split, n, i].join('-')
  const xy = ids.map((i) => positions[key(i)] ?? place(i, n, split, small))
  const height = small ? Math.ceil(n / 2) * 118 : n > 6 ? 464 : 368
  const selected = nodes[focus],
    seen = local ? nodes[view].heard[focus] : null,
    hidden = local && focus !== view
  const off = (i: number) => !nodes[i].up || nodes[i].frozen > at
  const quorum = 1 + Math.floor(n / 2)
  const neighbors = ids.filter((i) => !off(i) && links[i][focus] && links[focus][i])
  const last = ids.filter(
    (i) => local && i !== view && nodes[view].heard[i] && at - nodes[view].heard[i]!.at <= 500,
  )
  return (
    <>
      <div className="kg-field" data-playing={playing}>
        <div className="kg-between">
          <strong>
            {local
              ? 'Server ' + letter(view) + ' · last reports'
              : split
                ? 'Network partition'
                : 'Voting cluster'}
          </strong>
          <small>
            {local
              ? last.map(letter).join(' · ') || 'No recent replies'
              : quorum + ' of ' + n + ' for a majority'}
          </small>
        </div>
        <div className="kg-map" ref={box} style={{ height }}>
          {split && !small && (
            <div className="kg-wall">
              <span>
                <Unplug size={13} /> Split
              </span>
            </div>
          )}
          <svg width="100%" height="100%" className="kg-links" aria-hidden="true">
            {ids.flatMap((i) =>
              ids.slice(i + 1).map((j) => {
                if (local && i !== view && j !== view) return null
                const a = xy[i],
                  b = xy[j],
                  peer = view === i ? j : i
                const both = links[i][j] && links[j][i]
                const alive = local ? last.includes(peer) : both && !off(i) && !off(j)
                const directed = !local && links[i][j] !== links[j][i]
                const chief = nodes[i].role === 'Leader' ? i : nodes[j].role === 'Leader' ? j : -1
                const active = alive && (local || chief >= 0)
                const start = chief === j && !local ? b : a,
                  finish = start === a ? b : a
                return (
                  <g
                    key={i + '-' + j}
                    className={
                      'kg-line ' + (alive ? (active ? 'live' : '') : directed ? 'one' : 'broken')
                    }
                    opacity={split && i < east && j >= east ? 0.22 : 1}
                    onClick={() => {
                      if (!local)
                        stage({ a: i, b: j, at, kind: both ? 'Cut link' : 'Restore link' })
                    }}
                  >
                    <line
                      x1={start.x + '%'}
                      y1={start.y + '%'}
                      x2={finish.x + '%'}
                      y2={finish.y + '%'}
                      stroke="transparent"
                      strokeWidth={14}
                    />
                    <line
                      className="kg-wire"
                      x1={start.x + '%'}
                      y1={start.y + '%'}
                      x2={finish.x + '%'}
                      y2={finish.y + '%'}
                    />
                    {active && (
                      <circle
                        r="3.5"
                        cx={start.x + '%'}
                        cy={start.y + '%'}
                        fill="var(--purple)"
                        className="kg-pulse"
                      >
                        <animate
                          attributeName="cx"
                          from={start.x + '%'}
                          to={finish.x + '%'}
                          dur="1.6s"
                          repeatCount="indefinite"
                        />
                        <animate
                          attributeName="cy"
                          from={start.y + '%'}
                          to={finish.y + '%'}
                          dur="1.6s"
                          repeatCount="indefinite"
                        />
                      </circle>
                    )}
                  </g>
                )
              }),
            )}
          </svg>
          {ids.map((i) => {
            const b = nodes[i],
              other = local && i !== view,
              known = other ? nodes[view].heard[i] : null
            const role = other
              ? (known?.role ?? 'Unknown')
              : !b.up
                ? 'Offline'
                : off(i)
                  ? 'Frozen'
                  : b.role
            const icon =
              role === 'Leader' ? (
                <Crown />
              ) : role === 'Candidate' ? (
                <Radio />
              ) : role === 'Offline' ? (
                <PowerOff />
              ) : (
                <Server />
              )
            const meta = other
              ? known
                ? 'T' + known.term + ' · ' + (at - known.at) + ' ms ago'
                : 'No message'
              : 'Term ' +
                b.term +
                ' · ' +
                (off(i)
                  ? 'Paused'
                  : role === 'Leader'
                    ? '#' + b.commit
                    : Math.max(0, b.deadline - at) + ' ms')
            return (
              <button
                key={i}
                className={'kg-server ' + role + (other && !last.includes(i) ? ' faded' : '')}
                style={{ left: xy[i].x + '%', top: xy[i].y + '%' } as CSSProperties}
                aria-pressed={i === focus}
                onClick={() => inspect(i)}
                onPointerDown={(e) => {
                  if (e.button !== 0) return
                  pause()
                  moving.current = { i, x: e.clientX, y: e.clientY, start: xy[i] }
                  e.currentTarget.setPointerCapture(e.pointerId)
                }}
                onLostPointerCapture={() => (moving.current = null)}
                onPointerMove={(e) => {
                  const drag = moving.current
                  if (!drag || drag.i !== i || !box.current) return
                  const w = box.current.clientWidth
                  const clamp = (v: number, r: number) => Math.max(r, Math.min(100 - r, v))
                  set((prev) => ({
                    ...prev,
                    [key(i)]: {
                      x: clamp(
                        drag.start.x + ((e.clientX - drag.x) * 100) / w,
                        (small ? 6000 : 6600) / w,
                      ),
                      y: clamp(drag.start.y + ((e.clientY - drag.y) * 100) / height, 4500 / height),
                    },
                  }))
                }}
              >
                <span>
                  {icon}
                  <b>{letter(i)}</b> {role}
                </span>
                <small>{meta}</small>
              </button>
            )
          })}
        </div>
        <div className="kg-between">
          <small>
            {local
              ? 'Last message age · quiet peers fade after 500 ms'
              : 'Solid · connected　 Dashed · cut　 Dotted · one way'}
          </small>
          <button className="btn" onClick={() => set({})}>
            <Move />
            Reset layout
          </button>
        </div>
      </div>
      <div className="kg-pad">
        <h2>
          <Server /> Server {letter(focus)}{' '}
          {hidden ? '· last known state' : '· ' + (off(focus) ? 'Unavailable' : selected.role)}
        </h2>
        {hidden ? (
          <p>
            {seen
              ? letter(view) +
                ' last heard from ' +
                letter(focus) +
                ' at ' +
                seen.at +
                ' ms. It reported ' +
                seen.role.toLowerCase() +
                ' in term ' +
                seen.term +
                '.'
              : 'No message has arrived from this peer.'}{' '}
            Its current status is unknown.
          </p>
        ) : (
          <>
            <div className="kg-values">
              {[
                ['Term', selected.term],
                ['Voted for', letter(selected.vote)],
                ['Committed', selected.commit],
                ['Log length', selected.log.length],
              ].map(([label, v]) => (
                <div key={label}>
                  <small>{label}</small>
                  <strong>{v}</strong>
                </div>
              ))}
            </div>
            <p>
              {local
                ? 'A missing heartbeat cannot tell this server whether a peer crashed or a link failed.'
                : off(focus)
                  ? 'This server cannot vote until it returns.'
                  : neighbors.map(letter).join(', ') +
                    ' can communicate with ' +
                    letter(focus) +
                    ' including itself. ' +
                    (neighbors.length >= quorum
                      ? 'A majority is reachable. Check the votes and committed log before dispatch.'
                      : 'Too few voters are reachable for a new commit.')}
            </p>
          </>
        )}
        <p>
          {local
            ? 'Return to Global to inspect all links and election results.'
            : 'Drag a server to rearrange it. Select a link to stage a cut or repair, or use Faults. A leader shows its committed index. Other voters show time to election.'}
        </p>
      </div>
    </>
  )
}
