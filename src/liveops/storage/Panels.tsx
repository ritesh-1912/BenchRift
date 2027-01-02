import { useState, useRef, useEffect } from 'react'
import {
  baseline,
  budgets,
  clock,
  commands,
  end,
  eventName,
  forecast,
  gb,
  jobs,
  names,
  num,
  partition,
  review,
  rows,
  settings,
  sum,
  summary,
  tier,
  year,
  type Plan,
  type Frame,
} from './model.ts'
import { inspect, verification, investigate, queries } from './sql'
export type Ctx = {
  p: Plan
  f: Frame
  frames: Frame[]
  add: (op: number, arg?: number, at?: number) => void
  go: (tab: number) => void
  seek: (t: number) => void
  pause: () => void
  move: (index: number, t: number) => void
}
const colors = [
  '#a795fa',
  '#69d5cc',
  '#8db6fc',
  '#ffac7b',
  '#fa858e',
  '#c9a2e9',
  '#e7cd76',
  '#9daebe',
]
function SqlLab({ c }: { c: Ctx }) {
  const [index, select] = useState(0),
    [output, show] = useState('')
  const ref = useRef<AbortController | null>(null)
  useEffect(() => {
    show('')
    return () => ref.current?.abort()
  }, [c.frames, c.f.t, index])
  async function run() {
    c.pause()
    ref.current?.abort()
    const controller = new AbortController()
    ref.current = controller
    show('Running DuckDB…')
    try {
      const text = await investigate(index, c.f, controller.signal)
      if (!controller.signal.aborted) show(text)
    } catch {
      if (!controller.signal.aborted) show('Could not run the local query. Please retry.')
    }
  }
  return (
    <details>
      <summary>SQL lab · inspect storage, orders and indexes</summary>
      <p>
        Query the simulated volume snapshot, a fixed five-year sample or index activity. Zero scans
        before the festival can hide a seasonal dependency.
      </p>
      <div className="lo-row">
        {['Growth rates', 'Order history', 'Index usage'].map((x, i) => (
          <button key={x} aria-pressed={index === i} onClick={() => select(i)}>
            {x}
          </button>
        ))}
      </div>
      <pre tabIndex={0}>{queries[index]}</pre>
      <button onClick={run}>Run SQL</button>
      {output && (
        <pre role="status" tabIndex={0}>
          {output}
        </pre>
      )}
    </details>
  )
}
export function Atlas({ c }: { c: Ctx }) {
  const { f, add, go, frames } = c
  const [mode, set] = useState(0),
    [i, pick] = useState(0)
  const eligible = [
    f.released ? 0 : f.verified ? partition(f.archive) : 0,
    0,
    f.finished.includes(5) ? 0 : 24,
    f.finished.includes(0) ? 0 : Math.max(0, f.sizes[3] - 45),
    f.sync ? 0 : f.sizes[4] - 32,
    f.report ? 0 : f.sizes[5],
    f.sizes[6],
    0,
  ]
  const risk = [
    'Verify',
    'Protected',
    'Lock',
    'Rotate',
    'Critical',
    'Rewrite',
    'Cancel',
    'Protected',
  ]
  const amount = (k: number) =>
    [gb(f.sizes[k]), '+' + f.growth[k].toFixed(2) + '/m', gb(eligible[k]), risk[k]][mode]
  const paint = (k: number) =>
    mode === 0
      ? colors[k]
      : mode === 1
        ? f.growth[k] > 1
          ? '#ff9987'
          : '#98b6db'
        : mode === 2
          ? eligible[k]
            ? '#67d7be'
            : '#9ba5bd'
          : [1, 4, 7].includes(k)
            ? '#ff9987'
            : '#f6ce7f'
  const groups = [
    [0, 3],
    [2, 1, 6],
    [4, 5, 7],
  ]
  const preview = frames[Math.min(end, f.t + 36)]
  return (
    <>
      <div className="ds-between">
        <h2>Storage Atlas</h2>
        <div className="lo-row">
          {['Capacity', 'Growth', 'Reclaimable', 'Risk'].map((x, j) => (
            <button key={x} aria-pressed={j === mode} onClick={() => set(j)}>
              {x}
            </button>
          ))}
        </div>
      </div>
      <div className="ds-atlas">
        {groups.map((group) => (
          <div key={group[0]} style={{ flexGrow: sum(group.map((k) => f.sizes[k])) }}>
            {group.map(
              (k) =>
                f.sizes[k] > 0 && (
                  <button
                    key={k}
                    aria-pressed={i === k}
                    title={names[k] + ' · ' + gb(f.sizes[k]) + ' · ' + summary[k]}
                    style={{ flexGrow: f.sizes[k], backgroundColor: paint(k) }}
                    onClick={() => pick(k)}
                  >
                    <b>{names[k]}</b>
                    <span>{amount(k)}</span>
                  </button>
                ),
            )}
          </div>
        ))}
      </div>
      <p>
        Area approximates allocated GB.{' '}
        {
          [
            'Select a block to inspect it.',
            'Growth is GB per minute. Large tables may be growing slowly.',
            'Potential release after prerequisites. Dead pages need a rewrite for physical release.',
            'Protected records and required WAL must stay intact.',
          ][mode]
        }
      </p>
      <select aria-label="Inspect allocation" value={i} onChange={(e) => pick(+e.target.value)}>
        {names.map((n, k) => (
          <option value={k} key={k}>
            {n} · {gb(f.sizes[k])}
          </option>
        ))}
      </select>
      <div className="ds-read">
        <b>Opening {gb(frames[0].sizes[i])}</b>
        <b>Now {gb(f.sizes[i])}</b>
        <span>
          At {clock(preview.t)} · {gb(preview.sizes[i])}
        </span>
      </div>
      <p>{summary[i]}</p>
      <SqlLab c={c} />
      <div className="lo-row">
        <button className="lo-primary" onClick={() => add(20)}>
          Audit growth
        </button>
        <button onClick={() => go([3, 4, 2, 1, 1, 2, 2, 3][i])}>Inspect options →</button>
      </div>
      {c.p.events.some((e) => e.at <= f.t && e.op === 20) && (
        <div className="ds-list">
          {names.map((n, k) => (
            <div key={n}>
              <span>{n}</span>
              <meter max={6} value={f.growth[k]} aria-label={n} />
              <b>{f.growth[k].toFixed(2)} GB/min</b>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
export function Sources({ c }: { c: Ctx }) {
  const { f, add } = c
  return (
    <>
      <h2>Application logs</h2>
      <p>
        Verbose debugging adds 3.8 GB/min. Keep errors to preserve evidence. Rotation removes
        expired files while keeping 45 GB of recent diagnostics.
      </p>
      <div className="lo-row">
        <button aria-pressed={f.log === 1} onClick={() => add(10)}>
          Keep errors
        </button>
        <button aria-pressed={f.log === 2} onClick={() => add(11)}>
          Disable logging
        </button>
        <button onClick={() => add(0)}>Rotate logs</button>
      </div>
      <p>
        {
          [
            'Debug enabled',
            'INFO and errors retained · verbose growth stopped',
            'Blind spot · restore error logging',
          ][f.log]
        }
      </p>
      <h2>Replication history</h2>
      <p>
        The write-ahead log (WAL) records changes needed for recovery. Replica C is holding its
        place in that history. Let it catch up before recycling old segments.
      </p>
      <div className="ds-wal">
        <span
          style={{
            width:
              (f.sync ? 0 : Math.max(0, 1 - (f.tasks.find((j) => j.op === 2)?.left ?? 36) / 36)) *
                100 +
              '%',
          }}
        />
      </div>
      <div className="ds-between">
        <small>
          C ·{' '}
          {f.sync
            ? 'Current'
            : f.tasks.some((j) => j.op === 2)
              ? 'Catching up'
              : 'Stalled · 42 min behind at start'}
        </small>
        <small>A + B · Healthy</small>
      </div>
      <div className="lo-row">
        <button onClick={() => add(21)}>Inspect WAL</button>
        <button onClick={() => add(2)}>Catch up replica</button>
      </div>
      {c.p.events.some((e) => e.at <= f.t && e.op === 21) && (
        <p>
          {gb(f.sizes[4])} retained ·{' '}
          {f.sync
            ? 'Only the working set remains.'
            : 'After synchronization the model releases all but 32 GB.'}
        </p>
      )}
      <details>
        <summary>Unsafe experiment · delete required history</summary>
        <p>This simulation breaks recovery. Save a branch before experimenting.</p>
        <button onClick={() => add(16)}>Delete required WAL</button>
      </details>
    </>
  )
}
export function Planner({ c }: { c: Ctx }) {
  const { p, f, add, move, frames } = c
  const [id, select] = useState(1),
    [delay, wait] = useState(0)
  const j = jobs[id],
    at = Math.min(end, f.t + delay)
  const available = frames[at].free
  const events = p.events.map((e, i) => ({ e, i })).filter(({ e }) => e.op < 10)
  return (
    <>
      <h2>Maintenance planner</h2>
      <p>
        Choose a task and preview its requirements. Parallel jobs share disk bandwidth. When demand
        exceeds 100%, maintenance slows down. An orders rewrite blocks checkout.
      </p>
      <div className="lo-row">
        <select aria-label="Task" value={id} onChange={(e) => select(+e.target.value)}>
          {jobs.map(([name], i) => (
            <option value={i} key={name}>
              {name}
            </option>
          ))}
        </select>
        <label>
          Delay in minutes{' '}
          <input
            type="number"
            min={0}
            max={41}
            value={delay / 6}
            step={1}
            onChange={(e) => wait(Math.max(0, Math.min(246, Math.round(+e.target.value * 6))))}
          />
        </label>
      </div>
      <div className="ds-read">
        <b>
          {clock(at)} · {(j[1] / 6 + (id >= 7 ? p.mode : 0)).toFixed(1)} min minimum
        </b>
        <span>
          +{j[2]}% I/O · {j[4]} credits
        </span>
        <span>
          {j[3]} GB scratch / {gb(available)} free
        </span>
      </div>
      <p>
        {
          [
            'Expire old diagnostics while retaining recent evidence.',
            'End the old transaction and release sort files.',
            'Restore replication before recycling retained WAL.',
            'Mark obsolete rows reusable. The file keeps its allocation.',
            'Requires 480 GB extra and an exclusive lock. New writes will wait or fail.',
            'Reserve a replacement copy, compact the 72 GB campaign index by 24 GB and preserve the index.',
            'Choose a partition and tier in Archive.',
            'Fast extension. Only one expansion per incident.',
            'Standard expansion takes at least 15 minutes.',
            'Large expansion takes at least 24 minutes.',
          ][id]
        }
      </p>
      {id === 6 ? (
        <button onClick={() => c.go(3)}>Open archive</button>
      ) : (
        <button className="lo-primary" onClick={() => add(id, 0, at)}>
          {j[3] > available ? 'Simulate blocked task' : delay ? 'Schedule task' : 'Start task'}
        </button>
      )}
      <h3>Scheduled work · drag future starts</h3>
      {!events.length && <p>No tasks yet. Start by cancelling the long sales report.</p>}
      {events.map(({ e, i }) => {
        const task = f.tasks.find((j) => j.op === e.op && j.start === e.at)
        const future = e.at > f.t
        return (
          <div key={i} className="ds-task">
            <div className="ds-between">
              <b>{eventName(e)}</b>
              <small>
                {clock(e.at)} ·{' '}
                {future
                  ? 'Scheduled'
                  : task
                    ? Math.floor(
                        (1 - task.left / (jobs[e.op][1] + (e.op >= 7 ? p.mode * 6 : 0))) * 100,
                      ) + '%'
                    : f.finished.includes(e.op)
                      ? 'Complete'
                      : 'Check log'}
              </small>
            </div>
            {future ? (
              <div className="lo-row">
                <input
                  type="range"
                  aria-label={'Start ' + eventName(e)}
                  value={e.at}
                  min={f.t + 1}
                  max={end}
                  onChange={(x) => move(i, +x.target.value)}
                />
                <button onClick={() => move(i, -1)}>Cancel</button>
              </div>
            ) : (
              <div className="ds-bar">
                <i
                  style={{
                    left: (e.at / end) * 100 + '%',
                    width:
                      (Math.min(
                        end - e.at,
                        (frames.find((x) => x.t > e.at && x.finished.includes(e.op))?.t ??
                          e.at + jobs[e.op][1]) - e.at,
                      ) /
                        end) *
                        100 +
                      '%',
                  }}
                />
              </div>
            )}
          </div>
        )
      })}
      <h3>Inside the orders file</h3>
      <p>
        {gb(f.sizes[5] - f.reusable)} obsolete · {gb(f.reusable)} reusable.{' '}
        {f.report ? 'An old transaction pins the dead rows.' : 'No old snapshot is pinning rows.'}
      </p>
      <div className="ds-pages" role="img" aria-label="Illustrative row slots">
        {Array.from({ length: 48 }, (_, i) => (
          <i key={i} className={i % 4 === 1 && f.sizes[5] ? (f.reusable ? 'empty' : 'dead') : ''} />
        ))}
      </div>
      <small>Teal · live　 Coral · obsolete　 Outline · reusable</small>
    </>
  )
}
export function Archive({ c }: { c: Ctx }) {
  const { f, add, pause } = c
  const [pick, yearIndex] = useState(0),
    [cold, setCold] = useState(false),
    [fault, setFault] = useState(false),
    [busy, setBusy] = useState(false),
    [message, write] = useState('')
  const task = useRef<AbortController | null>(null)
  useEffect(() => {
    write('')
    setBusy(false)
    return () => task.current?.abort()
  }, [f.t])
  const arg = f.archive >= 0 ? f.archive : pick + (cold ? 2 : 0)
  async function run(clean: boolean) {
    pause()
    setBusy(true)
    const controller = new AbortController()
    task.current = controller
    try {
      const r = await inspect(arg, !clean && f.corrupt, controller.signal)
      if (controller.signal.aborted) return
      write(
        r.total +
          ' rows · ' +
          r.unique +
          ' unique IDs · ' +
          r.differences +
          (r.differences === 1 ? ' difference · ₹' : ' differences · ₹') +
          num(r.revenue) +
          ' sample revenue',
      )
      add(17, r.ok ? (clean ? 1 : 0) : 2)
    } catch {
      if (!controller.signal.aborted)
        write('Verification unavailable. Source preserved. Retry locally.')
    } finally {
      if (!controller.signal.aborted) setBusy(false)
    }
  }
  return (
    <>
      <h2>Archive Express</h2>
      <p>
        Choose an eligible year and destination. Drag a partition or use the buttons. Nexa requires
        2024 and newer orders to stay hot.
      </p>
      <div className="ds-tiers">
        <div>
          <b>Hot · primary</b>
          {[0, 1].map((i) => (
            <button
              key={i}
              disabled={f.archive >= 0}
              draggable
              onDragStart={(e) => e.dataTransfer.setData('text/plain', String(i))}
              aria-pressed={arg % 2 === i}
              onClick={() => yearIndex(i)}
            >
              {2022 + i} · {partition(i)} GB
            </button>
          ))}
        </div>
        {['Warm', 'Cold'].map((x, i) => (
          <button
            key={x}
            disabled={f.archive >= 0}
            aria-pressed={tier(arg) === x}
            onClick={() => setCold(!!i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              const data = e.dataTransfer.getData('text/plain')
              if (f.archive < 0 && ['0', '1'].includes(data)) {
                yearIndex(+data)
                setCold(!!i)
              }
            }}
          >
            {x}
            <small>{i ? '850 ms' : '120 ms'} lookup</small>
          </button>
        ))}
      </div>
      <div className="ds-read">
        <b>
          {year(arg)} → {tier(arg)}
        </b>
        <span>
          {partition(arg)} GB → {gb(partition(arg) * (tier(arg) === 'Cold' ? 0.31 : 0.58))}{' '}
          compressed
        </span>
        <span>{num(rows(arg))} sample rows</span>
      </div>
      <p>
        Copy outside the primary volume. A local DuckDB test restore compares full rows in both
        directions, including duplicates. A failed check preserves the hot partition.
      </p>
      {f.archive < 0 ? (
        <div className="lo-row">
          <label>
            <input
              type="checkbox"
              checked={fault || c.p.mode === 2}
              disabled={c.p.mode === 2}
              onChange={(e) => setFault(e.target.checked)}
            />{' '}
            Omit order 42 {c.p.mode === 2 ? '(forced)' : ''}
          </label>
          <button
            className="lo-primary"
            disabled={f.tasks.some((j) => j.op === 6)}
            onClick={() => add(6, fault ? arg + 4 : arg)}
          >
            Copy partition
          </button>
        </div>
      ) : (
        <div className="lo-row">
          <button disabled={busy || f.released} onClick={() => run(false)}>
            Test restore
          </button>
          {f.corrupt && (
            <button disabled={busy} onClick={() => run(true)}>
              Recopy and verify
            </button>
          )}
          <button
            className="lo-primary"
            disabled={!f.verified || f.released || busy}
            onClick={() => add(18)}
          >
            Release partition
          </button>
        </div>
      )}
      <p role="status">{busy ? 'Running local SQL…' : message}</p>
      <small>
        {f.released
          ? 'Verified archive serving historical reads'
          : f.verified
            ? 'Restore verified'
            : f.archive >= 0
              ? 'Staged · primary retained'
              : 'Copy requires 40 credits and at least 8.5 minutes'}
      </small>
      <details>
        <summary>View verification SQL</summary>
        <pre>{verification}</pre>
      </details>
    </>
  )
}
