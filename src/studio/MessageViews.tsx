import { useEffect, useRef } from 'react'
import {
  Truck,
  Mail,
  ChartColumn,
  Database,
  Send,
  Inbox,
  ArrowRight,
  ChevronRight,
  Download,
  X,
  ShieldCheck,
  AlertTriangle,
  Check,
  Clock3,
} from 'lucide-react'
import {
  eventId,
  payload,
  states,
  type Lane,
  type Run,
  type Message,
  type Policy,
  type Status,
  type Entry,
} from './messaging'
import { downloadJSON } from './projects'

export const ms = (t: number) => t.toLocaleString('en-US') + ' ms'
const icons = { Shipping: Truck, Email: Mail, Analytics: ChartColumn }
const tag = (s: Status) =>
  s === 'Completed'
    ? 'green'
    : s === 'Lost' || s === 'Dead letters'
      ? 'red'
      : s === 'Retrying'
        ? 'amber'
        : 'blue'
export type Focus = { lane: Lane; id: number }
type Inspect = (v: Focus) => void
export type Frame = ReturnType<typeof import('./messaging').snapshot>

function Packet({ m, selected, pick }: { m: Message; selected: boolean; pick: Inspect }) {
  return (
    <button
      className={'mq-tile ' + tag(m.state)}
      aria-pressed={selected}
      title={m.state + ' · ' + eventId(m.id) + ' · Attempt ' + m.attempt}
      aria-label={m.lane + ' order ' + m.id + ' · ' + m.state}
      onClick={() => pick({ lane: m.lane, id: m.id })}
    >
      {m.id}
    </button>
  )
}
export function Pipeline({
  frame,
  run,
  t,
  focus,
  pick,
  open,
  policy,
}: {
  frame: Frame
  run: Run
  t: number
  focus: Focus
  pick: Inspect
  open: (l: Lane) => void
  policy: Policy
}) {
  const shipping = frame.messages.filter((m) => m.lane === 'Shipping')
  const saved = shipping.length
  const pending = shipping.filter((m) => m.state === 'Pending').length
  const sent = frame.entries.filter((e) => e.lane === 'Shipping' && e.title === 'Published').length
  return (
    <div className="mq-canvas">
      <div className="mq-route">
        <div>
          <Database />
          <b>Orders DB</b>
          <small>{saved} saved</small>
        </div>
        <div className={'mq-line ' + (pending ? 'moving' : '')} />
        <div className={frame.offline ? 'red' : ''}>
          <Send />
          <b>Publisher</b>
          <small>{frame.offline ? 'Offline' : pending + ' pending'}</small>
        </div>
        <div className={'mq-line ' + (frame.offline ? 'broken' : sent ? 'moving' : '')} />
        <div>
          <Inbox />
          <b>Broker</b>
          <small>{sent} published</small>
        </div>
      </div>
      <div className="mq-mode">
        <strong>OrderConfirmed</strong>
        <small>
          {run.lanes.length > 1
            ? 'Pub/Sub · 3 independent queues'
            : 'Point to point · Shipping only'}
        </small>
      </div>
      {run.lanes.map((l) => {
        const Icon = icons[l]
        const list = frame.messages.filter((m) => m.lane === l)
        const waiting = list.filter((m) => m.state === 'Waiting').sort((a, b) => a.time - b.time)
        const active = list.filter((m) => m.state === 'In flight')
        const inWorker = active.find((m) => m.worker)
        const highlight = waiting.find((m) => m.id === focus.id)
        const tiles = waiting.slice(0, 4)
        if (highlight && !tiles.includes(highlight)) tiles[3] = highlight
        const paused = frame.paused.has(l),
          down = frame.down.has(l)
        const workers = Math.min(
          10,
          policy.workers +
            frame.entries.filter((e) => e.title === 'Add worker' && e.lane === l).length,
        )
        const total = list.reduce((s, m) => s + m.effect, 0)
        return (
          <div key={l} className={'mq-lane ' + (l === focus.lane ? 'chosen' : '')}>
            <button className="mq-open" onClick={() => open(l)} title={'Inspect ' + l + ' queue'}>
              <span>
                {l}
                <ChevronRight />
              </span>
              <small>{paused ? 'Paused' : waiting.length + ' waiting'}</small>
            </button>
            <div className="mq-track">
              {tiles.map((m) => (
                <Packet
                  key={m.id}
                  m={m}
                  selected={m.id === focus.id && l === focus.lane}
                  pick={pick}
                />
              ))}
              {waiting.length > 4 && <small>+{waiting.length - 4}</small>}
              {!waiting.length && <small>Empty</small>}
            </div>
            <ArrowRight />
            <button
              className={'mq-worker ' + (down ? 'red' : '')}
              onClick={() => (inWorker ? pick({ lane: l, id: inWorker.id }) : open(l))}
            >
              <Icon />
              <span>
                {down
                  ? 'W1 offline'
                  : inWorker
                    ? '#' + inWorker.id
                    : workers + ' worker' + (workers === 1 ? '' : 's')}
                <small>{active.length} in flight</small>
              </span>
              {inWorker && (
                <i
                  style={{
                    width:
                      Math.min(
                        100,
                        ((t - inWorker.time) * 100) / Math.max(1, inWorker.due - inWorker.time),
                      ) + '%',
                  }}
                />
              )}
            </button>
            <div className="mq-result">
              <b>{total}</b>
              <small>{l === 'Shipping' ? 'shipped' : l === 'Email' ? 'sent' : 'counted'}</small>
            </div>
          </div>
        )
      })}
      <div className="lp-row mq-key">
        <span>
          <i className="blue" />
          Waiting
        </span>
        <span>
          <i className="amber" />
          Retrying
        </span>
        <span>
          <i className="green" />
          Completed
        </span>
        <span>
          <i className="red" />
          Dead or lost
        </span>
      </div>
    </div>
  )
}

export function QueueView({
  frame,
  focus,
  pick,
  t,
  run,
  onlyDead,
  choose,
}: {
  choose: Inspect
  frame: Frame
  focus: Focus
  pick: Inspect
  t: number
  run: Run
  onlyDead: boolean
}) {
  const list = frame.messages.filter((m) => m.lane === focus.lane)
  const oldest = Math.min(...list.filter((m) => m.state === 'Waiting').map((m) => m.time))
  return (
    <>
      <div className="lp-row">
        {run.lanes.map((l) => (
          <button
            key={l}
            className="btn"
            aria-pressed={focus.lane === l}
            onClick={() => choose({ lane: l, id: focus.id })}
          >
            {l}
          </button>
        ))}
        <small>
          {oldest === Infinity ? 'No waiting messages' : 'Oldest wait · ' + ms(t - oldest)}
        </small>
      </div>
      {states
        .filter((s) => !onlyDead || s === 'Dead letters')
        .map((s) => {
          const items = list.filter((m) => m.state === s).sort((a, b) => a.time - b.time)
          return (
            <div className="mq-bin" key={s}>
              <b>
                {s} · {items.length}
              </b>
              <div>
                {items.map((m) => (
                  <Packet key={m.id} m={m} selected={m.id === focus.id} pick={pick} />
                ))}
                {!items.length && <small>Empty</small>}
              </div>
            </div>
          )
        })}
    </>
  )
}

export function Inspector({
  m,
  t,
  focus,
  log,
  seek,
}: {
  m?: Message
  t: number
  focus: Focus
  log: Entry[]
  seek: (at: number) => void
}) {
  return (
    <div className="mq-inspect">
      <div>
        <h2>Where did this message go?</h2>
        <p>
          {eventId(focus.id)} · {focus.lane} · {m?.state ?? 'Awaiting order'} · Attempt{' '}
          {m?.attempt ?? 0}
        </p>
        {m && (
          <>
            <p>
              {m.worker ? 'Worker ' + m.worker + ' · ' : ''}
              {m.effect} completed actions
              {m.due > t
                ? ' · ' +
                  (m.state === 'In flight'
                    ? m.acked
                      ? 'Work due'
                      : 'ACK deadline'
                    : m.state === 'Pending'
                      ? 'Publication due'
                      : m.state === 'Retrying'
                        ? 'Retry due'
                        : 'Eligible') +
                  ' in ' +
                  ms(m.due - t)
                : ''}
            </p>
            <details>
              <summary>Message payload</summary>
              <pre>{JSON.stringify(payload(m), null, 2)}</pre>
            </details>
          </>
        )}
      </div>
      <div className="mq-history">
        {log.map((e, i) => (
          <button
            key={i}
            onClick={() => seek(e.at)}
            aria-current={e.at === t ? 'time' : undefined}
            className={e.at > t ? 'future' : ''}
          >
            <span>{ms(e.at)}</span>
            <strong>{e.title}</strong>
            <small>{e.why}</small>
          </button>
        ))}
      </div>
    </div>
  )
}

export function Journey({ log, seek, t }: { log: Entry[]; seek: (n: number) => void; t: number }) {
  const current = log.filter((e) => e.at <= t).at(-1)
  const rail = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const row = rail.current!
    const active = row.querySelector<HTMLElement>('[aria-current]')
    if (!active) row.scrollLeft = 0
    else {
      const x = active.getBoundingClientRect().left - row.getBoundingClientRect().left
      if (x < 0 || x + active.offsetWidth > row.clientWidth)
        row.scrollLeft += x - row.clientWidth / 2 + active.offsetWidth / 2
    }
  }, [current])
  return (
    <div ref={rail} className="mq-journey">
      {log.map((e, i) => {
        const Icon =
          e.msg?.state === 'Lost' || e.msg?.state === 'Dead letters' || e.title.includes('offline')
            ? AlertTriangle
            : e.title === 'Duplicate prevented'
              ? ShieldCheck
              : e.at > t
                ? Clock3
                : Check
        return (
          <button
            key={i}
            className={e.at > t ? 'future' : ''}
            aria-current={current === e ? 'step' : undefined}
            onClick={() => seek(e.at)}
          >
            <span>
              <Icon />
              {ms(e.at)}
            </span>
            {e.title}
          </button>
        )
      })}
    </div>
  )
}

export function Report({
  a,
  b,
  delta,
  first,
  exit,
}: {
  a: Run
  b: Run | null
  delta: number
  first: () => void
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
    ['Confirmed orders', 'orders'],
    ['Events published', 'published'],
    ['Unique orders shipped', 'unique'],
    ['Missing shipments', 'missing'],
    ['Shipments created', 'shipments'],
    ['Emails sent', 'emails'],
    ['Sales counted', 'analytics'],
    ['Delivery attempts', 'deliveries'],
    ['Repeat deliveries', 'retries'],
    ['Duplicate actions', 'duplicates'],
    ['Duplicates prevented', 'prevented'],
    ['Dead letters', 'dead'],
    ['Lost messages', 'lost'],
    ['Unfinished messages', 'unfinished'],
    ['Peak workers per queue', 'maxWorkers'],
    ['Last event (ms)', 'last'],
  ] as const
  return (
    <dialog ref={ref} className="lp-report" aria-labelledby="mq-heading" onCancel={exit}>
      <div className="lp-row">
        <h2 id="mq-heading">Fulfilment report</h2>
        <button className="icon" aria-label="Close report" onClick={exit}>
          <X />
        </button>
      </div>
      <p>
        Full simulated run · {a.lanes.length} queue{a.lanes.length === 1 ? '' : 's'} · 30 s limit
      </p>
      <table>
        <thead>
          <tr>
            <th>Outcome</th>
            <th>A · Original</th>
            {b && <th>B · Intervention</th>}
          </tr>
        </thead>
        <tbody>
          {labels.map(([title, k]) => (
            <tr key={k}>
              <td>{title}</td>
              {runs.map((r, i) => (
                <td key={i}>{r.metrics[k]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {b && delta >= 0 ? (
        <button className="btn" onClick={first}>
          First difference · {ms(delta)}
        </button>
      ) : (
        <p>{b ? 'No delivery outcomes changed.' : 'Fork a change to compare both runs.'}</p>
      )}
      <button
        className="btn primary"
        onClick={() =>
          downloadJSON(
            {
              model: 'benchrift-messaging-1',
              simulated: true,
              firstDifference: delta < 0 ? null : delta,
              runs,
            },
            'benchrift-event-lab',
          )
        }
      >
        <Download />
        Export report
      </button>
    </dialog>
  )
}
