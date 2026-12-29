import { useState } from 'react'
import {
  Database,
  Globe,
  Server,
  Layers,
  Link2,
  ShieldCheck,
  MousePointer2,
  ArrowUpRight,
} from 'lucide-react'
import { type Frame, type Design, type Scenario, fmt, code, destination, costs } from './model'
import type { Project } from './projects'

export function MapView({ r, d }: { r: Frame; d: Design }) {
  const [index, pick] = useState(0)
  const bill = costs(d)
  const nodes = [
    [
      'Visitors',
      fmt(r.reads) + '/s',
      MousePointer2,
      'The crowd opens short links. ' +
        (r.hot
          ? fmt(r.hot) + ' visits hit one link each second.'
          : 'The workload counts redirects separately from new links.'),
      false,
    ],
    [
      'API ×' + d.servers,
      fmt(r.cap) + '/s',
      Server,
      'Each API server accepts up to 12,000 requests per second. Create requests enter first. Pool cost · ' +
        bill.api +
        '.',
      r.incoming > r.cap,
    ],
    [
      d.cache ? 'Read cache' : 'Direct path',
      r.warm ? fmt(r.hits) + ' hits/s' : d.cache ? 'Offline' : 'No cache',
      Layers,
      'A hit skips storage. Misses share storage with new links. Check the campaign deadline even on cache hits. Cache cost · ' +
        bill.cache +
        '.',
      (d.cache && !r.warm) || r.stale,
    ],
    [
      'Browser',
      fmt(r.served) + '/s',
      ArrowUpRight,
      'Successful lookups determine P95. Check dropped visits and stale copies separately before declaring a win.',
      r.served < r.reads || r.stale,
    ],
    [
      'Code writer',
      fmt(r.writeOK) + ' saved/s',
      Link2,
      'One writer accepts 2,000 creations per second. A unique constraint blocks conflicting codes. Retry preserves the second destination.',
      r.writeOK < r.writes,
    ],
    [
      'Store ×' + (1 + d.readers),
      r.offline ? 'Offline' : fmt(r.miss + r.writeOK) + ' ops/s',
      Database,
      'The primary and each read replica contribute 10,000 operations per second in this simplified pool. Writes reserve slots first. Cost · ' +
        bill.storage +
        '.',
      r.offline || r.storage < r.miss + r.writeOK,
    ],
    [
      'Standby',
      !d.standby ? 'Off' : r.outage ? 'Promoted' : 'Ready',
      ShieldCheck,
      'A synchronized standby takes over instantly during a regional outage in this model. It does not protect against all stores going offline.',
      r.outage && !d.standby,
    ],
    [
      d.edge ? 'Edge routing' : 'Origin',
      r.global ? (d.edge ? '15 ms' : '100 ms') : 'Local · 8 ms',
      Globe,
      'Global requests spend 100 ms reaching the origin. Local edge routing shortens that to 15 ms in this model.',
      r.global && !d.edge,
    ],
  ] as const
  const pos = [
    [15, 88],
    [191, 88],
    [369, 88],
    [584, 88],
    [191, 234],
    [369, 234],
    [584, 234],
    [15, 234],
  ]
  return (
    <div className="ar-card lk-map">
      <div className="ac-row lk-strip">
        <b>Request path</b>
        <small>
          Opening {fmt(r.reads)}/s · Creating {fmt(r.writes)}/s
        </small>
      </div>
      <div
        className="lk-scroll"
        role="region"
        aria-label="Interactive link architecture"
        tabIndex={0}
      >
        <svg viewBox="0 0 740 338">
          {[
            ['M82 234V170', 'purple'],
            ['M149 129H191', 'purple'],
            ['M325 129H369', 'purple'],
            ['M258 170V234', 'purple'],
            ['M325 275H369', 'purple'],
            ['M436 170V234', 'purple'],
            ['M503 275H544Q560 275 560 259V166Q560 149 584 149', 'purple'],
            ['M503 129H584', 'cache'],
            ['M503 291H584', 'scan'],
          ].map(([path, color], i) => (
            <g key={i}>
              <path d={path} stroke="var(--rail)" fill="none" strokeWidth={2} />
              {(i !== 7 || r.hits > 0) &&
                (i !== 8 || d.standby) &&
                (i !== 6 || r.served > r.hits) && (
                  <path
                    className="ar-moving"
                    d={path}
                    stroke={'var(--' + color + ')'}
                    fill="none"
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeDasharray="3 18"
                  />
                )}
            </g>
          ))}
          <g fontSize="13" fill="var(--sub)">
            <text x="16" y="42">
              READS
            </text>
            <text x="192" y="211">
              Creates
            </text>
            <text x="449" y="209">
              {fmt(r.miss)} misses/s
            </text>
            <text x="540" y="113" textAnchor="middle">
              {r.hits ? 'Hits' : ''}
            </text>
          </g>
          {nodes.map(([name, value, Icon, , bad], i) => {
            const color = bad ? 'var(--bad)' : i === 3 || i === 2 ? 'var(--cache)' : 'var(--purple)'
            return (
              <g
                key={i}
                className="ar-node"
                tabIndex={0}
                role="button"
                aria-pressed={i === index}
                onClick={() => pick(i)}
                onKeyDown={(e) => {
                  if ([' ', 'Enter'].includes(e.key)) {
                    e.preventDefault()
                    pick(i)
                  }
                }}
                transform={'translate(' + pos[i].join(' ') + ')'}
              >
                <rect
                  width={134}
                  height={82}
                  rx={12}
                  stroke={index === i || bad ? color : 'var(--edge)'}
                  strokeWidth={2}
                  fill="var(--panel)"
                />
                <Icon x={10} y={14} size={18} color={color} />
                <text x="34" y="28" fontSize="13" fontWeight={600} fill="var(--text)">
                  {name}
                </text>
                <text x={12} y={59} fontWeight={550} fontSize={14} fill={color}>
                  {value}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
      <div className="ac-dna">
        <b>{nodes[index][0]}</b>
        <p>{nodes[index][3]}</p>
      </div>
    </div>
  )
}

export function Preview({
  p,
  r,
  s,
  add,
}: {
  p: Project
  r: Frame
  s: Scenario
  add: (value: string) => void
}) {
  const [input, type] = useState('https://example.com/summer-sale'),
    [index, pick] = useState(0),
    [msg, say] = useState(''),
    [opened, open] = useState(false)
  const url = p.links[index]
  const id = code(p.brief.links + index, p.design.length)
  const visit = !id
    ? 'Code space full'
    : !r.served
      ? '503 · Service unavailable'
      : r.expired
        ? r.stale
          ? '302 · Stale redirect'
          : '410 · Campaign ended'
        : s.mission === 3 && s.second >= 8 && !p.design.unique
          ? 'Conflict · Two destinations'
          : '302 · Redirect'
  const isHit = r.hits > 0
  return (
    <section className="ar-card ar-pad lk-preview">
      <h2>
        <Globe />
        Product preview
      </h2>
      <small>Local simulation · no external requests</small>
      <form
        className="ac-stack"
        onSubmit={(e) => {
          e.preventDefault()
          const value = destination(input)
          if (!value) return say('Enter an HTTP or HTTPS address without credentials.')
          const n = p.links.indexOf(value)
          if (n < 0) {
            if (p.links.length >= 100) return say('This preview holds 100 links.')
            if (!code(p.brief.links + p.links.length, p.design.length))
              return say('No code fits the next ID. Increase code length in Design.')
            if (!r.writeOK) return say('Writer unavailable. Restore service and try again.')
            add(value)
          }
          pick(n < 0 ? p.links.length : n)
          open(false)
          say('')
        }}
      >
        <label>
          Destination
          <input
            aria-label="Destination"
            maxLength={500}
            value={input}
            onChange={(e) => type(e.target.value)}
          />
        </label>
        <button className="btn primary">
          <Link2 />
          Create short link
        </button>
      </form>
      {msg && <p role="alert">{msg}</p>}
      {url && (
        <>
          {p.links.length > 1 && (
            <select
              aria-label="Choose a link"
              value={index}
              onChange={(e) => {
                pick(+e.target.value)
                open(false)
              }}
            >
              {p.links.map((v, i) => (
                <option key={i} value={i}>
                  {v}
                </option>
              ))}
            </select>
          )}
          <div className="lk-window">
            <div>
              <i />
              <i />
              <i /> brft.test
            </div>
            <strong>{id ? 'brft.test/' + id : 'Code space full'}</strong>
            <button className="btn" onClick={() => open(!opened)}>
              {opened ? 'Close preview' : 'Open link'} <ArrowUpRight />
            </button>
            {opened && (
              <>
                <b className={visit === '302 · Redirect' ? 'ar-good' : 'ar-warn'}>{visit}</b>
                {visit.startsWith('302') && <p>{url}</p>}
                <small>
                  {visit.startsWith('302')
                    ? (isHit ? 'Cache hit · ' + r.hitMs : 'Storage · ' + r.missMs) + ' ms'
                    : 'No destination opened'}
                </small>
              </>
            )}
          </div>
          <small>
            Representative lookup at this second. {fmt(r.reads - r.served)} visits/s dropped.
            Changing the width re-encodes the demo IDs.
          </small>
        </>
      )}
      {s.mission === 1 && <p>Hot link · {fmt(r.hot)} visits/s</p>}
      {s.mission === 2 && (
        <p>
          Deadline · 8 s.{' '}
          {r.expired
            ? r.stale
              ? 'Cached answer still live.'
              : 'Campaign closed.'
            : 'Campaign active.'}
        </p>
      )}
      {s.mission === 3 && (
        <p>
          Contested code abc123 · {s.second >= 8 ? r.collision.result : 'Two writes arrive at 8 s.'}
        </p>
      )}
      {s.mission === 4 && (
        <p>
          Primary · {r.outage ? 'offline' : 'online'}.{' '}
          {r.outage && p.design.standby ? 'Standby promoted.' : ''}
        </p>
      )}
    </section>
  )
}
