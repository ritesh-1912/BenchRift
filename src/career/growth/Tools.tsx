import { useEffect, useState } from 'react'
import { screen } from '../../screen'
import {
  count,
  graph,
  impact,
  modules,
  split,
  stores,
  strategies,
  rollout,
  steps,
  tasks,
  staff,
  specialties,
  schedule,
  risks,
  style,
  simulate,
  names,
  scenarios,
  limits,
  type HQ,
  type Plan,
  type Design,
} from './model'
const Lab = screen(() => import('./Lab'))
export const n = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 2 })
export type Props = {
  h: HQ
  change: (p: Partial<Plan>) => void
  edit: (x: Partial<Design>) => void
  go: (i: number) => void
}
export function Diagram({ d, move }: { d: Design; move?: (i: number, out: boolean) => void }) {
  return (
    <div className="hq-map">
      <div className="hq-gateway">API gateway</div>
      <div className="hq-zones">
        {[false, true].map((out) => (
          <div
            className="hq-zone"
            key={String(out)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              const id = modules.indexOf(e.dataTransfer.getData('text/plain'))
              if (id >= 0) move?.(id, out)
            }}
          >
            <b>{out ? 'Independent services' : 'Nexa core'}</b>
            {modules.map(
              (m, i) =>
                split(d, i) === out && (
                  <button
                    key={m}
                    disabled={!move}
                    draggable={!!move}
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', m)}
                    aria-label={(out ? 'Return ' : 'Extract ') + m}
                    onClick={() => move?.(i, !out)}
                  >
                    {m} {out ? '←' : '→'}
                  </button>
                ),
            )}
            {out && !d.extract && <small>Drop a module here or keep one deployable app.</small>}
          </div>
        ))}
      </div>
      <div className="hq-base">
        {stores[d.storage]} · {d.shards} {d.shards === 1 ? 'partition' : 'partitions'} ·{' '}
        {d.replica ? 'Replica' : 'Primary only'}
      </div>
    </div>
  )
}
export function Tools({ h, edit, change, go }: Props) {
  const p = h.work,
    d = p.d,
    r = simulate(p, h.source),
    [file, pick] = useState(2),
    [at, seek] = useState(0),
    [play, run] = useState(false)
  const tab = h.tab
  useEffect(() => {
    if (!play) return
    const t = setInterval(() => seek((x) => Math.min(12, x + 1)), 900)
    return () => clearInterval(t)
  }, [play])
  useEffect(() => {
    if (at === 12) run(false)
  }, [at])
  const toggle = (key: keyof Design, label: string) => (
    <button aria-pressed={!!d[key]} onClick={() => edit({ [key]: !d[key] })}>
      {label}
    </button>
  )
  const range = (key: 'workers' | 'capacity' | 'shards', label: string, max = 16) => (
    <label>
      {label} · {d[key]}
      <input
        type="range"
        aria-label={label}
        min={1}
        max={max}
        value={d[key]}
        onChange={(e) => edit({ [key]: +e.target.value })}
      />
    </label>
  )
  const list = (label: string, values: string[], v: number, set: (x: number) => void) => (
    <label>
      {label}
      <select aria-label={label} value={v} onChange={(e) => set(+e.target.value)}>
        {values.map((x, i) => (
          <option key={x} value={i}>
            {x}
          </option>
        ))}
      </select>
    </label>
  )
  const links = graph(d)
  const move = (i: number, out: boolean) =>
    edit({ extract: out ? d.extract | (1 << i) : d.extract & ~(1 << i) })
  if (tab === 0)
    return (
      <>
        <Diagram d={d} move={move} />
        <h3>Engineering inbox</h3>
        <button onClick={() => go(1)}>
          Kabir ·{' '}
          {d.boundary
            ? 'Pricing is isolated.'
            : 'A festival discount broke refunds. Trace Offers → Payments.'}
        </button>
        <button onClick={() => go(3)}>
          Isha ·{' '}
          {p.sql ? 'Payment repair verified.' : 'Customers paid but cannot find their bookings.'}
        </button>
        <button onClick={() => go(4)}>
          Meera ·{' '}
          {d.incident
            ? 'Pause the rollout. Incorrect fees detected.'
            : 'Check the price migration before sending traffic.'}
        </button>
      </>
    )
  if (tab === 1)
    return (
      <>
        <div className="hq-columns">
          <div>
            {modules.map((m, i) => (
              <button className="hq-file" key={m} aria-pressed={file === i} onClick={() => pick(i)}>
                src/{m.toLowerCase()}.ts
              </button>
            ))}
          </div>
          <div className="hq-note">
            <b>{modules[file]} · dependency map</b>
            <pre>
              {links
                .filter((x) => x[0] === file)
                .map(
                  (x) =>
                    'import ' + modules[x[1]] + ' from "./' + modules[x[1]].toLowerCase() + '"',
                )
                .join('\n') || '// No module imports'}
            </pre>
            <p>
              Change impact ·{' '}
              {impact(d, file)
                .map((i) => modules[i])
                .join(' · ')}
            </p>
            <small>Direct imports and indirect callers determine the affected modules.</small>
          </div>
        </div>
        <div className="hq-heat">
          {modules.map((m, i) => {
            const affected = impact(d, i)
            return (
              <button key={m} aria-pressed={file === i} onClick={() => pick(i)}>
                {m}
                <strong>{affected.length}</strong>
                <i
                  style={{
                    width: (100 * affected.length) / modules.length + '%',
                    background: affected.length > 4 ? 'var(--scan)' : 'var(--cache)',
                  }}
                />
              </button>
            )
          })}
        </div>
        <small>
          Change impact · the count includes the edited module and all direct and indirect callers.
        </small>
        <div className="hq-note">
          {d.boundary
            ? 'No cycle · pricing flows into a booking once.'
            : 'Cycle · Bookings → Offers → Payments → Bookings. A discount change can break refunds.'}
        </div>
        {toggle('boundary', 'Isolate pricing')}
        {d.formula && <b>✓ Discount verified</b>}
        <Lab id={0} pass={() => edit({ formula: true })} />
      </>
    )
  if (tab === 2)
    return (
      <>
        <p>
          Drag or click to extract a module. Keeping the modules together is a valid choice. Each
          service adds 1,420 credits and three contract days.
        </p>
        <Diagram d={d} move={move} />
        <div className="ga-line">
          {style(d)}
          <b>{links.filter(([a, b]) => split(d, a) || split(d, b)).length} remote dependencies</b>
        </div>
        {toggle('compatible', 'Support both API versions')}
        {toggle('breaker', 'Payment circuit breaker')}
        {toggle('async', 'Queue side effects')}
        <small>
          A breaker limits time spent on a slow payment provider. Queueing moves emails and
          analytics out of checkout.
        </small>
        {d.contract && <b>✓ Retry contract verified</b>}
        <Lab id={1} pass={() => edit({ contract: true })} />
      </>
    )
  if (tab === 3)
    return (
      <>
        {list('Data boundary', stores, d.storage, (storage) => edit({ storage }))}
        <p>
          Each table needs one writer. Match the four tables to their owning modules. Separate
          schemas can share the same database.
        </p>
        <div className="hq-columns">
          {modules.slice(0, 4).map((m, i) => (
            <div
              key={m}
              className="hq-note"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                const j = modules.indexOf(e.dataTransfer.getData('text/plain'))
                if (j >= 0 && j < 4) edit({ owners: d.owners.map((v, k) => (k === j ? i : v)) })
              }}
            >
              <b>{m} boundary</b>
              {d.owners.map(
                (v, k) =>
                  v === i && (
                    <div
                      key={k}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData('text/plain', modules[k])}
                    >
                      {list(modules[k] + ' writer', modules.slice(0, 4), v, (j) =>
                        edit({ owners: d.owners.map((x, l) => (l === k ? j : x)) }),
                      )}
                    </div>
                  ),
              )}
            </div>
          ))}
        </div>
        {range('shards', 'Partitions', 6)}
        {toggle('replica', 'Analytics read replica')}
        <Lab id={2} proof={p.sql} pass={(sql) => change({ sql })} />
      </>
    )
  if (tab === 4)
    return (
      <>
        {list('Release strategy', strategies, d.deploy, (deploy) =>
          edit({ deploy, percent: 0, phase: 0, paused: false, incident: false }),
        )}
        <small>
          Rolling changes traffic in quarters. Canary starts at 5%. Shadow samples copied requests.
          Blue-green stages a full switch. Direct deployment switches everyone at once.
        </small>
        {toggle('tests', 'Integration test suite')}
        <div className="hq-note">
          <b>Expand and contract · ₹1,500</b>
          <p>
            Keep price until base ₹1,200 + tax ₹216 + fee ₹84 are verified and all traffic has
            switched.
          </p>
          {steps.map((x, i) => (
            <div className="ga-line" key={x}>
              {x}
              <b>{i < d.phase ? 'Passed' : i === d.phase ? 'Current' : 'Waiting'}</b>
            </div>
          ))}
        </div>
        <progress max={100} value={d.percent} />
        <b>
          {d.deploy === 4 && d.phase === 3 ? 'Shadow sample' : 'New version'} · {d.percent}% ·{' '}
          {d.rollback} rollbacks
        </b>
        {d.incident && (
          <div role="alert" className="hq-note">
            Release halted · fee ₹94 instead of ₹84. Roll back, repair the mapping and retry. No
            real payments are made.
          </div>
        )}
        <div className="ga-row">
          <button
            className="ga-primary"
            disabled={
              d.paused ||
              d.phase === 5 ||
              (d.phase >= 2 && !p.sql) ||
              (d.phase >= 3 && (!d.tests || !d.compatible))
            }
            onClick={() => edit(rollout(d))}
          >
            {steps[d.phase] ?? 'Migration complete'}
          </button>
          <button
            disabled={d.phase !== 3 || d.incident}
            onClick={() => edit({ paused: !d.paused })}
          >
            {d.paused ? 'Resume' : 'Pause'}
          </button>
          <button
            disabled={!d.percent}
            onClick={() =>
              edit({
                phase: 3,
                percent: 0,
                incident: false,
                paused: false,
                rollback: d.rollback + 1,
              })
            }
          >
            Roll back
          </button>
        </div>
        <button disabled={d.percent > 0} aria-pressed={d.fee} onClick={() => edit({ fee: !d.fee })}>
          Fix fee mapping
        </button>
        <small>
          Verification requires Database evidence. Traffic requires integration tests and compatible
          API versions.
        </small>
      </>
    )
  if (tab === 5) {
    const jobs = schedule(p, h.source)
    const assign = (i: number, j: number) =>
      change({ team: p.team.map((x, k) => (i === k ? j : x)) })
    return (
      <>
        <p>
          Drag a task to a specialist or use the selectors. One engineer handles one task at a time.
          Testing and backfill can overlap after contracts.
        </p>
        <div className="hq-lanes">
          {staff.map((x, i) => (
            <div
              key={x}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                const k = tasks.indexOf(e.dataTransfer.getData('text/plain'))
                if (k >= 0) assign(k, i)
              }}
            >
              <b>{x}</b>
              <small>{specialties[i]}</small>
              {jobs
                .filter((j) => j.person === i)
                .map((j) => (
                  <small key={j.name}>{j.name}</small>
                ))}
            </div>
          ))}
        </div>
        {jobs.map((j, i) => (
          <div
            key={j.name}
            className="ga-line"
            draggable
            onDragStart={(e) => e.dataTransfer.setData('text/plain', j.name)}
          >
            {list(j.name, ['Unassigned', ...staff], j.person + 1, (x) => assign(i, x - 1))}
            <small>
              {j.done
                ? '✓ Done'
                : !isFinite(j.end)
                  ? 'Waiting'
                  : j.begin <= p.day
                    ? 'In progress'
                    : 'Planned'}{' '}
              · {j.days} days {isFinite(j.end) ? '· ends day ' + j.end : ''}
            </small>
          </div>
        ))}
        <div className="ga-row">
          <button onClick={() => change({ team: [0, 1, 2, 3, 4] })}>Assign specialists</button>
          <button disabled={p.day === 90} onClick={() => change({ day: p.day + 1 })}>
            Advance one day
          </button>
          <button
            disabled={!jobs.some((j) => Number.isFinite(j.end) && !j.done)}
            onClick={() =>
              change({ day: Math.min(90, ...jobs.filter((j) => !j.done).map((j) => j.end)) })
            }
          >
            Next completion
          </button>
        </div>
        <small>
          Planning model · changing assignments recomputes the schedule from day zero. Elapsed days
          stay spent.
        </small>
      </>
    )
  }
  if (tab === 6)
    return (
      <>
        {list('Business scenario', scenarios, p.scenario, (scenario) => change({ scenario }))}
        <b>
          {n(r.cost)} of {n(limits[p.scenario])} credits
        </b>
        <progress max={limits[p.scenario]} value={r.cost} />
        <p>
          {
            [
              'Balance speed and reliability.',
              'Minimize recurring costs.',
              'Keep payments independently deployable.',
            ][p.scenario]
          }
        </p>
        {Object.entries({
          'Inherited release': h.source.base,
          'Core operations': 3250,
          'Fleet expansion':
            Math.max(0, d.capacity - h.source.fleet) * 740 +
            Math.max(0, d.workers - h.source.workers) * 190,
          'Extracted services': count(d) * 1420,
          Storage: d.storage * 720 + (d.shards - 1) * 660 + Number(d.replica) * 1150,
          'Safety and delivery':
            Number(d.tests) * 380 +
            Number(d.breaker) * 420 +
            Number(d.async) * 290 +
            [0, 150, 1900, 350, 950][d.deploy],
        }).map(([k, v]) => (
          <div className="ga-line" key={k}>
            {k}
            <b>{n(v)}</b>
          </div>
        ))}
        <h3>Debt · {r.debt} / 100</h3>
        {risks(p, h.source).map(([key, value], i) => (
          <button key={key} onClick={() => go([1, 3, 4, 2, 2][i])}>
            {key} · {value} points →
          </button>
        ))}
        <small>Inherited risks · {h.source.risks.join(', ') || 'None'}</small>
      </>
    )
  const f = r.frames[at]
  return (
    <>
      <div className="ga-row">
        <h3>
          {Math.floor(at / 2)}:{at % 2 ? '30' : '00'} · {names[at]}
        </h3>
        <button
          onClick={() => {
            if (at === 12) seek(0)
            run(!play)
          }}
        >
          {play ? 'Pause replay' : 'Play replay'}
        </button>
        <button
          onClick={() => {
            seek(0)
            run(false)
          }}
        >
          Rewind
        </button>
      </div>
      <div className="hq-chart">
        {r.frames.map((x) => (
          <button
            aria-label={names[x.i]}
            key={x.i}
            aria-pressed={x.i === at}
            onClick={() => {
              seek(x.i)
              run(false)
            }}
            style={{
              height: 12 + (x.load / 50000) * 85 + '%',
              background: x.errors || x.ms >= 300 ? 'var(--scan)' : 'var(--cache)',
            }}
          />
        ))}
      </div>
      <input
        aria-label="Launch time"
        type="range"
        min={0}
        max={12}
        value={at}
        onChange={(e) => {
          run(false)
          seek(+e.target.value)
        }}
      />
      <b>
        {n(f.load)} req/s · {n(f.ms)} ms P95 · {n(f.errors)} rejected/s · {n(f.backlog)} waiting
      </b>
      <small>
        Height shows traffic. Warm bars flag failures or slow responses. Each interval lasts 30
        simulated seconds.
      </small>
      {range('capacity', 'App instances')}
      {range('workers', 'Background workers')}
      {range('shards', 'Partitions', 6)}
      {toggle('replica', 'Analytics read replica')}
      {toggle('breaker', 'Payment circuit breaker')}
      {toggle('async', 'Queue side effects')}
      <div className="hq-note">
        Full run · {n(r.requests)} requests · {n(r.failed)} failures · {n(r.p95)} ms peak P95 ·{' '}
        {n(r.error)}% errors · {r.score}% satisfaction
      </div>
    </>
  )
}
