import { useMemo, useState, useEffect } from 'react'
import { Activity, Pause, Play, RotateCcw, Workflow, Grid2x2 } from 'lucide-react'
import {
  clock,
  count,
  lab,
  snapshot,
  states,
  num,
  hold,
  topology,
  faults,
  failure,
  strategies,
  fixes,
  type Policy,
} from './model'
import type { Props } from './case'
export function Range({
  name,
  k,
  min,
  max,
  step = 1,
  p,
  set,
  unit = '',
}: {
  name: string
  k: 'rate' | 'pool' | 'sql' | 'timeout' | 'setup' | 'servers' | 'queue' | 'reserve'
  min: number
  max: number
  step?: number
  p: Policy
  set: (v: Partial<Policy>) => void
  unit?: string
}) {
  return (
    <label>
      {name}
      <b>
        {num(p[k])}
        {unit}
      </b>
      <input
        type="range"
        value={p[k]}
        min={min}
        max={max}
        step={step}
        onChange={(e) => set({ [k]: +e.target.value })}
      />
    </label>
  )
}
export function Observatory({ p, trace }: { p: Policy; trace: (detail: string) => void }) {
  const [ms, seek] = useState(39200),
    [playing, play] = useState(false),
    [id, pick] = useState(26),
    [map, view] = useState(false)
  const r = useMemo(() => lab(p), [p]),
    s = useMemo(() => snapshot(p, r, ms), [p, r, ms])
  const { i, state, job: j } = s.slots[Math.min(id, s.slots.length - 1)]
  const wait = j ? j.start - j.at : 0
  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => {
      if (!document.hidden) seek((x) => Math.min(x + 200, 60000))
    }, 100)
    return () => clearInterval(timer)
  }, [playing])
  useEffect(() => {
    if (ms >= 60000) play(false)
  }, [ms])
  const events: [number, string][] = []
  if (j) {
    events.push(
      [j.at, 'Request ' + num(j.id) + ' arrives'],
      [j.start, 'Slot assigned · ' + wait + ' ms wait'],
    )
    if (p.strategy === 0) events.push([j.start + p.setup, 'Connection ready'])
    events.push([j.sqlEnd, 'SQL · ' + p.sql + ' ms'])
    if (p.payment && !(j.failed && p.fault === 2)) events.push([j.sqlEnd, 'Waiting on payment'])
    if (!j.failed || p.fault === 4)
      events.push([j.commit, p.notify ? 'Committed · notifying' : 'Committed'])
    if (j.failed) events.push([j.end, faults[p.fault]])
    if (!isFinite(j.free)) events.push([j.end, 'Handler ended without release'])
    else if (j.end < j.free || (j.failed && failure(p).discard))
      events.push([j.end, 'Rollback failed · discard'], [j.free, 'Replaced'])
    else
      events.push([
        j.end,
        j.dirty
          ? 'Released with open transaction'
          : (j.failed && failure(p).active ? 'Rolled back · ' : '') +
            (p.strategy === 0 ? 'Closed' : 'Released'),
      ])
  }
  return (
    <>
      <div className="cp-stats">
        {[
          ['Available', s.available + ' / ' + count(p)],
          ['Waiting', num(s.waiting)],
          ['Timed out', num(s.lost)],
          ['Leaked', s.leaks],
        ].map(([l, v], i) => (
          <div key={l}>
            <small>{l}</small>
            <strong className={i === 3 && v ? 'cp-danger' : ''}>{v}</strong>
          </div>
        ))}
      </div>
      <div className="cp-split">
        <section className="fg-panel">
          <div className="fg-head">
            <b>
              <Activity /> Connection Observatory
            </b>
            <div className="fg-row">
              <button aria-pressed={!map} onClick={() => view(false)}>
                <Grid2x2 /> Slots
              </button>
              <button aria-pressed={map} onClick={() => view(true)}>
                <Workflow /> Route
              </button>
            </div>
          </div>
          <div className="cp-field">
            {map ? (
              <div className="cp-route">
                {[
                  p.rate + ' arrivals/s',
                  s.waiting + ' queued',
                  count(p) + ' slots',
                  s.slots.filter((x) => x.state === 1).length + ' querying',
                ].map((x, k) => (
                  <div key={x}>
                    <small>{['Checkout', 'Wait list', 'Client', 'Database'][k]}</small>
                    <b>{x}</b>
                  </div>
                ))}
              </div>
            ) : (
              <div className="cp-grid">
                {s.slots.map((x) => (
                  <button
                    key={x.i}
                    aria-label={'Slot ' + String(x.i + 1).padStart(2, '0') + ' ' + states[x.state]}
                    data-slot={x.state}
                    aria-pressed={i === x.i}
                    onClick={() => {
                      pick(x.i)
                      play(false)
                    }}
                  >
                    <i />
                    {String(x.i + 1).padStart(2, '0')}
                  </button>
                ))}
              </div>
            )}
            <div className="cp-legend">
              {states.map((x, k) => (
                <span key={x} data-slot={k}>
                  <i />
                  {x} {s.slots.filter((y) => y.state === k).length}
                </span>
              ))}
            </div>
          </div>
          <div className="cp-play">
            <button
              aria-label="Rewind"
              onClick={() => {
                seek(0)
                play(false)
              }}
            >
              <RotateCcw />
            </button>
            <button
              className="fg-main"
              aria-label={playing ? 'Pause' : 'Play'}
              onClick={() => {
                if (ms === 60000) seek(0)
                play(!playing)
              }}
            >
              {playing ? <Pause /> : <Play />}
            </button>
            <input
              aria-label="Pool time"
              type="range"
              min="0"
              max="60000"
              step="10"
              value={ms}
              onChange={(e) => {
                play(false)
                seek(+e.target.value)
              }}
            />
            <small>{clock(ms)} / 1:00</small>
          </div>
        </section>
        <section className="fg-panel fg-pad">
          <div className="fg-kicker">REQUEST TRACE · ONE SERVER</div>
          <h2>Connection #{i + 1}</h2>
          <span className="cp-tag" data-slot={state}>
            <i />
            {states[state]}
          </span>
          {j ? (
            <>
              <p>
                {num(Math.min(j.end, ms) - j.start)} ms of handler work ·{' '}
                {num(Math.min(j.free, ms) - j.start)} ms occupied
              </p>
              <div className="cp-trace">
                {events
                  .filter(([t]) => t <= ms)
                  .map(([t, x], k) => (
                    <div key={k}>
                      <small>{(t / 1000).toFixed(3)} s</small>
                      {x}
                    </div>
                  ))}
              </div>
            </>
          ) : (
            <p>No owner yet. Advance the timeline to follow a request.</p>
          )}
          {state === 3 && j && (
            <button
              onClick={() =>
                trace(
                  'Slot #' +
                    (i + 1) +
                    ' · request ' +
                    j.id +
                    ' · ' +
                    faults[p.fault] +
                    ' at ' +
                    j.end +
                    ' ms · missing release',
                )
              }
            >
              Pin leak evidence
            </button>
          )}
          {j && (
            <details>
              <summary>Loan history</summary>
              <p>Jump to a previous checkout on this slot.</p>
              <select
                aria-label="Replay loan"
                value={j.id}
                onChange={(e) => {
                  play(false)
                  seek(r.lanes[i].find((job) => job.id === +e.target.value)!.start)
                }}
              >
                {r.lanes[i]
                  .filter((x) => x.start <= ms)
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      #{x.id} · {x.start} ms
                    </option>
                  ))}
              </select>
            </details>
          )}
        </section>
      </div>
    </>
  )
}
export function Mission({ b, change, set }: { set: (x: Partial<Policy>) => void } & Props) {
  const { p, step } = b,
    range = { p, set },
    [drag, move] = useState(''),
    [compare, show] = useState(false)
  const topo = topology(p),
    err = failure(p)
  const go = (step: number) => change({ step })
  const boundary = (k: string, inside: boolean) => {
    if (k === 'payment' || k === 'notify') set({ [k]: inside })
    move('')
  }
  return (
    <section className="fg-panel fg-pad">
      <div className="fg-kicker">MISSION 0{step + 1} / 05</div>
      {step === 0 ? (
        <>
          <h2>Where did all the connections go?</h2>
          <p>
            A request borrows a slot, runs SQL and returns it. Select a red slot above to pin the
            missing return. Rewind to watch the first requests arrive.
          </p>
          <div className="fg-row">
            {strategies.map((x, k) => (
              <button key={x} aria-pressed={k === p.strategy} onClick={() => set({ strategy: k })}>
                {x}
              </button>
            ))}
          </div>
          <div className="cp-controls">
            <Range {...range} k="rate" min={10} max={500} step={10} name="Arrivals" unit="/s" />
            <Range {...range} k="pool" min={1} max={100} name="Slots per server" />
            <Range {...range} k="sql" min={10} max={150} step={5} name="Query" unit=" ms" />
            <Range {...range} k="setup" min={0} max={300} step={10} name="Setup" unit=" ms" />
            <Range
              {...range}
              k="timeout"
              min={100}
              max={5000}
              step={100}
              name="Wait limit"
              unit=" ms"
            />
          </div>
          <p>
            Disposable connections pay setup on every request. Shared uses one slot. A pool reuses
            up to {p.pool}. The fault starts at 5 s on every tenth admission.
          </p>
          <button
            onClick={() => {
              show(true)
              change({ compared: true })
            }}
          >
            Compare strategies
          </button>
          {compare && (
            <div className="cp-controls">
              {strategies.map((x, strategy) => (
                <div key={x}>
                  <small>{x}</small>
                  <b>{num(lab({ ...p, strategy }).completed)} successful loans / minute</b>
                </div>
              ))}
            </div>
          )}
          <p>
            {b.traced ? '✓ Leak pinned. ' : ''}
            {b.compared ? '✓ Compared.' : ''}
          </p>
          <button className="fg-main" onClick={() => go(1)}>
            Investigate the leak
          </button>
        </>
      ) : step === 1 ? (
        <>
          <h2>The invisible leak</h2>
          <p>
            Replay a failure. The handler below borrows a connection before entering its protected
            section. Follow the exception to see what happens to the slot.
          </p>
          <div className="cp-controls">
            <label>
              Inject failure
              <select value={p.fault} onChange={(e) => set({ fault: +e.target.value })}>
                {faults.map((x, k) => (
                  <option key={x} value={k}>
                    {x}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Cleanup patch
              <select value={p.fix} onChange={(e) => set({ fix: +e.target.value })}>
                {fixes.map((x, k) => (
                  <option key={x} value={k}>
                    {x}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <pre>
            {[
              '// checkout.ts · simplified loan',
              'const client = await pool.connect()',
              p.fix ? 'try {' : '',
              '  await beginAndWrite(client)',
              p.payment ? '  await pay()' : '',
              '  await commit(client)',
              p.notify ? '  await notify()' : '',
              !p.fix
                ? 'client.release()'
                : p.fix === 1
                  ? '} finally { client.release() }'
                  : '} catch (error) {\n  if (inTransaction(client)) await rollbackOrMarkBroken(client)\n  throw error\n} finally { releaseOrDiscard(client) }',
            ]
              .filter(Boolean)
              .join('\n')}
          </pre>
          <p>
            {!p.fault
              ? 'Success returns the connection. Try a SQL error.'
              : !err.inside
                ? 'Payment runs outside this loan. Test a SQL error inside it.'
                : err.leak
                  ? 'Exception skipped release. The slot stays occupied.'
                  : err.dirty
                    ? 'The connection returns with an open transaction. The next borrower inherits unsafe state.'
                    : err.discard
                      ? 'This exercise also fails rollback. Discard the broken client and replace it.'
                      : 'Cleanup returned the slot safely.'}
          </p>
          <button
            className="fg-main"
            disabled={p.fix !== 2 || !err.inside}
            onClick={() => change({ verified: true, step: 2 })}
          >
            Verify patch
          </button>
        </>
      ) : step === 2 ? (
        <>
          <h2>The expensive wait</h2>
          <p>
            Drag a task across the boundary or click it to switch sides. Reserve stock in a short
            transaction. Pay with a stable key, then confirm or compensate in a second transaction.
            Notify after commit.
          </p>
          {[true, false].map((inside) => (
            <div
              key={String(inside)}
              className={'cp-drop ' + (drag ? 'cp-target' : '')}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                boundary(drag, inside)
              }}
            >
              <small>{inside ? 'Holding a connection' : 'Outside the loan'}</small>
              <div className="fg-row">
                {inside && <b>SQL · {p.sql} ms</b>}
                {(['payment', 'notify'] as const)
                  .filter((k) => p[k] === inside)
                  .map((k) => (
                    <button
                      key={k}
                      draggable
                      onDragStart={(e) => {
                        move(k)
                        e.dataTransfer.setData('text/plain', k)
                      }}
                      onDragEnd={() => move('')}
                      onClick={() => boundary(k, !inside)}
                    >
                      {k === 'payment' ? 'Payment · 2,500 ms' : 'Notify · 465 ms'}{' '}
                      {inside ? '↓' : '↑'}
                    </button>
                  ))}
              </div>
            </div>
          ))}
          <button aria-pressed={p.atomic} onClick={() => set({ atomic: !p.atomic })}>
            Keep related writes atomic
          </button>
          <p>
            {p.atomic
              ? 'Each set of related writes succeeds or rolls back together.'
              : 'Unsafe split. A partial write can leave stock inconsistent.'}
          </p>
          {[p.sql + 2965, hold(p)].map((n, i) => (
            <div key={i} className="cp-bar">
              {i ? 'Your design' : 'Original'} · {num(n)} ms
              <div style={{ width: (100 * n) / (p.sql + 2965) + '%' }} />
            </div>
          ))}
          <p>
            Little’s Law · {p.rate} requests/s × {hold(p) / 1000} seconds ={' '}
            {((p.rate * hold(p)) / 1000).toFixed(1)} slots on average at steady demand. Leave room
            for bursts.
          </p>
          <button className="fg-main" onClick={() => go(3)}>
            Plan capacity
          </button>
        </>
      ) : (
        <>
          <h2>The scaling trap</h2>
          <p>
            Each server has its own pool. The sale doubles the server count. Leave {p.reserve} of
            200 connections for maintenance.
          </p>
          <div className="cp-route">
            {[
              p.servers + ' servers',
              topo.demand + ' requested',
              p.proxy ? 'Proxy' : 'Direct',
              topo.slots + ' admitted',
            ].map((x) => (
              <div key={x}>
                <b>{x}</b>
              </div>
            ))}
          </div>
          <div className="cp-controls">
            <Range {...range} name="Servers" k="servers" min={1} max={20} />
            <Range {...range} k="pool" name="Slots per server" min={1} max={100} />
            <Range {...range} name="Reserved" k="reserve" min={5} max={40} />
            <Range {...range} name="Queue limit" k="queue" min={100} max={2000} step={100} />
            <Range
              {...range}
              k="timeout"
              min={100}
              max={5000}
              step={100}
              name="Wait limit"
              unit=" ms"
            />
          </div>
          <div className="fg-row">
            {(
              [
                ['proxy', 'Connection proxy'],
                ['pressure', 'Backpressure'],
                ['retry', 'Immediate retries'],
                ['key', 'Stable payment key'],
              ] as const
            ).map(([k, x]) => (
              <button key={k} aria-pressed={p[k]} onClick={() => set({ [k]: !p[k] })}>
                {x} · {p[k] ? 'On' : 'Off'}
              </button>
            ))}
          </div>
          <p>
            {topo.denied} refused slots · {topo.waiting} multiplexed by proxy. At double scale,{' '}
            {topology(p, p.servers * 2).denied} would be refused. Backpressure keeps overflow
            upstream until the wait limit. A payment key prevents duplicate charges.
          </p>
          <button className="fg-main" onClick={() => go(4)}>
            Open Black Friday Rescue
          </button>
        </>
      )}
    </section>
  )
}
