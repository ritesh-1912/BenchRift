import { useState } from 'react'
import { Users, Waypoints, Server, CreditCard, Database, Mail } from 'lucide-react'
import { screen } from '../../screen'
import { faults, type Policy, type Case, type Mission, type Fault, type Edit } from './state'
import { stamp, n, race, locks, regions, simulate, type Result } from './engine'
const Query = screen(() => import('./Query'))
export const hints = [
  'Compare the payment average with P99. Only a small group waits eight seconds.',
  'The retry count amplifies a slow provider. Protect login by reserving 20% of the pool.',
  'Two reads can both see an available seat. Protect the commit, expire abandoned holds and save confirmations.',
  'The replica trails the primary. Buffer arrivals during promotion, fence the old writer and reconcile before return.',
  'The 05:30 release changes checkout. Freeze and roll back before exposure. Watch cache misses at 01:00.',
]
export const clues = [
  'Gate · arrivals above baseline',
  'Catalog · many simultaneous misses',
  'Payments · provider tail increased',
  'Booking · repeated child calls',
  'Storage · copy behind leader',
  'Inventory · multiple H12 reads',
  'Router · primary heartbeat lost',
  'Mail · delivery stopped',
  'Checkout · v42 contract mismatch',
  'Fleet · fewer healthy instances',
  'Storage · primary reads blocked',
  'Gateway · round trip increased',
]
export type Frame = Result['frames'][number]
export type Props = {
  m: Mission
  c: Case
  r: Result
  f: Frame
  events: Fault[]
  save: (x: Partial<Case>) => void
  patch: (x: Partial<Mission>) => void
  edit: (x: Partial<Policy>) => void
  go: (i: number) => void
  seek: (i: number) => void
}
function Overview({ f, m, r, go, c }: Props) {
  const [customer, choose] = useState(0)
  const nodes = [
    [Users, 'Fans', n(f.load) + '/s', 1, false],
    [Waypoints, 'Gateway', n(f.errors) + ' rejected/s', 2, !!f.errors],
    [Server, 'Bookings', n(f.retry) + ' retries/s', 3, f.retry > f.load * 0.2],
    [CreditCard, 'Payments', f.open ? 'Breaker open' : n(f.tail) + ' ms P99', 4, f.alert],
    [Database, 'Storage', f.site, 5, !!f.lag || f.site !== 'Mumbai'],
    [Mail, 'Outbox', n(f.queue) + ' held', 6, !!(f.missing + f.queue)],
  ] as const
  const people = ['Aarav', 'Diya', 'Neha', 'Rahul', 'Priya']
  const state = [
    f.missing ? 'Payment received, ticket missing' : 'Receipt available',
    f.unmatched ? 'Reservation expired without recovery' : 'Hold released safely',
    f.duplicates ? 'Repeat charge risk' : 'One charge per order',
    f.auth ? 'Login blocked by booking surge' : 'Sign-in available',
    f.queue ? 'Email queued' : f.missing ? 'Email lost' : 'Confirmation sent',
  ][customer]
  return (
    <>
      <div className="mc-map">
        <svg viewBox="0 0 600 300" preserveAspectRatio="none" aria-hidden="true">
          {[
            'M100 75 H500',
            'M500 75 V150 H100 V225',
            'M300 150 V225',
            'M500 150 V225',
            'M100 225 H500',
          ].map((x) => (
            <g key={x}>
              <path d={x} />
              <path className="mc-flow" d={x} />
            </g>
          ))}
        </svg>
        {nodes.map(([Icon, label, v, j, bad]) => (
          <button key={label} className={bad ? 'mc-warn' : ''} onClick={() => go(j)}>
            <Icon />
            <b>{label}</b>
            <small>{v}</small>
          </button>
        ))}
      </div>
      <div className="mc-card">
        <b>Request SLO · 99.9% success</b>
        <progress value={Math.min(r.failed + r.buffered, r.budget)} max={r.budget} />
        <small>
          {n(r.failed + r.buffered)} failed or pending of {n(r.total)} · {n(r.budget)} allowed ·{' '}
          {n(Math.abs(r.budget - r.failed - r.buffered))}{' '}
          {r.failed + r.buffered > r.budget ? 'over budget' : 'remaining'}
        </small>
        <p>An error budget is how many failures your target allows over this replay.</p>
      </div>
      <h3>Customer journeys</h3>
      <div className="ga-row">
        {people.map((x, i) => (
          <button key={x} aria-pressed={customer === i} onClick={() => choose(i)}>
            {x}
          </button>
        ))}
      </div>
      <div className="mc-card">
        <b>
          {people[customer]} · NX-{84291 + customer}
        </b>
        {state}
        <small>Login → seat H12 → ₹2,499 payment → confirmation · {stamp(f.i)}</small>
        <button onClick={() => go([4, 4, 4, 3, 6][customer])}>Inspect customer impact</button>
      </div>
      <small>
        {m.origin.quick ? 'Practice' : m.origin.isolated ? 'Independent payments' : 'Shared core'} ·{' '}
        {m.origin.servers} servers · {m.origin.shards} partitions · {m.origin.debt} debt points ·{' '}
        {n(m.origin.cost)} inherited credits · {c.edits.length} checkpoints
      </small>
    </>
  )
}
function select(label: string, options: string[], v: number, set: (v: number) => void) {
  return (
    <label>
      {label}
      <select aria-label={label} value={v} onChange={(e) => set(+e.target.value)}>
        {options.map((x, i) => (
          <option key={x} value={i}>
            {x}
          </option>
        ))}
      </select>
    </label>
  )
}
function Investigate({ m, r, c, f, save, seek, events }: Props) {
  const [search, type] = useState(''),
    [filter, change] = useState(0)
  const logs = events.map((e) => stamp(e.at) + ' · ' + clues[e.id])
  const pin = (text: string) => save({ evidence: [...new Set([...c.evidence, text])] })
  const spans = [
    ['Gateway', 12],
    ['Identity', f.auth ? 1500 : 24],
    ['Booking', 48 + Math.round((500 * f.retry) / f.load)],
    ['Payments', f.tail],
    ['Confirmation', f.queue ? 800 : 52],
  ] as const
  const spanTotal = spans.reduce((a, b) => a + b[1], 0)
  return (
    <>
      <div className="ga-row">
        <h3>Incident log</h3>
        <input
          aria-label="Search logs"
          placeholder="Filter logs…"
          value={search}
          onChange={(e) => type(e.target.value)}
        />
      </div>
      {logs.map(
        (text, i) =>
          (m.level === 0 || events[i].at <= f.i) &&
          text.toLowerCase().includes(search.toLowerCase()) && (
            <button key={i} className="mc-log" onClick={() => seek(events[i].at)}>
              {text} ↗
            </button>
          ),
      )}
      {m.level > 0 && (
        <small>
          Only events up to the selected time are visible. Advance the clock to investigate.
        </small>
      )}
      <small>
        Click a log to inspect its time. Pin a log and the corresponding request before submitting a
        diagnosis.
      </small>
      <button
        disabled={!f.active.length}
        onClick={() =>
          pin('Log ' + stamp(f.i) + ' · ' + f.active.map((e) => clues[e.id]).join(' / '))
        }
      >
        Pin log
      </button>
      {select('Trace sample', ['Affected request', 'Healthy reference'], filter, change)}
      <h3>
        NX-84291 · {stamp(f.i)} · {filter ? 151 : n(spanTotal)} ms
      </h3>
      {spans.map(([name, duration], i) => {
        const time = filter ? [12, 24, 48, 15, 52][i] : duration
        return (
          <div key={name} className="mc-span">
            <small>{name}</small>
            <i style={{ width: Math.max(2, (time / (filter ? 151 : spanTotal)) * 100) + '%' }} />
            <b>{n(time)} ms</b>
          </div>
        )
      })}
      <button
        disabled={!f.active.length || !!filter}
        onClick={() =>
          pin(
            'Trace ' +
              stamp(f.i) +
              ' · ' +
              spanTotal +
              ' ms · ' +
              n(f.retry) +
              ' retries/s · ' +
              f.site,
          )
        }
      >
        Pin trace
      </button>
      {select('Root cause', ['Choose a trigger', ...faults], c.answer + 1, (v) =>
        save({ answer: v - 1 }),
      )}
      <div className="mc-card">
        <b>Evidence board</b>
        {c.evidence.map((x) => (
          <small key={x}>{x}</small>
        ))}
        {!c.evidence.length && 'Nothing pinned yet.'}
        <button onClick={() => save({ evidence: [] })}>Clear evidence</button>
      </div>
    </>
  )
}
function Transaction({ c, f, save }: Props) {
  const [step, set] = useState(4)
  const t = race(c.seat, f.d.lock)
  return (
    <>
      <h3>Transaction microscope · H12</h3>
      <p>
        Each buyer reads, then commits. Reorder adjacent operations to test a different
        interleaving. Changing the order clears pinned comparisons.
      </p>
      {t.log.map((x, i) => (
        <div key={i} className="ga-line">
          <span>
            {i * 5} ms · {i < step ? x : 'Waiting'}
          </span>
          {i > 0 && (
            <button
              disabled={c.seat[i - 1] === c.seat[i]}
              onClick={() => {
                const a = c.seat.split('')
                a.splice(i - 1, 2, a[i], a[i - 1])
                save({ seat: a.join(''), pins: [] })
                set(4)
              }}
            >
              Move {i + 1} earlier
            </button>
          )}
        </div>
      ))}
      <div className="ga-row">
        <button onClick={() => set(0)}>Reset steps</button>
        <button disabled={step === 4} onClick={() => set(step + 1)}>
          Next step
        </button>
        <button
          onClick={() => {
            if (c.seat !== 'ABAB') save({ seat: 'ABAB', pins: [] })
            set(4)
          }}
        >
          Force overlap
        </button>
      </div>
      <div className="mc-card">
        {step < 4
          ? 'In progress'
          : t.conflict
            ? 'Conflict · two confirmations for H12'
            : 'Single winner · ' + t.owner}
        <small>
          Atomic updates check availability while writing. A version check rejects a stale read.
          Locks exclude a competing writer. Here each guarded strategy prevents a second commit.
        </small>
      </div>
    </>
  )
}
function Map({ f }: Props) {
  const [region, choose] = useState(0)
  const cities = ['Mumbai', 'Hyderabad', 'Singapore']
  return (
    <div className="mc-geo">
      <svg
        viewBox="0 0 520 212"
        role="img"
        aria-label="Regional routing schematic, Mumbai to Hyderabad and Singapore"
      >
        <path
          d="M14 19L90 10 133 31 214 12 278 37 251 72 224 78 204 131 174 187 141 142 116 98 71 84 54 46ZM312 34L405 4 505 50 440 89 399 85 430 171 365 128 347 82Z"
          fill="#283e54"
        />
        <path
          d="M112 103 Q168 48 216 119 T430 169 M112 103 Q256 208 430 169"
          stroke="#a991fa"
          fill="none"
          strokeWidth="2"
          strokeDasharray="5 6"
        />
        {cities.map((s, i) => {
          const x = [112, 216, 430][i],
            y = [103, 119, 169][i]
          return (
            <g key={s} onClick={() => choose(i)} style={{ cursor: 'pointer' }}>
              <circle
                cx={x}
                cy={y}
                r={i === region ? 12 : 9}
                fill={!i && f.age ? '#ff967e' : f.site === s ? '#65f6ce' : '#aba5d2'}
              />
              <text x={x} y={y - 18} textAnchor="middle" fill="white" fontSize="15">
                {s}
              </text>
            </g>
          )
        })}
      </svg>
      <b>
        {f.site} · {f.age ? 'Mumbai offline' : 'Mumbai healthy'}
      </b>
      <small>
        Replica gap {f.lag} writes · {f.split} contested records · Singapore backup
      </small>
      <div className="ga-row">
        {cities.map((x, i) => (
          <button key={x} aria-pressed={i === region} onClick={() => choose(i)}>
            {x}
          </button>
        ))}
      </div>
      <small>
        {cities[region]} ·{' '}
        {cities[region] === f.site
          ? 'Serving traffic'
          : region === 0
            ? 'Unavailable'
            : region === 1
              ? 'Standby · ' + n(f.d.capacity * 1000) + '/s'
              : 'Backup restore site'}{' '}
        · {region ? (f.d.sync ? 'Synchronous' : 'Asynchronous') : 'Primary'}
      </small>
    </div>
  )
}
function Trend({ r, f, seek }: Props) {
  const [metric, selectMetric] = useState(0)
  const values = r.frames.map(
    (x) => [x.tail, x.retry, x.pressure, x.errors, x.lag, x.buffered][metric],
  )
  const top = Math.max(1, ...values)
  const y = (x: number) => 118 - (110 * x) / top
  return (
    <div className="mc-card">
      {select(
        'Signal',
        [
          'Payment P99 (ms)',
          'Retries / s',
          'Pool pressure / s',
          'Failures / s',
          'Replica gap',
          'Buffered requests',
        ],
        metric,
        selectMetric,
      )}
      <svg
        className="mc-trend"
        viewBox="0 0 480 128"
        role="img"
        aria-label={'Peak ' + n(top) + ' over eight minutes'}
        onClick={(e) => {
          const box = e.currentTarget.getBoundingClientRect()
          seek(Math.max(0, Math.min(96, Math.round((96 * (e.clientX - box.left)) / box.width))))
        }}
      >
        <path
          fill="none"
          stroke="var(--purple)"
          strokeWidth="3"
          d={'M' + values.map((v, i) => i * 5 + ' ' + y(v)).join(' L')}
        />
        <path stroke="var(--text)" strokeDasharray="3 4" d={'M' + f.i * 5 + ' 0 v128'} />
        <circle fill="var(--cache)" cx={f.i * 5} cy={y(values[f.i])} r={5} />
      </svg>
      <small>
        {stamp(f.i)} · {n(values[f.i])} now · {n(Math.max(...values))} peak. Select the chart or use
        the replay slider.
      </small>
    </div>
  )
}
export function Panels(props: Props) {
  const { m, f, c, r, edit, save, patch, events, seek } = props,
    d = f.d
  const toggle = (key: keyof Policy, label: string) => (
    <button aria-pressed={!!d[key]} onClick={() => edit({ [key]: !d[key] })}>
      {label}
    </button>
  )
  const slider = (
    key: 'timeout' | 'retries' | 'reserve' | 'limit' | 'capacity' | 'alert',
    label: string,
    min: number,
    max: number,
    step: number,
  ) => (
    <label>
      {label} · {d[key]}
      <input
        type="range"
        aria-label={label}
        value={d[key]}
        min={min}
        max={max}
        step={step}
        onChange={(e) => edit({ [key]: +e.target.value })}
      />
    </label>
  )
  if (m.tab === 0) return <Overview {...props} />
  if (m.tab === 1)
    return (
      <>
        <h3>Service health · {stamp(f.i)}</h3>
        <div className="mc-pair">
          {[
            ['Pool pressure', n(f.pressure) + '/s'],
            ['Capacity', n(f.capacity) + '/s'],
            ['Payment P99', n(f.tail) + ' ms'],
            ['Alert', f.alert ? 'Firing' : 'Quiet'],
          ].map(([k, v]) => (
            <div className="mc-card" key={k}>
              {k}
              <b>{v}</b>
            </div>
          ))}
        </div>
        <Trend {...props} />
        {slider('alert', 'Alert threshold (ms)', 100, 5000, 100)}
        <small>
          P99 shows how long 99 out of 100 requests take or less. This plot uses the selected
          replay. The exercise below uses a fixed sample from incident 01.
        </small>
        <Query proof={c.sql} save={(sql) => save({ sql })} />
      </>
    )
  if (m.tab === 2) return <Investigate {...props} />
  if (m.tab === 3)
    return (
      <>
        <h3>Contain the cascade</h3>
        <div className="mc-card">
          {n(f.load)} arrivals → {n(f.retry)} retries → {n(f.pressure)} calls/s
          <small>
            Login failures · {n(f.auth)}/s · Breaker {f.open ? 'open' : 'closed'}
          </small>
        </div>
        {slider('timeout', 'Timeout (ms)', 200, 4000, 100)}
        {slider('retries', 'Retry limit', 0, 6, 1)}
        <div className="mc-pair">
          {toggle('backoff', 'Exponential backoff')}
          {toggle('jitter', 'Spread retries')}
          {toggle('breaker', 'Circuit breaker')}
          {toggle('pressure', 'Buffer during promotion')}
          {toggle('degrade', 'Serve cached catalog')}
        </div>
        {slider('reserve', 'Login reserve (%)', 0, 50, 5)}
        {slider('limit', 'Rate cap (thousands/s)', 100, 350, 10)}
        <p>
          Backoff waits longer before retrying. Jitter spreads calls over time. The breaker stops
          waiting on a slow provider. Rejected traffic still spends the error budget.
        </p>
      </>
    )
  if (m.tab === 4)
    return (
      <>
        <Transaction {...props} />
        {select('Concurrency guard', locks, d.lock, (lock) => edit({ lock }))}
        {toggle('expiry', 'Expire abandoned holds')}
        {toggle('keys', 'Reuse payment keys')}
        {toggle('outbox', 'Durable outbox')}
        <div className="mc-card">
          {f.duplicates} duplicate effects · {f.unmatched} unmatched payments · {f.missing} missing
          tickets · {f.queue} pending messages
        </div>
        <small>
          Save confirmation work with the payment. Reusing a key prevents a retry from charging
          twice.
        </small>
      </>
    )
  if (m.tab === 5)
    return (
      <>
        <Map {...props} />
        {select('Recovery plan', regions, d.region, (region) => edit({ region }))}
        {slider('capacity', 'Standby capacity (thousands/s)', 100, 350, 10)}
        {toggle('sync', 'Synchronous copy')}
        {toggle('fence', 'Fence old writer')}
        {toggle('reconcile', 'Reconcile on return')}
        {toggle('pressure', 'Buffer during promotion')}
        <div className="mc-card">
          Buffered now · {n(f.buffered)} · remaining at end · {n(r.buffered)}
          <br />
          Recovery time · {r.rto} s / 60 s target
          <small>
            End gap · {r.lag} writes / zero target. A buffer can hold requests for 30 seconds.
            Fencing stops two primaries accepting writes.
          </small>
        </div>
      </>
    )
  if (m.tab === 6)
    return (
      <>
        <h3>Incident NX-2048 · Internal simulation</h3>
        <div className="mc-card">
          {['Traffic', 'Payments', 'Recovery'].map((role, i) => (
            <small key={role}>
              {role} ·{' '}
              {c.team[i] === -1 ? 'Unassigned' : ['Meera', 'Kabir', 'Ananya', 'Arjun'][c.team[i]]} ·{' '}
              {c.team[i] === -1
                ? 'Awaiting lead'
                : c.team.indexOf(c.team[i]) !== i
                  ? 'Busy on another task'
                  : [
                      f.errors ? 'Investigate rejected traffic' : 'Gateway stable',
                      f.open
                        ? 'Breaker isolating provider'
                        : f.alert
                          ? 'Provider timeout'
                          : 'Normal tail',
                      f.age
                        ? 'Regional recovery active'
                        : f.lag
                          ? 'Reconcile gap'
                          : 'Primary ready',
                    ][i]}
            </small>
          ))}
          <small>
            Release v42 ·{' '}
            {d.rollback
              ? 'Rolled back'
              : d.freeze
                ? 'Frozen'
                : f.active.some((e) => e.id === 8)
                  ? 'Fault exposed'
                  : 'Scheduled'}
          </small>
        </div>
        <div className="mc-card">
          {f.active.map((e) => (
            <small key={e.id + '-' + e.at}>
              {stamp(e.at)} · {clues[e.id]}
            </small>
          ))}
          {!f.active.length && 'No current alerts.'}
        </div>
        {select(
          'Declare severity',
          ['Undeclared', 'SEV-1', 'SEV-2', 'SEV-3'],
          c.severity,
          (severity) => save({ severity }),
        )}
        {['Traffic lead', 'Payments lead', 'Recovery lead'].map((x, i) => (
          <div key={x}>
            {select(
              x,
              [
                'Choose engineer',
                'Meera · Reliability',
                'Kabir · Backend',
                'Ananya · Database',
                'Arjun · Client',
              ],
              c.team[i] + 1,
              (v) => save({ team: c.team.map((a, j) => (i === j ? v - 1 : a)) }),
            )}
          </div>
        ))}
        {toggle('freeze', 'Freeze deployments')}
        {toggle('rollback', 'Roll back v42')}
        <label>
          Customer update · 30 characters minimum
          <textarea value={c.update} onChange={(e) => save({ update: e.target.value })} />
        </label>
        <small>
          Draft only. Give each engineer one responsibility and explain the next update.
        </small>
      </>
    )
  if (m.tab === 7) return <Chaos {...props} />
  if (m.tab === 8)
    return (
      <>
        <h3>Same arrivals, same incident schedule</h3>
        <small>
          Pin up to two designs. A third pin replaces the oldest. The clock selects where a repair
          starts.
        </small>
        <button onClick={() => save({ pins: [...c.pins, c.edits].slice(-2) })}>Pin timeline</button>
        {[...c.pins, c.edits].map((edits, i) => {
          const a = simulate(m.origin, events, edits, c.seat)
          return (
            <div className="mc-card" key={i}>
              <b>
                {i === c.pins.length ? 'Current run' : 'Pinned ' + (i + 1)} ·{' '}
                {a.availability.toFixed(3)}%
              </b>
              {n(a.failed)} failures · {a.duplicates} repeats · {a.rto} s recovery · {n(a.cost)}{' '}
              credits · {a.satisfaction}% satisfaction · {n(a.buffered)} pending at finish
              {i < c.pins.length && (
                <button
                  onClick={() => {
                    seek(0)
                    save({ edits, pins: c.pins.map((x, j) => (i === j ? c.edits : x)) })
                  }}
                >
                  Swap with {i + 1}
                </button>
              )}
            </div>
          )
        })}
      </>
    )
  return null
}
function Chaos({ m, patch, seek }: Props) {
  const [e, set] = useState<Fault>({ at: 6, length: 12, power: 100, id: 0 })
  function update(custom: Fault[]) {
    patch({ custom, lab: { ...m.lab, pins: [], evidence: [], answer: -1 } })
    seek(0)
  }
  return (
    <>
      <h3>Fault injection · Local sandbox</h3>
      <p>
        Each tick represents five seconds. Edit up to 20 events. A schedule change clears
        comparisons so every replay stays fair.
      </p>
      {select('Fault', faults, e.id, (id) => set({ ...e, id }))}
      {(['at', 'length', 'power'] as const).map((key, i) => (
        <label key={key}>
          {['Start', 'Duration', 'Intensity'][i]} ·{' '}
          {key === 'power' ? e.power + '%' : stamp(e[key])}
          <input
            type="range"
            min={i ? 1 : 0}
            max={[95, 96, 100][i]}
            value={e[key]}
            onChange={(a) => set({ ...e, [key]: +a.target.value })}
          />
        </label>
      ))}
      <button disabled={m.custom.length >= 20} onClick={() => update([...m.custom, e])}>
        Add fault
      </button>
      {m.custom.map((v, i) => (
        <div className="ga-line" key={i}>
          {stamp(v.at)} · {faults[v.id]} · {v.power}% · {v.length * 5}s
          <button onClick={() => update(m.custom.filter((_, j) => j !== i))}>Remove {i + 1}</button>
        </div>
      ))}
      <small>
        Switch to Sandbox to replay this schedule. It is saved separately from your career
        assignments.
      </small>
    </>
  )
}
