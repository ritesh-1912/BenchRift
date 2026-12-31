import { useState } from 'react'
import { Globe2, Server, ShieldCheck, Ticket, Database, Radio, Users, Network } from 'lucide-react'
import { regions } from '../atlas/state'
import { crews, events, journey, last, type Design, type Forecast } from './state'
import { change, bill, forecast, n, people, records, stamp, tables, trace } from './engine'
import type { Tools } from './Command'
import { Benchmark } from './Benchmark'
import { Battle, History, Infinite } from './Compare'
const levels = ['Company', 'Global', 'Region', 'Service', 'Request']
const services = ['Search', 'Booking', 'Payments', 'Inventory', 'Receipts', 'Partners']
const icons = [Globe2, Server, Database, ShieldCheck, Radio, Network]
function Zoom({ d, r, t, s, a, go }: Tools) {
  const [level, depth] = useState(0),
    [site, place] = useState(0),
    [service, choose] = useState(1)
  const f = r.frames[t]
  const nodes = [
    ['Fans', 'Partners', 'Engineering'],
    regions.slice(0, s.regions),
    services,
    ['API gateway', 'Service pool', 'Database', 'Event queue'],
    ['Identity', 'Search', 'H12', 'Payment', 'Commit', 'Delivery'],
  ][level]
  const details = [
    [n(s.customers * 1e6), s.partners + ' apps', people(d) + ' people'],
    nodes.map(
      (_, j) =>
        Math.floor(f.servers / s.regions) + (j < f.servers % s.regions ? 1 : 0) + ' servers',
    ),
    [
      d.cache + '% hits',
      n(f.input * 1000) + '/s',
      f.pay ? 'Slow' : d.keys ? 'Keyed' : 'Exposed',
      d.shards + ' shards',
      n(f.queued) + ' queued',
      d.quota ? 'Limited' : 'Shared',
    ],
    [
      n(f.capacity * 1000) + '/s',
      f.servers + ' servers',
      d.replicas + ' copies',
      d.workers + ' workers',
    ],
    [0.06, 0.12, 0.18, 0.41, 0.14, 0.09].map((x) => Math.round(x * f.latency) + ' ms'),
  ][level]
  const title = [
    'NEXA',
    'Global router',
    regions[site] ?? regions[0],
    services[service],
    'NX-100000000',
  ][level]
  return (
    <>
      <div className="ga-row">
        {levels.map((x, j) => (
          <button key={x} aria-pressed={level === j} onClick={() => depth(j)}>
            {x}
          </button>
        ))}
      </div>
      <div className="nc-graph">
        <small>
          0{level + 1} / 05 · {stamp(t)}
        </small>
        <div className="nc-hub">
          <Globe2 />
          <strong>{title}</strong>
          <small>
            {n(f.demand * 1000)} req/s · {f.latency} ms
          </small>
        </div>
        <svg viewBox="0 0 600 55" preserveAspectRatio="none" aria-hidden="true">
          {[100, 300, 500].map((x) => (
            <path
              key={x}
              d={
                'M300 0 V12 Q300 26 ' +
                (x === 300 ? 300 : 300 + (x < 300 ? -18 : 18)) +
                ' 26 H' +
                x +
                ' V55'
              }
            />
          ))}
        </svg>
        <div className="nc-nodes">
          {nodes.map((x, j) => {
            const Icon = icons[j]
            return (
              <button
                key={x}
                onClick={() => {
                  if (level === 0 && j === 2) return go(4)
                  if (level === 0 && j === 1) return go(5)
                  if (level === 1) place(j)
                  if (level === 2) choose(j)
                  if (level === 4) return go([5, 3, 2, 5, 2, 5][j])
                  depth(level + 1)
                }}
              >
                <Icon />
                {x}
                <small>{details[j]}</small>
              </button>
            )
          })}
        </div>
      </div>
      <div className="nc-box">
        <b>{level === 4 ? 'Representative request · modeled time split' : 'Live capacity'}</b>
        <progress max={100} value={Math.min(100, f.utilization * 100)} />
        <small>
          {n(f.utilization * 100)}% load · {n(f.waiting)} waiting · {n(f.queued)} receipts pending
        </small>
      </div>
      <div className="ga-row">
        <button onClick={() => go(1)}>Plan capacity</button>
        <button onClick={() => go(5)}>Inspect traffic</button>
        <button onClick={() => go(6)}>Follow Anaya</button>
      </div>
    </>
  )
}
function line(label: string, value: string | number) {
  return (
    <div key={label} className="ga-line">
      {label}
      <b>{value}</b>
    </div>
  )
}
function slider(
  name: string,
  x: number,
  min: number,
  max: number,
  step: number,
  set: (v: number) => void,
) {
  return (
    <label key={name}>
      {name} · {n(x)}
      <input
        type="range"
        aria-label={name}
        min={min}
        max={max}
        step={step}
        value={x}
        onChange={(e) => set(+e.target.value)}
      />
    </label>
  )
}
function Anaya({ a, r, stage, patch, go, jump }: Tools) {
  const outcomes = trace(r),
    step = a.step
  if (stage !== 4 || a.mode)
    return (
      <p>
        Anaya arrives at 19:00 in the final career release. Complete the first four missions to open
        her booking.
      </p>
    )
  return (
    <>
      <div className="nc-ticket">
        <div className="ga-row">
          <Ticket />
          <small>CENTURION / 2027</small>
        </div>
        <strong>Anaya Mehta</strong>
        <small>Mumbai · Android · 4G</small>
        <div className="ga-line">
          H12 · ₹2,499<b>NX-100000000</b>
        </div>
        <div className="nc-barcode" />
      </div>
      <button onClick={() => jump(228)}>Inspect 19:00</button>
      {journey.map((x, j) =>
        line(
          String(j + 1).padStart(2, '0') + ' · ' + x,
          j < step ? '✓ Complete' : j === step ? (outcomes[j] ? 'Ready' : 'Blocked') : 'Waiting',
        ),
      )}
      {step === 10 ? (
        <b>Ticket delivered · ready for registration milestone</b>
      ) : outcomes[step] ? (
        <button
          className="ga-primary"
          onClick={() => {
            jump(228)
            patch({ step: step + 1 })
          }}
        >
          Continue booking
        </button>
      ) : (
        <div className="nc-box">
          <p>
            {
              [
                'Add capacity',
                'Restore monitoring',
                'Improve cache hits',
                'Clear the waiting room',
                'Protect H12',
                'Protect payment retries',
                'Fence old writers',
                'Drain the durable queue',
                'Reconcile partners and contracts',
                'Eliminate earlier failures',
              ][step]
            }
            . Changing the design restarts this trace.
          </p>
          <button
            onClick={() => {
              jump(0)
              go([1, 5, 3, 5, 5, 5, 5, 2, 5, 5][step])
            }}
          >
            Investigate from start
          </button>
        </div>
      )}
    </>
  )
}
export function Panels(tools: Tools) {
  const { tab, a, r, d, edit, patch, go, jump, t, s, stage } = tools
  const [table, inspect] = useState(1),
    [from, give] = useState(0),
    [to, take] = useState(5),
    [incident, alarm] = useState(false)
  const frozen = !a.mode && a.history.length === 5
  const f = r.frames[t],
    model = forecast(a.forecast),
    cost = bill(a.origin, d, s)
  const toggle = (key: keyof Design, label: string) => (
    <button
      key={key}
      aria-pressed={!!d[key]}
      aria-label={label}
      onClick={() => edit({ [key]: !d[key] })}
    >
      {d[key] ? '✓' : '○'} {label}
    </button>
  )
  const range = (k: keyof Design, x: string, min: number, max: number, step = 1) =>
    slider(x, Number(d[k]), min, max, step, (v) => edit({ [k]: v }))
  const input = (k: keyof Forecast, x: string, min: number, max: number) =>
    slider(x, a.forecast[k], min, max, 1, (v) =>
      patch({ forecast: { ...a.forecast, [k]: v }, estimate: '' }),
    )
  function team(name: string, index: number, set: (i: number) => void) {
    return (
      <label>
        {name}
        <select aria-label={name} value={index} onChange={(e) => set(+e.target.value)}>
          {crews.map((x, i) => (
            <option value={i} key={x}>
              {x}
            </option>
          ))}
        </select>
      </label>
    )
  }
  const danger = r.frames.find(
    (x) => x.dropped || x.queued || x.waiting || x.duplicates || x.charges || x.lost,
  )
  if (tab === 0) return <Zoom {...tools} />
  if (tab === 6) return <Anaya {...tools} />
  if (tab === 7) return <History {...tools} />
  if (tab === 8) return <Battle {...tools} />
  if (tab === 10) return <Infinite {...tools} />
  return (
    <fieldset className="nc-stack" disabled={frozen}>
      {tab === 1 && (
        <>
          <h3>Plan for 100 million registrations</h3>
          <p>
            Separate everyday demand from the festival. A server handles 5,000 requests per second
            at full utilization. Leave headroom for spikes.
          </p>
          <div className="nc-pair">
            {input('active', 'Daily active (%)', 1, 100)}
            {input('sessions', 'Sessions per fan', 1, 10)}
            {input('calls', 'Requests per session', 1, 100)}
            {input('multiplier', 'Peak multiplier', 1, 50)}
            {input('target', 'Target use (%)', 30, 95)}
          </div>
          <div className="nc-box">
            {line('Daily requests', n(model.daily))}
            {line('Average / second', n(model.avg))}
            {line('Normal peak / second', n(model.peak))}
            {line('Daily transfer at 12 KB', n(model.gb) + ' GB')}
            {line('Annual storage at 2 KB/session', n(model.storage) + ' GB')}
            {line('Connections · 20% reads at 20 ms', n(model.connections))}
            {line('Cache · 2 KB per daily fan', n(model.memory) + ' GB')}
            <label>
              Server estimate
              <input
                type="number"
                min={1}
                value={a.estimate}
                onChange={(e) => patch({ estimate: e.target.value })}
              />
            </label>
            <small>
              {+a.estimate === model.servers
                ? 'Forecast verified'
                : 'Divide peak requests by ' + n(50 * a.forecast.target) + ' and round up.'}
            </small>
          </div>
          {range('servers', 'Base servers', 1, 2000)}
          {range('burst', 'Extra burst servers', 0, 5000, 50)}
          {toggle('elastic', 'Elastic scaling')}
          <button
            onClick={() =>
              edit({
                servers: Math.min(2000, Math.max(300, model.servers)),
                burst: 1400,
                elastic: true,
              })
            }
          >
            Apply festival capacity
          </button>
          <small>
            Burst servers need a minute to warm up. The waiting room prewarms them. Counting more
            than 2,000 base servers? Revise the assumptions.
          </small>
        </>
      )}
      {tab === 2 && (
        <>
          <div className="ga-row">
            {tables.map((x, j) => (
              <button key={x} aria-pressed={table === j} onClick={() => inspect(j)}>
                {x}
              </button>
            ))}
          </div>
          <div className="nc-box">
            <b>{tables[table]} · modeled scale</b>
            {line('Records', n(records[table] * s.customers * 10000))}
            {line('Hot and warm', n(records[table] * s.customers * 100 * (100 - d.archive)))}
            {line('Cold archive', n(records[table] * s.customers * 100 * d.archive))}
            <p>
              Hot data stays close to customers. Cold records cost less and take longer to retrieve.
            </p>
          </div>
          <Benchmark {...tools} />
          {range('shards', 'Database shards', 1, 64)}
          {range('workers', 'Receipt workers', 1, 100)}
          <div className="ga-row">
            {toggle('salt', 'Spread hot writes')}
            {toggle('queue', 'Durable queue')}
          </div>
          <button onClick={() => edit({ shards: 24, workers: 40, salt: true, queue: true })}>
            Distribute festival writes
          </button>
          <small>
            One hot shard limits effective write capacity to 18%. Spreading event keys restores
            parallelism. Each worker drains 7,500 receipts/s.
          </small>
          {line('Peak receipt backlog', n(r.maxQueue))}
          {line('Lost work', n(r.lost))}
        </>
      )}
      {tab === 3 && (
        <>
          <p>
            Monthly credits include the regional foundation carried from Atlas. Divide cost by
            registered customers to compare releases fairly.
          </p>
          {range('archive', 'Archive (%)', 0, 90, 5)}
          {range('replicas', 'Copies per shard', 1, 6)}
          {range('cache', 'Cache hits (%)', 0, 98)}
          {range('logs', 'Log retention (days)', 1, 180)}
          <div className="ga-row">
            {toggle('reserved', 'Reserve baseline')}
            {toggle('backup', 'Disaster backups')}
          </div>
          <button
            onClick={() =>
              edit({ archive: 70, replicas: 2, cache: 94, logs: 30, reserved: true, backup: true })
            }
          >
            Apply balanced savings
          </button>
          <div className="nc-box">
            {Object.entries(cost.items).map(([k, v]) => line(k, n(v) + ' cr'))}
            {line('Monthly total', n(cost.cost) + ' cr')}
            {line('Per million at ' + s.customers + 'M', n(cost.unit) + ' cr')}
            {line('Atlas per million at 50M', n(a.origin.cost / 50) + ' cr')}
          </div>
          <button onClick={() => go(8)}>Compare pinned designs</button>
        </>
      )}
      {tab === 4 && (
        <>
          <p>
            Keep all {s.staff} engineers assigned. Reliability needs 14 people for full coverage.
            Ownership reduces coordination across shared databases.
          </p>
          <div className="nc-pair">{crews.map((x, j) => line(x, d.team[j]))}</div>
          <div className="nc-pair">
            {team('Move from', from, give)}
            {team('Assign to', to, take)}
          </div>
          <div className="ga-row">
            <button
              disabled={from === to || !d.team[from]}
              onClick={() =>
                edit({ team: d.team.map((v, j) => v + Number(j === to) - Number(j === from)) })
              }
            >
              Transfer engineer
            </button>
            {a.mode === 1 && (
              <button
                onClick={() =>
                  edit({
                    team: d.team.map((v, j) => Math.floor(s.staff / 8) + Number(j < s.staff % 8)),
                  })
                }
              >
                Allocate available staff
              </button>
            )}
          </div>
          {line('Assigned', people(d) + ' / ' + s.staff)}
          <div className="ga-row">
            {toggle('owners', 'Service ownership')}
            {toggle('pipeline', 'Automate releases')}
            {toggle('contracts', 'Contract tests')}
            {toggle('oncall', 'On-call rotation')}
          </div>
          {range('cleanup', 'Debt cleanup sprints', 0, 12)}
          <div className="nc-box">
            <b>
              {d.owners
                ? 'Separate service databases · shared events'
                : 'One shared database · coordinated releases'}
            </b>
            {line('Change lead time', r.team.lead + ' hours')}
            {line('Releases / week', r.team.deployments)}
            {line('Change failure risk', r.team.risk + '%')}
            {line('Regional detection and switch', r.team.recovery + ' seconds')}
          </div>
          <h3>The Friday deployment</h3>
          <button onClick={() => alarm(true)}>Rehearse Friday</button>
          {incident && (
            <>
              <p>
                Payments published amount in paise. Booking still reads price in rupees. Receipts
                are blocked.
              </p>
              <button
                onClick={() => {
                  if (a.mode) edit({ rollback: true })
                  else {
                    jump(t)
                    patch({
                      live: change(tools.p, Math.min(t, 239), { ...d, rollback: true }),
                      step: 0,
                      rollbackTest: true,
                    })
                  }
                  alarm(false)
                }}
              >
                Roll back payments
              </button>
            </>
          )}
          {a.rollbackTest && (
            <small>Previous contract restored. Keep compatibility checks on.</small>
          )}
        </>
      )}
      {tab === 5 && (
        <>
          <div className="nc-box">
            <div className="ga-tag">EXECUTIVE WAR ROOM · {stamp(t)}</div>
            <h3>{stage === 4 ? events[Math.floor(t / 12)] : 'Release load test'}</h3>
            <p>
              {f.pay
                ? 'Meera · Slow payments are increasing retries. Isolate calls.'
                : f.hot
                  ? 'Kabir · A hot shard is limiting database capacity.'
                  : f.recovering
                    ? 'Meera · A region is offline. Route to healthy capacity.'
                    : f.incompatible
                      ? 'Arjun · Restore the supported API contract.'
                      : f.stale
                        ? 'Kabir · Reconcile before reopening writes.'
                        : f.spend > s.budget
                          ? 'Ananya · Review overspending in FinOps.'
                          : 'Maya · Compare failures and queue delays before release.'}
            </p>
            {line('Processing capacity / s', n(f.capacity * 1000))}
            {line('Retries / s', n(f.retry * 1000))}
            {line('Customers waiting', n(f.waiting))}
            {line('Receipt backlog', n(f.queued))}
          </div>
          {danger && (
            <button onClick={() => jump(danger.i)}>
              Inspect first problem · {stamp(danger.i)}
            </button>
          )}
          <div className="ga-row">
            {toggle('waiting', 'Waiting room')}
            {toggle('breaker', 'Isolate payments')}
            {toggle('keys', 'Reuse charge keys')}
            {toggle('quota', 'Enforce partner quotas')}
            {toggle('rollback', 'Automatic rollback')}
            {toggle('standby', 'Route to standby')}
            {toggle('fence', 'Fence stale replicas')}
            {toggle('guard', 'Atomic seat claim')}
            {toggle('observe', 'Independent monitoring')}
            {toggle('reconcile', 'Reconcile on return')}
          </div>
          <div className="nc-box">
            {line('Eligible requests', n(r.total))}
            {line('Blocked partner excess', n(r.blocked))}
            {line('Failed', n(r.failed))}
            {line('Peak wait', n(r.peakWait) + ' s')}
            {line('Pending at finish', n(r.waiting + r.queued))}
            {line('Booking / charge duplicates', r.duplicates + ' / ' + r.charges)}
            {line('Lost / policy violations', r.lost + ' / ' + r.violations)}
            {line('Recovery', r.rto + ' s')}
            {line('Peak P99', r.p99 + ' ms')}
            {line('Satisfaction', r.satisfaction + '%')}
          </div>
          {stage === 4 && (
            <div className="nc-pair">
              {events.map((x, j) => (
                <button key={x} onClick={() => jump(j * 12)}>
                  {stamp(j * 12)} · {x}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </fieldset>
  )
}
