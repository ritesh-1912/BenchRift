import { useState, useEffect, useRef, useMemo } from 'react'
import { SlidersHorizontal, Download, Printer, X, ArrowRight } from 'lucide-react'
import { Range } from './Parts'
import {
  initial,
  investigations,
  modes,
  limits,
  schemes,
  keys,
  shard,
  faults,
  forecast,
  rowMB,
  rounded,
  rowsPerHalf,
  segment,
  type Config,
  type Mission,
  type Fault,
} from './shardPlan'
import type { Migration } from './migration'
import { downloadJSON } from './projects'
export const fmt = (v: number) => v.toLocaleString('en-US')
export const ms = (v: number) => (v < 0 ? '–' : fmt(v) + ' ms')
export const tone = (n: number) =>
  [
    'var(--purple)',
    'var(--blue)',
    'var(--cache)',
    'var(--scan)',
    'var(--sd-pink)',
    'var(--sd-gold)',
  ][n]
export function normalize(m: Mission) {
  const owners = forecast(m).owners
  const source = owners[m.parts[0]]
  const parts = m.parts.filter((h) => owners[h] === source)
  const dest = m.dest >= m.p.shards || m.dest === source ? (source === 0 ? 1 : 0) : m.dest
  return { ...m, parts, dest }
}
type Props = {
  run: Migration
  input: Mission
  set: (v: Mission) => void
  at: number
  busy: boolean
  launch: (i: number) => void
  lesson: (i: number) => void
  save?: (p: Config) => void
}
export function Panel({ run, input, set, at, busy, launch, lesson, save }: Props) {
  const [tab, select] = useState('Plan'),
    [fault, choose] = useState<Fault['kind']>('Worker crash')
  const { p, custom, parts, dest } = input
  const edit = (patch: Partial<Config>, free = false) =>
    set(normalize({ ...input, p: { ...p, ...patch }, free: input.free || free }))
  const range = (key: keyof typeof limits, title: string, unit = '', free = false) => {
    const [min, max, step] = limits[key]
    return (
      <Range
        key={key}
        label={title}
        min={min}
        max={max}
        step={step}
        value={p[key]}
        unit={unit}
        change={(v) => edit({ [key]: v }, free)}
      />
    )
  }
  const flag = (
    key: 'verify' | 'fence' | 'adaptive' | 'dedupe' | 'checkpoint' | 'prune',
    title: string,
  ) => (
    <label className="sd-check">
      <input type="checkbox" checked={p[key]} onChange={(e) => edit({ [key]: e.target.checked })} />
      {title}
    </label>
  )
  const menu = (key: 'mode' | 'scheme' | 'key', title: string, list: readonly string[]) => (
    <label className="lp-field">
      {title}
      <select value={p[key]} onChange={(e) => edit({ [key]: e.target.value })}>
        {list.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
    </label>
  )
  const preview = useMemo(() => forecast(input), [input])
  const source = preview.owners[parts[0]]
  const space = Math.max(...preview.after.rows, ...preview.before.rows) * rowMB > p.storage
  const mb = rounded(parts.length * rowsPerHalf(p) * rowMB)
  const lessonTwo = input.lesson === 1,
    query = input.lesson === 3
  const placement = (
    <>
      {menu('scheme', 'Partition strategy', schemes)}
      {p.scheme !== 'Directory' && menu('key', 'Shard key', keys)}
      <p>
        {p.scheme === 'Directory'
          ? 'A directory records the owner of each customer group.'
          : p.scheme === 'Range'
            ? 'Nearby values go together. A busy city can overload a single machine.'
            : p.scheme === 'Hybrid'
              ? 'Subdivide by city and customer group so a promotion can reach several shards.'
              : p.scheme === 'Hash'
                ? 'Each key gets a repeatable number. Divide by the shard count and use the remainder.'
                : 'Walk clockwise to the next of 32 positions per shard.'}
      </p>
    </>
  )
  return (
    <aside className="lp-controls">
      {custom ? (
        <p>
          {custom.name} · One second of Studio traffic repeated for 30 s. Capacities below are
          simulated.
        </p>
      ) : (
        <label className="lp-field">
          Challenge
          <select
            aria-label="Challenge"
            value={input.lesson}
            onChange={(e) => lesson(+e.target.value)}
          >
            {investigations.map(([s], i) => (
              <option value={i} key={s}>
                {i + 1} · {s}
              </option>
            ))}
          </select>
        </label>
      )}
      <h2>
        <SlidersHorizontal /> Migration draft
      </h2>
      <div className="lp-row lp-tabs">
        {['Plan', 'Cluster', 'Faults'].map((s) => (
          <button key={s} aria-pressed={tab === s} onClick={() => select(s)}>
            {s}
          </button>
        ))}
      </div>
      {tab === 'Plan' ? (
        <>
          <div className="lp-row">
            {['Original', 'Pause', 'Live'].map((s, i) => (
              <button
                key={s}
                className="btn"
                onClick={() => {
                  const base = initial(input.lesson, i)
                  set(normalize({ ...base, custom }))
                }}
              >
                {lessonTwo
                  ? ['City', 'Range', 'Hybrid'][i]
                  : query
                    ? ['Original', 'Scan all', 'Targeted'][i]
                    : s}
              </button>
            ))}
          </div>
          {lessonTwo ? (
            placement
          ) : query ? (
            <>
              {flag('prune', 'Use the customer directory')}
              <p>
                Ask just the owner for each customer report. Without a directory, all shards must
                reply.
              </p>
            </>
          ) : (
            <>
              {menu('mode', 'Migration strategy', modes)}
              <p>
                {
                  [
                    'Copy once. New writes can be missing after the switch.',
                    'Hold incoming writes to the moving group until the transfer finishes.',
                    'Record live changes, apply them to the new copy, then briefly pause writes to finish.',
                    'Confirm each new change on both machines. A slow destination can hold up customers.',
                  ][modes.indexOf(p.mode)]
                }
              </p>
              <label className="lp-field">
                Destination
                <select value={dest} onChange={(e) => set({ ...input, dest: +e.target.value })}>
                  {preview.before.rows.map((_, i) => (
                    <option key={i} disabled={source === i} value={i}>
                      Shard {shard(i)}
                    </option>
                  ))}
                </select>
              </label>
              {range('speed', 'Copy speed', ' MB/s')}
              {p.mode === 'Live CDC' && range('replay', 'Apply changes', '/s')}
              {flag('verify', 'Verify before switching')}
              {flag('fence', 'Block stale writers')}
              <details>
                <summary>Transfer and recovery</summary>
                {flag('adaptive', 'Slow copying under pressure')}
                {flag('checkpoint', 'Resume at checkpoint')}
                {flag('dedupe', 'Ignore repeated events')}
                {range('batch', 'Batch per worker', ' rows')}
                {range('workers', 'Parallel workers')}
                {range('bandwidth', 'Network limit', ' MB/s')}
                {range('delay', 'Log delivery', ' ms')}
                {range('threshold', 'Freeze below', ' changes')}
                {range('hold', 'Retain old copy', ' ms')}
              </details>
            </>
          )}
        </>
      ) : tab === 'Cluster' ? (
        <>
          {!lessonTwo && placement}
          <p>
            Changing the workload or infrastructure enters free play. Choose a preset to return to
            the guided data.
          </p>
          {range('shards', 'Shard count', '', true)}
          {range('rows', 'Customer records', '', true)}
          {range('capacity', 'Capacity per shard', '/s', true)}
          {range('storage', 'Storage per shard', ' MB', true)}
          {!custom && range('rate', 'Traffic', '/s', true)}
          {range('writes', 'Write share', '%', true)}
          {!custom && !lessonTwo && !query && range('hot', 'Group 42 traffic', '/s', true)}
        </>
      ) : (
        <>
          <p>
            Pause the replay at the desired time. Schedule a fault or roll back to a retained copy.
            Start a run to apply the draft.
          </p>
          <select
            aria-label="Failure action"
            value={fault}
            onChange={(e) => choose(e.target.value as Fault['kind'])}
          >
            {faults.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <button
            className="btn"
            disabled={busy || input.faults.length >= 12}
            onClick={() =>
              set({
                ...input,
                free: true,
                faults: [...input.faults, { at, kind: fault }].sort((a, b) => a.at - b.at),
              })
            }
          >
            Schedule at {ms(at)}
          </button>
          {input.faults.map((a, i) => (
            <div key={i} className="sd-row">
              <small>
                {ms(a.at)} · {a.kind}
              </small>
              <button
                className="icon"
                aria-label={'Remove fault ' + (i + 1)}
                onClick={() =>
                  set({ ...input, free: true, faults: input.faults.filter((_, j) => j !== i) })
                }
              >
                <X />
              </button>
            </div>
          ))}
          <p>
            Worker crashes last 800 ms. Outages and delayed delivery last 1 s. A pause lasts 1.5 s.
            Switch interruption adds 500 ms. Stale routing lasts 600 ms from the later of the switch
            and this event.
          </p>
        </>
      )}
      <div className="sd-preview">
        <div className="sd-row">
          <strong>Preview</strong>
          <small>{input.free || custom ? 'Free play' : 'Guided'}</small>
        </div>
        {!!parts.length && (
          <>
            <b>
              {shard(source)} <ArrowRight /> {shard(dest)} · {mb} MB
            </b>
            <small>
              {parts.slice(0, 5).map(segment).join(' · ')}
              {parts.length > 5 ? ' …' : ''} · {fmt(parts.length * rowsPerHalf(p))} rows
            </small>
          </>
        )}
        {preview.after.load.map((v, n) => (
          <div key={n} className="sd-rate">
            <b style={{ color: tone(n) }}>{shard(n)}</b>
            <span>
              <i
                style={{
                  width: Math.min(100, (100 * v) / p.capacity) + '%',
                  background: v > p.capacity ? 'var(--scan)' : tone(n),
                }}
              />
            </span>
            <small>
              {fmt(preview.before.load[n])} → {fmt(v)}/s
            </small>
          </div>
        ))}
        <small>
          {space
            ? 'Increase storage before copying.'
            : query && !p.prune
              ? 'Primary lookups only. Reports also reach other shards.'
              : 'Projected demand once all selected rows move.'}
        </small>
      </div>
      <div className="lp-row">
        <button className="btn primary" disabled={busy} onClick={() => launch(1)}>
          Run as B
        </button>
        <button className="btn" disabled={busy} onClick={() => launch(2)}>
          Run as C
        </button>
      </div>
      <button className="btn" onClick={() => set(run.input)}>
        Discard draft
      </button>
      {save && (
        <button className="btn" onClick={() => save(p)}>
          Save shard policy
        </button>
      )}
    </aside>
  )
}
export function ShardReport({ runs, close }: { runs: (Migration | null)[]; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  const entries = runs.flatMap((run, i) => (run ? [{ ...run, branch: 'ABC'[i] }] : []))
  const rows: [string, (r: Migration['stats']) => number | string][] = [
    ['Calls', (s) => fmt(s.requests)],
    ['P95 · replies', (s) => ms(s.overall)],
    ['On time · final 3 s', (s) => s.onTime + '%'],
    ['Peak queue', (s) => fmt(s.peak)],
    ['Waiting at end', (s) => s.pending],
    ['Transfer time', (s) => ms(s.cut - 1000)],
    ['Copied MB', (s) => s.transferred],
    ['Write pause', (s) => ms(s.paused)],
    ['Verified at', (s) => ms(s.verified)],
    ['Writes left behind', (s) => s.lost],
    ['Stale customers', (s) => s.stale],
    ['Invalid receipts', (s) => s.invalid],
    ['Duplicate changes', (s) => s.duplicates],
    ['Ownership conflicts', (s) => s.conflicts],
    ['Reports · shards', (s) => s.fanout || '–'],
    ['Report P95', (s) => ms(s.p95 || -1)],
  ]
  return (
    <dialog
      ref={ref}
      className="lp-report tr-report sd-report"
      onCancel={close}
      aria-labelledby="sd-title"
    >
      <div className="lp-row">
        <h2 id="sd-title">Migration report</h2>
        <button className="icon" onClick={close} aria-label="Close report">
          <X />
        </button>
      </div>
      <h3>{entries[0].input.custom?.name ?? investigations[entries[0].input.lesson][0]}</h3>
      {entries.map((r) => (
        <p key={r.branch}>
          {r.branch} ·{' '}
          {r.input.lesson === 1
            ? r.input.p.scheme
            : r.input.lesson === 3
              ? r.input.p.prune
                ? 'Targeted'
                : 'All shards'
              : r.input.p.mode}{' '}
          · {r.input.free || r.input.custom ? 'Free play' : r.stats.won ? 'Passed' : 'Review'}
        </p>
      ))}
      <table>
        <thead>
          <tr>
            <th>Simulation</th>
            {entries.map((r) => (
              <th key={r.branch}>{r.branch}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([n, read]) => (
            <tr key={n}>
              <td>{n}</td>
              {entries.map((r) => (
                <td key={r.branch}>{read(r.stats)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Each run starts from zero. P95 covers completed calls. The final three seconds include calls
        still waiting. A missing receipt is a confirmed order absent at its current owner. A
        retained backup is allowed.
      </p>
      <button
        className="btn primary"
        onClick={() =>
          downloadJSON(
            {
              model: 'benchrift-migration-1',
              simulated: true,
              runs: entries.map(({ input, branch, events, stats, changes }) => ({
                input,
                branch,
                events,
                stats,
                changes,
              })),
            },
            'benchrift-migration',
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
