import { useEffect, useRef, useState } from 'react'
import { screen } from '../../screen'
import {
  codeOk,
  lines,
  sql,
  faults,
  safeguards,
  admissions,
  trace,
  metrics,
  type Design,
} from './model'
import { clock, gates, schedule, type Result } from './festival'
import { verified, type Book } from './state'
import { n } from './Map'
const Editor = screen(() => import('../Editor'))
type Props = {
  b: Book
  update: (v: Partial<Book>, message?: string) => void
  change: (v: Partial<Design>, message?: string) => void
}
export function Slider({
  name,
  value,
  min,
  max,
  unit,
  update,
  step = 5,
}: {
  name: string
  value: number
  min: number
  max: number
  unit: string
  update: (n: number) => void
  step?: number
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
        value={value}
        step={step}
        onChange={(e) => update(+e.target.value)}
      />
    </label>
  )
}
function Toggle({ title, value, set }: { title: string; value: boolean; set: () => void }) {
  return (
    <button className="ct-toggle" aria-pressed={value} onClick={set}>
      <span>{title}</span>
      <strong>{value ? 'On' : 'Off'}</strong>
    </button>
  )
}
export function Repair({ b, change, update, i }: Props & { i: number }) {
  const [busy, wait] = useState(false),
    [message, tell] = useState('')
  const job = useRef<AbortController | null>(null)
  useEffect(
    () => () => {
      job.current?.abort()
      job.current = null
    },
    [],
  )
  const d = b.d
  const edit = (s: string) => {
    job.current?.abort()
    job.current = null
    wait(false)
    tell('')
    change({ code: d.code.map((v, j) => (i === j ? s.slice(0, 240) : v)) })
  }
  async function run() {
    const c = new AbortController()
    job.current = c
    wait(true)
    tell('Preparing local DuckDB…')
    const timer = setTimeout(() => c.abort(), 30000)
    try {
      const { experiment } = await import('./runner')
      const proof = await experiment(d, c.signal)
      if (job.current === c) {
        update({ proof }, 'Verified SQL and Map operations')
        tell('')
      }
    } catch (e) {
      if (job.current === c) tell(c.signal.aborted ? 'Benchmark cancelled.' : String(e))
    } finally {
      clearTimeout(timer)
      if (job.current === c) {
        wait(false)
        job.current = null
      }
    }
  }
  return (
    <>
      <h3>{['cancel.js · after commit', 'read.js · on reply', 'cancel.sql · local drill'][i]}</h3>
      {i === 2 ? (
        <Editor value={d.code[2]} edit={edit} line={0} ticket />
      ) : (
        <textarea
          aria-label="Cache operation"
          value={d.code[i]}
          spellCheck={false}
          onChange={(e) => edit(e.target.value)}
        />
      )}
      <div className="ct-row">
        {(i === 2 ? sql : lines[i]).map((x, j) => (
          <button key={x} disabled={busy} onClick={() => edit(x)}>
            {
              [
                ['Read copy', 'Delete copy'],
                ['Always write', 'Check version'],
                ['Plain update', 'Guarded update'],
              ][i][j]
            }
          </button>
        ))}
      </div>
      <small>
        {codeOk(d, i)
          ? [
              'The API drops v42. A separate version marker remembers v43.',
              'Compare and write atomically. The floor survives deletion.',
              'Only update v42. Repeating this statement cannot increment twice.',
            ][i]
          : 'Choose a repair or type the supported line. Other edits cannot pass.'}
      </small>
      {i === 0 && (
        <>
          <Toggle title="Read your writes" value={d.own} set={() => change({ own: !d.own })} />
          <Slider
            name="Ticket TTL"
            value={d.ttl}
            min={10}
            max={2000}
            unit=" ms"
            update={(ttl) => change({ ttl })}
          />
        </>
      )}
      {i === 1 && (
        <>
          <div className="ct-lanes">
            {[
              [10, d.late, 'Read A'],
              [20, 30, 'Cancel'],
              [30, 40, 'Purge'],
            ].map(([a, z, name]) => (
              <div key={name}>
                <small>{name}</small>
                <div>
                  <i style={{ left: +a / 1.8 + '%', width: (+z - +a) / 1.8 + '%' }} />
                </div>
                <small>{z} ms</small>
              </div>
            ))}
          </div>
          <Slider
            name="Read A returns"
            min={15}
            max={180}
            value={d.late}
            unit=" ms"
            update={(late) => change({ late })}
          />
          <p>
            Move the reply before or after the 40 ms deletion. A race happens when changing the
            order changes the result.
          </p>
          {[25, 40, 80, 150].map((late) => (
            <div key={late} className="ct-line">
              {late} ms reply{' '}
              <b>
                {trace({ ...d, late }).find((f) => f.id === 'fill')!.error ? 'Old fill' : 'Safe'}
              </b>
            </div>
          ))}
        </>
      )}
      {i === 2 && (
        <>
          <p>
            Cancel one of 10,000 tickets twice. Replay 10,000 stale JavaScript fills. Only the
            recognized repair runs.
          </p>
          <button
            className="fg-main"
            disabled={!busy && !codeOk(d, 2)}
            onClick={() => (busy ? job.current?.abort() : run())}
          >
            {busy ? 'Cancel benchmark' : 'Run local proof'}
          </button>
          <div role="status">{message}</div>
          {verified(b) && b.proof && (
            <p className="fg-good">
              Verified · DuckDB {b.proof.engine} · 1 changed row in {b.proof.databaseMs.toFixed(2)}{' '}
              ms. Map blocked {n(b.proof.refused)} old fills in {b.proof.cacheMs.toFixed(2)} ms.
            </p>
          )}
        </>
      )}
    </>
  )
}
export function Delivery({ b, change }: Props) {
  const d = b.d
  return (
    <>
      {(['faults', 'guards'] as const).map((k, i) => (
        <div key={k}>
          <h3>{i ? 'Delivery controls' : 'Inject a fault'}</h3>
          <div className="ct-row">
            {(i ? safeguards : faults).map((s, j) => (
              <button
                key={s}
                aria-pressed={d[k].includes(j)}
                onClick={() =>
                  change(
                    { [k]: d[k].includes(j) ? d[k].filter((x) => x !== j) : [...d[k], j] },
                    s + ' toggled',
                  )
                }
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      ))}
      <Slider
        name="Event delivery"
        min={45}
        max={200}
        value={d.delivery}
        unit=" ms"
        update={(delivery) => change({ delivery })}
      />
      <p>
        Save the event with the update. Acknowledge after processing, retry failed deliveries, park
        exhausted retries and audit the final copies.
      </p>
      <details>
        <summary>Test each fault separately</summary>
        {faults.map((x, i) => {
          const r = trace({ ...d, faults: [i] })
          return (
            <div key={i} className="ct-line">
              {x}
              <b>
                {r.at(-1)!.copies.every((c) => c?.version === 43) ? 'Synced' : 'Diverged'} ·{' '}
                {metrics(r).invalid} unsafe
              </b>
            </div>
          )
        })}
      </details>
    </>
  )
}
export function Decisions({ b, change }: Props) {
  const d = b.d
  return (
    <>
      <Toggle
        title="Verify charges and gate scans"
        value={d.verify}
        set={() => change({ verify: !d.verify })}
      />
      <Toggle
        title="Atomic seat and entry claim"
        value={d.atomic}
        set={() => change({ atomic: !d.atomic })}
      />
      <label>
        When gates disconnect
        <select value={d.offline} onChange={(e) => change({ offline: +e.target.value })}>
          {admissions.map((x, i) => (
            <option key={x} value={i}>
              {x}
            </option>
          ))}
        </select>
      </label>
      <p>
        {
          [
            'An offline copy may still say active.',
            'A safe denial can still strand every legitimate fan.',
            'Hold the queue until the database returns. Recovery creates a burst of work.',
            'Assume a staffed desk with an independent, current admission register. This model excludes staffing costs.',
          ][d.offline]
        }
      </p>
      <button
        aria-pressed={d.faults.includes(4)}
        onClick={() =>
          change({
            faults: d.faults.includes(4) ? d.faults.filter((i) => i !== 4) : [...d.faults, 4],
          })
        }
      >
        Offline edge
      </button>
    </>
  )
}
export function Festival({
  frames,
  minute,
  move,
  b,
  change,
  run,
  playing,
}: Props & {
  frames: Result[]
  minute: number
  move: (n: number) => void
  run: () => void
  playing: boolean
}) {
  const f = frames[minute],
    d = b.d
  return (
    <>
      <div className="ct-line">
        <h2>{clock(minute)}</h2>
        <button className="fg-main" onClick={run}>
          {playing ? 'Pause festival' : 'Run festival'}
        </button>
      </div>
      <p>
        One million tickets grouped by minute. The schedule always includes a disconnection, delayed
        events and a publisher outage. The trace fault switches affect NX-4824 only.
      </p>
      <select
        aria-label="Festival event"
        value={schedule.filter((s) => s[0] <= minute).at(-1)![0]}
        onChange={(e) => move(+e.target.value)}
      >
        {schedule.map(([m, name]) => (
          <option key={m} value={m}>
            {clock(m)} · {name}
          </option>
        ))}
      </select>
      <input
        aria-label="Festival minute"
        type="range"
        min={0}
        max={180}
        value={minute}
        onChange={(e) => move(+e.target.value)}
      />
      <div className="ct-bars">
        {frames
          .filter((_, i) => i % 3 === 0)
          .map((x) => (
            <i
              key={x.m}
              style={{
                height: 4 + Math.min(96, x.waiting / 8000) + '%',
                background: x.m <= minute ? 'var(--purple)' : 'var(--rail)',
              }}
            />
          ))}
      </div>
      <small>Fans waiting for verification · {n(f.waiting)}</small>
      <div className="ct-stats">
        {Object.entries({
          'Tickets scanned': n(f.scans),
          'Valid admitted': n(f.admitted),
          'Invalid entries': n(f.invalid),
          'Duplicate entries': n(f.duplicates),
          'Wrong charges': n(f.charges),
          'Owner violations': n(f.violations),
          'Public hits': f.hit.toFixed(2) + '%',
          'Stale public reads': f.staleRate.toFixed(3) + '%',
          'API P95': f.p95 + ' ms',
          'Peak DB reads/s': n(f.high),
          'DB reads': n(f.db),
          Convergence: f.recovery === null ? 'Pending' : f.recovery + ' s',
        }).map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <Slider
        name="Public TTL"
        unit=" s"
        min={0}
        max={300}
        value={d.banner}
        update={(banner) => change({ banner })}
      />
      <Slider
        name="Public traffic"
        unit="%"
        min={50}
        max={200}
        value={d.traffic}
        update={(traffic) => change({ traffic })}
      />
      <h3>20:00 forecast</h3>
      {gates(frames[180]).map(([k, v]) => (
        <div key={k} className={v ? 'fg-good' : 'ct-bad'}>
          {v ? '✓' : '○'} {k}
        </div>
      ))}
      <p>
        Keep traffic at 100% and run the full replay. P95 measures the API reply, including a “wait”
        response. Check the queue separately.
      </p>
    </>
  )
}
