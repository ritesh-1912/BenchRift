import { useState } from 'react'
import {
  clock,
  services,
  cities,
  signed,
  simulate,
  wallOrder,
  events,
  recorded,
  causal,
  type Run,
  type Op,
} from './model'
export type Ctx = {
  run: Run
  s: ReturnType<typeof simulate>
  node: number
  select: (n: number) => void
  act: (op: Op, v?: number) => void
  go: (i: number) => void
}
function Dial({ t }: { t: number }) {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="22" stroke="currentColor" fill="none" opacity=".4" />
      {Array.from({ length: 12 }, (_, i) => (
        <path
          key={i}
          d="M24 4v3"
          transform={'rotate(' + i * 30 + ' 24 24)'}
          stroke="currentColor"
        />
      ))}
      {[43200, 3600, 60].map((cycle, i) => (
        <path
          key={cycle}
          strokeWidth={i === 2 ? 1 : 2.3}
          d={'M24 24v-' + [10, 15, 18][i]}
          stroke="currentColor"
          strokeLinecap="round"
          transform={'rotate(' + ((t + 85620) * 360) / cycle + ' 24 24)'}
        />
      ))}
      <circle cx="24" cy="24" r="2" fill="currentColor" />
    </svg>
  )
}
export function Observatory({ run, s, node, select, act, go }: Ctx) {
  const [view, set] = useState(0),
    [second, pick] = useState(0)
  const n = s.nodes[node],
    t = run.t
  return (
    <section className="lo-card tm-observe">
      <div className="lo-row lo-top">
        <h2>Time Observatory</h2>
        <small>REFERENCE　{clock(t)} UTC</small>
      </div>
      <div className="lo-row">
        {['Topology', 'Clock lanes', 'Drift graph', 'Compare'].map((x, i) => (
          <button key={x} aria-pressed={view === i} onClick={() => set(i)}>
            {x}
          </button>
        ))}
      </div>
      {view === 0 ? (
        <div className="tm-map">
          <div className="tm-source">
            {s.source === 2 ? 'Independent peers' : 'Reference clock'} · {clock(t)}
          </div>
          <div className="tm-grid">
            {cities.map((c, k) => (
              <div key={c}>
                <small>{c.toUpperCase()}</small>
                {s.nodes.map((m, i) =>
                  i % 3 !== k ? null : (
                    <button
                      key={i}
                      aria-pressed={i === node}
                      className={'tm-node ' + (!m.seen ? '' : m.offset ? 'bad' : 'good')}
                      onClick={() => select(i)}
                    >
                      <Dial t={t + m.offset} />
                      <span>
                        {services[i]}
                        <b>{clock(t + m.offset)}</b>
                        <small>
                          {m.until > t
                            ? 'Repair · ' + (m.until - t) + 's'
                            : m.seen
                              ? signed(m.offset)
                              : 'Unmeasured'}
                        </small>
                      </span>
                    </button>
                  ),
                )}
              </div>
            ))}
          </div>
        </div>
      ) : view === 1 ? (
        <>
          {s.nodes.map((m, i) => (
            <button key={i} className="tm-lane" onClick={() => select(i)}>
              {services[i]}
              <span>
                <i style={{ left: 50 + m.offset / 10 + '%' }} />
              </span>
              {signed(m.offset)}
            </button>
          ))}
        </>
      ) : view === 2 ? (
        <>
          <p>
            {services[node]} · absolute difference from reference, 0–500 seconds. The line covers
            the last {Math.min(120, t)} seconds.
          </p>
          <svg role="img" aria-label="Historical clock offset" viewBox="0 0 500 135" width="100%">
            <path d="M0 10H500M0 65H500M0 120H500" stroke="var(--edge)" />
            <polyline
              fill="none"
              stroke="var(--purple)"
              strokeWidth="3"
              points={Array.from({ length: 61 }, (_, i) => {
                const at = t - Math.round(((60 - i) * Math.min(t, 120)) / 60)
                return [
                  (i * 500) / 60,
                  120 - Math.abs(simulate({ ...run, t: at }).nodes[node].offset) * 0.22,
                ].join(',')
              }).join(' ')}
            />
          </svg>
        </>
      ) : (
        <>
          <label>
            Compare with{' '}
            <select value={second} onChange={(e) => pick(+e.target.value)}>
              {services.map((x, i) => (
                <option key={x} value={i}>
                  {x}
                </option>
              ))}
            </select>
          </label>
          <h3>
            {services[node]} vs {services[second]} · {signed(n.offset - s.nodes[second].offset)}
          </h3>
        </>
      )}
      <div className="lo-row">
        <select aria-label="Inspect server" value={node} onChange={(e) => select(+e.target.value)}>
          {services.map((x, i) => (
            <option key={x} value={i}>
              {x}
            </option>
          ))}
        </select>
        <button className="lo-primary" onClick={() => act('measure', node)}>
          Measure offset
        </button>
        <button onClick={() => go(3)}>Repair server →</button>
      </div>
      <small>
        {cities[node % 3]} · {n.seen ? signed(n.offset) : 'Measure to record evidence'} ·{' '}
        {n.until > t ? 'Correcting' : n.offset ? 'Last sync 7h ago · source lost' : 'In sync'} ·{' '}
        {n.kind === 2 && n.until > t ? 'Drained' : 'Serving'}
      </small>
    </section>
  )
}
export function Detective({ act }: Ctx) {
  const [order, set] = useState(wallOrder),
    [mode, change] = useState(0),
    [at, jump] = useState(6),
    [drag, hold] = useState(0),
    [feedback, say] = useState('')
  function move(i: number, j: number) {
    const copy = [...order]
    copy.splice(j, 0, ...copy.splice(i, 1))
    set(copy)
    say('')
  }
  return (
    <section className="lo-card">
      <h2>Event Detective · NX-82491</h2>
      <p>
        Frozen incident sample. Drag rows or use the arrows. A parent must come before its child.
        Cart clearing and payment can proceed independently.
      </p>
      <div className="lo-row">
        {['Wall time', 'Corrected', 'Lamport', 'Vector'].map((x, i) => (
          <button
            key={x}
            aria-pressed={mode === i}
            onClick={() => {
              change(i)
              if (i) act('compare')
            }}
          >
            {x}
          </button>
        ))}
      </div>
      <p>
        {
          [
            'Each server stamps its own events. Compare corrected times to find contradictions.',
            'Subtract each recorded offset. In this exercise the original offsets are known exactly. Real estimates can overlap.',
            'A counter advances after local and received events. Ties can occur across services. Smaller values alone do not prove a dependency.',
            'Each position tracks one participant. If each row leads in a different position, the events are concurrent. Order here is gateway, orders, payments, mail.',
          ][mode]
        }
      </p>
      {order.map((id, i) => {
        const e = events[id]
        return (
          <div
            key={id}
            draggable
            onDragStart={() => hold(i)}
            onDragOver={(ev) => ev.preventDefault()}
            onDrop={() => move(drag, i)}
            className={'tm-event ' + (at <= i ? 'tm-muted' : '')}
          >
            <b>
              #{id + 1}　{e.label}
            </b>
            <small>
              {services[e.server]}　{e.parents.map((p) => '← #' + (p + 1))}
            </small>
            <code>
              {
                [
                  clock(recorded(id)),
                  clock(e.at),
                  [1, 2, 3, 4, 5, 3][id],
                  '[' + e.vector.join(',') + ']',
                ][mode]
              }
            </code>
            <span>
              <button
                aria-label={'Move ' + e.label + ' up'}
                disabled={!i}
                onClick={() => move(i, i - 1)}
              >
                ↑
              </button>
              <button
                aria-label={'Move ' + e.label + ' down'}
                disabled={i === 5}
                onClick={() => move(i, i + 1)}
              >
                ↓
              </button>
            </span>
          </div>
        )
      })}
      <div className="lo-row">
        <label>
          Replay {at}/6{' '}
          <input type="range" min={0} max={6} value={at} onChange={(e) => jump(+e.target.value)} />
        </label>
        <button
          onClick={() => {
            set([...order].sort((a, b) => events[a].at - events[b].at))
            say('Sample ground truth revealed')
          }}
        >
          Reveal reconstruction
        </button>
        <button
          className="lo-primary"
          onClick={() => {
            act('order', Number(order.join('')))
            say(causal(order) ? 'Valid causal order' : 'Dependency violated')
          }}
        >
          Check order
        </button>
      </div>
      <p>{feedback}</p>
    </section>
  )
}
