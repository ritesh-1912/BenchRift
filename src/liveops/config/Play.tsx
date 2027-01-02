import { experiment } from './sandbox'
import { useState } from 'react'
import { num } from './model'
const fields = [
  'Customers',
  'Regions',
  'Servers',
  'Flags',
  'Keys',
  'Update interval · s',
  'Delay · ms',
  'Delivery failures · %',
  'Requests / s',
  'Exposure · %',
  'Timeout · ms',
  'Elapsed · s',
]
const low = [1000, 1, 5, 1, 10, 1, 0, 0, 1, 0, 1, 0]
const high = [100000000, 12, 2000, 100, 10000, 3600, 60000, 100, 1000000, 100, 10000, 7200]
const start = [10000000, 5, 100, 6, 1000, 15, 500, 20, 10000, 100, 300, 30]
export function Play() {
  const [a, set] = useState(start),
    [fault, change] = useState(0),
    [saved, save] = useState<ReturnType<typeof experiment> | null>(null)
  function update(i: number, v: number) {
    set(a.map((n, j) => (j === i ? Math.min(high[i], Math.max(low[i], Math.round(v))) : n)))
  }
  const x = experiment(a, fault)
  return (
    <section className="lo-card">
      <h2>Configuration Playground</h2>
      <p>
        Independent experiment · publish a fix and vary time to see which clients retain unsafe
        settings. Press Enter or leave a field to apply its value. The incident score stays
        unchanged.
      </p>
      <select aria-label="Experiment" value={fault} onChange={(e) => change(+e.target.value)}>
        {[
          'Delayed fix',
          'Circular flag dependency',
          'Cross-region checkout',
          'Override expires at 60 s',
        ].map((x, i) => (
          <option key={x} value={i}>
            {x}
          </option>
        ))}
      </select>
      <div className="mig-grid">
        {fields.map((x, i) => (
          <label key={x}>
            {x}
            <input
              type="number"
              min={low[i]}
              max={high[i]}
              key={a[i]}
              defaultValue={a[i]}
              onBlur={(e) => {
                update(i, +e.target.value)
                e.target.value = String(
                  Math.min(high[i], Math.max(low[i], Math.round(+e.target.value))),
                )
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
              }}
            />
          </label>
        ))}
      </div>
      <div className="mig-window">
        {x.cycle
          ? 'Cycle detected · flags rejected'
          : num(x.active) + ' exposed · ' + num(x.failed) + ' affected'}
        <br />
        {x.synced} / {a[2]} updated · {num(x.latency)} ms response · {x.mb} MB/s configuration
        traffic
      </div>
      {saved && (
        <p>
          Pinned · {num(saved.failed)} affected · {saved.synced} updated · {saved.latency} ms
        </p>
      )}
      <div className="lo-row">
        <button onClick={() => save(x)}>Pin experiment</button>
        <button onClick={() => update(11, a[11] + 30)}>Advance 30 s</button>
        <button
          onClick={() => {
            set(start)
            change(0)
          }}
        >
          Reset experiment
        </button>
      </div>
    </section>
  )
}
