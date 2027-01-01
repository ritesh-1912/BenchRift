import { useState } from 'react'
import { names, pipeline, preset, workflow, type Pipe } from './pipeline'
import { download, type Props } from './state'
export function Factory({ b, set }: Props) {
  const p = b.p.pipe,
    r = pipeline(p)
  const [id, select] = useState(5),
    [drag, pick] = useState(-1)
  function edit(x: Partial<Pipe>) {
    set({ pipe: { ...p, ...x } })
  }
  function move(i: number, to: number) {
    if (i < 0) return
    const order = p.order.filter((j) => i !== j)
    order.splice(Math.max(0, to), 0, i)
    edit({ order })
    pick(-1)
    select(i)
  }
  const index = p.order.indexOf(id)
  return (
    <section className="fg-panel fg-pad">
      <div className="fg-kicker">01 / CONTINUOUS INTEGRATION</div>
      <h2>Pipeline Factory</h2>
      <p>
        Drag stages to reorder them. Select a stage to wire its prerequisites. Independent stages
        run together. The bars show virtual start and finish times.
      </p>
      <div className="fg-row">
        <button onClick={() => set({ pipe: preset() })}>Restore pipeline</button>
        <button
          onClick={() =>
            edit({ order: names.map((_, i) => i), deps: names.map((_, i) => (i ? [i - 1] : [])) })
          }
        >
          Run sequentially
        </button>
        <button onClick={() => edit({ cache: !p.cache })}>Cache · {p.cache ? 'On' : 'Off'}</button>
      </div>
      <div className="rl-flow">
        {p.order.map((i, k) => {
          const x = r.rows[i]
          return (
            <button
              draggable
              key={i}
              aria-pressed={id === i}
              onClick={() => select(i)}
              onDragStart={(e) => {
                pick(i)
                e.dataTransfer.setData('text/plain', String(i))
              }}
              onDragEnd={() => pick(-1)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                move(drag, k)
              }}
            >
              <span>
                {String(k + 1).padStart(2, '0')} · {names[i]}
              </span>
              <span className="rl-gantt">
                <i
                  style={{
                    marginLeft: (100 * x.start) / (r.duration || 1) + '%',
                    width: (100 * (x.end - x.start)) / (r.duration || 1) + '%',
                  }}
                />
              </span>
              <small className={x.status === 'Passed' ? 'fg-good' : 'rl-alert'}>
                {x.status === 'Passed' ? x.start + '–' + x.end + ' s' : x.status}
              </small>
            </button>
          )
        })}
      </div>
      <div className="rl-box">
        <b>
          {names[id]} · {r.rows[id].status} · {r.rows[id].tries} attempts
        </b>
        <div className="fg-row">
          <button disabled={index <= 0} onClick={() => move(id, index - 1)}>
            Earlier
          </button>
          <button
            disabled={index < 0 || index === p.order.length - 1}
            onClick={() => move(id, index + 1)}
          >
            Later
          </button>
          <button
            disabled={index < 0}
            onClick={() => edit({ order: p.order.filter((j) => j !== id) })}
          >
            Remove stage
          </button>
        </div>
        <p>Wait for</p>
        <div className="fg-row">
          {p.order
            .filter((i) => i !== id)
            .map((i) => (
              <button
                key={i}
                aria-pressed={p.deps[id].includes(i)}
                onClick={() =>
                  edit({
                    deps: p.deps.map((a, j) =>
                      j !== id ? a : a.includes(i) ? a.filter((k) => k !== i) : [...a, i],
                    ),
                  })
                }
              >
                {names[i]}
              </button>
            ))}
        </div>
        {p.order.length < 15 && (
          <>
            <p>Add stage</p>
            {names.map(
              (name, i) =>
                !p.order.includes(i) && (
                  <button key={i} onClick={() => move(i, p.order.length)}>
                    + {name}
                  </button>
                ),
            )}
          </>
        )}
      </div>
      <div className="rl-fields">
        <label>
          Inject failure
          <select value={p.fault} onChange={(e) => edit({ fault: +e.target.value })}>
            <option value={-1}>None</option>
            {names.map((x, i) => (
              <option key={x} value={i}>
                {x}
              </option>
            ))}
          </select>
        </label>
        <label>
          Stage timeout · {p.timeout} s
          <input
            type="range"
            min={10}
            max={180}
            step={5}
            value={p.timeout}
            onChange={(e) => edit({ timeout: +e.target.value })}
          />
        </label>
        <label>
          Retry limit · {p.retries}
          <input
            type="range"
            min={0}
            max={3}
            value={p.retries}
            onChange={(e) => edit({ retries: +e.target.value })}
          />
        </label>
      </div>
      <div className="fg-row">
        {(['transient', 'manual', 'approved'] as const).map((k, i) => (
          <button
            key={k}
            aria-pressed={p[k]}
            disabled={i === 2 && !p.manual}
            onClick={() => edit({ [k]: !p[k] })}
          >
            {['Transient fault', 'Manual gate', 'Approved'][i]} · {p[k] ? 'On' : 'Off'}
          </button>
        ))}
      </div>
      <h2>{r.ready ? 'Release ready' : 'Release blocked'}</h2>
      <p>
        {r.duration} s elapsed · {r.compute} runner seconds · {r.quality}/150 pipeline points. CI
        runs before the sale clock starts.
      </p>
      {r.issues.map((x) => (
        <p className="rl-alert" key={x}>
          {x}
        </p>
      ))}
      <details>
        <summary>GitHub Actions · Node 24 template</summary>
        <p>
          Exports the CI jobs only. Use a committed npm lockfile and lint, typecheck, test, build,
          integration and contract scripts. Each runner installs its dependencies. Staging, retries,
          approvals and the production exercise stay local.
        </p>
        <pre tabIndex={0}>{workflow(p)}</pre>
      </details>
      <button
        className="fg-main"
        disabled={!r.ready}
        onClick={() => download('ci.yml', workflow(p))}
      >
        Export CI workflow
      </button>{' '}
      <button onClick={() => download('pipeline.json', JSON.stringify(p, null, 2))}>
        Pipeline JSON
      </button>
    </section>
  )
}
