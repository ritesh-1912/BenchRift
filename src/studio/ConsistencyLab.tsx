import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Database,
  LockKeyhole,
  Play,
  Pause,
  RotateCcw,
  ChartNoAxesCombined,
  Target,
  GitFork,
  Download,
  X,
  SkipForward,
  SkipBack,
  ShoppingBag,
  SlidersHorizontal,
  Receipt,
  Timer,
  TriangleAlert,
  ChevronRight,
} from 'lucide-react'
import {
  original,
  pair,
  cases,
  reads,
  checkouts,
  buyerName,
  dbName,
  inspectAt,
  simulateCluster,
  solved,
  divergence,
  type Rule,
  type Workload,
  type Incident,
  type Change,
  type Cluster,
  type Entry,
} from './consistency'
import { downloadJSON } from './projects'
import './consistency.css'

const ms = (n: number) => n + ' ms'
const stock = (n: number) => (n ? n + ' left' : 'Sold out')
const home: Cluster = { rule: original, work: pair }
const safe: Rule = { ...original, checkout: 'atomic' }
type State = ReturnType<typeof inspectAt>
type Level = keyof typeof cases
const readHelp = {
  replica: 'The closest copy can still be waiting for updates.',
  primary: 'See the latest committed stock. Someone else can buy before you click.',
  bounded: 'Fall back to the primary if the oldest missing update exceeds your limit.',
  session: 'After buying, refresh from the primary if this copy lacks your own write.',
  wait: 'Wait for the version committed when the read begins. A slow copy can miss the deadline.',
}
const writeHelp = {
  unsafe: 'Trust the earlier display, even when the last pair has gone.',
  atomic: 'Check and reserve in one step on the primary. Confirm only if stock remains.',
  optimistic:
    'Match the version before writing. On a conflict, retry once after 10 ms if stock remains.',
  lock: 'Hold the row for 40 ms. Competing checkouts wait their turn.',
}

export function Shoe() {
  return (
    <svg className="lp-shoe" viewBox="0 0 106 61" aria-hidden="true">
      <path
        d="M9 45Q6 39 12 23L19 21Q23 34 36 24L43 13 54 13Q61 25 75 31L94 37Q101 39 99 47L76 52H15Z"
        fill="var(--purple)"
      />
      <path d="M10 33L24 30 37 41 61 34 74 31 94 37 82 44H16Z" fill="var(--blue)" />
      <path d="M23 30L39 25 45 15 56 17 64 27 46 38 36 42Z" fill="var(--index)" />
      <path d="M8 43Q56 50 99 42L100 48Q96 56 16 53L8 50Z" fill="#f4f1ff" />
      <path
        d="M36 31L44 44M42 27L51 43M49 25L59 40M50 18L60 15M55 23L65 20M60 28L71 24"
        stroke="#efecff"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M17 48L34 49M72 49L90 47" stroke="#6654a0" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

function Customer({
  id,
  state,
  pick,
  active,
}: {
  id: number
  state: State
  pick: () => void
  active: boolean
}) {
  const list = state.history.filter((e) => e.buyer === id && e.kind !== 'Applied')
  const read = list.find((e) => e.kind === 'Read'),
    last = list.at(-1)
  const receipt = state.orders.filter((r) => r.buyer === id).at(-1)
  return (
    <button className="lp-person" onClick={pick} aria-pressed={active}>
      <b>{buyerName(id)[0]}</b>
      <span>
        <strong>{buyerName(id)}</strong>
        <small>
          {read
            ? dbName(read.db) + ' · ' + stock(read.stock) + ' · v' + read.version
            : 'No stock check yet'}
        </small>
      </span>
      <em
        className={
          receipt && !receipt.valid ? 'lp-red' : receipt ? 'lp-green' : read?.stale ? 'warn' : ''
        }
      >
        {receipt ? (
          <>
            <Receipt />
            Confirmed
          </>
        ) : last?.kind === 'Read' ? (
          read?.stale ? (
            'Stale read'
          ) : (
            'Viewed'
          )
        ) : (
          (last?.kind ?? 'Browsing')
        )}
      </em>
    </button>
  )
}

const mapHeight = (n: number) => Math.max(178, n * 83 + 16)
function ClusterView({
  source,
  state,
  t,
  choose,
  focus,
}: {
  source?: number
  state: State
  t: number
  choose: (n: number) => void
  focus: number
}) {
  const n = state.rows.length - 1,
    h = mapHeight(n)
  const last = [...state.history].reverse().find((e) => e.kind === 'Lock')
  const locked = last && t < last.time + 40
  function node(db: number) {
    const r = state.rows[db],
      pending = state.transit.filter((p) => p.db === db)
    return (
      <button
        key={db}
        className={'lp-node ' + (db ? 'lp-copy' : '') + (source === db ? ' lp-source' : '')}
        aria-pressed={focus === db}
        onClick={() => choose(db)}
      >
        <span>
          <Database />
          {dbName(db)} <small>v{r.version}</small>
        </span>
        <span key={r.version}>
          <b>{stock(r.stock)}</b>
          <small className={pending.length ? 'warn' : 'lp-green'}>
            {db === 0 ? (
              locked ? (
                <>
                  <LockKeyhole />
                  Locked
                </>
              ) : (
                'Writer'
              )
            ) : pending.length ? (
              'Behind ' + (state.rows[0].version - r.version)
            ) : (
              'Current'
            )}
          </small>
        </span>
      </button>
    )
  }
  return (
    <div className="lp-map" style={{ height: h }}>
      {node(0)}
      <div className="lp-lines">
        <svg
          width="100%"
          height="100%"
          preserveAspectRatio="none"
          viewBox={'0 0 200 ' + h}
          aria-hidden="true"
        >
          {state.rows.slice(1).map((_, i) => {
            const cy = ((i + 0.5) * h) / n
            const d = 'M0 ' + h / 2 + ' C76 ' + h / 2 + ' 110 ' + cy + ' 200 ' + cy
            return (
              <path
                key={i}
                d={d}
                fill="none"
                stroke="var(--st-wire)"
                strokeDasharray="4 5"
                vectorEffect="non-scaling-stroke"
              />
            )
          })}
        </svg>
        {state.rows.slice(1).map((_, i) => {
          const packet = state.transit.find((p) => p.db === i + 1)
          const u = packet ? (t - packet.sent) / (packet.due - packet.sent) : 0
          return (
            <div key={i}>
              <button
                className="lp-packet"
                onClick={() => choose(i + 1)}
                style={{ top: ((i + 0.5) * 100) / n + '%' }}
              >
                {packet ? 'v' + packet.version + ' · ' + ms(packet.due - t) : 'Synced'}{' '}
                <ChevronRight />
              </button>
              {packet && (
                <i
                  style={{
                    left:
                      100 * (3 * (1 - u) ** 2 * u * 0.38 + 3 * (1 - u) * u * u * 0.55 + u ** 3) +
                      '%',
                    top: 50 + (((i + 0.5) * 100) / n - 50) * u * u * (3 - 2 * u) + '%',
                  }}
                />
              )}
            </div>
          )
        })}
      </div>
      <div className="lp-replicas">{state.rows.slice(1).map((_, i) => node(i + 1))}</div>
    </div>
  )
}

function Timeline({
  run,
  t,
  seek,
  retime,
}: {
  run: Incident
  t: number
  seek: (n: number) => void
  retime: (work: Workload) => void
}) {
  const work = run.cluster.work
  const [move, setMove] = useState<{ id: number; buy: boolean; n: number; span: number } | null>(
    null,
  )
  const span =
    move?.span ??
    Math.max(
      600,
      run.end,
      work.dev + work.devBuy + work.network * 2,
      work.ashaBuy + work.network * 2,
    )
  function adjust(id: number, buy: boolean, n: number) {
    const key = buy ? (id === 1 ? 'ashaBuy' : 'devBuy') : 'dev'
    retime({ ...work, [key]: Math.max(buy ? 1 : 0, Math.min(buy ? 1000 : 2000, n)) })
  }
  return (
    <div className="lp-timeline">
      <div className="lp-row">
        <h2>
          <Timer />
          Transaction timeline
        </h2>
        <small>Drag a diamond or use ← → to change timing</small>
      </div>
      {[1, 2].map((id) => {
        const list = run.events.filter((e) => e.buyer === id && !e.repeat && e.kind !== 'Applied')
        const read = list.find((e) => e.kind === 'Read')
        const start = (id === 2 ? work.dev : 0) + work.network
        const end = list.find(
          (e) => e.kind === 'Confirmed' || e.kind === 'Sold out' || e.kind === 'Timeout',
        )
        const amount = id === 1 ? work.ashaBuy : work.devBuy
        const anchor = (read?.time ?? start) + work.network
        function handle(buy: boolean) {
          const label = buyerName(id) + (buy ? ' checkout delay' : ' arrival')
          const value = move?.id === id && move.buy === buy ? move.n : buy ? amount : work.dev
          const pos = buy ? anchor + value : value + work.network
          return (
            <button
              className={'lp-handle ' + (buy ? 'lp-buy' : '')}
              style={{ left: Math.min(100, (100 * pos) / span) + '%' }}
              role="slider"
              aria-label={label}
              aria-valuemin={buy ? 1 : 0}
              aria-valuemax={buy ? 1000 : 2000}
              aria-valuenow={value}
              aria-valuetext={ms(value)}
              title={label + ' · ' + ms(value)}
              onKeyDown={(e) => {
                const dest = (
                  {
                    ArrowLeft: value - 10,
                    ArrowRight: value + 10,
                    Home: buy ? 1 : 0,
                    End: buy ? 1000 : 2000,
                  } as Record<string, number>
                )[e.key]
                if (dest !== undefined) {
                  e.preventDefault()
                  adjust(id, buy, dest)
                }
              }}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId)
                setMove({ id, buy, n: value, span })
                seek(t)
              }}
              onPointerMove={(e) => {
                if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
                const box = e.currentTarget.parentElement!.getBoundingClientRect()
                const n =
                  Math.round(((e.clientX - box.left) * span) / box.width) -
                  (buy ? anchor : work.network)
                setMove({ id, buy, n: Math.max(buy ? 1 : 0, Math.min(buy ? 1000 : 2000, n)), span })
              }}
              onPointerCancel={() => setMove(null)}
              onPointerUp={() => {
                if (move) {
                  if (value !== (buy ? amount : work.dev)) adjust(id, buy, value)
                  else seek(Math.min(run.end, pos))
                }
                setMove(null)
              }}
            />
          )
        }
        return (
          <div key={id} className="lp-lane">
            <strong>{buyerName(id)}</strong>
            <div>
              <i
                style={{
                  left: (start * 100) / span + '%',
                  width: (Math.max(0, (end?.time ?? start) - start) * 100) / span + '%',
                }}
              />
              {id === 2 ? handle(false) : <b style={{ left: (start * 100) / span + '%' }} />}
              {read && read.stock > 0 && handle(true)}
              <em style={{ left: (100 * t) / span + '%' }} />
            </div>
            <span>
              {end && t >= end.time ? end.kind : read && t >= read.time ? 'Read' : 'Waiting'}
            </span>
          </div>
        )
      })}
      <div className="lp-key">
        <span>◆ Stock check</span>
        <span>◆ Checkout request</span>
        <small>
          {move
            ? ms(move.n) + ' ' + (move.buy ? 'delay' : 'arrival')
            : 'Timing edits reset both runs'}
        </small>
      </div>
    </div>
  )
}

function Settings({
  work,
  apply,
  rule,
  edit,
}: {
  work: Workload
  apply: (w: Workload) => void
  rule: Rule
  edit: (r: Rule) => void
}) {
  const [w, set] = useState(work)
  useEffect(() => set(work), [work])
  function field(
    key: Exclude<keyof Workload, 'repeat'>,
    label: string,
    min: number,
    max: number,
    unit = ' ms',
  ) {
    return (
      <label className="lp-field">
        <span>
          {label}
          <b>
            {w[key]}
            {unit}
          </b>
        </span>
        <input
          aria-label={label}
          type="range"
          min={min}
          max={max}
          value={w[key]}
          onChange={(e) => set({ ...w, [key]: e.target.valueAsNumber })}
        />
      </label>
    )
  }
  return (
    <>
      <label className="lp-field">
        Read strategy
        <select
          value={rule.read}
          onChange={(e) => edit({ ...rule, read: e.target.value as Rule['read'] })}
        >
          {Object.entries(reads).map(([k, v]) => (
            <option value={k} key={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      {rule.read === 'bounded' && (
        <label className="lp-field">
          Freshness limit · {ms(rule.bound)}
          <input
            aria-label="Freshness limit"
            type="range"
            min={0}
            max={2000}
            value={rule.bound}
            onChange={(e) => edit({ ...rule, bound: +e.target.value })}
          />
        </label>
      )}
      <p>{readHelp[rule.read]}</p>
      <label className="lp-field">
        Checkout protection
        <select
          value={rule.checkout}
          onChange={(e) => edit({ ...rule, checkout: e.target.value as Rule['checkout'] })}
        >
          {Object.entries(checkouts).map(([k, v]) => (
            <option value={k} key={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <p>{writeHelp[rule.checkout]}</p>
      <label className="lp-row">
        <input
          type="checkbox"
          checked={rule.deduplicate}
          onChange={(e) => edit({ ...rule, deduplicate: e.target.checked })}
        />
        Reuse receipt for retries
      </label>
      <details>
        <summary>Cluster & shoppers</summary>
        {field('replicas', 'Read replicas', 1, 5, '')}
        {field('lag', 'Replication lag', 0, 2000)}
        <p>
          Each additional replica takes 200 ms longer, up to 2 s. Zero lag updates every copy
          immediately.
        </p>
        {field('network', 'Network per trip', 0, 500)}
        {field('stock', 'Initial stock', 1, 100, '')}
        {field('buyers', 'Shoppers', 2, 500, '')}
        {field('deadline', 'Checkout deadline', 100, 2000)}
        {field('dev', 'Dev starts at', 0, 2000)}
        {field('ashaBuy', 'Asha buys after', 1, 1000)}
        {field('devBuy', 'Dev buys after', 1, 1000)}
        <label className="lp-row">
          <input
            type="checkbox"
            checked={w.repeat}
            onChange={(e) => set({ ...w, repeat: e.target.checked })}
          />
          Repeat confirmed requests
        </label>
        <button className="btn" onClick={() => apply(w)}>
          Restart with settings
        </button>
        <p>New timings and inventory clear the comparison. Policy drafts stay available.</p>
      </details>
    </>
  )
}

function Report({
  a,
  b,
  delta,
  inspect,
  exit,
}: {
  a: Incident
  b: Incident | null
  delta: number
  inspect: () => void
  exit: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  const runs = b ? [a, b] : [a]
  const labels = [
    ['Receipts', 'orders'],
    ['Invalid receipts', 'invalid'],
    ['Pairs oversold', 'oversold'],
    ['Stock left', 'stock'],
    ['Stale product reads', 'stale'],
    ['Stale post-purchase reads', 'staleRefresh'],
    ['Version conflicts', 'conflicts'],
    ['Lock waits', 'waits'],
    ['Reused receipts', 'replays'],
    ['Timeouts', 'timeouts'],
    ['Slowest first result (ms)', 'slowest'],
    ['All copies current at (ms)', 'converged'],
  ] as const
  return (
    <dialog ref={ref} className="lp-report" aria-labelledby="lp-title" onCancel={exit}>
      <div className="lp-row">
        <h2 id="lp-title">Inventory report</h2>
        <button className="icon" aria-label="Close report" onClick={exit}>
          <X />
        </button>
      </div>
      <p>
        Full replay · {a.cluster.work.stock} in stock · {a.cluster.work.buyers} shoppers
      </p>
      <table>
        <thead>
          <tr>
            <th>Outcome</th>
            {runs.map((r, i) => (
              <th key={i}>
                {i ? 'B' : 'A'} · {checkouts[(r.changes.at(-1)?.rule ?? r.cluster.rule).checkout]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {labels.map(([name, key]) => (
            <tr key={key}>
              <td>{name}</td>
              {runs.map((r, i) => (
                <td key={i}>{r.metrics[key]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {b ? (
        <p>
          {delta < 0
            ? 'Both runs have identical transaction outcomes.'
            : b.metrics.stale && b.metrics.invalid === 0
              ? 'The page can still show old stock. Checkout protected the final reservation.'
              : 'Compare the first changed operation with the original.'}
        </p>
      ) : (
        <p>Fork a policy to compare two runs with the same shoppers.</p>
      )}
      {delta >= 0 && (
        <button className="btn" onClick={inspect}>
          First difference · {ms(delta)}
        </button>
      )}
      <button
        className="btn primary"
        onClick={() =>
          downloadJSON(
            {
              model: 'benchrift-consistency-1',
              simulated: true,
              firstDifference: delta < 0 ? null : delta,
              runs,
            },
            'benchrift-consistency',
          )
        }
      >
        <Download />
        Export report
      </button>
    </dialog>
  )
}

type Props = { initial?: Cluster; name?: string; exit: () => void; save?: (value: Cluster) => void }
export function ConsistencyLab({ initial = home, name = 'The Last Pair', exit, save }: Props) {
  const [cluster, configure] = useState(initial),
    [changes, update] = useState<Change[]>([])
  const [branch, switchTo] = useState(false),
    [draft, edit] = useState(save ? initial.rule : safe)
  const [tick, setTime] = useState(0),
    [playing, play] = useState(false),
    [speed, rate] = useState(0.1)
  const [goal, challenge] = useState(false),
    [report, show] = useState(false),
    [answer, respond] = useState('')
  const [person, select] = useState(2),
    [focus, choose] = useState(1),
    [tab, view] = useState('Customer')
  const [level, preset] = useState<Level | 'custom'>(save ? 'custom' : 'pair')
  const [picked, pick] = useState(-1)
  const a = useMemo(() => simulateCluster(cluster), [cluster])
  const b = useMemo(
    () => (changes.length ? simulateCluster(cluster, changes) : null),
    [cluster, changes],
  )
  const run = branch && b ? b : a,
    delta = b ? divergence(a, b) : -1
  const work = cluster.work,
    end = run.end,
    t = Math.min(tick, end),
    done = t === end
  const state = useMemo(() => inspectAt(run, t), [run, t])
  const { history, rows, orders } = state
  const active = run.changes.filter((c) => c.after <= t).at(-1)?.rule ?? cluster.rule
  const invalid = orders.filter((o) => !o.valid).length
  const stale = history.filter((e) => e.stale && e.kind === 'Read').length
  const stops = useMemo(() => Array.from(new Set([0, ...run.events.map((e) => e.time)])), [run])
  const events = history.filter((e) => e.buyer === person && e.kind !== 'Applied')
  const event = events[picked] ?? events.at(-1)
  const route =
    tab === 'Customer' && (event?.kind === 'Read' || event?.kind === 'Refresh')
      ? event.db
      : undefined
  const main = rows[0],
    node = rows[focus]
  const pending = state.transit.find((p) => p.db === focus)
  const quiz = level === 'pair' && !branch && t === 200 && stale > 0
  function seek(v: number) {
    play(false)
    setTime(v)
    pick(-1)
  }
  function reset(w: Workload, mode: Level | 'custom' = 'custom') {
    seek(0)
    configure({ ...cluster, work: w })
    update([])
    switchTo(false)
    select(2)
    choose(1)
    preset(mode)
    respond('')
    view('Customer')
  }
  function fork(after: number) {
    const prior = branch ? changes.filter((c) => c.after < after) : []
    update([...prior, { after, rule: draft }])
    switchTo(true)
    seek(Math.max(after, 0))
    view('Customer')
  }
  function first() {
    show(false)
    switchTo(true)
    seek(delta)
    view('Customer')
  }
  function toggle() {
    if (done) seek(0)
    play(!playing)
  }
  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => {
      const stop = branch ? [delta] : level === 'pair' ? [200, 300] : []
      const next = Math.min(
        t + Math.max(1, Math.round(40 * speed)),
        end,
        ...stop.filter((v) => v > t),
      )
      setTime(next)
      pick(-1)
      if (next >= end || stop.includes(next)) {
        play(false)
        if (!branch && level === 'pair') {
          select(2)
          view('Customer')
        }
      }
    }, 40)
    return () => clearTimeout(timer)
  }, [playing, speed, t, end, branch, delta, level])
  const choosePerson = (id: number) => {
    select(id)
    pick(-1)
    view('Customer')
    play(false)
  }
  function openRow(id: number) {
    choose(id)
    view('Data inspector')
    play(false)
  }
  function jump(e: Entry) {
    seek(e.time)
    if (e.kind === 'Applied') openRow(e.db)
    else {
      select(e.buyer)
      view('Customer')
      pick(run.events.filter((v) => v.buyer === e.buyer && v.kind !== 'Applied').indexOf(e))
    }
  }
  const status = invalid
    ? 'A receipt has no unique reservation. Catching up the replicas cannot undo it.'
    : t === delta && branch
      ? 'First difference. Inspect the changed operation below.'
      : done
        ? 'All updates delivered. Compare the receipts and stock history.'
        : t === 0
          ? 'Watch which database answers each shopper before checkout.'
          : state.transit.length
            ? 'An inventory update is travelling to the replicas. Select a packet to inspect it.'
            : 'Each checkout competes for the same inventory row.'
  return (
    <main className="wrap br-studio lp">
      <div className="fl-title">
        <button
          className="icon"
          aria-label={save ? 'Back to design' : 'Back to Studio'}
          onClick={exit}
        >
          <ArrowLeft />
        </button>
        <h1>{save ? 'Database Cluster' : 'The Last Pair'}</h1>
        <span>Consistency Lab</span>
        <div className="fl-right">
          <button className="btn" aria-pressed={goal} onClick={() => challenge(!goal)}>
            <Target />
            Challenge
          </button>
          <button
            className="btn"
            onClick={() => {
              play(false)
              show(true)
            }}
          >
            <ChartNoAxesCombined />
            Compare outcomes
          </button>
          <button className="btn primary" onClick={toggle}>
            {playing ? <Pause /> : done ? <RotateCcw /> : <Play />}
            {playing ? 'Pause' : done ? 'Replay' : t ? 'Resume' : 'Start incident'}
          </button>
        </div>
      </div>
      {goal && (
        <div className="fl-goal">
          <Target />
          Confirm {Math.min(work.stock, work.buyers)} unique orders · No invalid receipts or
          timeouts · Respond in 500 ms · Sync by 1 s {work.repeat ? '· Reuse every retry' : ''}
          <b aria-live="polite">
            {!done ? 'In progress' : solved(run) ? 'Challenge passed' : 'Try another policy'}
          </b>
        </div>
      )}
      <div className="st-frame">
        <div className="lp-stats">
          <div className="lp-product">
            <Shoe />
            <span>
              <strong>Midnight Runner</strong>
              <small>BR-001 · {work.stock} at launch</small>
            </span>
          </div>
          {(
            [
              ['Stock left', main.stock],
              ['Receipts', orders.length],
              ['Stale reads', stale],
              ['Invalid receipts', invalid],
            ] as const
          ).map(([label, value], i) => (
            <div key={label}>
              <small>{label}</small>
              <b className={value && i === 3 ? 'lp-red' : value && i === 2 ? 'warn' : ''}>
                {value}
              </b>
            </div>
          ))}
        </div>
        <div className="lp-layout">
          <section className="lp-stage">
            <div className="lp-row lp-tabs">
              <button
                aria-pressed={!branch}
                onClick={() => {
                  switchTo(false)
                  seek(t)
                }}
              >
                A · Original
              </button>
              <button
                disabled={!b}
                aria-pressed={branch}
                onClick={() => {
                  switchTo(true)
                  seek(t)
                }}
              >
                B · Intervention
              </button>
              <small>
                {reads[active.read]} · {checkouts[active.checkout]}
              </small>
            </div>
            <div className="lp-canvas">
              <div className="lp-shoppers">
                {[1, 2].map((id) => (
                  <Customer
                    key={id}
                    id={id}
                    state={state}
                    active={person === id && tab === 'Customer'}
                    pick={() => choosePerson(id)}
                  />
                ))}
              </div>
              <div
                className={
                  'lp-route' +
                  ((route ?? (active.read === 'primary' ? 0 : 1)) === 0 ? ' lp-primary-read' : '')
                }
                style={
                  {
                    '--lp-drop': mapHeight(work.replicas) / 2 + 'px',
                    '--lp-read': mapHeight(work.replicas) / (2 * work.replicas) + 'px',
                  } as CSSProperties
                }
              >
                <span>
                  <ShoppingBag />
                  Checkout API
                </span>
                <small>{state.transit.length} in flight</small>
                <span>
                  <Database />
                  Read API
                </span>
              </div>
              <ClusterView
                source={route}
                {...{ state, t }}
                choose={openRow}
                focus={tab === 'Data inspector' ? focus : -1}
              />
            </div>
            <div className={'lp-guide ' + (invalid ? 'lp-danger' : '')} aria-live="polite">
              {quiz ? (
                <>
                  <div className="lp-row">
                    <b>Why does Dev see one pair?</b>
                    {['Replica lag', 'Server overload'].map((v) => (
                      <button
                        key={v}
                        className="btn"
                        aria-pressed={answer === v}
                        onClick={() => respond(v)}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                  {answer && (
                    <p>
                      {answer === 'Replica lag' ? 'Exactly.' : 'Both servers are healthy.'} Replica
                      A still holds v1. Its update arrives at 400 ms. Resume to see checkout or fork
                      to protect it.
                    </p>
                  )}
                </>
              ) : (
                <div className="lp-row">
                  {invalid ? <TriangleAlert /> : <Timer />}
                  <span>{status}</span>
                  {invalid > 0 && level === 'pair' && !branch && (
                    <button
                      className="btn"
                      onClick={() => {
                        seek(200)
                        choosePerson(2)
                        edit({ ...draft, checkout: 'atomic' })
                      }}
                    >
                      Rewind to Dev’s read
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="lp-row lp-transport">
              <button
                className="icon"
                aria-label="Previous event"
                disabled={!t}
                onClick={() => seek(stops.filter((v) => v < t).at(-1) ?? 0)}
              >
                <SkipBack />
              </button>
              <button
                className="icon"
                aria-label={playing ? 'Pause timeline' : 'Play timeline'}
                onClick={toggle}
              >
                {playing ? <Pause /> : <Play />}
              </button>
              <button
                className="icon"
                aria-label="Next event"
                disabled={done}
                onClick={() => seek(stops.find((v) => v > t) ?? end)}
              >
                <SkipForward />
              </button>
              <input
                type="range"
                aria-label="Incident time"
                min={0}
                max={end}
                value={t}
                aria-valuetext={ms(t)}
                onChange={(e) => seek(+e.target.value)}
              />
              <b>{ms(t)}</b>
              <select
                aria-label="Playback speed"
                value={speed}
                onChange={(e) => rate(+e.target.value)}
              >
                {[0.05, 0.1, 0.25, 0.5, 1, 2].map((v) => (
                  <option key={v} value={v}>
                    {v}×
                  </option>
                ))}
              </select>
            </div>
            <Timeline {...{ run, t, seek }} retime={(w) => reset(w)} />
          </section>
          <aside className="lp-controls">
            <h2>
              <SlidersHorizontal />
              Plan a change
            </h2>
            {save && (
              <p>{name} · This lab isolates one database cluster from the rest of the design.</p>
            )}
            <label className="lp-field">
              Experiment
              <select
                value={level}
                onChange={(e) => {
                  const id = e.target.value as Level
                  reset(cases[id].work, id)
                  challenge(true)
                }}
              >
                {level === 'custom' && (
                  <option value="custom" disabled>
                    Custom
                  </option>
                )}
                {Object.entries(cases).map(([k, v]) => (
                  <option value={k} key={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </label>
            <Settings {...{ work, edit }} rule={draft} apply={(w) => reset(w)} />
            <button className="btn primary" disabled={done} onClick={() => fork(t)}>
              <GitFork />
              Fork here · {ms(t)}
            </button>
            <button className="btn" onClick={() => fork(-1)}>
              Apply from start
            </button>
            <p>
              Fork keeps events through {ms(t)}. Apply from start replaces B. A always keeps its
              original policy.
            </p>
            {delta >= 0 && (
              <button className="lp-link" onClick={first}>
                First difference · {ms(delta)}
                <ArrowRight />
              </button>
            )}
            {save && (
              <button
                className="btn"
                onClick={() => {
                  save({ work, rule: draft })
                  exit()
                }}
              >
                Save cluster to design
              </button>
            )}
          </aside>
        </div>
        <section className="lp-bottom">
          <div className="lp-row lp-tabs">
            {['Customer', 'Data inspector', 'Transactions'].map((label) => (
              <button key={label} aria-pressed={tab === label} onClick={() => view(label)}>
                {label}
              </button>
            ))}
          </div>
          {tab === 'Customer' && (
            <>
              <div className="lp-row">
                <h2>Why did this customer see that?</h2>
                <select
                  aria-label="Inspect shopper"
                  value={person}
                  onChange={(e) => choosePerson(+e.target.value)}
                >
                  {run.arrivals.map((_, i) => (
                    <option key={i} value={i + 1}>
                      {buyerName(i + 1)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="lp-chips">
                {events.map((e, i) => (
                  <button
                    key={i}
                    aria-pressed={event === e}
                    onClick={() => {
                      play(false)
                      pick(i)
                    }}
                  >
                    {e.kind} · {ms(e.time)}
                  </button>
                ))}
              </div>
              {event ? (
                <div className="lp-row">
                  <p>
                    <strong>
                      {dbName(event.db)} · v{event.version} · {stock(event.stock)}
                    </strong>{' '}
                    &nbsp; {event.why}
                  </p>
                  <button
                    className="lp-link"
                    onClick={() => {
                      seek(event.time)
                      openRow(event.db)
                    }}
                  >
                    Inspect record <ArrowRight />
                  </button>
                </div>
              ) : (
                <p>Scrub to {buyerName(person)}’s first event to see the result.</p>
              )}
            </>
          )}
          {tab === 'Data inspector' && (
            <>
              <div className="lp-row">
                <h2>BR-001 · Inventory history</h2>
                <select
                  aria-label="Inspect database"
                  value={focus}
                  onChange={(e) => openRow(+e.target.value)}
                >
                  {rows.map((_, i) => (
                    <option key={i} value={i}>
                      {dbName(i)}
                    </option>
                  ))}
                </select>
              </div>
              <p>
                {dbName(focus)} holds v{node.version} with {stock(node.stock)}.{' '}
                {pending
                  ? 'Next update carries v' +
                    pending.version +
                    ' with ' +
                    stock(pending.stock) +
                    '. Sent at ' +
                    ms(pending.sent) +
                    '.'
                  : 'No pending update.'}
              </p>
              {pending && (
                <button className="lp-link" onClick={() => seek(pending.due)}>
                  Follow update to {ms(pending.due)} <ArrowRight />
                </button>
              )}
              <div className="lp-chips">
                <button onClick={() => seek(0)}>v1 · {stock(work.stock)} · Initial</button>
                {history
                  .filter(
                    (e) =>
                      e.db === focus &&
                      (e.kind === 'Applied' || (e.kind === 'Confirmed' && e.changed)),
                  )
                  .map((e, i) => (
                    <button key={i} onClick={() => seek(e.time)}>
                      v{e.version} · {stock(e.stock)} · {ms(e.time)} · TX-{e.buyer}
                    </button>
                  ))}
              </div>
            </>
          )}
          {tab === 'Transactions' && <Ledger run={run} t={t} jump={jump} />}
        </section>
      </div>
      <p className="lp-foot">
        Local simulation · One inventory row · {work.buyers} shoppers · {ms(work.deadline)} deadline
        · Export the report before leaving.
      </p>
      {report && <Report {...{ a, b, delta }} inspect={first} exit={() => show(false)} />}
    </main>
  )
}

function Ledger({ run, t, jump }: { run: Incident; t: number; jump: (e: Entry) => void }) {
  const [filter, set] = useState('All'),
    [page, go] = useState(0)
  const list = run.events.filter((e) => filter === 'All' || filter === e.kind)
  const current = Math.min(page, Math.max(0, Math.ceil(list.length / 30) - 1))
  return (
    <>
      <div className="lp-row">
        <h2>All transactions</h2>
        <select
          aria-label="Event type"
          value={filter}
          onChange={(e) => {
            set(e.target.value)
            go(0)
          }}
        >
          {['All', ...new Set(run.events.map((e) => e.kind))].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <button className="btn" disabled={!current} onClick={() => go(current - 1)}>
          Previous
        </button>
        <button
          className="btn"
          disabled={(current + 1) * 30 >= list.length}
          onClick={() => go(current + 1)}
        >
          Next
        </button>
      </div>
      <div className="lp-log">
        {list.slice(current * 30, current * 30 + 30).map((e, i) => (
          <button key={i} onClick={() => jump(e)} aria-current={t === e.time ? 'time' : undefined}>
            <b>{ms(e.time)}</b>
            <span>
              {buyerName(e.buyer)} · {e.kind}
            </span>
            <span>
              {dbName(e.db)} · v{e.version}
            </span>
            <small>{e.why}</small>
          </button>
        ))}
      </div>
    </>
  )
}
