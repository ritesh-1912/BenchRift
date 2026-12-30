import { useState } from 'react'
import {
  Radio,
  Camera,
  Cpu,
  Layers,
  Shield,
  Database,
  Globe,
  MonitorPlay,
  ScrollText,
} from 'lucide-react'
import { regions, clock, tick, qualities, fmt, rates, shares, practice } from './model'
import { seconds, Select } from './Design'
import { replace } from './projects'
import type { View } from './Broadcast'
const sites = [
  [377, 100],
  [539, 183],
  [599, 220],
  [202, 129],
  [671, 145],
  [706, 302],
]
export function MapRoom({ r, v, update, t, i, watch, go }: View) {
  const net = r.nets[Math.floor(t)],
    c = net.clients[i],
    dest = c.j
  const toggle = (j: number) =>
    update({ d: { ...v.d, sites: replace(v.d.sites, j, !v.d.sites[j]) } })
  return (
    <section className="ar-card ar-pad">
      <div className="ac-row">
        <h2>Global delivery</h2>
        <b>
          {v.d.route} · {v.d.edge} Tb/s per edge
        </b>
      </div>
      <div className="pl-world">
        <svg viewBox="0 0 800 375" aria-hidden="true">
          <g fill="#243949" stroke="#41596d" strokeWidth="1.2" strokeLinejoin="round">
            <path d="M22 80L80 41 143 53 190 31 232 56 197 75 223 99 255 87 273 103 223 119 188 160 168 148 154 164 192 203 177 203 136 181 91 117 68 92 28 104Z" />
            <path d="M236 23L318 15 299 67 262 79Z M191 200L215 184 247 199 259 216 302 228 278 267 252 281 218 350 211 318 213 272 189 241Z" />
            <path d="M355 145L409 138 436 158 460 159 479 202 505 208 479 247 464 290 434 319 414 295 413 257 395 232 350 220 331 186Z" />
            <path d="M353 128L364 100 397 86 420 54 478 71 530 40 584 50 621 33 750 57 707 75 679 96 638 110 658 131 635 159 595 183 607 219 574 177 555 190 545 217 512 171 478 185 450 148 420 123 395 125 378 112Z M664 124L677 151 663 162 668 143Z M576 222L652 237 687 226 667 249 598 235Z M645 279L684 256 710 265 731 302 696 323 678 304 640 308Z M739 338L762 314 757 336Z" />
          </g>
          {dest >= 0 && dest !== i && (
            <path
              d={
                'M' +
                sites[i].join(' ') +
                ' Q' +
                (sites[i][0] + sites[dest][0]) / 2 +
                ' 12 ' +
                sites[dest].join(' ')
              }
              fill="none"
              stroke="#ffab9a"
              strokeWidth="3"
              strokeDasharray="6 6"
            />
          )}
        </svg>
        {sites.map(([x, y], j) => (
          <button
            key={j}
            className={net.up[j] ? '' : 'down'}
            aria-label={'Inspect ' + regions[j]}
            aria-pressed={j === i}
            onClick={() => watch(j)}
            style={{ left: x / 8 + '%', top: y / 3.75 + '%' }}
          >
            <span>{regions[j]}</span>
          </button>
        ))}
      </div>
      <div className="ac-row">
        <b>
          {regions[i]} → {regions[dest] ?? 'No route'}
        </b>
        <small>
          {fmt(Math.round(net.viewers * shares[i]))} viewers · {fmt(c.speed)} Mbps per sample
        </small>
        <button className="ar-link" onClick={() => go(0)}>
          Watch this feed
        </button>
      </div>
      <div className="pl-three">
        {regions.map((name, j) => (
          <div key={name} className="ac-box">
            <div className="ac-row">
              <b>{name}</b>
              <small>{net.up[j] ? 'Online' : 'Offline'}</small>
            </div>
            <small>
              {fmt(net.traffic[j])} / {v.d.edge} Tb/s · {fmt((net.up[j] ? net.cache : 0) * 100)}%
              hits
            </small>
            <meter
              aria-label={name + ' utilization'}
              max={v.d.edge}
              value={Math.min(v.d.edge, net.traffic[j])}
            />
            <small>
              {seconds(r.viewers[j].frames[Math.floor(t / tick)].stalls)} stalled locally ·{' '}
              {v.d.sites[j] ? 75 + v.d.edge * 8 : 0} credits
            </small>
            <div className="ac-actions">
              <button className="btn" aria-pressed={i === j} onClick={() => watch(j)}>
                Watch {name}
              </button>
              <button className="ar-link" onClick={() => toggle(j)}>
                {v.d.sites[j] ? 'Disable ' : 'Enable '}
                {name}
              </button>
            </div>
          </div>
        ))}
      </div>
      <p>
        Schematic map. A site can serve viewers from other regions. Load is estimated demand before
        capacity limits. The Mumbai incident runs from 89:20 to 90:30.
      </p>
      <div className="ac-actions">
        <button className="btn" onClick={() => update({ p: { ...v.p, outage: i } })}>
          Fail selected site
        </button>
        <button className="btn" onClick={() => update({ p: practice })}>
          Restore network
        </button>
      </div>
    </section>
  )
}
export function Pipeline({ v, r, i, t, go }: View) {
  const [node, pick] = useState(6)
  const n = r.nets[Math.floor(t)],
    c = n.clients[i],
    f = r.viewers[i].frames[Math.floor(t / tick)]
  const nodes = [
    [
      'Camera',
      clock(Math.min(300, t)),
      'The stadium produces one shared sequence of frames. The viewer clock can lag behind.',
    ],
    [
      'Ingest',
      'Live',
      'The gateway accepts the feed. Camera capture and ingest share one timestamp in this model.',
    ],
    [
      'Transcode',
      fmt(n.encode) + ' s',
      'Workers compress the feed at several resolutions. More workers or acceleration can prevent a backlog.',
    ],
    [
      'Package',
      v.d.segment + ' s pieces',
      'Cut the feed into small files. Short files arrive sooner but require more requests.',
    ],
    [
      'Manifest',
      fmt(1 / v.d.segment) + '/s',
      'The player reads a playlist to find the next file. It updates once per segment.',
    ],
    [
      'Origin',
      fmt(n.origin) + ' Tb/s',
      'The source supplies cache misses. A shield combines repeated requests before they reach storage.',
    ],
    [
      'Shield',
      v.d.shield ? 'On' : 'Off',
      'The teaching model forwards 16% of missed traffic when the shield is on.',
    ],
    [
      'CDN',
      regions[c.j] ?? 'No route',
      'Edge servers hold nearby copies. Select a viewer on the global map to see its route.',
    ],
    [
      'Player',
      seconds(f.buffer),
      'The buffer holds downloaded video. Playback freezes if the player runs out.',
    ],
  ]
  return (
    <section className="ar-card ar-pad">
      <div className="ac-row">
        <h2>The video path</h2>
        <small>{regions[i]} · select a stage</small>
      </div>
      <div className="pl-pipe">
        {nodes.map(([name, value], j) => {
          const Icon = [
            Camera,
            Radio,
            Cpu,
            Layers,
            ScrollText,
            Database,
            Shield,
            Globe,
            MonitorPlay,
          ][j]
          return (
            <button key={j} className="ac-box" aria-pressed={node === j} onClick={() => pick(j)}>
              <Icon />
              <b>{name}</b>
              <small>{value}</small>
            </button>
          )
        })}
      </div>
      <div className="ac-box">
        <b>{nodes[node][0]}</b>
        <p>{nodes[node][2]}</p>
        <button className="ar-link" onClick={() => go(node === 7 ? 2 : 3)}>
          {node === 7 ? 'Inspect delivery' : 'Open Segment X-Ray'}
        </button>
      </div>
    </section>
  )
}
export function Trace({ v, r, i, t, update, seek, go }: View) {
  const { segments, frames } = r.viewers[i]
  const frame = frames[Math.floor(t / tick)]
  const [pinned, pin] = useState<number>()
  const s = segments[pinned ?? frame.segment] ?? segments[frame.segment]
  if (!s)
    return (
      <p className="ar-notice">
        No file reached this route. Restore the network or enable an edge.{' '}
        <button className="ar-link" onClick={() => go(0)}>
          Control room
        </button>
      </p>
    )
  const steps = [
    ['Capture ends', s.end],
    ['Encoded', s.encode],
    ['Published', s.ready],
    ['Requested', s.request],
    ['Downloaded', s.download],
    ['First frame', s.play],
  ] as const
  return (
    <section className="ar-card ar-pad">
      <div className="ac-row">
        <h2>Segment X-Ray</h2>
        <small>Full replay · {regions[i]}</small>
      </div>
      <div className="ac-actions">
        <Select
          label="Segment"
          value={'#' + s.id + ' · ' + clock(s.start)}
          items={segments.map((x) => '#' + x.id + ' · ' + clock(x.start))}
          change={(x) => pin(parseInt(x.slice(1)) - 1)}
        />
        <button className="btn" onClick={() => pin(undefined)}>
          Follow player
        </button>
        <button
          className="btn"
          onClick={() => pin(segments.findIndex((x) => x.start <= 210 && x.end > 210))}
        >
          Winning goal
        </button>
      </div>
      <div className="pl-strip">
        {segments.slice(Math.max(0, s.id - 7), s.id + 6).map((x) => (
          <button
            key={x.id}
            className="btn"
            aria-pressed={x.id === s.id}
            onClick={() => pin(x.id - 1)}
          >
            #{x.id}
            <small>{qualities[x.q]}p</small>
          </button>
        ))}
      </div>
      <h2>
        {clock(s.start)} – {clock(s.end)} · {qualities[s.q]}p
      </h2>
      <p>
        {fmt(s.mb)} megabits at {rates[s.q]} Mbps · Requested via {regions[s.site]} ·{' '}
        {s.fault === 'Drop'
          ? 'Dropped once, retry after 2 s'
          : s.fault === 'None'
            ? 'Normal request'
            : s.fault}
      </p>
      <div className="pl-steps">
        {steps.map(([name, time]) => (
          <button key={name} disabled={!isFinite(time) || time < 0} onClick={() => seek(time)}>
            <b>{name}</b>
            <small>
              {isFinite(time) ? clock(time) + ' · +' + seconds(time - s.start) : 'Outside replay'}
            </small>
          </button>
        ))}
      </div>
      <p>
        Times are relative to the first captured frame. Select a stage to move the stadium clock.
        Drop adds a retry, Delay holds a file for 4 s and Miss adds a 750 ms origin fetch.
      </p>
      <div className="ac-actions">
        {(['Drop', 'Delay', 'Miss', 'None'] as const).map((fault) => (
          <button
            key={fault}
            disabled={s.start < 0 && fault !== 'None'}
            className="btn"
            onClick={() => {
              update({ p: { ...v.p, fault, cut: Math.max(0, s.start) } })
              pin(s.id - 1)
            }}
          >
            {fault === 'None' ? 'Clear fault' : fault + ' segment'}
          </button>
        ))}
      </div>
      <small>
        One practice fault at a time. Pre-roll is read-only. Other files follow the same playback
        rules.
      </small>
    </section>
  )
}
