import {
  clients,
  layers,
  metrics,
  type Frame,
  type Design,
  type Action,
  interventions,
  trace,
} from './model'
import { useState } from 'react'
export const n = (v: number) => v.toLocaleString('en-US')
export function TruthMap({ f, d, select }: { f: Frame; d: Design; select?: (i: number) => void }) {
  const down = d.faults.some((i) => i === 4 || i === 6) && f.time < 500
  const nodes = [{ version: f.source }, ...f.copies]
  return (
    <svg
      className="ct-map"
      role="img"
      aria-label="NX-4824 database and cached versions"
      viewBox="0 0 720 276"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern id="ct-grid" width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="#343750" />
        </pattern>
      </defs>
      <rect width="720" height="276" rx="14" fill="#101326" />
      <rect width="720" height="276" fill="url(#ct-grid)" />
      <g stroke="#8271c6" fill="none" strokeWidth="2">
        <path
          d="M360 87V173M120 173V140Q120 130 130 130H590Q600 130 600 140V173"
          strokeDasharray="6 4"
        />
      </g>
      <rect x="243" y="114" width="234" height="32" rx="16" stroke="#6a589e" fill="#282143" />
      <text x="360" y="135" textAnchor="middle" fontSize="14" fontFamily="system-ui" fill="#d2c5ff">
        {f.time < 30
          ? 'NX-4824 · ₹4,999'
          : down
            ? 'Edge offline'
            : f.time < d.delivery + (d.faults.includes(2) ? 220 : 0)
              ? 'Invalidation in flight'
              : (f.log.at(-1)?.split(' · ')[0] ?? 'Event bus')}
      </text>
      {nodes.map((c, i) => {
        const stale = c && c.version < f.source
        const col = !c ? '#a6adc5' : stale ? '#ffac72' : '#5de3c6'
        return (
          <g
            key={i}
            transform={`translate(${i ? 20 + (i - 1) * 240 : 260} ${i ? 174 : 14})`}
            fontFamily="system-ui"
            onClick={() => select?.(i)}
            style={{ cursor: select ? 'pointer' : 'default' }}
          >
            <rect width="200" height={i ? 88 : 74} rx="12" fill="#1c2037" stroke={col} />
            <text x="15" y="25" fontSize="15" fontWeight="600" fill="#f6f4ff">
              {['Database', ...layers][i]}
            </text>
            <text x="184" y="25" textAnchor="end" fontSize="14" fill={col}>
              {c ? 'v' + c.version : '—'}
            </text>
            <text x="15" y="50" fill={col} fontSize="17" fontWeight="600">
              {!c ? 'Empty' : c.version === 42 ? 'Active' : 'Cancelled'}
            </text>
            <circle cx="180" cy="44" r="5" fill={col} />
            {i > 0 && (
              <text x="15" y="73" fill="#c2c7de" fontSize="13">
                {i === 3 && down ? 'Offline · ' : ''}
                {!c ? 'Refresh on read' : stale ? 'Stale · 1 behind' : 'Current'}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}
export function Explore({
  r,
  index,
  seek,
  d,
  fork,
}: {
  r: Frame[]
  index: number
  seek: (i: number) => void
  d: Design
  fork: (a: Action) => void
}) {
  const f = r[index],
    m = metrics(r.slice(0, index + 1))
  const [tab, view] = useState(0),
    [node, select] = useState(2),
    [client, pick] = useState(0),
    [kind, action] = useState(1)
  const c = f.copies[node - 1],
    read = f.reads.find((x) => x.client === client)
  const first = r.findIndex((x) => x.error)
  return (
    <>
      <div className="ct-row">
        {['Truth Map', 'Five screens', 'Freshness', 'Event inbox'].map((x, i) => (
          <button key={i} aria-pressed={tab === i} onClick={() => view(i)}>
            {x}
          </button>
        ))}
      </div>
      {tab === 0 && (
        <>
          <TruthMap f={f} d={d} select={select} />
          <div className="ct-row">
            {['Database', ...layers].map((x, i) => (
              <button key={i} aria-pressed={i === node} onClick={() => select(i)}>
                {x}
              </button>
            ))}
          </div>
          {!node ? (
            <p>
              Authoritative record · {f.source === 42 ? 'ACTIVE v42' : 'CANCELLED v43 at 30 ms'}.
              The database decides whether a ticket is valid.
            </p>
          ) : (
            <p>
              {c
                ? c.source +
                  ' · saved at ' +
                  c.time +
                  ' ms · expires at ' +
                  (c.time + d.ttl) +
                  ' ms'
                : 'Empty · the next lookup fetches from the database'}
              . Minimum version {f.floors[node - 1] || 'unset'} ·{' '}
              {['Desktop', 'Mobile', 'Scanner'][node - 1]} path.
            </p>
          )}
        </>
      )}
      {tab === 1 && (
        <>
          <h2>One ticket, five decisions</h2>
          {clients.map((x, i) => {
            const a = f.reads.find((y) => y.client === i)
            return (
              <button
                key={i}
                className="ct-screen"
                aria-pressed={i === client}
                onClick={() => pick(i)}
              >
                <b>{x}</b>
                <span className={a?.version === 42 ? 'ct-bad' : ''}>{a?.answer ?? 'Pending'}</span>
                <small>{a?.version ? 'v' + a.version : '—'}</small>
              </button>
            )
          })}
          <p>
            {read
              ? read.time + ' ms · ' + clients[client] + ' → ' + read.path + ' → ' + read.answer
              : clients[client] + ' has not read this ticket yet.'}{' '}
            {read?.unsafe && 'Anaya could enter with a cancelled ticket.'}
          </p>
          <button onClick={() => seek(r.findIndex((x) => x.id === 'read' + client))}>
            Follow request
          </button>
        </>
      )}
      {tab === 2 && (
        <>
          <h2>Answer quality</h2>
          <p>Only completed screen decisions count. A cache hit can still return an old answer.</p>
          {Object.entries({
            'Cache hits': m.hit + ' / ' + f.reads.length,
            'Fresh hits': m.fresh + ' / ' + m.hit,
            'Stale reads': m.stale + ' / ' + f.reads.length,
            'Maximum stale age': m.maxAge + ' ms',
            'Edge update delay': m.delay === null ? 'Not delivered' : m.delay + ' ms',
            'Owner violations': Number(f.reads.some((x) => x.client === 0 && x.version === 42)),
            'Unsafe admissions': m.invalid,
            'Blocked old fills': f.blocked,
          }).map(([x, y]) => (
            <div className="ct-line" key={x}>
              {x}
              <b>{y}</b>
            </div>
          ))}
        </>
      )}
      {tab === 3 && (
        <>
          <h2>Delivery ledger</h2>
          <p>Ticket cancellation · NX-4824 · v43</p>
          {f.log.length
            ? f.log.map((x, i) => (
                <div className="ct-line" key={i}>
                  {i + 1} · {x}
                </div>
              ))
            : 'Waiting for the publisher.'}
          <p>
            Reconciliation checks each cache against the authoritative record. It cannot undo an
            earlier admission.
          </p>
        </>
      )}
      <div className="ct-focus">
        <div className="ct-line">
          <b>
            {f.time} ms · {f.title}
          </b>
          <small>
            {index + 1} / {r.length}
          </small>
        </div>
        {f.detail}
      </div>
      <input
        aria-label="Event cursor"
        type="range"
        min={0}
        max={r.length - 1}
        value={index}
        onChange={(e) => seek(+e.target.value)}
      />
      <div className="ct-row">
        <button disabled={!index} onClick={() => seek(index - 1)}>
          Previous
        </button>
        <button disabled={index === r.length - 1} onClick={() => seek(index + 1)}>
          Next event
        </button>
        <button disabled={first < 0} onClick={() => seek(first)}>
          First error
        </button>
        <button onClick={() => seek(r.length - 1)}>Final audit</button>
      </div>
      <details>
        <summary>Time Travel Debugger · all events</summary>
        {r.map((x, i) => (
          <button
            className="ct-screen"
            key={x.id}
            onClick={() => seek(i)}
            aria-pressed={i === index}
          >
            <span>{x.time} ms</span>
            <b>{x.title}</b>
            <small>{x.error ? 'Error' : 'v' + x.source}</small>
          </button>
        ))}
      </details>
      <div className="ct-row">
        <select aria-label="What if" value={kind} onChange={(e) => action(+e.target.value)}>
          {interventions.map((x, i) => (
            <option key={i} value={i}>
              {x}
            </option>
          ))}
        </select>
        <button onClick={() => fork({ kind, at: f.id })}>Fork here</button>
      </div>
      <small>
        Keep earlier events unchanged. Apply one intervention just before the selected event.
      </small>
    </>
  )
}
export function Compare({ d, a }: { d: Design; a: Action }) {
  const left = trace(d),
    right = trace(d, a)
  const before = metrics(left),
    after = metrics(right)
  const pos = left.findIndex((x) => x.id === a.at)
  return (
    <div className="ct-focus">
      <b>
        Saved fork · {left[pos].time} ms · {interventions[a.kind]}
      </b>
      <p>
        Stale reads {before.stale} → {after.stale} · Unsafe entries {before.invalid} →{' '}
        {after.invalid} · Blocked writes {left.at(-1)!.blocked} → {right.at(-1)!.blocked}
      </p>
      <details>
        <summary>Compare replay from this point</summary>
        {right.slice(pos).map((x, j) => (
          <p key={x.id}>
            <b>{x.time} ms</b> {left[pos + j].detail} → {x.detail}
          </p>
        ))}
      </details>
    </div>
  )
}
