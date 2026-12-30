import { useState } from 'react'
import {
  Smartphone,
  Network,
  Server,
  Radio,
  Route,
  Layers,
  Database,
  Inbox,
  Workflow,
  CheckCheck,
  ArrowUp,
  ArrowDown,
} from 'lucide-react'
import {
  type Frame,
  type Design,
  fmt,
  sliders,
  ranges,
  incidents,
  faults,
  network,
  modes,
  fanout,
} from './model'
import { nodes, packets } from './devices'
import type { Props } from './projects'
const icons = [
  Smartphone,
  Network,
  Server,
  Radio,
  Route,
  Layers,
  Database,
  Inbox,
  Workflow,
  CheckCheck,
]
const pos = [
  [12, 25],
  [200, 25],
  [388, 25],
  [576, 25],
  [388, 159],
  [200, 159],
  [12, 159],
  [12, 293],
  [200, 293],
  [388, 293],
]
export function MapView({
  r,
  d,
  node,
  pick,
  paused,
}: {
  r: Frame
  d: Design
  node: number
  pick: (i: number) => void
  paused: boolean
}) {
  const data: [string, string, boolean][] = [
    [
      fmt(r.sockets),
      'Every connected device holds an open socket. Disconnected senders cannot submit messages.',
      !!r.disconnected,
    ],
    [
      d.balance ? 'Balanced' : 'Uneven',
      'Balancing distributes the devices. Uneven routing wastes one fifth of the available capacity.',
      !d.balance,
    ],
    [
      fmt(r.capacity) + ' slots',
      'WebSocket gateways keep a two-way connection open. Each holds up to ' +
        fmt(d.capacity) +
        ' sockets.',
      r.down || r.disconnected > 0,
    ],
    [
      paused ? 'Unavailable' : fmt(r.heartbeat) + '/s',
      'Heartbeats tell us who is online. Shorter intervals mean more signals. Presence can fail independently from messaging.',
      paused,
    ],
    [
      fmt(r.rate) + '/s',
      'The router assigns a sequence number in each conversation. Each partition handles 250,000 messages/s.',
      r.disorder > 0,
    ],
    [
      fmt(r.brokerCap) + '/s',
      'A broker buffers delivery work when producers are faster than consumers.',
      !!r.brokerQueue || r.paused,
    ],
    [
      r.storage ? 'Offline' : d.replica ? 'Replicated' : d.durable ? 'Durable' : 'Memory only',
      'Record an accepted message before returning a receipt. A synchronous copy survives primary failure.',
      r.storage || !d.durable,
    ],
    [
      fmt(r.offlineQueue),
      'Offline history waits for reconnect. Its waiting time is excluded from online latency.',
      !d.inbox,
    ],
    [
      fmt(r.work) + '/s',
      'Workers handle 500,000 operations/s each. Active demand competes with old queued tasks.',
      r.backlog > 0,
    ],
    [
      r.p95 ? r.p95 + ' ms' : 'Unavailable',
      'Online P95 estimates the time by which 95% of online deliveries finish. Check missing and blocked messages separately.',
      r.duplicates > 0 || r.disorder > 0,
    ],
  ]
  return (
    <section className="ar-card lk-map ob-map">
      <div className="ac-row lk-strip">
        <b>Live message path</b>
        <small>
          {d.gateways} gateways · {d.brokers} partitions · {d.workers} workers
        </small>
      </div>
      <div
        className="lk-scroll"
        tabIndex={0}
        role="region"
        aria-label="Interactive messaging architecture"
      >
        <svg viewBox="0 0 740 398">
          {[
            'M164 66H200',
            'M352 66H388',
            'M540 66H576',
            'M464 107V159',
            'M388 200H352',
            'M200 200H164',
            'M88 241V293',
            'M164 334H200',
            'M276 241V293',
            'M352 334H388',
            'M540 334H652V107',
          ].map((path, i) => (
            <g key={i}>
              <path d={path} stroke="var(--rail)" strokeWidth={2} fill="none" />
              {!(
                (i === 2 && paused) ||
                (i === 5 && r.storage) ||
                (i === 8 && r.paused) ||
                (i === 6 && !d.inbox) ||
                !r.sockets
              ) && (
                <path
                  className="ar-moving"
                  d={path}
                  stroke={i >= 7 ? 'var(--cache)' : 'var(--purple)'}
                  strokeWidth={3}
                  strokeDasharray="2 12"
                  strokeLinecap="round"
                  fill="none"
                />
              )}
            </g>
          ))}
          <g fill="var(--sub)" fontSize="12" letterSpacing="1">
            <text x="14" y="141">
              01 CONNECT
            </text>
            <text x="390" y="275">
              02 PERSIST
            </text>
            <text x="562" y="367">
              03 DELIVER
            </text>
          </g>
          {nodes.map((name, i) => {
            const Icon = icons[i],
              tone = data[i][2] ? 'var(--bad)' : i === node ? 'var(--purple)' : 'var(--cache)'
            return (
              <g
                role="button"
                key={i}
                tabIndex={0}
                aria-pressed={i === node}
                transform={'translate(' + pos[i].join(' ') + ')'}
                onClick={() => pick(i)}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault()
                    pick(i)
                  }
                }}
              >
                <rect
                  width={152}
                  height={82}
                  rx={14}
                  stroke={data[i][2] || node === i ? tone : 'var(--edge)'}
                  strokeWidth={2}
                  fill="var(--panel)"
                />
                <Icon x={12} y={15} size={18} color={tone} />
                <text x="38" y="29" fontSize="14" fontWeight={600} fill="var(--text)">
                  {name}
                </text>
                <text
                  x="12"
                  y="60"
                  fontSize={data[i][0].length > 14 ? 12 : 14}
                  fontWeight="600"
                  fill={tone}
                >
                  {data[i][0]}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
      <div className="ac-dna">
        <b>{nodes[node]}</b>
        <p>{data[node][1]}</p>
      </div>
    </section>
  )
}
export function PacketLab({ p, update }: Props) {
  const [order, sort] = useState([3, 1, 2, 2]),
    [drag, grab] = useState(-1),
    [result, show] = useState('')
  function move(i: number, j: number) {
    if (i < 0 || j < 0 || j >= order.length) return
    const a = [...order]
    a.splice(j, 0, ...a.splice(i, 1))
    sort(a)
    show('')
  }
  const words = ['', 'Happy', 'New', 'Year!']
  const output = packets(order, p.design)
  return (
    <section className="ar-card ar-pad">
      <h2>Reorder packets</h2>
      <p>
        Drag the arrivals or use the arrows. Send a shuffled sequence with a duplicate. Correct
        delivery should display each word once in order.
      </p>
      {order.map((n, i) => (
        <div
          key={i}
          className="ob-packet ac-row"
          draggable
          onDragStart={() => grab(i)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={() => move(drag, i)}
          onDragEnd={() => grab(-1)}
        >
          <b>
            #{n} · {words[n]}
          </b>
          <div className="ac-actions">
            <button
              className="icon"
              aria-label={'Move packet ' + (i + 1) + ' up'}
              disabled={!i}
              onClick={() => move(i, i - 1)}
            >
              <ArrowUp />
            </button>
            <button
              className="icon"
              aria-label={'Move packet ' + (i + 1) + ' down'}
              disabled={i === order.length - 1}
              onClick={() => move(i, i + 1)}
            >
              <ArrowDown />
            </button>
          </div>
        </div>
      ))}
      <div className="ac-actions">
        <button
          className="ar-link"
          onClick={() => {
            sort([3, 1, 2, 2])
            show('')
          }}
        >
          Shuffle and retry
        </button>
        <button
          className="ar-link"
          onClick={() => {
            sort([1, 3])
            show('')
          }}
        >
          Drop #2
        </button>
        {!order.includes(2) && (
          <button className="ar-link" onClick={() => sort([...order, 2, 2])}>
            Recover #2
          </button>
        )}
      </div>
      <b>Receiver · {output.map((v) => words[v]).join(' ') || 'Waiting'}</b>
      {!order.includes(2) && <small>Missing #2. Ordered delivery holds later packets.</small>}
      <button
        className="btn"
        onClick={() => {
          const ok =
            p.design.dedup &&
            p.design.ordered &&
            output.join() === '1,2,3' &&
            order.length > 3 &&
            order.some((v, i) => v < order[i - 1])
          if (ok) update({ packetProof: true })
          show(ok ? 'Packet test passed.' : 'Enable both protections and use Shuffle and retry.')
        }}
      >
        Deliver packets
      </button>
      {result && <small role="status">{result}</small>}
    </section>
  )
}
export function Fanout({ p, update }: Props) {
  const [size, resize] = useState(p.brief.group),
    [rate, set] = useState(500)
  const f = fanout(p.design.mode, size, p.net.active, rate)
  return (
    <section className="ar-card ar-pad">
      <h2>Group distribution</h2>
      <p>
        This isolated experiment uses the active member setting. The full replay uses the group size
        from your brief.
      </p>
      <svg className="ob-tree" viewBox="0 0 300 116" aria-hidden="true">
        {Array.from({ length: 16 }, (_, j) => {
          const x = 12 + j * 18,
            branch = 42 + Math.floor(j / 4) * 72
          return (
            <g key={j}>
              <path
                d={'M150 13L' + branch + ' 55L' + x + ' 102'}
                stroke="var(--rail)"
                fill="none"
                strokeWidth="2"
              />
              <circle
                cx={x}
                cy="102"
                r="5"
                fill={j * 100 < 16 * p.net.active ? 'var(--cache)' : 'var(--rail)'}
              />
              <circle cx={branch} cy="55" r="7" fill="var(--purple)" />
            </g>
          )
        })}
        <circle cx="150" cy="13" r="9" fill="var(--cache)" />
      </svg>
      <label>
        Members · {fmt(size)}
        <input
          className="ar-range"
          aria-label="Members"
          type="range"
          min={2}
          max={Math.max(1000, p.brief.group)}
          value={size}
          onChange={(e) => resize(+e.target.value)}
        />
      </label>
      <label>
        Posts/s · {fmt(rate)}
        <input
          className="ar-range"
          aria-label="Posts per second"
          type="range"
          min={1}
          max={10000}
          value={rate}
          onChange={(e) => set(+e.target.value)}
        />
      </label>
      <label>
        Active · {p.net.active}%
        <input
          className="ar-range"
          aria-label="Active share"
          type="range"
          min={0}
          max={100}
          value={p.net.active}
          onChange={(e) => update({ net: { ...p.net, active: +e.target.value } })}
        />
      </label>
      <b>{fmt(f.copies)} recipient copies/s</b>
      {modes.map((m) => (
        <div key={m} className="ac-row">
          <small>{m}</small>
          <b>{fmt(fanout(m, size, p.net.active, rate).work)} ops/s</b>
        </div>
      ))}
      <p>
        Write prepares every copy. Read stores a shared post and serves active members. Hybrid
        switches to shared history above 64 members.
      </p>
    </section>
  )
}
export function NetworkRoom({ p, update }: Props) {
  return (
    <div className="ac-pair">
      <section className="ar-card ar-pad">
        <div className="ac-row">
          <h2>Network Control Room</h2>
          <button className="btn" onClick={() => update({ net: network })}>
            Restore network
          </button>
        </div>
        <p>
          Changes apply immediately. Extra infrastructure faults run from midnight to 00:01:44 in
          the replay. In Devices they stay active until you turn them off. Scheduled failures still
          run.
        </p>
        {ranges.map((k) => (
          <label key={k}>
            {sliders[k][0]} · {p.net[k]}
            <input
              aria-label={sliders[k][0]}
              className="ar-range"
              type="range"
              min={sliders[k][1]}
              max={sliders[k][2]}
              value={p.net[k]}
              onChange={(e) => update({ net: { ...p.net, [k]: +e.target.value } })}
            />
          </label>
        ))}
        <div className="ob-switches">
          {faults.map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={p.net[k]}
                onChange={() => update({ net: { ...p.net, [k]: !p.net[k] } })}
              />
              {incidents[k]}
            </label>
          ))}
        </div>
        <small>
          Offline share, group share, active share and reconnect share describe the crowd. Device
          connectivity is manual. Pause presence to hide online status. Restore the network and sync
          to resume queued sends.
        </small>
      </section>
      <div className="ac-stack">
        <Fanout p={p} update={update} />
        <PacketLab p={p} update={update} />
      </div>
    </div>
  )
}
