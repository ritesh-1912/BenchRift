import { useState } from 'react'
import { Database, Waypoints, ArrowRight, ArrowLeft } from 'lucide-react'
import { money } from '../finops/cost'
import {
  num,
  settings,
  options,
  strategies,
  faults,
  guards,
  methods,
  cases,
  throughput,
  plan,
  type Run,
  type Op,
} from './model'
import type { simulate } from './engine'
export type Ctx = {
  run: Run
  s: ReturnType<typeof simulate>
  node: number
  select: (n: number) => void
  act: (op: Op, v?: number) => void
  go: (i: number) => void
}
export function Control({ s, run, node, select, act, go }: Ctx) {
  const [view, set] = useState(0),
    [part, pick] = useState(-1)
  const Arrow = s.writer ? ArrowLeft : ArrowRight
  const info = [
    'Original relational database. Keep its old columns and recovery history until the rollback window closes.',
    'Eight destination partitions receive a snapshot plus changes after the snapshot checkpoint.',
    'Change data capture (CDC) reads the writer’s log and applies committed operations to the follower.',
    'The router separates read traffic from the sole write authority. Shadow responses are never returned to customers.',
  ]
  const peak = Math.max(...s.history, 1)
  return (
    <section className="lo-card mig-control">
      <div className="lo-row lo-top">
        <h2>Migration Mission Control</h2>
        <small className="lo-tag">NEXA　/　680 GB</small>
      </div>
      <div className="lo-row">
        {['Topology', 'Data flow', 'Partitions', 'Traffic', 'History'].map((x, i) => (
          <button key={x} aria-pressed={view === i} onClick={() => set(i)}>
            {x}
          </button>
        ))}
      </div>
      {view === 0 && (
        <div className="mig-map">
          <small>15,000 reads/s　·　{num(s.writes)} writes/s</small>
          <button className="mig-router" onClick={() => select(3)}>
            <Waypoints />
            Traffic router
          </button>
          <div className="mig-pipes">
            <span>{100 - s.traffic}% reads</span>
            <span>{s.traffic}% reads</span>
          </div>
          <div className={'mig-pair ' + (s.writer ? 'reverse' : '')}>
            {[0, 1].map((i) => (
              <button
                key={i}
                onClick={() => select(i)}
                className={'mig-db ' + (i ? 'dest' : '') + (s.writer === !!i ? ' primary' : '')}
              >
                <Database />
                <strong>{i ? 'Destination' : 'Source'}</strong>
                <small>nexa-prod-v{i + 1}</small>
                <b>{num(55000000 - (i ? s.missing : 0))}</b>
                <small>snapshot rows</small>
                <em>{s.writer === !!i ? (s.fenced >= 0 ? 'Fenced' : '● Writer') : 'Follower'}</em>
              </button>
            ))}
            <button className="mig-stream" onClick={() => select(2)}>
              <Arrow />
              {s.writer ? 'Reverse' : 'Forward'} CDC
            </button>
          </div>
        </div>
      )}
      {view === 1 && (
        <>
          <h3>{s.writer ? 'Destination → Source' : 'Source → Destination'}</h3>
          <div className="mig-grid">
            {['Log position', 'Applied position', 'Durable checkpoint'].map((x, i) => (
              <div key={x} className="mig-window">
                <small>{x}</small>
                <h3>{num([s.position, s.applied, s.checkpoint][i])}</h3>
              </div>
            ))}
          </div>
          <p>
            Snapshot and change positions are independent. {num(s.missing)} rows still need copying.{' '}
            {num(s.gap)} acknowledged operations await replication.
          </p>
          <button onClick={() => go(1)}>Manage pipeline</button>
        </>
      )}
      {view === 3 && (
        <>
          <h3>{s.traffic}% of reads on destination</h3>
          <progress max="100" value={s.traffic} />
          <p>
            {150 * s.traffic} destination reads/s · {150 * s.shadow} shadow reads/s · {s.samples}{' '}
            validated comparisons · {s.latency} ms P95
          </p>
          <button onClick={() => go(4)}>Open Cutover</button>
        </>
      )}
      {view === 4 && (
        <>
          <p>Pending changes · peak {num(peak)} · sampled every 5 seconds</p>
          <svg
            role="img"
            aria-label="Replication backlog"
            viewBox="0 0 500 122"
            className="mig-plot"
          >
            <path d="M0 10H500M0 60H500M0 110H500" stroke="var(--edge)" />
            <polyline
              stroke="var(--purple)"
              strokeWidth="3"
              fill="none"
              points={s.history
                .map(
                  (n, i) =>
                    (i * 500) / Math.max(1, s.history.length - 1) + ',' + (110 - (n * 100) / peak),
                )
                .join(' ')}
            />
          </svg>
          <pre>
            {run.actions
              .filter((x) => x.t <= run.t)
              .slice(-8)
              .map((x) => 'T+' + x.t + ' · ' + x.op + ' ' + x.v)
              .join('\n') || 'Snapshot opened at T+0'}
          </pre>
        </>
      )}
      <div className="lo-row lo-top">
        <h3>Destination partitions</h3>
        <small>{8 - s.failed.size}/8 workers online</small>
      </div>
      <div className="mig-parts">
        {Array.from({ length: 8 }, (_, i) => (
          <button
            key={i}
            className={s.failed.has(i) ? 'bad' : 'good'}
            onClick={() => {
              pick(i)
              act('inspect', i)
            }}
            aria-pressed={part === i}
          >
            0{i + 1}
            <br />
            <small>
              {s.failed.has(i) ? 'Stopped' : i === 3 && s.missing ? 'Copying' : 'Online'}
            </small>
          </button>
        ))}
      </div>
      {part >= 0 ? (
        <p>
          Partition 0{part + 1} ·{' '}
          {s.failed.has(part) ? 'Worker stopped. Open Data Movement.' : 'Worker online.'}{' '}
          {part === 3 ? num(Math.min(s.missing, 6875000)) + ' snapshot rows pending.' : ''}
        </p>
      ) : (
        <p>{info[node]}</p>
      )}
      <div className="lo-row">
        <button onClick={() => go(1)}>Data Movement →</button>
        <button onClick={() => go(2)}>Validate records</button>
      </div>
    </section>
  )
}
export function Movement({ s, act }: Ctx) {
  const [strategy, pick] = useState(2)
  const model = plan(s.cfg, strategy, s.shadow),
    net = throughput(s.cfg) - s.writes
  return (
    <section className="lo-card">
      <h2>Data Movement Laboratory</h2>
      <p>
        Repair the live CDC pipeline. Worker capacity must exceed incoming writes to drain existing
        work.
      </p>
      <div className="lo-row">
        {[...s.failed].map((i) => (
          <button key={i} className="lo-primary" onClick={() => act('restart', i)}>
            Restart 0{i + 1}
          </button>
        ))}
        {!s.failed.size && <b className="good">All workers online</b>}
        <select
          aria-label="Pipeline fault"
          value={s.fault}
          onChange={(e) => act('fault', +e.target.value)}
        >
          {faults.map((x, i) => (
            <option key={x} value={i}>
              {x}
            </option>
          ))}
        </select>
      </div>
      <div className="mig-grid">
        {settings.map((x, i) => (
          <label key={x}>
            {x}
            <select
              aria-label={x}
              value={s.cfg[i]}
              onChange={(e) => act('setting', i * 10 + e.target.selectedIndex)}
            >
              {options[i].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div className="lo-row">
        {guards.map((x, i) => (
          <label key={x}>
            <input type="checkbox" checked={s.safety[i]} onChange={() => act('guard', i)} /> {x}
          </label>
        ))}
      </div>
      <div className="mig-window">
        <b>
          {num(throughput(s.cfg))}/s capacity　·　{num(s.writes)}/s incoming
        </b>
        <p>
          {s.failed.size || s.fault
            ? 'Repair the worker or clear the fault for an estimate.'
            : net > 0
              ? 'Approximate catch-up at current load · ' + Math.ceil(s.gap / net) + ' seconds'
              : 'No spare throughput. Increase workers or batch size.'}
        </p>
        <small>
          Log {num(s.position)} · Follower {num(s.applied)} · Checkpoint {num(s.checkpoint)}
        </small>
      </div>
      <h3>Full 680 GB migration planner</h3>
      <p>Try an alternative from the beginning. The live incident stays on CDC.</p>
      <div className="lo-row">
        {strategies.map((x, i) => (
          <button key={x} aria-pressed={strategy === i} onClick={() => pick(i)}>
            {x}
          </button>
        ))}
      </div>
      <p>
        {
          [
            'Stop writes for the entire copy. Customers cannot check out.',
            'Every write goes to both databases. A partial commit needs reconciliation. A transactional outbox can record the change with the original write.',
            'Start a consistent snapshot and preserve every subsequent change in the log.',
          ][strategy]
        }
      </p>
      <pre>
        Full copy {model.seconds}s · Downtime {model.downtime}s{'\n'}Partial writes{' '}
        {num(model.partial)} · P95 {model.latency} ms{'\n'}CPU {model.cpu.toFixed(1)}% · Estimated
        cost {money(model.cost)}
      </pre>
      <small>
        FinOps estimate includes worker time, transfer capacity and retained standby hours. These
        are simulated costs.
      </small>
    </section>
  )
}
export function Integrity({ s, act, go }: Ctx) {
  const [id, pick] = useState(0)
  const [name, key, source, target, repair, method] = cases[id]
  return (
    <section className="lo-card">
      <h2>Data Integrity Detective</h2>
      <p>
        A missing order and a forgotten deletion can cancel each other in a row count. Compare the
        keys and fields at the same change position.
      </p>
      <div className="lo-row">
        {cases.map(([x], i) => (
          <button key={i} aria-pressed={i === id} onClick={() => pick(i)}>
            {x}
            {s.fixed[i] ? ' ✓' : ''}
          </button>
        ))}
      </div>
      <div className="mig-window">
        <small>
          {key}　/　{methods[method]}
        </small>
        <h3>{name}</h3>
        <div className="mig-grid">
          <div>
            <small>Source</small>
            <p>{source}</p>
          </div>
          <div>
            <small>Destination</small>
            <p className={s.fixed[id] ? 'good' : 'bad'}>{s.fixed[id] ? source : target}</p>
          </div>
        </div>
        <button disabled={s.fixed[id]} onClick={() => act('repair', id)}>
          {repair}
        </button>
      </div>
      <h3>Verify the shared checkpoint</h3>
      <div className="lo-row">
        {methods.map((x, i) => (
          <button key={x} onClick={() => act('validate', i)}>
            {x}
            {s.checks.has(i) ? ' ✓' : ''}
          </button>
        ))}
      </div>
      <div className="lo-row">
        <button className="lo-primary" onClick={() => act('audit')}>
          Run six checks
        </button>
        <button onClick={() => go(8)}>Inspect with SQL</button>
      </div>
      <p>
        {s.fixed.filter(Boolean).length}/8 repaired · {s.checks.size}/6 checks passed. Each repair
        resets validation.
      </p>
    </section>
  )
}
