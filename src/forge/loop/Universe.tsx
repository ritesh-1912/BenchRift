import { useState, useEffect } from 'react'
import {
  RotateCcw,
  Play,
  Pause,
  StepForward,
  Layers,
  Clock3,
  Zap,
  Terminal,
  RefreshCw,
} from 'lucide-react'
import { letter, names, type Frame } from './runtime'
export function Universe({
  frames,
  index,
  seek,
  ops,
}: {
  frames: Frame[]
  index: number
  seek: (n: number) => void
  ops: number[]
}) {
  const [speed, pace] = useState(1),
    [running, play] = useState(false),
    [node, pick] = useState(1),
    [task, inspect] = useState(0),
    [nodejs, toggle] = useState(false)
  const f = frames[index]
  useEffect(() => {
    if (!running) return
    if (index === frames.length - 1) {
      play(false)
      return
    }
    const id = setTimeout(() => seek(index + 1), 750 / speed)
    return () => clearTimeout(id)
  }, [index, frames, running, seek, speed])
  const rows = [f.stack.slice().reverse(), f.micro, f.tasks, f.output]
  const id = Math.min(task, ops.length - 1)
  return (
    <section className={'fg-panel ev-map' + (running ? ' ev-playing' : '')}>
      <div className="fg-head">
        <b>Event Loop Universe</b>
        <div className="fg-row">
          <button aria-pressed={!nodejs} onClick={() => toggle(false)}>
            Browser
          </button>
          <button
            aria-pressed={nodejs}
            onClick={() => {
              toggle(true)
              play(false)
            }}
          >
            Node.js model
          </button>
        </div>
      </div>
      {nodejs ? (
        <NodeLab />
      ) : (
        <>
          <div className="ev-field">
            <div className="ev-track">
              <RefreshCw />
              <small>STEP {index + 1}</small>
            </div>
            {[Layers, Zap, Clock3, Terminal].map((Icon, i) => (
              <button
                key={i}
                className={'ev-cell ev-c' + i}
                aria-pressed={node === i}
                onClick={() => pick(i)}
              >
                <b>
                  <Icon />
                  {['Call stack', 'Microtasks', 'Timers', 'Console'][i]}
                </b>
                <span>
                  {rows[i].length ? rows[i].map((x, j) => <em key={j}>{x}</em>) : 'Empty'}
                </span>
              </button>
            ))}
          </div>
          <div className="ev-control">
            <div className="fg-head">
              <b>{f.note}</b>
              <small>
                {f.id < 0 ? 'Script' : 'Line ' + (f.id + 1)} · {index + 1} / {frames.length}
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
                  play(!running)
                }}
              >
                {running ? <Pause /> : <Play />}
                {running ? 'Pause' : 'Play'}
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
                type="range"
                aria-label="Runtime step"
                min="0"
                max={frames.length - 1}
                value={index}
                onChange={(e) => {
                  play(false)
                  seek(+e.target.value)
                }}
              />
              <select
                aria-label="Replay speed"
                value={speed}
                onChange={(e) => pace(+e.target.value)}
              >
                {[0.5, 1, 2, 5].map((x) => (
                  <option key={x} value={x}>
                    {x}×
                  </option>
                ))}
              </select>
            </div>
            <p>
              {
                [
                  'The newest call finishes first. Timers cannot interrupt a running function.',
                  'After a script or callback returns, drain queued microtasks, including new ones they add.',
                  'Registered timers wait for an eligible task turn. Zero delay still waits for JavaScript to yield.',
                  'Each letter is printed once. Scrub backward to find the operation that produced it.',
                ][node]
              }
            </p>
            <details>
              <summary>
                Execution passport · {letter(id)} · {names[ops[id]]}
              </summary>
              <div className="fg-row">
                {ops.map((_, i) => (
                  <button key={i} aria-pressed={id === i} onClick={() => inspect(i)}>
                    {letter(i)}
                  </button>
                ))}
              </div>
              {frames.map(
                (x, j) =>
                  x.id === id && (
                    <button
                      className="ev-wide"
                      key={j}
                      onClick={() => {
                        play(false)
                        seek(j)
                      }}
                    >
                      Step {j + 1} · {x.note}
                    </button>
                  ),
              )}
            </details>
          </div>
        </>
      )}
    </section>
  )
}
function NodeLab() {
  const [io, inside] = useState(false)
  return (
    <div className="fg-pad">
      <h2>Node.js scheduling</h2>
      <p>Separate CommonJS teaching example. Choose where the timers are registered.</p>
      <div className="fg-row">
        <button aria-pressed={!io} onClick={() => inside(false)}>
          Top level
        </button>
        <button aria-pressed={io} onClick={() => inside(true)}>
          Inside I/O callback
        </button>
      </div>
      <pre>
        {[
          "setTimeout(() => log('timer'), 0)",
          "setImmediate(() => log('immediate'))",
          "Promise.resolve().then(() => log('promise'))",
          "process.nextTick(() => log('tick'))",
        ].join('\n')}
      </pre>
      <p>tick → promise → {io ? 'immediate → timer' : 'immediate or timer, depending on timing'}</p>
      <p>
        The next-tick queue runs before Promise jobs in this example. Poll handles incoming I/O.
        Check runs immediates. Timer eligibility depends on elapsed time. Pending callbacks and
        close callbacks also have their own phases.
      </p>
      <small>
        Node worker threads run JavaScript. The libuv pool handles selected native operations. This
        view does not run Node.js or model every version or module type.
      </small>
    </div>
  )
}
