import { useState, useEffect, useRef } from 'react'
import { Gauge, SlidersHorizontal, Download, Printer, X } from 'lucide-react'
import {
  bounds,
  choices,
  cachePreset,
  cases,
  validCache,
  type CachePolicy,
  type Timings,
} from './cachePolicy'
import { sku, pct, type CacheRun, type CustomCache } from './cacheModel'
import { summarize } from '../benchmark/experiment'
import { downloadJSON } from './projects'
import { ms } from './tracing'

export const fmt = (v: number) => v.toLocaleString('en-US')
export const mb = (v: number) => +(v / 1024).toFixed(2) + ' MB'
export const rupees = (v: number) => '₹' + v.toLocaleString('en-IN')
export function Measures({ timing, set }: { timing?: Timings; set: (v?: Timings) => void }) {
  const active = useRef<AbortController | null>(null)
  const [data, store] = useState(timing),
    [state, show] = useState(''),
    [busy, working] = useState(false)
  useEffect(() => () => active.current?.abort(), [])
  async function start() {
    const abort = new AbortController()
    active.current = abort
    working(true)
    show('Starting DuckDB on this device…')
    const timer = setTimeout(() => abort.abort(), 120000)
    try {
      const { benchmark } = await import('../benchmark/engine')
      abort.signal.throwIfAborted()
      const r = await benchmark(
        { rows: 100000, hits: 100, rounds: 3 },
        (v) => show(v.label),
        abort.signal,
      )
      store({
        engine: r.engine,
        scan: summarize(r.samples.scan).median,
        index: summarize(r.samples.index).median,
        cache: summarize(r.samples.cache).median,
        setup: r.setupMs,
        prefill: r.prefillMs,
      })
      show(r.checked + ' local lookups verified.')
    } catch (e) {
      show(abort.signal.aborted ? 'Measurement stopped.' : String(e))
    } finally {
      clearTimeout(timer)
      working(false)
      active.current = null
    }
  }
  return (
    <>
      <p>
        100,000 generated products, 20 repeated keys and three timed rounds. The first run loads
        about 36 MB of local DuckDB code.
      </p>
      <button className="btn" onClick={() => (busy ? active.current?.abort() : start())}>
        <Gauge />
        {busy ? 'Cancel measurement' : 'Measure on my device'}
      </button>
      <p role="status">{state}</p>
      {data && (
        <>
          <table>
            <tbody>
              {(
                [
                  ['Table scan', data.scan],
                  ['Indexed read', data.index],
                  ['Memory hit', data.cache],
                  ['Catalog setup', data.setup],
                  ['Cache fill', data.prefill],
                ] as const
              ).map(([k, n]) => (
                <tr key={k}>
                  <td>{k}</td>
                  <td>{n.toFixed(4)} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            DuckDB {data.engine} · Median per lookup, setup and fill totals. Apply the index and hit
            timings rounded up to whole milliseconds. Parallel capacity stays simulated.
          </p>
          <button className="btn" onClick={() => set(data)}>
            Use measured timings
          </button>
        </>
      )}
      {timing && (
        <button className="btn" onClick={() => set()}>
          Use simulated timings
        </button>
      )}
    </>
  )
}
export function CacheControls({
  p,
  set,
  run,
  busy,
  save,
  custom,
  lesson,
  change,
}: {
  p: CachePolicy
  set: (p: CachePolicy) => void
  run: (i: number) => void
  busy: boolean
  save?: (p: CachePolicy) => void
  custom?: CustomCache
  lesson: number
  change: (i: number) => void
}) {
  const [tab, view] = useState('Policy')
  const field = (k: keyof typeof choices, name: string) => (
    <label className="lp-field">
      {name}
      <select value={p[k]} onChange={(e) => set({ ...p, [k]: e.target.value })}>
        {choices[k].map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  )
  const range = (k: keyof typeof bounds, name: string, unit = ' ms') => {
    const [min, max, step] = bounds[k]
    return (
      <label className="lp-field">
        <span>
          {name}
          <b>
            {fmt(p[k])}
            {unit}
          </b>
        </span>
        <input
          type="range"
          aria-label={name}
          min={min}
          max={max}
          step={step}
          value={p[k]}
          onChange={(e) => set({ ...p, [k]: e.target.valueAsNumber })}
        />
      </label>
    )
  }
  const flag = (
    k: 'share' | 'guard' | 'replay' | 'verify' | 'coordinate' | 'retry',
    name: string,
  ) => (
    <label className="ca-toggle">
      <input type="checkbox" checked={p[k]} onChange={() => set({ ...p, [k]: !p[k] })} />
      {name}
    </label>
  )
  return (
    <aside className="lp-controls">
      {custom ? (
        <>
          <h2>{custom.name}</h2>
          <p>
            Replay {custom.at.length} Studio arrivals over 32 products. Initial coverage{' '}
            {custom.hits}%. Control connections set opening defaults.
          </p>
        </>
      ) : (
        <label className="lp-field">
          Challenge
          <select aria-label="Challenge" value={lesson} onChange={(e) => change(+e.target.value)}>
            {cases.map(([name], i) => (
              <option key={name} value={i}>
                {i + 1} · {name}
              </option>
            ))}
          </select>
        </label>
      )}
      <h2>
        <SlidersHorizontal />
        Plan a change
      </h2>
      <div className="lp-row lp-tabs">
        {['Policy', 'Refresh', 'Writes', 'Measure'].map((k) => (
          <button key={k} aria-pressed={tab === k} onClick={() => view(k)}>
            {k}
          </button>
        ))}
      </div>
      <div className="lp-row ca-presets">
        {['Original', 'Shared read', 'Protected'].map((k, i) => (
          <button className="btn" key={k} onClick={() => set(cachePreset(lesson, i))}>
            {k}
          </button>
        ))}
      </div>
      {tab === 'Policy' ? (
        <>
          {field('read', 'Read strategy')}
          <p>
            {p.read === 'Cache-aside'
              ? 'On a miss the API loads the product and saves a copy.'
              : 'The cache handles the lookup and fills itself on a miss.'}
          </p>
          {field('topology', 'Cache layers')}
          {range('ttl', 'Time to live')}
          {range('jitter', 'TTL jitter', '%')}
          {range('memory', 'Total memory', ' MB')}
          {field('eviction', 'Evict when full')}
          <p>
            {
              {
                LRU: 'Remove the least recently used entry.',
                LFU: 'Remove the least frequently used entry.',
                FIFO: 'Remove the oldest entry first.',
                Random: 'A repeatable draw picks an entry.',
                'No eviction': 'Decline new fills when full.',
              }[p.eviction]
            }
          </p>
          {flag('share', 'Share a refresh per key')}
        </>
      ) : tab === 'Refresh' ? (
        <>
          {flag('share', 'Share a refresh per key')}
          {flag('coordinate', 'Coordinate across servers')}
          <p>
            One caller loads the value. Others wait for that result. A lease limits how long other
            servers wait before starting their own refresh.
          </p>
          {p.coordinate && range('lease', 'Lease duration')}
          {flag('retry', 'Retry a failed refresh')}
          {range('stale', 'Serve stale for')}
          {range('early', 'Refresh early by')}
          <p>
            Early refresh starts on access. A grace period allows an expired copy while a
            replacement loads.
          </p>
          {range('warm', 'Preload top keys', '')}
          {!!p.warm && (
            <>
              {range('lead', 'Start before midnight')}
              {range('pace', 'Warming budget', '/s')}
            </>
          )}
          {range('seed', 'Random seed', '')}
        </>
      ) : tab === 'Writes' ? (
        <>
          {field('write', 'Write strategy')}
          <p>
            {p.write === 'Write-through'
              ? 'Commit and replace all copies together.'
              : p.write === 'Write-behind'
                ? 'Acknowledge the cached change before the database commits. A writer crash can lose it.'
                : 'Commit to the database first. Invalidation decides which copies to remove.'}
          </p>
          {p.write === 'Write-behind' && range('delay', 'Persistence delay')}
          {p.write !== 'Write-through' && (
            <>
              {field('invalidate', 'Invalidation')}
              {p.invalidate === 'Event channel' && (
                <>
                  {range('lag', 'Delivery delay')}
                  {flag('replay', 'Replay missed messages')}
                </>
              )}
            </>
          )}
          {flag('guard', 'Reject older versions')}
          {flag('verify', 'Validate checkout')}
          <p>
            Version checks use information already delivered to the cache. Checkout validation
            checks the current price and reserves stock together.
          </p>
        </>
      ) : null}
      <div hidden={tab !== 'Measure'} className="ca-measure">
        <Measures timing={p.timing} set={(timing) => set({ ...p, timing })} />
      </div>
      <div className="ca-apply">
        <p>
          Draft · {p.timing ? 'Device timings' : 'Simulated times'} · Same arrivals from the start.
        </p>
        <div className="lp-row">
          {[1, 2].map((i) => (
            <button
              key={i}
              className={'btn ' + (i === 1 ? 'primary' : '')}
              onClick={() => run(i)}
              disabled={busy || !validCache(p)}
            >
              Run as {'ABC'[i]}
            </button>
          ))}
        </div>
        {save && (
          <button className="btn" onClick={() => save(p)}>
            Save cache to design
          </button>
        )}
      </div>
    </aside>
  )
}

export function CacheReport({
  runs,
  k,
  close,
  pins,
}: {
  runs: (CacheRun | null)[]
  k: number
  close: () => void
  pins: string[]
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = dialog.current!
    d.showModal()
    return () => d.close()
  }, [])
  const list = runs.flatMap((r, i) => (r ? [{ ...r, branch: 'ABC'[i] }] : []))
  const { lesson, custom } = list[0].input,
    title = custom?.name ?? cases[lesson][0]
  const rows: [string, (r: CacheRun) => string | number][] = [
    ['Fresh hits', (r) => pct(r.stats.fresh)],
    ['On time', (r) => pct(r.stats.onTime)],
    ['P95', (r) => ms(r.stats.p95)],
    ['Database reads', (r) => fmt(r.stats.queries)],
    ['Peak starts / s', (r) => fmt(r.stats.peakRate)],
    ['Duplicate reads', (r) => fmt(r.stats.dup) + ' · ' + pct(r.stats.duplicates)],
    ['Joined refresh', (r) => fmt(r.stats.joined)],
    ['Grace period', (r) => fmt(r.stats.grace)],
    ['Stale replies', (r) => r.stats.stale],
    ['Old fills blocked', (r) => r.stats.prevented],
    ['Peak memory', (r) => mb(r.stats.peak)],
    ['Evictions', (r) => r.stats.evicted],
    ['Refused fills', (r) => r.stats.refused],
    ['Failed replies', (r) => r.stats.errors],
    ['Lost writes', (r) => r.stats.lost],
    ['Wrong charges', (r) => r.stats.incorrect],
    ['Oversold', (r) => r.stats.oversold],
  ]
  if (lesson === 2) rows.push(['Fresh after shift', (r) => pct(r.stats.after)])
  if (lesson === 4) rows.push(['Wave drained in', (r) => ms(r.stats.recovery)])
  return (
    <dialog
      className="lp-report tr-report ca-report"
      ref={dialog}
      aria-labelledby="ca-title"
      onCancel={close}
    >
      <div className="lp-row">
        <h2 id="ca-title">Cache report</h2>
        <button className="icon" aria-label="Close report" onClick={close}>
          <X />
        </button>
      </div>
      <h3>{title}</h3>
      <p>
        Simulation · {fmt(list[0].stats.total)} matching arrivals · {sku(k)} ·{' '}
        {custom ? 'Studio workload' : cases[lesson][1]}
      </p>
      <table>
        <thead>
          <tr>
            <th>Full replay</th>
            {list.map((r) => (
              <th key={r.branch}>
                {r.branch} {custom ? '' : r.stats.won ? '· Passed' : '· Review'}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, get]) => (
            <tr key={name}>
              <td>{name}</td>
              {list.map((r) => (
                <td key={r.branch}>{get(r)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        A fresh hit returns a current, unexpired copy. A duplicate starts a lookup while another for
        that key is outstanding. P95 covers successful replies. Late or failed replies miss the 500
        ms goal.
      </p>
      <h3>Policies and evidence</h3>
      {list.map(({ branch, input, reads, service, hit, visits }) => (
        <p key={branch}>
          {branch} · {input.p.topology} · {input.p.eviction} · {ms(input.p.ttl)} TTL ·{' '}
          {input.p.jitter}% jitter ·{' '}
          {input.p.coordinate
            ? 'Coordinated'
            : input.p.share
              ? 'Shared reads'
              : 'Independent reads'}{' '}
          · {input.p.write} · {input.p.invalidate} ·{' '}
          {input.p.timing ? 'Device inputs' : 'Simulated'} {service}/{hit} ms ·{' '}
          {reads.filter((q) => q.k === k).length} reads and{' '}
          {visits.filter((v) => v.k === k && v.v && v.v !== v.truth).length} stale replies for{' '}
          {sku(k)}.
        </p>
      ))}
      {pins.map((v) => (
        <p key={v}>{v}</p>
      ))}
      <button
        className="btn primary"
        onClick={() =>
          downloadJSON(
            {
              model: 'benchrift-cache-1',
              title,
              simulated: true,
              pins,
              selected: sku(k),
              runs: list.map(({ branch, input, stats, events, reads, visits }) => ({
                branch,
                input,
                stats,
                events: events.filter((v) => v.k === k && !v.touch),
                reads: reads.filter((v) => v.k === k),
                visits: visits.filter((v) => v.k === k),
              })),
            },
            'benchrift-cache-report',
          )
        }
      >
        <Download />
        Export report
      </button>
      <button className="btn" onClick={() => window.print()}>
        <Printer />
        Print / PDF
      </button>
    </dialog>
  )
}
