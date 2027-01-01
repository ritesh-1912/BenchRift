import { useEffect, useMemo, useState, useRef } from 'react'
import {
  Activity,
  Headphones,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  ShoppingBag,
} from 'lucide-react'
import { replay, type Action, type Frame } from './replay.js'
import { fmt, letter, names, opening, rules, sample, issues, generate } from './model'
import type { Props } from './book'
function Graph({
  frames,
  cursor,
  jump,
}: {
  frames: Frame[]
  cursor: number
  jump: (n: number) => void
}) {
  const chain = new Set<number>()
  function visit(i: number) {
    if (i < 0 || chain.has(i)) return
    chain.add(i)
    visit(frames[i].parent)
    visit(frames[i].conflict)
  }
  visit(cursor)
  const x = (i: number) => 28 + 52 * i,
    y = (i: number) => 28 + 50 * frames[i].id
  return (
    <>
      <div className="gh-graph">
        <svg
          width={frames.length * 52 + 8}
          height={(50 * frames.length) / 3 + 8}
          role="img"
          aria-label="Dependencies by event. Dashed edges mark conflicting updates."
        >
          {frames.map((f, i) =>
            [f.parent, f.conflict].map((p, k) =>
              p < 0 ? null : (
                <path
                  key={i + '-' + k}
                  d={
                    'M' +
                    x(p) +
                    ' ' +
                    y(p) +
                    ' C' +
                    x(i) +
                    ' ' +
                    y(p) +
                    ' ' +
                    x(p) +
                    ' ' +
                    y(i) +
                    ' ' +
                    x(i) +
                    ' ' +
                    y(i)
                  }
                  stroke={k ? 'var(--scan)' : chain.has(i) ? 'var(--purple)' : 'var(--rail)'}
                  strokeDasharray={k ? '4 4' : ''}
                  strokeWidth="2"
                  fill="none"
                />
              ),
            ),
          )}
        </svg>
        {frames.map((f, i) => (
          <button
            key={i}
            className={chain.has(i) ? 'gh-active' : ''}
            style={{ left: x(i) - 18, top: y(i) - 18 }}
            aria-pressed={i === cursor}
            onClick={() => jump(i)}
          >
            {letter(f.id)}
            {f.phase + 1}
          </button>
        ))}
      </div>
      <small>
        Read left to right. Each row is one request. 1 starts it, 2 applies work, 3 delivers the
        reply. Select a node to highlight its predecessors. Dashed lines show conflicts.
      </small>
    </>
  )
}
export function Observatory({ b, load }: { b: Props['b']; load: Props['load'] }) {
  const { t, p } = b
  const r = useMemo(() => replay(t, p), [t, p])
  const end = r.frames.length - 1
  const [raw, seek] = useState(999),
    [playing, play] = useState(false),
    [speed, pace] = useState(1),
    [point, mark] = useState(-1),
    [graph, toggle] = useState(false),
    [tab, switchTab] = useState(1),
    [coupon, apply] = useState(false),
    [notice, tell] = useState('')
  const cursor = Math.min(raw, end),
    f = r.frames[cursor],
    max = r.frames[end].time

  const k = f.k,
    c = f.after,
    quantity = c.ui
  const first = r.frames.findIndex((x) => x.conflict >= 0)
  function jump(i: number) {
    play(false)
    seek(Math.max(0, Math.min(i, end)))
  }
  useEffect(() => {
    play(false)
    seek(999)
    mark(-1)
    tell('')
  }, [t])
  useEffect(() => {
    if (!playing) return
    if (cursor === end) {
      play(false)
      return
    }
    const timer = setTimeout(
      () => {
        if (document.hidden) {
          play(false)
          return
        }
        seek(cursor + 1)
        if (cursor + 1 === point) play(false)
      },
      Math.max(200, r.frames[cursor + 1].time - f.time) / speed,
    )
    return () => clearTimeout(timer)
  }, [playing, cursor, point, speed, r, end, f.time])
  function add(value: number) {
    const actions = t.actions
    const last = actions.at(-1)
    if (actions.length >= 24 || (last?.[1] ?? 0) > 59800) {
      tell('Recording full. Start a new cart.')
      return
    }
    const [, , work, wire] = generate((b.s.seed + actions.length) >>> 0, b.s, 0, 2).actions[0]
    const intent: Action = [k, (last?.[1] ?? -80) + 80, work, wire, value, tab]
    if (intent[1] > 60000 || intent[1] < (last?.[1] ?? 0)) return
    load({ ...t, actions: [...actions, intent] }, true)
  }
  const drag = useRef<{ x: number; scale: number; base: number } | null>(null)
  function retime(id: number, duration: number) {
    const ms = Math.max(1, Math.min(5000, Math.round(duration)))
    if (t.actions[id][2] === ms) return
    load(
      {
        ...t,
        actions: t.actions.map((x, i) => (i === id ? [x[0], x[1], ms, x[3], x[4], x[5]] : x)),
      },
      true,
    )
  }
  const lanes = t.actions
    .map((a, id) => ({ a, id }))
    .filter(({ id }) => Math.abs(id - f.id) <= 3 || t.actions.length <= 6)
  return (
    <>
      <div className="gh-stage">
        <section className="fg-panel gh-store">
          <div className="fg-head">
            <b>
              <ShoppingBag /> Nexa
            </b>
            <button onClick={() => switchTab(tab === 1 ? 2 : 1)}>Tab {tab} ⇄</button>
          </div>
          <div className="fg-pad">
            {k === 0 || k === 2 ? (
              <>
                <div className="gh-product">
                  <Headphones />
                  <span>NX / 01</span>
                </div>
                <div className="fg-head">
                  <b>Studio headphones</b>
                  <small>₹4,999</small>
                </div>
                <div className="fg-head">
                  <div className="fg-row">
                    <button
                      aria-label="Decrease quantity"
                      onClick={() => add(Math.max(0, c.want - 1))}
                    >
                      −
                    </button>
                    <b>{quantity}</b>
                    <button
                      aria-label="Increase quantity"
                      onClick={() => add(Math.min(99, c.want + 1))}
                    >
                      +
                    </button>
                  </div>
                  <b>₹{fmt(Math.round(4999 * quantity * (coupon ? 0.9 : 1)))}</b>
                </div>
                <div className="fg-row">
                  <button onClick={() => add(0)}>Remove</button>
                  <button aria-pressed={coupon} onClick={() => apply(!coupon)}>
                    10% off
                  </button>
                  <button
                    onClick={() =>
                      tell(
                        'Refresh reads ' + c.db + ' from storage. Last intent was ' + c.want + '.',
                      )
                    }
                  >
                    Refresh
                  </button>
                </div>
                <button
                  className="fg-main gh-wide"
                  onClick={() =>
                    tell(
                      c.db !== c.want || c.ui !== c.want || c.pending
                        ? 'Checkout paused. Confirmed state differs from intent or work is pending.'
                        : c.db
                          ? 'Order confirmed in simulation.'
                          : 'Your cart is empty.',
                    )
                  }
                >
                  Checkout
                </button>
                <small>
                  Each edit records an intent 80 ms after the last. Coupon changes the preview only.
                </small>
              </>
            ) : (
              <>
                <div className="fg-kicker">NEXA / LIVE STATE</div>
                <h2>{names[k]}</h2>
                <p>{rules[k]}</p>
                <div className="gh-big">{c.ui}</div>
                <small>Visible value · event {cursor + 1}</small>
              </>
            )}
            {notice && <p role="status">{notice}</p>}
          </div>
        </section>
        <section className="fg-panel">
          <div className="fg-head">
            <b>
              <Activity /> Ghost Observatory
            </b>
            <div className="fg-row">
              <button aria-pressed={!graph} onClick={() => toggle(false)}>
                Timeline
              </button>
              <button aria-pressed={graph} onClick={() => toggle(true)}>
                Causality
              </button>
            </div>
          </div>
          <div className="fg-pad">
            {graph ? (
              <Graph frames={r.frames} cursor={cursor} jump={jump} />
            ) : (
              <>
                <div className="gh-axis">
                  <small>Request</small>
                  <div>
                    {[0, 0.25, 0.5, 0.75, 1].map((n) => (
                      <small key={n}>{Math.round(n * max)}</small>
                    ))}
                  </div>
                </div>
                {lanes.map(({ a, id }) => (
                  <div key={id} className="gh-lane">
                    <button
                      aria-pressed={id === f.id}
                      onClick={() => jump(r.frames.findIndex((x) => x.id === id && x.phase === 1))}
                    >
                      {letter(id)} · T{a[5]}
                    </button>
                    <div className="gh-track">
                      <div
                        className={'gh-duration ' + (id === f.id ? 'gh-chosen' : '')}
                        style={{
                          left: (a[1] / max) * 100 + '%',
                          width: ((a[2] + a[3]) / max) * 100 + '%',
                        }}
                      >
                        <div style={{ width: (a[2] / (a[2] + a[3])) * 100 + '%' }} />
                      </div>
                      <button
                        className="gh-handle"
                        aria-label={'Adjust duration ' + letter(id)}
                        style={{ left: ((a[1] + a[2]) / max) * 100 + '%' }}
                        title={'Drag or use arrow keys · ' + a[2] + ' ms'}
                        onPointerDown={(e) => {
                          e.currentTarget.setPointerCapture(e.pointerId)
                          drag.current = {
                            x: e.clientX,
                            scale: max / e.currentTarget.parentElement!.clientWidth,
                            base: a[2],
                          }
                          play(false)
                        }}
                        onLostPointerCapture={() => {
                          drag.current = null
                        }}
                        onPointerMove={(e) => {
                          const d = drag.current
                          if (d && e.currentTarget.hasPointerCapture(e.pointerId))
                            retime(id, d.base + (e.clientX - d.x) * d.scale)
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                            e.preventDefault()
                            retime(id, a[2] + (e.key === 'ArrowRight' ? 10 : -10))
                          }
                        }}
                        onClick={() =>
                          jump(r.frames.findIndex((x) => x.id === id && x.phase === 1))
                        }
                      />
                      <i style={{ left: (f.time / max) * 100 + '%' }} />
                    </div>
                  </div>
                ))}
                <div className="gh-axis">
                  <small>Events</small>
                  <div className="gh-track">
                    {r.frames.map((x, i) => (
                      <button
                        key={i}
                        aria-label={'Event ' + (i + 1)}
                        className={
                          (x.conflict >= 0 ? 'gh-bad ' : '') + (i === cursor ? 'gh-now' : '')
                        }
                        style={{ left: (x.time / max) * 100 + '%', top: 2 + (i % 3) * 10 }}
                        onClick={() => jump(i)}
                      />
                    ))}
                  </div>
                </div>
                <small>
                  Solid · processing &nbsp; / &nbsp; Faded · reply in transit &nbsp; / &nbsp; T ·
                  browser tab · Drag a handle to retime work (ms).
                </small>
              </>
            )}
            <div className="gh-transport">
              <button aria-label="Rewind" onClick={() => jump(0)}>
                <RotateCcw />
              </button>
              <button aria-label="Previous event" onClick={() => jump(cursor - 1)}>
                <SkipBack />
              </button>
              <button
                className="fg-main"
                aria-label={playing ? 'Pause' : 'Play'}
                onClick={() => {
                  if (cursor === end) seek(0)
                  play(!playing)
                }}
              >
                {playing ? <Pause /> : <Play />}
              </button>
              <button aria-label="Next event" onClick={() => jump(cursor + 1)}>
                <SkipForward />
              </button>
              <input
                aria-label="Execution cursor"
                type="range"
                min={0}
                max={end}
                value={cursor}
                onChange={(e) => jump(+e.target.value)}
              />
              <select
                aria-label="Playback speed"
                value={speed}
                onChange={(e) => pace(+e.target.value)}
              >
                {[0.25, 0.5, 1, 2, 4].map((v) => (
                  <option value={v} key={v}>
                    {v}×
                  </option>
                ))}
              </select>
            </div>
            <div className="fg-head">
              <b>
                {letter(f.id)} · {f.note}
              </b>
              <small>
                {f.time} ms · Event {cursor + 1}/{end + 1}
              </small>
            </div>
            <div className="gh-stats">
              {(
                [
                  ['want', 'Intent'],
                  ['db', 'Stored'],
                  ['ui', 'Visible'],
                  ['pending', 'Pending'],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <small>{label}</small>
                  <strong className={key !== 'pending' && c[key] !== c.want ? 'gh-warn' : ''}>
                    {f.before[key]} → {c[key]}
                  </strong>
                </div>
              ))}
            </div>
            <div className="fg-head">
              <small className={r.signature ? 'gh-warn' : 'fg-good'}>
                {r.signature
                  ? 'Final mismatch · ' + issues(r.signature).join(', ')
                  : 'All final values agree'}
              </small>
              <button disabled={first < 0} onClick={() => jump(first)}>
                First conflict
              </button>
            </div>
            <details>
              <summary>Breakpoints and timing</summary>
              <label>
                Pause on event
                <select value={point} onChange={(e) => mark(+e.target.value)}>
                  <option value={-1}>Off</option>
                  {r.frames.map((x, i) => (
                    <option key={i} value={i}>
                      {i + 1} · {letter(x.id)} · {x.note}
                    </option>
                  ))}
                </select>
              </label>
              <p>
                Drag a completion time to fork this recording. Its send time and reply delay stay
                fixed.
              </p>
              {t.actions.map((a, id) => (
                <label key={id}>
                  {letter(id)} · {names[a[0]]} · finish at {a[1] + a[2]} ms
                  <input
                    aria-label={'Finish ' + letter(id)}
                    type="range"
                    min={1}
                    max={Math.max(1200, a[2])}
                    value={a[2]}
                    onChange={(e) => retime(id, +e.target.value)}
                  />
                </label>
              ))}
            </details>
          </div>
        </section>
      </div>
      <div className="fg-row gh-presets">
        <button onClick={() => load(opening)}>Opening failure</button>
        <button onClick={() => load({ ...opening, actions: [[0, 0, 30, 10, 1, 1]] })}>
          New cart
        </button>
        <button onClick={() => load(sample(2))}>Remove race</button>
        <button onClick={() => load(b.origin, true)}>Restore recording</button>
        <button
          onClick={() => {
            seek(0)
            play(true)
          }}
        >
          Replay from start
        </button>
      </div>
    </>
  )
}
