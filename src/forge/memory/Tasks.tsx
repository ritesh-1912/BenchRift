import { useEffect, useRef, useState } from 'react'
import {
  bugs,
  fixes,
  parse,
  structures,
  indexMB,
  policies,
  sizes,
  validProof,
  type Config,
  type Measurement,
} from './model'
type Change = (d: Partial<Config>) => void
export function Repair({ d, change, i }: { d: Config; change: Change; i: number }) {
  const code = d.code[i],
    ok = parse(code, i)
  const write = (s: string) => change({ code: d.code.map((x, j) => (i === j ? s : x)) })
  return (
    <>
      <p>
        {i
          ? 'Each dashboard creates its own resize handler. Detach it on close. The old handler still points to 4 MB of dashboard data.'
          : 'On logout, the service reads the user again. Remove the ID from the session map so collection can reclaim the profile.'}
      </p>
      <div className="mm-edit">
        <code>{i ? 'function closeDashboard() {' : 'function logout(user) {'}</code>
        <textarea
          aria-label={i ? 'Listener operation' : 'Session operation'}
          maxLength={300}
          spellCheck={false}
          value={code}
          onChange={(e) => write(e.target.value)}
        />
        <code>{'}'}</code>
      </div>
      <small>
        One supported operation. Edit the line or insert a method. The replay uses the original
        behavior until the line is recognized.
      </small>
      <div className="mm-row">
        {[bugs, fixes].map((set, j) => (
          <button key={j} aria-pressed={ok === (j === 1)} onClick={() => write(set[i])}>
            {
              [
                ['get', 'delete'],
                ['addEventListener', 'removeEventListener'],
              ][i][j]
            }
            ()
          </button>
        ))}
      </div>
      <p className={ok ? 'mm-good' : 'mm-warn'}>
        {ok === null
          ? 'Unrecognized line. Use the original arguments and one of the methods above.'
          : ok
            ? 'Reference removed on ' + (i ? 'close.' : 'logout.')
            : 'The reference is still reachable.'}
      </p>
    </>
  )
}
export function Arena({
  d,
  change,
  proof,
  save,
}: {
  d: Config
  change: Change
  proof: Measurement[]
  save: (rows: Measurement[]) => void
}) {
  const [size, select] = useState(100000),
    [busy, status] = useState(''),
    [note, tell] = useState('')
  const job = useRef<Worker | null>(null)
  useEffect(() => () => job.current?.terminate(), [])
  const stop = () => {
    job.current?.terminate()
    job.current = null
    status('')
  }
  function start() {
    tell('')
    status('Starting…')
    try {
      const worker = new Worker(new URL('./arena.worker.ts', import.meta.url), { type: 'module' })
      job.current = worker
      worker.onerror = () => {
        stop()
        tell('Worker unavailable. Retry the benchmark.')
      }
      worker.onmessage = ({ data }) => {
        if (job.current !== worker) return
        if (data.size) {
          status('Testing ' + data.size + ' IDs…')
          return
        }
        stop()
        if (validProof(data.rows)) save(data.rows)
        else tell('The answer check failed. Rerun the benchmark.')
      }
      worker.postMessage('start')
    } catch {
      stop()
      tell('Cannot start a local worker.')
    }
  }
  return (
    <>
      <p>
        Does an ID exist? Try five real JavaScript collections on the same 128 lookups, including 32
        misses. Pick an alternative to linear search.
      </p>
      <button className="fg-main" onClick={busy ? stop : start}>
        {busy ? 'Cancel benchmark' : 'Benchmark collections'}
      </button>
      <p role="status">
        {busy ||
          note ||
          (proof.length ? 'All 15 checks passed · local median ms' : 'Runs locally in a worker.')}
      </p>
      {proof.length > 0 && (
        <>
          <div className="mm-row">
            {sizes.map((x) => (
              <button key={x} aria-pressed={size === x} onClick={() => select(x)}>
                {x / 1000}k IDs
              </button>
            ))}
          </div>
          <table>
            <thead>
              <tr>
                <th>Index</th>
                <th>Build</th>
                <th>Lookups</th>
              </tr>
            </thead>
            <tbody>
              {proof
                .filter((r) => r.size === size)
                .map((r) => (
                  <tr key={r.structure}>
                    <td>{structures[r.structure]}</td>
                    {[r.build, r.lookup].map((x, j) => (
                      <td key={j}>{x < 0.01 ? '<0.01' : x.toFixed(2)}</td>
                    ))}
                  </tr>
                ))}
            </tbody>
          </table>
          <small>
            One warm-up and three timed batches. Compare total build and lookup time before
            choosing.
          </small>
        </>
      )}
      <label>
        Customer index
        <select value={d.structure} onChange={(e) => change({ structure: +e.target.value })}>
          {structures.map((s, i) => (
            <option key={i} value={i}>
              {s}
            </option>
          ))}
        </select>
      </label>
      <p>
        {
          [
            'Scan IDs one at a time.',
            'Store keys with values for fast retrieval.',
            'Keep unique IDs for membership tests.',
            'Pay for sorting once, then halve the search space each step.',
            'Use a byte per possible ID. Sparse numbers can waste space.',
          ][d.structure]
        }{' '}
        Modeled index cost {indexMB[d.structure]} MB.
      </p>
    </>
  )
}
export function Slider({
  name,
  value,
  min,
  max,
  step,
  unit,
  update,
}: {
  name: string
  value: number
  min: number
  max: number
  step: number
  unit: string
  update: (v: number) => void
}) {
  return (
    <label>
      {name} · {value}
      {unit}
      <input
        type="range"
        aria-label={name}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => update(+e.target.value)}
      />
    </label>
  )
}
export function Cache({ d, change }: { d: Config; change: Change }) {
  return (
    <>
      <p>
        Reduce database reads without keeping every product. Target at least 80% hits and a hard
        memory cap.
      </p>
      <div className="mm-row">
        {policies.map((p, i) => (
          <button key={p} aria-pressed={i === d.policy} onClick={() => change({ policy: i })}>
            {p}
          </button>
        ))}
      </div>
      <p>
        {
          [
            'Retain every entry until a refresh or restart.',
            'Remove the oldest entry first.',
            'Evict the entry used least recently.',
            'Evict the entry with the fewest hits.',
            'Expire old entries by age. A burst can still exceed a memory budget.',
            'Expire old entries and evict least recently used entries at capacity.',
          ][d.policy]
        }
      </p>
      {[1, 2, 3, 5].includes(d.policy) && (
        <Slider
          name="Capacity"
          unit=" MB"
          value={d.limit}
          min={64}
          max={1024}
          step={32}
          update={(limit) => change({ limit })}
        />
      )}
      {d.policy >= 4 && (
        <Slider
          name="Expiry"
          unit=" min"
          value={d.ttl}
          min={5}
          max={240}
          step={5}
          update={(ttl) => change({ ttl })}
        />
      )}
    </>
  )
}
