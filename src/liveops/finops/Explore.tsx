import { useState } from 'react'
import { groups, regions, teams, resources, allocations, base, excess, sum } from './cost'
import type { Run, Op, simulate } from './engine'
export type Ctx = {
  s: ReturnType<typeof simulate>
  run: Run
  node: number
  select: (n: number) => void
  act: (op: Op, v?: number) => void
  go: (i: number) => void
  currency: number
  fmt: (n: number, d?: number) => string
}
const colors = ['#b39aff', '#57d3ba', '#f7bb68', '#70baff', '#f296aa', '#91bfae']
const clues = [
  [
    'Checkout API · v4.18.2',
    'logger.level = "debug"',
    'Five 1 KB messages per request at 10,000 requests/s generate 129.6 TB in 30 days. Sample debug output separately from mandatory audit records.',
  ],
  [
    'Analytics · v2.7',
    'fetchRawEvents("Singapore")',
    'Mumbai downloads the full dataset for each dashboard refresh. Aggregate locally and keep disaster recovery copies.',
  ],
  [
    'Queue consumer · v7.1',
    'onFailure = retryImmediately',
    'A malformed event repeats endlessly. Bounded retries and a dead-letter queue keep failures available for investigation.',
  ],
  [
    'Fleet · weekend scale-up',
    'minInstances = 16',
    'Sixteen large machines stay up overnight. Compare average usage with peak traffic before reducing capacity.',
  ],
  [
    'Exports · retention override',
    'expireAfterDays = null',
    'Temporary exports and unattached disks survive cleanup. Protect recovery snapshots before expiring verified orphans.',
  ],
  [
    'Orders · replica rollout',
    'replicas = 4',
    'Emergency replicas receive little read traffic. Keep a standby with tested capacity.',
  ],
]
function Bars({
  labels,
  values,
  fmt,
  choose,
}: {
  labels: string[]
  values: number[]
  fmt: Ctx['fmt']
  choose?: (i: number) => void
}) {
  return (
    <div>
      {labels.map((x, i) => (
        <div key={x} className="fin-bar">
          {choose ? <button onClick={() => choose(i)}>{x}</button> : <b>{x}</b>}
          <span>
            <i
              style={{
                width: (100 * values[i]) / Math.max(...values, 1) + '%',
                background: colors[i],
              }}
            />
          </span>
          <small>{fmt(values[i])}</small>
        </div>
      ))}
    </div>
  )
}
export function Overview({ s, fmt, go, select, act, run }: Ctx) {
  const [view, set] = useState(0),
    [day, hover] = useState(29),
    [days, range] = useState(30)
  const { total, parts } = s.live
  const ledger = allocations(parts)
  const points = Array.from({ length: 30 }, (_, i) =>
    i < 24 ? 200000 : i === 29 ? total : 200000 + sum(excess.slice(0, i - 23)),
  )
  const y = (v: number) => 164 - (v / Math.max(4800000, total)) * 145
  const path = points.map((v, i) => (i ? 'L' : 'M') + (i * 24 + 8) + ' ' + y(v)).join(' ')
  function open(i: number) {
    select(i)
    go(1)
  }
  const split = (owners: boolean) =>
    Array.from({ length: owners ? 5 : 3 }, (_, j) =>
      sum(
        ledger.filter((_, i) =>
          owners ? (s.owners[i] < 0 ? 4 : s.owners[i]) === j : resources[i].region === j,
        ),
      ),
    )
  return (
    <section className="lo-card fin-overview">
      <div className="lo-row lo-top">
        <h2>Cloud Cost Command Center</h2>
        <small className="lo-tag">248 RESOURCES　/　3 REGIONS</small>
      </div>
      <div className="lo-row">
        {['Trend', 'Services', 'Regions', 'Teams', 'Waste', 'Forecast'].map((x, i) => (
          <button key={x} aria-pressed={view === i} onClick={() => set(i)}>
            {x}
          </button>
        ))}
      </div>
      {view === 0 ? (
        <>
          <div className="fin-graph">
            <div className="lo-row lo-top">
              <div>
                <small>30-DAY RUN RATE　/　DAY {day + 1}</small>
                <strong>{fmt(points[day])}</strong>
              </div>
              <b className={total > s.budget ? 'bad' : 'good'}>
                {((total / 200000 - 1) * 100).toFixed(1)}% vs baseline
              </b>
            </div>
            <svg
              viewBox="0 0 712 186"
              role="img"
              aria-label="Thirty days of projected monthly cost with a deployment spike"
              onPointerMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect()
                hover(Math.max(0, Math.min(29, Math.round(((e.clientX - r.left) / r.width) * 29))))
              }}
              onPointerLeave={() => hover(29)}
            >
              <defs>
                <linearGradient id="fin-fill" x2="0" y2="1">
                  <stop stopColor="currentColor" stopOpacity=".35" />
                  <stop offset="1" stopColor="currentColor" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d="M8 20H704M8 65H704M8 110H704M8 164H704" stroke="var(--edge)" />
              <path d={path + ' L704 172H8Z'} fill="url(#fin-fill)" />
              <path d={path} stroke="currentColor" strokeWidth="3" fill="none" />
              <path d={'M8 ' + y(s.budget) + 'H704'} stroke="var(--purple)" strokeDasharray="5 5" />
              <path d="M584 10V164" stroke="var(--sub)" strokeDasharray="3 5" />
              <text x="574" y="28" textAnchor="end" fill="var(--text)" fontSize="14">
                Weekend rollout
              </text>
              <circle cx={day * 24 + 8} cy={y(points[day])} r="5" fill="currentColor" />
            </svg>
            <input
              aria-label="Historical day"
              type="range"
              value={day}
              min={0}
              max={29}
              onChange={(e) => hover(+e.target.value)}
            />
            <small>Day 1 · {fmt(200000)} baseline　 /　 Dashed line · budget　 /　 Today</small>
          </div>
          <div className="lo-row lo-top">
            <h3>Monthly spending by service</h3>
            <button className="lo-primary" onClick={() => act('alert')}>
              {s.goals[0] ? 'Acknowledged ✓' : 'Acknowledge anomaly'}
            </button>
          </div>
        </>
      ) : null}
      {view <= 1 && (
        <div className="fin-tree">
          {[
            [0, 1],
            [2, 3, 4, 5],
          ].map((ids, k) => (
            <div key={k} style={{ flex: sum(ids.map((i) => parts[i])) }}>
              {ids.map((i) => (
                <button
                  key={i}
                  onClick={() => open(i)}
                  style={{ flex: parts[i], background: colors[i] }}
                >
                  <b>{groups[i]}</b>
                  <span>{fmt(parts[i])}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
      {view === 2 && (
        <>
          <div className="fin-wire">Mumbai　⟶　Singapore　⟶　Frankfurt</div>
          <p>
            Analytics reads cross from Mumbai to Singapore. Frankfurt retains the recovery copy.
            Network charges are attributed to Singapore.
          </p>
          <Bars labels={regions} values={split(false)} fmt={fmt} />
          <button onClick={() => open(1)}>Trace transfer path</button>
        </>
      )}
      {view === 3 && <Bars labels={[...teams, 'Unassigned']} values={split(true)} fmt={fmt} />}
      {view === 4 && (
        <>
          <p>
            Monthly increase above the previous baseline. Inspect safety constraints before cutting
            costs.
          </p>
          <Bars
            labels={groups}
            values={parts.map((x, i) => Math.max(0, x - base[i]))}
            fmt={fmt}
            choose={open}
          />
        </>
      )}
      {view === 5 && (
        <>
          <div className="lo-row">
            {[1, 7, 30, 90, 365].map((n) => (
              <button key={n} aria-pressed={days === n} onClick={() => range(n)}>
                {n} days
              </button>
            ))}
          </div>
          <h3>{fmt((total * days) / 30)} projected</h3>
          <p>
            Constant usage from now. The annual experiment adds seasonal changes and unexpected
            events.
          </p>
        </>
      )}
      <p>
        Posted bill run rate · {fmt(s.billed)}　/　
        {run.mode ? s.delay + 's reporting delay' : 'Live'}　/　Traffic +4.2%
      </p>
      <small>
        Forecast assumes 30 days at current usage. Actual spending starts at {fmt(320000)} and
        continues to accrue.
      </small>
    </section>
  )
}
export function Detective({ node, select, act, s, fmt, go }: Ctx) {
  const [what, change] = useState(100)
  const [service, code, hint] = clues[node]
  return (
    <section className="lo-card">
      <h2>Cost Detective</h2>
      <div className="lo-row">
        {groups.map((x, i) => (
          <button key={x} aria-pressed={node === i} onClick={() => select(i)}>
            {x}
            {s.traced.has(i) ? ' ✓' : ''}
          </button>
        ))}
      </div>
      <small>OPENING INCREASE　/　{fmt(excess[node])} PER MONTH</small>
      <h3>{service}</h3>
      <pre>{code}</pre>
      <p>{hint}</p>
      {node === 0 && (
        <label>
          Debug sampling experiment · {what}%
          <input
            type="range"
            min={0}
            max={100}
            value={what}
            onChange={(e) => change(+e.target.value)}
          />
          <p>
            {((129.6 * what) / 100).toFixed(2)} TB per 30 days · {fmt((1440000 * what) / 100)}{' '}
            additional at 90-day retention
          </p>
        </label>
      )}
      <div className="lo-row">
        <button className="lo-primary" onClick={() => act('trace', node)}>
          Attach finding
        </button>
        <button onClick={() => go(2)}>Inspect inventory</button>
      </div>
    </section>
  )
}
export function Resources({ s, act, node, fmt }: Ctx) {
  const [filter, set] = useState(node),
    [text, search] = useState(''),
    [missing, only] = useState(false),
    [page, move] = useState(0),
    [id, choose] = useState(node)
  const rows = resources.filter(
    (r) =>
      (filter === 6 || r.group === filter) &&
      (!missing || s.owners[r.i] < 0) &&
      r.id.includes(text.trim().toLowerCase()),
  )
  const costs = allocations(s.live.parts),
    r = resources[id],
    start = Math.min(page, Math.max(0, Math.floor((rows.length - 1) / 8)))
  return (
    <section className="lo-card">
      <h2>Resource inventory · {s.unowned} unowned</h2>
      <div className="lo-row">
        <select
          aria-label="Service filter"
          value={filter}
          onChange={(e) => {
            set(+e.target.value)
            move(0)
          }}
        >
          {[...groups, 'All services'].map((x, i) => (
            <option key={x} value={i}>
              {x}
            </option>
          ))}
        </select>
        <input
          aria-label="Search resource ID"
          placeholder="Search resource ID"
          value={text}
          onChange={(e) => {
            search(e.target.value)
            move(0)
          }}
        />
        <label>
          <input
            type="checkbox"
            checked={missing}
            onChange={(e) => {
              only(e.target.checked)
              move(0)
            }}
          />{' '}
          Untagged
        </label>
      </div>
      <small>RESOURCE　/　TEAM　/　MONTHLY SHARE</small>
      {rows.slice(start * 8, start * 8 + 8).map((x) => (
        <button
          key={x.i}
          className="fin-row"
          aria-pressed={id === x.i}
          onClick={() => {
            choose(x.i)
            act('inspect', x.i)
          }}
        >
          <b>{x.id}</b>
          <span>{teams[s.owners[x.i]] || 'Unassigned'}</span>
          <span>{fmt(costs[x.i])}</span>
        </button>
      ))}
      <div className="lo-row">
        <button disabled={!start} onClick={() => move(start - 1)}>
          Previous
        </button>
        {rows.length} matches
        <button disabled={(start + 1) * 8 >= rows.length} onClick={() => move(start + 1)}>
          Next
        </button>
      </div>
      <div className="fin-window">
        <b>
          {r.id} · {regions[r.region]}
        </b>
        <p>
          {r.prod ? 'Production' : 'Development'} · {r.age} days old · opening usage {r.cpu}% ·{' '}
          {groups[r.group]}
        </p>
        <label>
          Team{' '}
          <select value={s.owners[id]} onChange={(e) => act('assign', id * 4 + +e.target.value)}>
            <option disabled value={-1}>
              Unassigned
            </option>
            {teams.map((x, i) => (
              <option key={x} value={i}>
                {x}
              </option>
            ))}
          </select>
        </label>{' '}
        <button onClick={() => act('inspect', id)}>Inspect resource</button>
      </div>
      <button className="lo-primary" onClick={() => act('tag')}>
        Fill missing tags
      </button>
      <p>
        Use the service directory to assign ownership. Each service charge is split evenly among its
        resources to the nearest rupee.
      </p>
    </section>
  )
}
