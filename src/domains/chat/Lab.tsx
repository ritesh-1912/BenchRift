import { useState, useEffect, useMemo } from 'react'
import { ArrowLeft, Bookmark, Pause, Play, RotateCcw, Radio, Orbit } from 'lucide-react'
import { Contract, Controls, Plans } from './Design'
import { MapView, NetworkRoom, PacketLab, Fanout } from './Network'
import { Companion, Devices, XRay, useBridge } from './PlaygroundDevices'
import { nextChat, type Command } from './devices'
import { Mission, Battle, SQL, Journal } from './Activities'
import { type Project, create, save, recent } from './projects'
import { guided, fmt, missions, clock, times, replay, network, type Design } from './model'
import '../../interviews/interview.css'
import '../../interviews/maya/maya.css'
import './orbit.css'

export default function Lab({ id, prompt, peer }: { id?: string; prompt?: string; peer?: string }) {
  const [initial, set] = useState(() =>
    id && id !== 'peer' ? recent().find((p) => p.id === id) : undefined,
  )
  if (id === 'peer' && peer) return <Companion token={peer} />
  return (
    <main className="wrap ar ac pg ob">
      <a className="ar-link" href="#architect">
        <ArrowLeft />
        Architecture Playground
      </a>
      {initial ? (
        <Workspace initial={initial} reset={() => set(undefined)} />
      ) : id && id !== 'brief' ? (
        <p>
          This lab is unavailable in this browser. <a href="#architect/chat">Start a new network</a>
        </p>
      ) : (
        <Contract
          prompt={prompt ?? ''}
          begin={(b, d) => {
            const p = create(b, d)
            if (save(p)) location.hash = '#architect/chat/' + p.id
            else set(p)
            window.scrollTo(0, 0)
          }}
        />
      )}
    </main>
  )
}
const tabs = [
  'Architecture',
  'Devices',
  'Message X-Ray',
  'Network',
  'Battle',
  'Generate',
  'Journal',
]
const events: [number, string, number][] = [
  [0, 'Connections open', 2],
  [30, 'Groups wake up', 4],
  [50, 'Presence spikes', 3],
  [60, 'Midnight peak', 4],
  [75, 'Gateway restart', 2],
  [90, 'Reconnect wave', 1],
  [105, 'Broker slowdown', 5],
  [120, 'Storage outage', 6],
  [135, 'Receipts lost', 2],
  [150, 'Recovery', 8],
  [180, 'Offline sync', 7],
  [240, 'Reconcile', 9],
]
function Workspace({ initial, reset }: { initial: Project; reset: () => void }) {
  const [p, set] = useState(initial),
    [page, tab] = useState(0),
    [node, pick] = useState(2),
    [t, seek] = useState(times[initial.mission]),
    [speed, rate] = useState(5),
    [playing, play] = useState(false),
    [saved, status] = useState(true),
    [message, tell] = useState(''),
    [id, trace] = useState(0)
  const { brief: b, design: d, net: n, mission: i, chat: c } = p
  const timeline = useMemo(() => replay(b, d, i, n), [b, d, i, n])
  const r = timeline[t]
  useEffect(() => status(save(p)), [p])
  useEffect(() => {
    if (!playing) return
    if (t === 240) {
      play(false)
      return
    }
    const id = setTimeout(() => seek(t + 1), 1000 / speed)
    return () => clearTimeout(id)
  }, [playing, t, speed])
  function update(data: Partial<Project>) {
    set((v) => ({ ...v, ...data }))
  }
  function send(cmd: Command) {
    set((v) => ({ ...v, chat: nextChat(v.chat, cmd, v.design, v.net) }))
  }
  const bridge = useBridge(c, n, send)
  function open(n: number) {
    tab(n)
    play(false)
    tell('')
    window.scrollTo(0, 0)
  }
  function go(m: number) {
    update({ mission: m })
    open(0)
    seek(times[m])
    pick([2, 6, 4, 8, 1][m])
  }
  function change(design: Design) {
    update({ design, packetProof: p.packetProof && design.dedup && design.ordered })
    tell('')
  }
  function snapshot() {
    update({
      history: [
        ...p.history,
        { name: missions[i][0] + ' · ' + new Date().toLocaleTimeString(), design: d },
      ].slice(-50),
    })
    tell('Design saved in Journal.')
  }
  function apply(v: Design) {
    snapshot()
    change(v)
    open(0)
    tell('Design applied. Your previous version is in Journal.')
  }
  function inspect(n: number) {
    pick(n)
    open(0)
    requestAnimationFrame(() =>
      document.querySelector('.ob-map')?.scrollIntoView({ block: 'center' }),
    )
  }
  const props = { p, update }
  const modified = JSON.stringify(n) !== JSON.stringify(network)
  return (
    <>
      <div className="ac-row">
        <div>
          <div className="ac-label">
            <Orbit />
            Orbit · {guided(b) ? 'Guided' : 'Practice'}
          </div>
          <h1>{p.name}</h1>
        </div>
        <div className="ac-actions">
          <small>{saved ? 'Saved locally' : 'Storage unavailable · export before leaving'}</small>
          <button className="btn" onClick={snapshot}>
            <Bookmark />
            Save version
          </button>
          <a
            className="btn"
            href="#architect/chat"
            onClick={(e) => {
              if (location.hash === '#architect/chat') {
                e.preventDefault()
                reset()
              }
            }}
          >
            New network
          </a>
        </div>
      </div>
      <div className="ar-tabs" role="group" aria-label="Orbit workspace">
        {tabs.map((v, j) => (
          <button key={v} aria-pressed={j === page} onClick={() => open(j)}>
            {v}
          </button>
        ))}
        <span>{p.records.filter(Boolean).length}/5 recorded</span>
      </div>
      {message && (
        <div className="ar-notice" role="status">
          {message}
        </div>
      )}
      {modified && page < 5 && (
        <div className="ac-row ar-notice">
          <b>Practice network settings active</b>
          <button className="ar-link" onClick={() => update({ net: network })}>
            Reset practice
          </button>
        </div>
      )}
      {page === 6 ? (
        <Journal {...props} apply={apply} />
      ) : page === 5 ? (
        <Plans b={b} apply={apply} />
      ) : page === 4 ? (
        <Battle {...props} apply={apply} />
      ) : page === 1 ? (
        <Devices
          c={c}
          n={n}
          send={send}
          bridge={bridge}
          inspect={(v) => {
            trace(v)
            open(2)
          }}
        />
      ) : page === 2 ? (
        <XRay c={c} id={id} pick={trace} send={send} inspect={inspect} />
      ) : (
        <>
          <div className="ac-timeline">
            {missions.map(([name], j) => (
              <button aria-pressed={i === j} key={j} onClick={() => go(j)}>
                <span>{p.records[j] ? '✓' : j + 1}</span>
                {j === 0 && !guided(b) ? 'Connections' : name}
              </button>
            ))}
          </div>
          <div className="ob-stats">
            {[
              [fmt(r.sockets), 'Connected now', r.sockets < b.connections],
              [fmt(r.rate) + '/s', 'Incoming messages', false],
              [fmt(r.rejected), 'Blocked attempts', !!r.rejected],
              [fmt(r.lost), 'Accepted lost', !!r.lost],
              [r.p95 ? r.p95 + ' ms' : '—', 'Online P95', r.p95 >= b.target],
              [fmt(r.credits) + ' / ' + fmt(b.budget), 'Credits', r.credits > b.budget],
            ].map(([v, label, bad]) => (
              <div className="ar-card" key={String(label)}>
                <small>{label}</small>
                <b className={bad ? 'ar-bad' : ''}>{v}</b>
              </div>
            ))}
          </div>
          <section className="ar-card lk-clock">
            <div className="ac-row">
              <div className="ac-actions">
                <button
                  className="btn"
                  onClick={() => {
                    if (t === 240) seek(0)
                    play(!playing)
                  }}
                >
                  {playing ? (
                    <>
                      <Pause />
                      Pause
                    </>
                  ) : (
                    <>
                      <Play />
                      Play
                    </>
                  )}
                </button>
                <button
                  className="icon"
                  aria-label="Rewind storm"
                  onClick={() => {
                    play(false)
                    seek(0)
                  }}
                >
                  <RotateCcw />
                </button>
                <select
                  aria-label="Playback speed"
                  value={speed}
                  onChange={(e) => rate(+e.target.value)}
                >
                  {[1, 5, 10].map((n) => (
                    <option key={n} value={n}>
                      {n}×
                    </option>
                  ))}
                </select>
                <b>{clock(t)}</b>
                <small>
                  {i === 4 ? events.filter(([s]) => s <= t).at(-1)?.[1] : missions[i][0]}
                </small>
              </div>
              <div className="ac-actions">
                <button
                  className="ar-link"
                  onClick={() => {
                    play(false)
                    seek(60)
                  }}
                >
                  Jump to midnight
                </button>
                <button className="ar-link" onClick={() => open(page === 3 ? 0 : 3)}>
                  {page === 3 ? 'Inspect map' : 'Network controls'}
                </button>
              </div>
            </div>
            <div className="lk-bars" aria-hidden="true">
              {timeline
                .filter((v) => v.t % 4 === 0)
                .map((v) => (
                  <i
                    key={v.t}
                    style={{
                      height: 12 + (86 * v.rate) / b.peak + '%',
                      background: v.alerts.length ? 'var(--scan)' : 'var(--cache)',
                      opacity: v.t <= t ? 1 : 0.4,
                    }}
                  />
                ))}
            </div>
            <input
              type="range"
              className="ar-range"
              aria-label="Storm second"
              value={t}
              min={0}
              max={240}
              onChange={(e) => {
                play(false)
                seek(+e.target.value)
              }}
            />
            <div className="ac-row">
              <small>23:59 · Open</small>
              <small>Orange · alert · {fmt(r.accepted)} accepted so far</small>
              <small>00:03 · Reconcile</small>
            </div>
          </section>
          {page === 3 ? (
            <NetworkRoom {...props} />
          ) : (
            <div className="lk-layout">
              <div className="ac-stack">
                <MapView r={r} d={d} node={node} pick={pick} paused={n.presence} />
                <div className="ar-notice">
                  <b>{r.alerts.join(' · ') || 'No active warnings at this second.'}</b>
                </div>
                <Controls d={d} change={change} />
              </div>
              <div className="ac-stack">
                <Mission key={i} {...props} next={() => (i === 4 ? open(6) : go(i + 1))} />
                {i === 1 && <SQL {...props} />}
                {i === 2 && <PacketLab {...props} />}
                {i === 3 && <Fanout {...props} />}
                <section className="ar-card ar-pad">
                  <h2>
                    <Radio />
                    Delivery health
                  </h2>
                  {Object.entries({
                    'Queued operations': r.queue,
                    'Waiting offline': r.offlineQueue,
                    'Visible duplicates': r.duplicates,
                    'Ordering faults': r.disorder,
                    'Reconnect attempts/s': r.retry,
                    'Peak reconnects/s': r.peakAttempts,
                  }).map(([k, v]) => (
                    <div className="ac-row" key={k}>
                      <small>{k}</small>
                      <b>{fmt(v)}</b>
                    </div>
                  ))}
                  <button className="ar-link" onClick={() => open(1)}>
                    Try a sample chat →
                  </button>
                </section>
              </div>
            </div>
          )}
          <details className="ar-card ar-pad">
            <summary>Storm timeline and assumptions</summary>
            <p>
              Jump to an event to inspect the final storm. Each change replays the scenario from the
              start.
            </p>
            <div className="ac-actions">
              {events.map(([start, label, j]) => (
                <button
                  className="ac-tag"
                  key={start}
                  onClick={() => {
                    go(4)
                    seek(start)
                    pick(j)
                  }}
                >
                  {clock(start)} · {label}
                </button>
              ))}
            </div>
            <p>
              {fmt(b.connections)} connections · {fmt(b.normal)} normal messages/s · {fmt(b.peak)}{' '}
              peak · up to {fmt(b.group)} members. Online P95 must be below {b.target} ms. P95
              estimates the time within which 95% of online deliveries finish.
            </p>
            <p>
              One tick represents a second. Blocked attempts never reach the log. An accepted
              message lost after a restart is a separate failure. Online latency excludes offline
              waiting. Missing history catches up after 00:02 in a simplified sync window.
            </p>
            <p>
              Connections, credits, delays and large-scale traffic are simulated. Sample messages
              use their own clock and manual network settings. Only the local SQL test runs a
              database. No remote messaging service is involved.
            </p>
          </details>
        </>
      )}
    </>
  )
}
