import { useState } from 'react'
import { Clock3, Archive, Database } from 'lucide-react'
import {
  vault,
  quote,
  clock,
  options,
  labels,
  protection,
  methods,
  num,
  type Op,
  type Run,
} from './model'
import type { simulate } from './engine'
import { queries, audit } from './sql'
export type Ctx = {
  s: ReturnType<typeof simulate>
  run: Run
  act: (op: Op, v?: number) => void
  go: (i: number) => void
  jump: (t: number) => void
}
export function Timeline({ s, act, go }: Ctx) {
  const [zoom, setZoom] = useState(600),
    [time, setTime] = useState(s.point || -60),
    [pin, setPin] = useState<number | null>(null)
  const start = Math.max(-7200, Math.min(-zoom, Math.floor(time / zoom) * zoom))
  const end = start + zoom
  const events = [s.bad - 3, s.bad - 1, s.bad, s.bad + 1, ...(s.mode === 2 ? [s.bad + 30] : []), 0]
  const damage = (x: number) => (x >= s.bad ? 2400000 : 0)
  return (
    <section className="lo-card bk-time">
      <div className="lo-row lo-top">
        <h2>Recovery Time Machine</h2>
        <small className="lo-tag">
          <Clock3 /> {clock(time)} UTC
        </small>
      </div>
      <div className="bk-scope">
        <div className="lo-row lo-top">
          <small>DATABASE HISTORY</small>
          <div>
            {[7200, 600, 60].map((x, i) => (
              <button key={x} aria-pressed={zoom === x} onClick={() => setZoom(x)}>
                {['2 h', '10 min', '60 s'][i]}
              </button>
            ))}
          </div>
        </div>
        <svg
          viewBox="0 0 800 136"
          role="img"
          aria-label="Record integrity over time. Red bars show damage."
        >
          {Array.from({ length: 100 }, (_, i) => {
            const x = start + (zoom * i) / 100,
              hit = damage(x),
              h = hit ? 30 + 18 * Math.sin(i * 0.4) : 95 + 9 * Math.sin(i * 0.32)
            return (
              <rect
                key={i}
                x={i * 8}
                y={126 - h}
                width="5"
                height={h}
                rx="2"
                fill={hit ? 'var(--lo-hot)' : 'var(--cache)'}
                opacity={0.55 + (i % 5) * 0.08}
              />
            )
          })}
          {[pin, time].map(
            (t, i) =>
              t !== null &&
              t >= start &&
              t <= end && (
                <path
                  key={i}
                  d={'M' + ((t - start) * 800) / zoom + ' 0v136'}
                  stroke={i ? 'var(--purple)' : 'var(--text)'}
                  strokeWidth="4"
                />
              ),
          )}
        </svg>
        <input
          aria-label="Historical timestamp"
          type="range"
          min={start}
          max={end}
          value={time}
          onChange={(e) => setTime(+e.target.value)}
        />
        <div className="lo-row lo-top">
          <small>{clock(start)}</small>
          <strong className={damage(time) ? 'bad' : 'good'}>
            {damage(time) ? '2.4M damaged' : 'Before corruption'}
          </strong>
          <small>{clock(end)}</small>
        </div>
      </div>
      <div className="lo-row">
        <button onClick={() => setTime(Math.max(-7200, time - 1))}>−1 s</button>
        <button onClick={() => setTime(Math.min(0, time + 1))}>+1 s</button>
        <button onClick={() => setPin(time)}>Pin comparison</button>
        <button className="lo-primary" onClick={() => act('point', -time)}>
          Use {clock(time)}
        </button>
        <small>Target {clock(s.point)}</small>
      </div>
      {pin !== null && (
        <p>
          From {clock(pin)} to {clock(time)} · {num(damage(time) - damage(pin))} change in damaged
          rows
        </p>
      )}
      <details open>
        <summary>Transaction explorer · select a log entry</summary>
        {events.map((x) => (
          <button className="bk-row" key={x} aria-pressed={time === x} onClick={() => setTime(x)}>
            <code>{clock(x)}</code>
            <span>
              {x === 0
                ? 'Alert raised'
                : x === s.bad || x === s.bad + 30
                  ? 'Maintenance · balances → 0'
                  : x === s.bad - 1
                    ? 'Refund · pending → paid'
                    : 'Order · created'}
            </span>
            <small>TX {98000 + x}</small>
          </button>
        ))}
      </details>
      <h3>Contain production</h3>
      <p>
        Both replicas have the same damage. Isolate the database, stop propagation and preserve new
        requests in a separate queue.
      </p>
      <div className="lo-row">
        {[
          'Disable writes',
          'Read only',
          'Isolate production',
          'Queue requests',
          'Stop replication',
          'Resume normal traffic',
        ].map((x, i) => (
          <button key={x} aria-pressed={s.controls[i]} onClick={() => act('contain', i)}>
            {x}
          </button>
        ))}
      </div>
      <small>
        {num(s.rejected)} refused · {num(s.queue)} queued · {num(s.damaged)} rows affected before
        recovery
      </small>
      <div className="lo-row">
        <button onClick={() => go(1)}>Open Backup Vault →</button>
      </div>
    </section>
  )
}
export function Vault({ s, act, go }: Ctx) {
  const files = vault(s.mode),
    q = quote(s.cfg, s.id, s.mode, s.point),
    f = files[s.id]
  return (
    <section className="lo-card">
      <h2>Backup Vault</h2>
      <p>
        30 jobs reported success. Inspect their files and follow each chain back to its full copy. B
        numbers identify backup jobs. B0 is the latest.
      </p>
      <div className="bk-vault">
        {files.reverse().map((x) => (
          <button key={x.id} aria-pressed={s.id === x.id} onClick={() => act('vault', x.id)}>
            B{x.day}
            <small>{x.kind}</small>
          </button>
        ))}
      </div>
      <h3>Restore chain · {q.size} GB</h3>
      <div className="lo-row">
        {q.path.map((x, i) => (
          <span key={x.id}>
            {i ? ' → ' : ''}
            <button className={x.fault ? 'bad' : 'good'} onClick={() => act('vault', x.id)}>
              B{x.day} · {x.fault || x.kind}
            </button>
          </span>
        ))}
      </div>
      <div className="mig-window">
        <small>
          {f.kind} · {f.size} GB · {f.remote ? 'West archive' : 'Primary region'} ·{' '}
          {Math.floor(-f.at / 86400)}d ago · {clock(f.at)} UTC
        </small>
        <p>
          Key {f.fault === 'Key unavailable' ? 'missing' : 'available'} · Last restore test 187 days
          ago
        </p>
        <strong className={q.issue ? 'bad' : 'good'}>
          {q.issue || 'Files readable · contents unverified'}
        </strong>
      </div>
      <p>
        A differential needs its full base. An incremental needs every intervening link. Log
        archives cover the last 48 hours.
      </p>
      <button onClick={() => go(2)}>Configure restore →</button>
    </section>
  )
}
function Settings({ s, act, all = false }: Pick<Ctx, 's' | 'act'> & { all?: boolean }) {
  return (
    <div className="mig-grid">
      {labels.slice(0, all ? 12 : 4).map((label, i) => (
        <label key={label}>
          {label}
          <select
            aria-label={label}
            value={s.cfg[i]}
            onChange={(e) => act('setting', 10 * i + options[i].indexOf(+e.target.value))}
          >
            {options[i].map((v) => (
              <option key={v} value={v}>
                {i === 10 ? ['Off', 'On'][v] : i === 11 ? ['Cold', 'Warm', 'Hot'][v] : v}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  )
}
export function Sandbox({ s, act, jump, go }: Ctx) {
  const q = quote(s.cfg, s.id, s.mode, s.point)
  return (
    <section className="lo-card">
      <h2>Isolated restore</h2>
      <p>
        Copy a backup to a private database. Replay archived changes up to the selected second.
        Customers cannot see this copy.
      </p>
      <div className="bk-pair">
        <div>
          <Database />
          <h3>Production</h3>
          {s.closed >= 0 ? 'Restored' : s.contained ? 'Isolated' : 'Exposed'}
        </div>
        <div>
          <Archive />
          <h3>Sandbox · {s.progress}%</h3>
          <progress max="100" value={s.progress} />
        </div>
      </div>
      <Settings s={s} act={act} />
      <p>
        B{29 - s.id} → {clock(s.point)} · {q.size} GB · {q.seconds} s · estimated ₹{num(q.cost)} ·
        spent ₹{num(s.spent)}
      </p>
      <strong className="bad">{q.issue}</strong>
      <div className="lo-row">
        <button onClick={() => act('restore')}>Start restore</button>
        {s.started >= 0 && !s.restored && (
          <button onClick={() => jump(s.finish)}>Advance to completion</button>
        )}
        <button onClick={() => act('abort')}>Discard sandbox</button>
      </div>
      {s.restored && (
        <div className="mig-window">
          <strong className="good">Files restored successfully</strong>
          <p>
            {num(s.evidence.missing)} valid orders missing · {num(s.evidence.corrupt)} damaged
            records
          </p>
          <button onClick={() => go(3)}>Rescue transactions →</button>
        </div>
      )}
    </section>
  )
}
export function Rescue({ s, act, go }: Ctx) {
  return (
    <section className="lo-card">
      <h2>Transaction Rescue Lab</h2>
      <p>
        Rebuild the order ledger from receipts after the last healthy checkpoint. Each replay starts
        with a fresh sandbox copy. Replaying maintenance on a clean copy damages it again.
      </p>
      <div className="mig-window">
        18,420 orders · 16,890 payments · 248 refunds
        <br />
        84 retry events · 12 dependent payments · {s.mode * 3} missing log entries ·{' '}
        {s.mode === 2 ? 2 : 1} destructive jobs
      </div>
      <div className="lo-row">
        {protection.map((x, i) => (
          <button key={x} aria-pressed={s.guards[i]} onClick={() => act('guard', i)}>
            {x}
          </button>
        ))}
      </div>
      <button onClick={() => act('replay')}>Replay selected events</button>
      {s.ran && (
        <div className="mig-window">
          {num(18420 - s.evidence.missing)} orders recovered · {num(s.evidence.duplicates)}{' '}
          duplicates · {s.evidence.orphans} orphan payments · {s.evidence.refunds} missing refunds ·{' '}
          {num(s.evidence.corrupt)} damaged rows
        </div>
      )}
      <p>
        Missing orders can hide behind a successful restore. Check balances before reopening
        checkout.
      </p>
      <button onClick={() => go(4)}>Open Integrity →</button>
    </section>
  )
}
export function Integrity({ s, act }: Ctx) {
  const [q, pick] = useState(0),
    [busy, wait] = useState(false),
    [result, set] = useState<{ key: string; values: number[] } | null>(null),
    [error, say] = useState('')
  const key = JSON.stringify(s.evidence)
  const values = result?.key === key ? result.values : null
  return (
    <section className="lo-card">
      <h2>Integrity · DuckDB-Wasm</h2>
      <p>
        Run eight real SQL checks on disposable tables built from the simulated rescue. Each test
        should return zero. Payments use 50,000 paise and refunds use 10,000 paise.
      </p>
      {methods.map((m, i) => (
        <button className="bk-row" key={m} aria-pressed={q === i} onClick={() => pick(i)}>
          <span>{m}</span>
          <small>{s.restored ? 'Model ' + num(s.errors[i]) : 'Waiting'}</small>
          <strong className={values?.[i] ? 'bad' : 'good'}>
            {values ? 'SQL ' + num(values[i]) : '—'}
          </strong>
        </button>
      ))}
      <pre>{queries[q]}</pre>
      <p>
        Maya ·{' '}
        {
          [
            'Count the orders missing from the receipt list.',
            'Repeated payment IDs can charge twice.',
            'Compare collections minus refunds, in paise.',
            'Each payment needs a parent order.',
            'Check the balance batch for changes.',
            'Count refunds still missing.',
            'Check all three parts of the ledger.',
            'Find receipts absent from the log.',
          ][q]
        }
      </p>
      <div className="lo-row">
        <button
          disabled={busy || !s.restored}
          onClick={async () => {
            wait(true)
            say('')
            try {
              set({ key, values: await audit(s) })
            } catch (e) {
              say(String(e))
            } finally {
              wait(false)
            }
          }}
        >
          {busy ? 'Running…' : 'Run eight SQL checks'}
        </button>
        <button
          disabled={!values || values.some((n, i) => n !== s.errors[i])}
          onClick={() => act('verify')}
        >
          Verify recovery
        </button>
      </div>
      <p role="status">
        {error ||
          (values
            ? values.every((x) => x === 0)
              ? 'SQL · all clear'
              : 'SQL · differences found'
            : 'Restore a sandbox before checking data.')}
      </p>
    </section>
  )
}
export function Rollout({ s, act }: Ctx) {
  return (
    <section className="lo-card">
      <h2>Restore customer service</h2>
      <small>
        Financial target · zero lost payments · {s.verified ? 'Verified' : 'Pending verification'}
      </small>
      <p>
        Internal checks come first. Open reads in stages and release queued writes only after full
        recovery.
      </p>
      {['Internal validation', 'Customer reads', 'Payments', 'Background jobs'].map((x, i) => {
        const n = i === 0 ? Number(s.verified) * 100 : i === 1 ? s.traffic : s.closed >= 0 ? 100 : 0
        return (
          <div key={x}>
            <h3>
              {x} · {n}%
            </h3>
            <progress max="100" value={n} />
          </div>
        )
      })}
      <p>
        {num(s.queue)} queued · {num(s.released)} released · {num(s.rejected)} rejected ·{' '}
        {num(s.evidence.payments)} missing payments
      </p>
      <div className="lo-row">
        <button onClick={() => act('advance')}>Advance traffic</button>
        <button onClick={() => act('abort')}>Stop and discard sandbox</button>
      </div>
    </section>
  )
}
export function Strategy({ s, act }: Ctx) {
  const p = s.plan
  return (
    <section className="lo-card">
      <h2>Backup strategy · Game Day</h2>
      <p>
        The recovery point objective (RPO) limits how much history you can lose. The recovery time
        objective (RTO) sets a deadline to restore service. Test against 30 seconds of history and{' '}
        {s.target} seconds to recover.
      </p>
      <Settings s={s} act={act} all />
      <div className="mig-window">
        ₹{num(p.cost)} / month · {num(p.gb)} GB · estimated exposure {p.rpo} s · restore {p.seconds}{' '}
        s
      </div>
      <div className="lo-row">
        <button onClick={() => act('drill', 10)}>Run all ten</button>
        <button onClick={() => act('year')}>Simulate year</button>
      </div>
      {s.report && (
        <p>
          {s.report.passes} / 40 incidents passed · {num(s.report.downtime)} s downtime · ₹
          {num(s.report.cost)} / year
        </p>
      )}
      {p.tests.map((x, i) => (
        <div key={x.name}>
          <button className="bk-row" onClick={() => act('drill', i)}>
            {x.name}
            {(s.drill === 10 || s.drill === i) && (
              <strong className={x.pass ? 'good' : 'bad'}>
                {x.pass ? 'Pass' : 'Review'} · {x.duration} s
              </strong>
            )}
          </button>
          {(s.drill === 10 || s.drill === i) && !x.pass && (
            <small>{x.lesson} Check disk and deadline too.</small>
          )}
        </div>
      ))}
    </section>
  )
}
