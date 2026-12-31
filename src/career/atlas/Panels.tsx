import { useEffect, useRef, useState } from 'react'
import { localDatabase } from '../../benchmark/engine'
import {
  bit,
  faults,
  regions,
  people,
  zones,
  markets,
  type Atlas,
  type Design,
  type RunPlan,
  type Fault,
} from './state'
import {
  bill,
  currency,
  duel,
  edge,
  instant,
  n,
  prices,
  sqlKey,
  stamp,
  stores,
  violations,
  writers,
  type Result,
} from './engine'
type Props = {
  tab: number
  id: number
  select: (i: number) => void
  a: Atlas
  c: RunPlan
  r: Result
  f: Result['frames'][number]
  d: Design
  change: (x: Partial<Design>) => void
  update: (x: Partial<RunPlan>) => void
  events: Fault[]
  jump: (i: number) => void
  patch: (x: Partial<Atlas>) => void
  go: (i: number) => void
  locked: boolean
}
function Choice({
  name,
  x,
  options,
  set,
}: {
  name: string
  x: number
  options: string[]
  set: (v: number) => void
}) {
  return (
    <label>
      {name}
      <select aria-label={name} value={x} onChange={(e) => set(+e.target.value)}>
        {options.map((v, j) => (
          <option key={j} value={j}>
            {v}
          </option>
        ))}
      </select>
    </label>
  )
}
function Range({
  name,
  x,
  min = 0,
  max,
  set,
  step = 1,
}: {
  name: string
  x: number
  min?: number
  max: number
  set: (v: number) => void
  step?: number
}) {
  return (
    <label>
      {name} · {x}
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
function line(x: string, v: string | number) {
  return (
    <div key={x} className="ga-line">
      {x}
      <b>{v}</b>
    </div>
  )
}
function CacheSQL({ d, c, update }: Props) {
  const [note, say] = useState(''),
    [busy, wait] = useState(false)
  const ref = useRef<AbortController | null>(null)
  useEffect(() => () => ref.current?.abort(), [])
  const hash = sqlKey(d)
  async function run() {
    const controller = new AbortController()
    ref.current = controller
    wait(true)
    say('Preparing 120,000 requests…')
    try {
      const proof = await localDatabase(controller.signal, async (db) => {
        const con = await db.connect()
        try {
          const rows = regions
            .map((_, i) => {
              const x = edge(d, i)
              return '(' + i + ',' + x.hit + ',' + x.stale + ')'
            })
            .join(',')
          await con.query(
            'CREATE TABLE requests AS SELECT region, i%100 < hit_rate AS hit, outdated FROM (VALUES ' +
              rows +
              ') p(region, hit_rate, outdated) CROSS JOIN range(20000) t(i)',
          )
          const t = performance.now()
          const result = await con.query(
            'SELECT count(*)::INT AS total, count(*) FILTER (WHERE hit)::INT AS hits, count(*) FILTER (WHERE hit AND outdated)::INT AS stale FROM requests',
          )
          const row = result.toArray()[0].toJSON()
          return {
            rows: Number(row.total),
            hits: Number(row.hits),
            stale: Number(row.stale),
            ms: Math.round((performance.now() - t) * 100) / 100,
            hash,
          }
        } finally {
          await con.close()
        }
      })
      if (!controller.signal.aborted) {
        update({ proof })
        say('')
      }
    } catch (e) {
      if (!controller.signal.aborted) say(String(e))
    } finally {
      wait(false)
    }
  }
  const proof = c.proof
  return (
    <div className="at-box">
      <h3>Cache audit · DuckDB</h3>
      <p>
        Count local hits and old versions in 20,000 synthetic reads per market. Each hit avoids one
        origin request.
      </p>
      <pre>SELECT count(*) FILTER (WHERE hit AND outdated) FROM requests</pre>
      <button disabled={busy} onClick={run}>
        Run DuckDB
      </button>
      {busy && (
        <button
          onClick={() => {
            ref.current?.abort()
            say('Canceled')
          }}
        >
          Cancel
        </button>
      )}
      <div role="status">{note}</div>
      {proof && (
        <>
          <b>
            {proof.hash === hash ? 'Policy measured' : 'Policy changed · rerun SQL'} · {proof.ms} ms
          </b>
          {line('Hits', n(proof.hits))}
          {line('Origin requests', n(proof.rows - proof.hits))}
          {line('Stale hits', n(proof.stale))}
          {line('Transfer avoided at 100 KB per hit', (proof.hits / 10000).toFixed(2) + ' GB')}
        </>
      )}
    </div>
  )
}
function Race({ d, update }: Props) {
  const [step, set] = useState(0)
  const t = duel(d)
  return (
    <div className="at-box">
      <h3>Mei vs Olivia · seat H12</h3>
      {t.log.slice(0, step).map(([time, text], i) => (
        <div className="ga-line" key={i}>
          {Number.isFinite(time) ? time + ' ms' : 'Offline'}
          <b>{text}</b>
        </div>
      ))}
      <div className="ga-row">
        <button onClick={() => set(0)}>Reset race</button>
        <button
          disabled={step === 5}
          onClick={() => {
            set(step + 1)
            if (step === 4) update({ duel: !t.conflict && !t.wait && d.partition })
          }}
        >
          Next operation
        </button>
      </div>
      <p>
        {step === 5
          ? t.conflict
            ? 'Two confirmations for H12. Each writer trusted its own copy.'
            : t.wait
              ? 'Both wait for the other site. No ticket sold.'
              : 'One confirmed owner. ' +
                [
                  'The other copy was current.',
                  'Only the owner can sell.',
                  'Both sites agreed.',
                  'Singapore holds two votes out of three.',
                  'Only Singapore owns this inventory.',
                ][d.writer]
          : 'Cut the link and step through the race. Use a strategy that can still confirm one booking.'}
      </p>
    </div>
  )
}
function Lens({ f, d, id, select, a }: Props) {
  const [other, compare] = useState(4),
    [network, set] = useState([0, 2]),
    [step, next] = useState(0)
  const order = [2, 0, 1, 6, 4, 3, 5, 7]
  return (
    <>
      <div className="at-pair">
        {[id, other].map((j, k) => {
          const row = f.sites[j],
            ms = row.ms + [0, 25, 135, 600][network[k]],
            stale =
              row.old || (f.active.some((x) => x.id === 6 && x.region === j) && edge(d, j).stale)
          const bad =
            row.fail > 0 ||
            (stale && !d.verify) ||
            (step === 2 && !d.pay && f.active.some((x) => x.id === 3))
          return (
            <div key={k} className="at-box">
              <Choice
                name={k ? 'Compare customer' : 'Primary customer'}
                options={regions.map((x, i) => people[i] + ' · ' + x)}
                x={j}
                set={k ? compare : select}
              />
              <Choice
                name={k ? 'Second network' : 'First network'}
                x={network[k]}
                options={['5G', 'Wi-Fi', '4G', 'Congested']}
                set={(v) => set(network.map((x, i) => (k === i ? v : x)))}
              />
              <div className="at-ticket">
                <small>ONEWORLD / 2027</small>
                <h3>{people[j]} · H12</h3>
                <strong>{currency(j, stale && !d.verify ? prices[j] + 500 : prices[j])}</strong>
                <p>
                  {d.translate
                    ? ['Book now', 'Book now', 'Jetzt buchen', 'Book now', 'Reservar', 'Book now'][
                        j
                      ]
                    : 'Book now · fallback'}
                </p>
                <small>
                  {ms} ms · {bad ? 'At risk' : ms > 300 ? 'Waiting' : 'Ready'}
                </small>
              </div>
              <small>
                {regions[j]} → {regions[row.route]} · {row.hit}% cache hits
              </small>
              <progress max={1000} value={Math.min(1000, ms)} />
            </div>
          )
        })}
      </div>
      <div className="at-box">
        <b>
          {step + 1} / 8 · {a.origin.partners[order[step]]} ·{' '}
          {
            [
              'Discover',
              'Bundle flight',
              'Pay',
              'Get receipt',
              'Reserve ride',
              'Order dinner',
              'Watch stream',
              'Buy merchandise',
            ][step]
          }
        </b>
        <small>
          Inherited allowance · {n(a.origin.quotas[order[step]] * 1000)} req/s ·{' '}
          {a.origin.receipts ? 'Ordered receipts' : 'Delivery at risk'}
        </small>
        <button onClick={() => next((step + 1) % 8)}>
          {step === 7 ? 'Restart journey' : 'Next partner'}
        </button>
      </div>
    </>
  )
}
function Chaos({ a, events, patch, jump, locked }: Props) {
  const [id, pick] = useState(0),
    [region, select] = useState(0),
    [at, seek] = useState(12),
    [length, size] = useState(24),
    [code, type] = useState(''),
    [note, say] = useState('')
  if (a.mode !== 1) return <p>Open Sandbox to schedule failures. Career progress stays separate.</p>
  function load() {
    try {
      const p = code.trim().split('.')
      const next = p.slice(1).map((v) => {
        const [id, region, at, length] = v.split('-').map(Number)
        if (
          !/^\d+-\d+-\d+-\d+$/.test(v) ||
          id >= faults.length ||
          region > 5 ||
          at > 143 ||
          !length ||
          length > 144
        )
          throw Error()
        return { id, region, at, length }
      })
      if (p[0] !== 'AX7' || next.length > 24) throw Error()
      patch({ events: next })
      say('Schedule loaded')
    } catch {
      say('Invalid Atlas schedule')
    }
  }
  return (
    <>
      <Choice name="Fault" options={faults} x={id} set={pick} />
      <Choice name="Affected region" options={regions} x={region} set={select} />
      <Range name="Start tick" x={at} max={143} set={seek} />
      <Range name="Duration in ticks" x={length} min={1} max={144} set={size} />
      <small>
        {stamp(at)} · {length * 5} seconds. The ticket drop affects every market. A partition also
        tests H12 when a seat race overlaps.
      </small>
      <div className="ga-row">
        <button
          disabled={locked || events.length >= 24}
          onClick={() =>
            patch({ events: [...events, { id, region, at, length }].sort((a, b) => a.at - b.at) })
          }
        >
          Add fault
        </button>
        <button disabled={locked} onClick={() => patch({ events: [] })}>
          Clear schedule
        </button>
      </div>
      {events.map((x, j) => (
        <div key={j} className="ga-line">
          <button disabled={locked} onClick={() => jump(x.at)}>
            {stamp(x.at)} · {faults[x.id]} · {regions[x.region]}
          </button>
          <button
            disabled={locked}
            onClick={() => patch({ events: events.filter((_, k) => j !== k) })}
          >
            Remove {j + 1}
          </button>
        </div>
      ))}
      <label>
        Schedule code
        <textarea value={code} onChange={(e) => type(e.target.value)} />
      </label>
      <div className="ga-row">
        <button
          onClick={() =>
            type(
              'AX7' + events.map((x) => '.' + [x.id, x.region, x.at, x.length].join('-')).join(''),
            )
          }
        >
          Generate code
        </button>
        <button disabled={locked} onClick={load}>
          Load schedule
        </button>
      </div>
      <small>{note || 'Keep this code to replay the same faults on another design.'}</small>
    </>
  )
}
export function Panels(props: Props) {
  const { tab, a, c, r, f, d, change, id, select, events, jump, go, locked } = props
  const [market, choose] = useState(2),
    [qty, num] = useState(1)
  const toggle = (key: keyof Design, label: string) => (
    <button aria-label={label} aria-pressed={!!d[key]} onClick={() => change({ [key]: !d[key] })}>
      {d[key] ? '✓' : '○'} {label}
    </button>
  )
  const flag = (
    key: 'replicas' | 'edges' | 'standby' | 'local' | 'purge',
    i: number,
    label: string,
  ) => (
    <button
      aria-label={label}
      aria-pressed={bit(d[key], i)}
      onClick={() => change({ [key]: d[key] ^ (1 << i) })}
    >
      {bit(d[key], i) ? '✓' : '○'} {label}
    </button>
  )
  const region = <Choice name="Region" options={regions} x={id} set={select} />
  const site = f.sites[id],
    invoice = bill(a.origin, d)
  return (
    <div className="at-stack">
      {tab === 1 && (
        <>
          {region}
          <div className="at-box">
            <h3>
              {regions[id]} · {site.ms} ms
            </h3>
            <div className="at-route">
              {[
                'Fans',
                bit(d.edges, id) ? 'Edge' : 'Origin',
                d.fleet[id] + ' API pools',
                bit(d.replicas, id) ? 'Replica' : 'Mumbai DB',
              ].map((x) => (
                <b key={x}>{x}</b>
              ))}
            </div>
            <Range
              name="Regional API pools"
              min={id ? 0 : 1}
              max={3}
              x={d.fleet[id]}
              set={(v) => change({ fleet: d.fleet.map((x, j) => (j === id ? v : x)) })}
            />
            <small>
              Each pool adds 280k/s and three build days. Opening a site takes four more days.
              Replicas take three days and standbys take two.
            </small>
            <div className="ga-row">
              {flag('replicas', id, 'Local replica')}
              {flag('standby', id, 'Warm standby')}
              {flag('edges', id, 'Regional edge')}
            </div>
          </div>
          <Choice
            name="Routing"
            x={d.route}
            options={['Central · Mumbai', 'Nearest healthy', 'Largest fallback']}
            set={(route) => change({ route })}
          />
          <div className="ga-row">
            <button onClick={() => change({ fleet: [2, 2, 2, 2, 2, 2] })}>
              Deploy two pools per region
            </button>
            <button onClick={() => change({ replicas: 63 })}>Replicate to all</button>
            <button onClick={() => change({ standby: 63 })}>Prepare all standbys</button>
          </div>
          <div className="ga-row">
            {toggle('monitor', 'Health probes')}
            {toggle('reroute', 'Automatic failover')}
          </div>
          <p>
            Health probes reduce detection from 65 to 20 seconds. A warm standby buffers requests
            before it takes over. Replicas here contain public inventory. Personal data follows the
            passport.
          </p>
          {regions.map((x, j) => (
            <button key={x} className="ga-line" onClick={() => select(j)}>
              {x} → {regions[f.sites[j].route]}
              <b>{r.maxes[j]} ms peak</b>
            </button>
          ))}
        </>
      )}
      {tab === 2 && (
        <>
          <p>
            A nearby copy avoids a long trip. The ticket price just changed from ₹2,499 to ₹1,999.
            Find old copies before checkout.
          </p>
          <Range
            name="Cache lifetime (seconds)"
            min={5}
            max={600}
            step={5}
            x={d.ttl}
            set={(ttl) => change({ ttl })}
          />
          <div className="ga-row">
            <button onClick={() => change({ edges: 63 })}>Activate all edges</button>
            {toggle('refresh', 'Background refresh')}
            {toggle('shield', 'Origin shield')}
            {toggle('verify', 'Verify checkout')}
          </div>
          {regions.map((x, j) => {
            const v = edge(d, j)
            return (
              <div className="ga-line" key={x}>
                {flag('edges', j, x)}
                <b>
                  {v.hit}% · {v.stale ? 'v42 · ₹2,499' : 'v43 · ₹1,999'}
                </b>
                {flag('purge', j, 'Purge ' + x)}
              </div>
            )
          })}
          <CacheSQL key={sqlKey(d)} {...props} />
        </>
      )}
      {tab === 3 && (
        <>
          <div className="at-box">
            <h3>Emma Fischer · EU-88291</h3>
            <p>
              Fictional customer agreement. Personal copies stay in Frankfurt. Only anonymous logs
              can travel. Restricted backups expire within 30 days.
            </p>
            {stores.map((x, j) => (
              <div key={x} className="ga-line">
                {flag('local', j, x)}
                <b>
                  {bit(d.local, j)
                    ? 'Frankfurt'
                    : j === 5 && d.redact
                      ? 'Anonymous'
                      : regions[[0, 1, 3, 4, 5, 3, 0][j]] + ' · restricted'}
                </b>
              </div>
            ))}
            <div className="ga-row">
              <button onClick={() => change({ local: 127 })}>Keep copies local</button>
              {toggle('redact', 'Redact logs')}
            </div>
            <Range
              name="Retention (days)"
              min={1}
              max={180}
              x={d.retention}
              set={(retention) => change({ retention, erase: false })}
            />
            <button disabled={!!violations(d) || d.erase} onClick={() => change({ erase: true })}>
              Process deletion
            </button>
            <b>{violations(d)} policy violations</b>
            {d.erase && (
              <p>
                Six live copies removed. Backup blocked from restoration and scheduled to expire in{' '}
                {d.retention} days.
              </p>
            )}
          </div>
        </>
      )}
      {tab === 4 && (
        <>
          <Choice
            name="Write strategy"
            options={writers}
            x={d.writer}
            set={(writer) => change({ writer })}
          />
          <Range name="Replication delay (ms)" x={d.lag} max={600} set={(lag) => change({ lag })} />
          <Range
            name="Second buyer delay (ms)"
            x={d.delay}
            max={500}
            set={(delay) => change({ delay })}
          />
          <div className="ga-row">
            {toggle('partition', 'Cut link')}
            {toggle('fence', 'Fence stale writers')}
          </div>
          <p>
            Fencing stops an outdated database from approving a write. During a split, independent
            copies may both sell H12. A synchronous pair has to wait for its peer.
          </p>
          <Race key={[d.writer, d.delay, d.lag, d.partition].join()} {...props} />
        </>
      )}
      {tab === 5 && <Lens {...props} />}
      {tab === 6 && (
        <>
          <Choice name="Market" options={regions} x={market} set={choose} />
          <Range name="Tickets" min={1} max={8} x={qty} set={num} />
          <div className="ga-row">
            {toggle('money', 'Lock original minor units')}
            {toggle('utc', 'Shared UTC launch')}
            {toggle('translate', 'Local language fallback')}
            {toggle('pay', 'Backup payment route')}
            {toggle('keys', 'Reuse payment key')}
          </div>
          <div className="at-box">
            <h3>{markets[market]} · simulated transaction</h3>
            {line('Charged', currency(market, qty * prices[market]))}
            {line(
              'Refund',
              currency(
                market,
                d.money ? qty * prices[market] : Math.round(qty * prices[market] * 1.035),
              ),
            )}
            <p>
              Store the charged amount in integer minor units. Repricing a refund after a fictional
              3.5% exchange rate change returns a different amount.
            </p>
          </div>
          <p>
            One launch instant · 18 June 2027 at 18:30 UTC. These local prices are illustrative.
          </p>
          {regions.map((x, j) =>
            line(
              x + ' · ' + currency(j),
              d.utc
                ? new Date(instant).toLocaleString('en-GB', {
                    timeZone: zones[j],
                    dateStyle: 'short',
                    timeStyle: 'short',
                  })
                : '19 June · 00:00 local',
            ),
          )}
        </>
      )}
      {tab === 7 && (
        <>
          {Object.entries(invoice).map(([x, v]) => line(x, n(v) + ' cr'))}
          {line(
            'Current monthly bill',
            n(Object.values(invoice).reduce((x, y) => x + y, 0)) + ' cr',
          )}
          {line('Peak headroom', n(1500000 - r.cost) + ' cr')}
          <p>
            Transfer is the modeled cost of moving data between sites. Raise the cache hit rate to
            lower it. Every deployment also consumes engineering days.
          </p>
          <button onClick={() => go(2)}>Tune edge policy</button>
        </>
      )}
      {tab === 8 && (
        <>
          <div className="ga-row">
            {toggle('rollback', 'Automatic rollback')}
            {toggle('fence', 'Fence stale writers')}
          </div>
          {line('Peak demand', n(r.peak * 1000) + '/s')}
          {line('Failures so far', n(f.errors))}
          {line('Full replay failures', n(r.errors))}
          {line('Waiting now', n(f.sites.reduce((sum, x) => sum + x.pending, 0)))}
          {line('Pending at finish', n(r.pending))}
          {line('Longest recovery', r.rto + ' s')}
          {line('Duplicate bookings / charges', r.duplicates + ' / ' + r.charges)}
          {line('Lost confirmations', r.lost)}
          {line('Stale responses', n(r.stale))}
          {line('Policy alerts', r.issues)}
          {line('Satisfaction', r.satisfaction + '%')}
          {events.map((e, j) => (
            <button key={j} disabled={locked} onClick={() => jump(e.at)}>
              {stamp(e.at)} · {a.mode === 2 ? 'Unknown event' : faults[e.id]} · {regions[e.region]}
            </button>
          ))}
          <small>
            New protections apply from the selected tick. Rewind to prevent an earlier failure.
          </small>
        </>
      )}
      {tab === 9 && <Chaos {...props} />}
    </div>
  )
}
