import { useMemo, useState, type CSSProperties } from 'react'
import {
  ArrowRight,
  Database,
  Network,
  ReceiptText,
  Activity,
  Check,
  TriangleAlert,
  Layers3,
} from 'lucide-react'
import {
  forecast,
  group,
  rowsPerHalf,
  segment,
  shard,
  rowMB,
  rounded,
  units,
  city,
  cities,
  type Mission,
} from './shardPlan'
import { asha, type Migration, type Frame } from './migration'
import { fmt, ms, tone } from './ShardControls'
type Props = {
  run: Migration
  f: Frame
  draft: Mission
  set: (m: Mission) => void
  seek: (at: number) => void
  open: (tab: string) => void
  pause: () => void
}
const name = (n: number) => 'Shard ' + shard(n)
export const progress = (r: Migration, f: Frame) =>
  r.total ? Math.floor((f.cursor * 100) / r.total) : 0
function Tiles({ run, f, draft, set, pause }: Props) {
  const [mode, show] = useState('Traffic')
  const [focus, inspect] = useState(82),
    [split, expand] = useState<number[]>([])
  const [message, say] = useState(''),
    [multi, select] = useState(false)
  const p = run.input.p,
    selected = draft.parts
  const plan = useMemo(() => forecast(draft), [draft])
  const actual = f.switched ? run.plan.next : run.plan.owners
  const half = rowsPerHalf(p)
  const server = actual[focus]
  const inFlight = run.input.parts
  const cells = units.filter(
    (h) =>
      h % 2 === 0 ||
      split.includes(group(h)) ||
      actual[h] !== actual[h - 1] ||
      plan.owners[h] !== plan.owners[h - 1] ||
      selected.includes(h) !== selected.includes(h - 1),
  )
  const list = (h: number) => (h % 2 || cells.includes(h + 1) ? [h] : [h, h + 1])
  const selectedCell = cells.includes(focus) ? focus : focus - 1
  const rows = list(selectedCell)
  const missed = useMemo(() => {
    const counts = new Map<number, number>()
    for (const c of run.changes)
      if (
        c.ack >= 1000 &&
        c.ack <= f.at &&
        c.written === run.source &&
        (c.copied < 0 || c.copied > f.at)
      )
        counts.set(c.h, (counts.get(c.h) ?? 0) + 1)
    return counts
  }, [run, f.at])
  const count = (arr: number[]) => arr.reduce((sum, h) => sum + run.plan.counts[h], 0)
  const lag = (arr: number[]) => arr.reduce((sum, h) => sum + (missed.get(h) ?? 0), 0)
  function stage(h: number, target?: number) {
    pause()
    inspect(h)
    say('')
    const src = plan.owners[h]
    const range = list(h)
    if (target === src || (target !== undefined && target >= draft.p.shards)) {
      say('Choose a different destination in the draft.')
      return
    }
    const keep = selected.length > 0 && plan.owners[selected[0]] === src
    const parts =
      target !== undefined && keep && selected.includes(h)
        ? selected
        : multi && keep
          ? selected.includes(h)
            ? selected.filter((i) => !range.includes(i))
            : [...new Set([...selected, ...range])]
          : range
    const dest = target ?? (src === draft.dest ? (src ? 0 : 1) : draft.dest)
    set({ ...draft, parts, dest })
    say(
      parts.length
        ? 'Draft · ' +
            fmt(parts.length * rowsPerHalf(draft.p)) +
            ' rows from ' +
            shard(src) +
            ' to ' +
            shard(dest)
        : 'Draft cleared',
    )
  }
  const selectedSplit = split.includes(group(selectedCell)) || rows.length === 1
  const lo = selectedCell - (selectedCell % 2)
  return (
    <>
      <div className="sd-row sd-pin">
        <div className="lp-row lp-tabs">
          {['Storage', 'Traffic', 'Consistency'].map((s) => (
            <button key={s} aria-pressed={s === mode} onClick={() => show(s)}>
              {s}
            </button>
          ))}
        </div>
        <label className="sd-check">
          <input type="checkbox" checked={multi} onChange={(e) => select(e.target.checked)} />
          Select multiple
        </label>
      </div>
      <div className="sd-grid">
        {f.traffic.map((income, n) => {
          const setOf = cells.filter((h) => actual[h] === n),
            load = income * 10,
            stress = load / p.capacity
          const down = (f.sourceDown && n === run.source) || (f.destDown && n === run.input.dest)
          const exact = units.filter((h) => actual[h] === n).length * half
          const mb = rounded(
            exact * rowMB +
              (n === run.input.dest &&
              !f.switched &&
              (run.stats.rollback < 0 || f.at < run.stats.rollback)
                ? f.cursor * rowMB
                : n === run.source && f.switched && !f.retired
                  ? run.total * rowMB
                  : 0),
          )
          const color = tone(n)
          return (
            <div
              className="sd-node"
              key={n}
              style={{ '--t': color } as CSSProperties}
              onDragOver={(e) => {
                if (e.dataTransfer.types.includes('application/x-shard')) e.preventDefault()
              }}
              onDrop={(e) => {
                e.preventDefault()
                const text = e.dataTransfer.getData('application/x-shard')
                if (text && cells.includes(+text)) stage(+text, n)
              }}
            >
              <div className="sd-row">
                <h2>
                  <Database />
                  {name(n)}
                </h2>
                <small className={down || stress > 1 ? 'lp-red' : 'lp-green'}>
                  {down
                    ? 'Offline'
                    : stress > 1
                      ? 'Overloaded'
                      : f.waiting[n]
                        ? 'Draining'
                        : 'Healthy'}
                </small>
              </div>
              <div className="sd-row">
                <strong>
                  {mode === 'Storage'
                    ? fmt(mb) + ' MB'
                    : mode === 'Consistency'
                      ? fmt(lag(setOf.flatMap(list))) + ' behind'
                      : fmt(load) + '/s'}
                </strong>
                <small>{rounded(stress * 100)}% load</small>
              </div>
              <div className="sd-meter">
                <i
                  style={{
                    width: Math.min(100, stress * 100) + '%',
                    background: stress > 1 ? 'var(--scan)' : color,
                  }}
                />
              </div>
              <div className="sd-cells">
                {setOf.map((h) => {
                  const range = list(h),
                    busy = count(range),
                    diff = lag(range),
                    marked = range.some((i) => selected.includes(i)),
                    moving = range.some((i) => inFlight.includes(i))
                  const title = range.length > 1 ? String(group(h)).padStart(2, '0') : segment(h)
                  const highlight =
                    mode === 'Traffic' ? busy >= 100 : mode === 'Consistency' ? diff > 0 : false
                  return (
                    <button
                      type="button"
                      key={h}
                      className={
                        'sd-tile' +
                        (highlight ? ' warm' : '') +
                        (moving && f.at >= 1000 && !f.switched && f.cursor ? ' copying' : '')
                      }
                      aria-pressed={marked}
                      aria-label={
                        'Group ' +
                        title +
                        ' on ' +
                        shard(n) +
                        ' · ' +
                        busy +
                        ' requests per second · ' +
                        diff +
                        ' missing updates'
                      }
                      title={title + ' · ' + busy + '/s · ' + fmt(half * range.length) + ' rows'}
                      draggable
                      onDragStart={(e) => {
                        pause()
                        e.dataTransfer.setData('application/x-shard', String(h))
                      }}
                      onClick={() => stage(h)}
                    >
                      {title}
                    </button>
                  )
                })}
              </div>
              <div className="sd-row">
                <small>{fmt(exact)} rows</small>
                <small>{fmt(f.waiting[n])} queued</small>
              </div>
            </div>
          )
        })}
      </div>
      <div className="sd-inspect">
        <div className="sd-row">
          <h2>
            <Layers3 />
            Group {rows.length === 1 ? segment(selectedCell) : group(selectedCell)} ·{' '}
            {cities[city(selectedCell)]}
          </h2>
          <div className="lp-row">
            <button
              className="btn"
              disabled={
                selectedSplit &&
                (plan.owners[lo] !== plan.owners[lo + 1] || actual[lo] !== actual[lo + 1])
              }
              onClick={() => {
                const g = group(selectedCell)
                expand(selectedSplit ? split.filter((v) => v !== g) : [...split, g])
                inspect(lo)
                const owner = plan.owners[lo]
                set({
                  ...draft,
                  parts: selectedSplit ? [lo, lo + 1] : [lo],
                  dest: draft.dest === owner ? (owner === 0 ? 1 : 0) : draft.dest,
                })
                say(
                  selectedSplit
                    ? 'Both halves selected as one group.'
                    : 'First half selected. Choose either half to move it separately.',
                )
              }}
            >
              {selectedSplit ? 'Merge halves' : 'Split group'}
            </button>
            <button
              className="btn"
              onClick={() => {
                set({ ...draft, parts: [] })
                say('Selection cleared.')
              }}
            >
              Clear
            </button>
          </div>
        </div>
        <p>
          {name(server)} · {fmt(half * rows.length)} rows · {rounded(half * rows.length * rowMB)} MB
          · {fmt(count(rows))} primary requests/s · {lag(rows)} pending or missing changes
        </p>
        <small role="status">
          {message ||
            'Drag a tile to a shard, or select it and choose Destination. Stripes mark copying. Outlines show your draft.'}
        </small>
      </div>
    </>
  )
}
function Timeline({ run, f, seek }: Props) {
  const s = run.stats
  return (
    <div className="sd-pad">
      <div className="sd-row">
        <h2>
          <Activity /> {f.phase}
        </h2>
        <small>
          {fmt(f.cursor)} / {fmt(run.total)} snapshot rows
        </small>
      </div>
      <div className="sd-meter">
        <i style={{ width: progress(run, f) + '%' }} />
      </div>
      <div className="sd-metrics">
        {[
          ['Data sent', f.bytes + ' MB'],
          ['Awaiting replay', f.lag],
          ['Write pause', ms(f.paused)],
        ].map(([label, v]) => (
          <div key={label}>
            <small>{label}</small>
            <b>{v}</b>
          </div>
        ))}
      </div>
      <p>
        Capture changes while copying. Once the log is short enough, hold writes briefly, apply the
        remaining changes, verify and switch the directory. A stale writer must ask the new owner.
      </p>
      <div className="sd-log">
        {run.events.map((e, i) => (
          <button key={i} aria-pressed={e.at === f.at} onClick={() => seek(e.at)}>
            <small>{ms(e.at)}</small>
            {e.label}
          </button>
        ))}
        {!run.events.length && (
          <p>This scenario compares placement or query routing. No records move.</p>
        )}
      </div>
      <p>
        Checkpoint restarts · {s.restarts} · Change events applied · {fmt(s.log)} · Ownership
        conflicts · {s.conflicts}
      </p>
    </div>
  )
}
function Orders({ run, f, seek }: Props) {
  const [id, choose] = useState(asha)
  const order = run.changes.find((c) => c.id === id) ?? run.changes[0]
  if (!order)
    return (
      <div className="sd-pad">
        No changes to the selected records. Run a migration with writes enabled to inspect the
        history.
      </div>
    )
  const { input, source, stats } = run
  const onSource = order.written === source
  const owner = f.switched ? input.dest : source
  const arrived = order.ack <= f.at
  const other = order.copied >= 0 && order.copied <= f.at
  const here = (n: number) =>
    arrived && (order.written === n || other) && !(n === source && f.retired)
  const missing = arrived && !here(owner)
  const idx = input.parts.indexOf(order.h) * rowsPerHalf(input.p)
  const number = order.id === asha ? 'Asha · BR-1042' : 'Change ' + order.id
  const result = !arrived
    ? order.at > f.at
      ? 'Not placed yet'
      : 'Awaiting confirmation'
    : missing
      ? 'Missing at current owner'
      : order.id === asha
        ? 'Order confirmed'
        : 'Change visible'
  const firstLost = run.changes.find((c) => c.written === source && c.copied < 0)
  return (
    <div className="sd-pad">
      <div className="sd-row">
        <h2>
          <ReceiptText />
          Migration Time Machine
        </h2>
        <select
          aria-label="Record history"
          value={order.id}
          onChange={(e) => {
            const c = run.changes.find((v) => v.id === +e.target.value)!
            choose(c.id)
            seek(c.ack)
          }}
        >
          {[
            ...new Set([
              run.changes.find((v) => v.id === asha),
              order,
              firstLost,
              ...run.changes.slice(0, 40),
              ...run.changes.slice(-10),
            ]),
          ].map(
            (c) =>
              c && (
                <option key={c.id} value={c.id}>
                  {c.id === asha ? 'Asha · BR-1042' : c.kind + ' · ' + c.id}
                </option>
              ),
          )}
        </select>
      </div>
      <div className={'sd-receipt ' + (missing ? 'sd-bad' : '')}>
        <div className="sd-row">
          <strong>{number}</strong>
          <b>{order.value}</b>
        </div>
        <h2>
          {missing ? <TriangleAlert /> : arrived ? <Check /> : null}
          {result}
        </h2>
        <p>
          Customer {order.customer} · group {segment(order.h)} · reads from {name(owner)}
        </p>
      </div>
      <div className="sd-copies">
        {[source, input.dest].map((n) => {
          const present = here(n)
          const empty = (n === source && f.retired) || (n !== source && f.cursor <= idx && !present)
          return (
            <div key={n}>
              <h2 style={{ color: tone(n) }}>
                {name(n)} · {owner === n ? 'Owner' : n === source ? 'Previous' : 'Target'}
              </h2>
              <strong>{empty ? '–' : 'v' + (present ? order.version : order.version - 1)}</strong>
              <p>
                {empty
                  ? n === source
                    ? 'Retired'
                    : 'Awaiting copy'
                  : present
                    ? 'Change recorded'
                    : 'Earlier state'}
              </p>
            </div>
          )
        })}
      </div>
      <div className="sd-log">
        {[
          [order.at, 'Customer submits'],
          [order.ack, 'Confirmed on ' + name(order.written)],
          [order.copied, 'Applied to ' + name(onSource ? input.dest : source)],
          [stats.verified, 'Verified'],
          [stats.cut, 'Ownership switched'],
          [stats.rollback, 'Ownership restored'],
        ]
          .filter(([t]) => +t >= 0)
          .sort((a, b) => +a[0] - +b[0])
          .map(([t, label]) => (
            <button key={label} aria-pressed={t === f.at} onClick={() => seek(+t)}>
              <small>{ms(+t)}</small>
              {label}
            </button>
          ))}
      </div>
      <p>
        Inspect one write at a time. A payment receipt can exist while the new owner is missing the
        order. Use Live and run another experiment to replay pending changes.
      </p>
    </div>
  )
}
export function ShardView(props: Props & { tab: string }) {
  const { run, f, tab, seek, open } = props
  const s = run.stats
  const highest = Math.max(1, ...run.frames.map((v) => Math.max(...v.waiting)))
  return (
    <>
      <div className="sd-path">
        <button onClick={() => open('Data map')}>
          <Network />
          {run.input.p.scheme} router
        </button>
        <ArrowRight />
        <button onClick={() => open('Migration')}>
          <Database />
          {run.total
            ? shard(run.source) + ' → ' + shard(run.input.dest) + ' · ' + progress(run, f) + '%'
            : run.input.p.shards + ' shards'}
        </button>
        <ArrowRight />
        <button onClick={() => open('Orders')}>
          <ReceiptText />
          {f.switched ? f.lag + ' behind' : f.phase}
        </button>
      </div>
      {tab === 'Data map' ? (
        <Tiles {...props} />
      ) : tab === 'Migration' ? (
        <Timeline {...props} />
      ) : (
        <Orders {...props} />
      )}
      <div className="sd-pad sd-chart">
        <div className="sd-row">
          <h2>Longest queue</h2>
          <small>
            Now {fmt(Math.max(...f.waiting))} · Peak {fmt(s.peak)}
          </small>
        </div>
        <div
          className="sd-bars"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect()
            seek(Math.round(((e.clientX - rect.x) / rect.width) * (run.frames.length - 1)) * 100)
          }}
        >
          {run.frames.map((v) => (
            <i
              key={v.at}
              style={{ height: Math.max(2, (100 * Math.max(...v.waiting)) / highest) + '%' }}
              className={v.at === f.at ? 'sd-now' : ''}
            />
          ))}
        </div>
        <div className="sd-row">
          <small>0 s</small>
          <small>
            {run.events.filter((e) => e.at <= f.at).at(-1)?.label ?? 'Customer traffic'}
          </small>
          <small>30 s</small>
        </div>
      </div>
    </>
  )
}
