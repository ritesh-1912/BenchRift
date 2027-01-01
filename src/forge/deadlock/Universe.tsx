import { useState, useRef, useEffect } from 'react'
import {
  ArrowRight,
  GripVertical,
  LockKeyhole,
  Pause,
  Play,
  RotateCcw,
  StepForward,
} from 'lucide-react'
import { label, tx, names, resources, meta, type Frame } from './locks'
type Point = { x: number; y: number }
const layout = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const angle = (2 * Math.PI * i) / n - Math.PI / 2
    return { x: 50 + Math.sin(angle + Math.PI / 2) * 30, y: 50 + Math.sin(angle) * 31 }
  })
export function Universe({
  frames,
  index,
  seek,
  selected,
  pick,
  blind,
}: {
  frames: Frame[]
  index: number
  seek: (n: number) => void
  selected: number
  pick: (n: number) => void
  blind: boolean
}) {
  const f = frames[index],
    n = f.rows.length,
    row = f.rows[selected]
  const [positions, place] = useState<Point[]>(() => layout(n)),
    [speed, pace] = useState(1),
    [playing, play] = useState(false),
    [graph, view] = useState(false),
    [resource, inspect] = useState(0)
  const drag = useRef<number | null>(null)
  function move(i: number, x: number, y: number) {
    place((old) =>
      old.map((v, j) =>
        i === j ? { x: Math.min(81, Math.max(19, x)), y: Math.min(86, Math.max(14, y)) } : v,
      ),
    )
  }
  useEffect(() => {
    if (!playing) return
    if (index === frames.length - 1) {
      play(false)
      return
    }
    const id = setTimeout(() => seek(index + 1), 820 / speed)
    return () => clearTimeout(id)
  }, [playing, index, frames, speed, seek])
  const blocked = f.edges.filter((a) => a.length).length
  return (
    <section className="fg-panel dl-universe">
      <div className="fg-head">
        <b>Lock Universe</b>
        <div className="fg-row">
          <button aria-pressed={graph} onClick={() => view(!graph)}>
            {graph ? 'Show locks' : 'Wait-for graph'}
          </button>
          <button onClick={() => place(layout(n))}>Tidy</button>
        </div>
      </div>
      <div className="dl-field">
        <svg
          className={playing ? 'dl-links moving' : 'dl-links'}
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          {f.edges.flatMap((owners, i) =>
            owners.map((j) => {
              const a = positions[i],
                b = positions[j],
                dx = b.x - a.x,
                dy = b.y - a.y
              const x = (a.x + b.x) / 2 - dy * 0.09,
                y = (a.y + b.y) / 2 + dx * 0.09
              return (
                <g key={i + '-' + j}>
                  <path
                    d={
                      'M' +
                      a.x +
                      ' ' +
                      a.y +
                      ' Q' +
                      (x - dy * 0.09) +
                      ' ' +
                      (y + dx * 0.09) +
                      ' ' +
                      b.x +
                      ' ' +
                      b.y
                    }
                  />
                  <polygon
                    transform={
                      'translate(' +
                      x +
                      ' ' +
                      y +
                      ') rotate(' +
                      (Math.atan2(dy, dx) * 180) / Math.PI +
                      ')'
                    }
                    points="-1.1,-1.6 1.4,0 -1.1,1.6"
                  />
                </g>
              )
            }),
          )}
        </svg>
        {f.rows.map((r, i) => (
          <button
            key={i}
            className={'dl-node ' + (r.wait !== null ? 'blocked' : '')}
            aria-pressed={selected === i}
            style={{ left: positions[i].x + '%', top: positions[i].y + '%' }}
            onClick={() => pick(i)}
            onPointerDown={(e) => {
              drag.current = i
              e.currentTarget.setPointerCapture(e.pointerId)
              pick(i)
            }}
            onPointerMove={(e) => {
              if (drag.current !== i) return
              const rect = e.currentTarget.parentElement!.getBoundingClientRect()
              move(
                i,
                (100 * (e.clientX - rect.left)) / rect.width,
                (100 * (e.clientY - rect.top)) / rect.height,
              )
            }}
            onLostPointerCapture={() => (drag.current = null)}
            onKeyDown={(e) => {
              if (!e.key.startsWith('Arrow')) return
              e.preventDefault()
              const p = positions[i]
              move(
                i,
                p.x + 3 * (Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')),
                p.y + 3 * (Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')),
              )
            }}
          >
            <b>
              <GripVertical />
              {tx(i)}
            </b>
            <span>{r.status}</span>
            <small>
              {graph
                ? f.edges[i].length
                  ? '→ ' + f.edges[i].map(tx).join(', ')
                  : 'No blocker'
                : r.held.map(label).join(' + ') || 'No locks'}
            </small>
          </button>
        ))}
      </div>
      <div className="dl-control">
        <div className="fg-head">
          <b>
            {blind
              ? 'Inspect the dependencies'
              : f.cycles.length
                ? f.cycles.length + ' cycle group detected'
                : blocked
                  ? 'Lock wait'
                  : 'No circular wait'}
          </b>
          <small>
            {blocked} blocked · {f.time} ms
          </small>
        </div>
        <div className="fg-row">
          <button
            aria-label="Rewind"
            onClick={() => {
              play(false)
              seek(0)
            }}
          >
            <RotateCcw />
          </button>
          <button
            className="fg-main"
            onClick={() => {
              if (index === frames.length - 1) seek(0)
              play(!playing)
            }}
          >
            {playing ? <Pause /> : <Play />}
            {playing ? 'Pause' : 'Play'}
          </button>
          <button
            aria-label="Next operation"
            disabled={index === frames.length - 1}
            onClick={() => {
              play(false)
              seek(index + 1)
            }}
          >
            <StepForward />
          </button>
          <input
            aria-label="Operation"
            type="range"
            min={0}
            max={frames.length - 1}
            value={index}
            onChange={(e) => {
              play(false)
              seek(+e.target.value)
            }}
          />
          <select aria-label="Replay speed" value={speed} onChange={(e) => pace(+e.target.value)}>
            {[0.5, 1, 2, 5].map((x) => (
              <option key={x} value={x}>
                {x}×
              </option>
            ))}
          </select>
        </div>
        <p>{f.event}</p>
        <div className="dl-register">
          {f.rows.map((r, i) => (
            <button key={i} aria-pressed={i === selected} onClick={() => pick(i)}>
              {tx(i)} <ArrowRight /> {f.edges[i].map(tx).join(', ') || r.status}
            </button>
          ))}
        </div>
        <details>
          <summary>
            <LockKeyhole /> Lock registry
          </summary>
          <div className="fg-row">
            {resources.map((s, i) => (
              <button key={s} aria-pressed={resource === i} onClick={() => inspect(i)}>
                {s}
              </button>
            ))}
          </div>
          <p>
            Held by{' '}
            {f.rows
              .flatMap((r, i) => (r.held.some((x) => x % 5 === resource) ? [tx(i)] : []))
              .join(', ') || 'nobody'}{' '}
            · Waiting{' '}
            {f.rows
              .flatMap((r, i) => (r.wait !== null && r.wait % 5 === resource ? [tx(i)] : []))
              .join(', ') || 'none'}
          </p>
          <small>
            S means shared. X means exclusive. Arrows point from waiter to owner. Drag nodes or use
            arrow keys.
          </small>
        </details>
        <details>
          <summary>
            Transaction passport · {tx(selected)} · {names[selected]}
          </summary>
          <p>
            Attempt {row.attempt} · {meta[selected].rows} affected rows · priority{' '}
            {meta[selected].priority}
          </p>
          <pre>{row.log.join('\n')}</pre>
        </details>
      </div>
    </section>
  )
}
