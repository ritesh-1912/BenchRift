import { useState, useEffect } from 'react'
import { Users, ShieldCheck, Server, Layers, Database, Play, Pause, RotateCcw } from 'lucide-react'
import { events, classes, type Frame, type Policy } from './model'
export const num = (x: number) => x.toLocaleString('en-US')
export function Universe({
  frames,
  p,
  t,
  seek,
  playing,
  play,
}: {
  frames: Frame[]
  p: Policy
  t: number
  seek: (t: number) => void
  playing: boolean
  play: (v: boolean) => void
}) {
  const [speed, pace] = useState(1),
    [node, pick] = useState(3),
    [client, inspect] = useState(0)
  useEffect(() => {
    if (!playing) return
    if (t >= 600) {
      play(false)
      return
    }
    const id = setTimeout(() => seek(Math.min(600, t + speed)), 100)
    return () => clearTimeout(id)
  }, [playing, t, speed, seek, play])
  const f = frames[t - 1],
    sec = Math.floor((t - 1) / 10)
  const values = [
    num(f.incoming * 10) + '/s',
    num(f.rejected),
    sec >= 4 && sec < 8 ? '2 / 3' : '3 / 3',
    num(f.depth),
    num(f.processed * 10) + '/s',
  ]
  const notes = [
    'Current arrival rate projected from the last 100 ms. The sale closes at 10 seconds.',
    (f.offline ? 'Quota store offline. ' : 'Quota store reachable. ') +
      'Blocked automation leaves here. Temporary 429 replies can retry.',
    sec >= 4 && sec < 8
      ? 'Server 3 is down. The remaining two share the load.'
      : 'All three API servers can receive work.',
    num(f.pending) +
      ' waiting outside. ' +
      num(f.depth) +
      ' admitted and waiting inside. Target ceiling ' +
      num(p.queue) +
      '.',
    'Capacity ' + num(f.capacity * 10) + '/s. When this falls, ask the gateway to slow down.',
  ]
  const hot = f.depth > p.queue
  return (
    <section className={'fg-panel rush-map' + (playing && f.processed ? ' moving' : '')}>
      <div className="fg-head">
        <b>Traffic Universe</b>
        <span className="fg-kicker">
          T + {(t / 10).toFixed(1)}s ·{' '}
          {sec >= 10 && !f.pending && !f.depth ? 'Settled' : events[Math.min(sec, 10)]}
        </span>
      </div>
      <div className="r-field">
        <div className="r-path">
          {[Users, ShieldCheck, Server, Layers, Database].map((Icon, i) => (
            <button
              key={i}
              className={hot && i === 3 ? 'r-hot' : ''}
              aria-pressed={node === i}
              onClick={() => pick(i)}
            >
              <Icon />
              <span>{['Fans', 'Blocked', 'API', 'Queue', 'Data'][i]}</span>
              <strong>{values[i]}</strong>
            </button>
          ))}
        </div>
        <div className="r-meter">
          <div
            style={{
              width: Math.min(100, (f.depth / p.queue) * 100) + '%',
              background: hot ? 'var(--scan)' : 'var(--cache)',
            }}
          />
        </div>
        <p>{notes[node]}</p>
      </div>
      <div className="r-player">
        <div className="fg-row">
          <button
            aria-label="Rewind"
            onClick={() => {
              play(false)
              seek(1)
            }}
          >
            <RotateCcw />
          </button>
          <button
            className="fg-main"
            onClick={() => {
              if (t === 600) seek(1)
              play(!playing)
            }}
          >
            {playing ? <Pause /> : <Play />}
            {playing ? 'Pause' : 'Play'}
          </button>
          <input
            aria-label="Replay time"
            type="range"
            min="1"
            max="600"
            value={t}
            onChange={(e) => {
              play(false)
              seek(+e.target.value)
            }}
          />
          <select aria-label="Playback speed" value={speed} onChange={(e) => pace(+e.target.value)}>
            {[1, 5, 20].map((x) => (
              <option key={x} value={x}>
                {x}×
              </option>
            ))}
          </select>
        </div>
        <div className="fg-row">
          {[0, 3, 4, 6, 7, 10, 60].map((s) => (
            <button
              key={s}
              onClick={() => {
                play(false)
                seek(Math.min(600, s * 10 + 1))
              }}
            >
              {s === 60 ? 'Finish' : s + 's · ' + events[s]}
            </button>
          ))}
        </div>
        <div className="r-metrics">
          {[f.originals, f.completed, f.pending, f.retries].map((x, i) => (
            <div key={i}>
              <small>{['Originals', 'Completed', 'Outside', 'Retries'][i]}</small>
              <strong>{num(x)}</strong>
            </div>
          ))}
        </div>
        <details>
          <summary>Request passport · {classes[client]} · first arrival</summary>
          <select
            aria-label="Inspect class"
            value={client}
            onChange={(e) => inspect(+e.target.value)}
          >
            {classes.map((s, i) => (
              <option value={i} key={i}>
                {s}
              </option>
            ))}
          </select>
          <p>
            NX-{847291 + client} · {f.trail[client].join(' → ')}
          </p>
        </details>
      </div>
    </section>
  )
}
