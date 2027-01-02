import { useState } from 'react'
import {
  Globe,
  Cable,
  Handshake,
  FileKey,
  ShieldCheck,
  Send,
  Network,
  Server,
  Database,
  ShoppingBag,
} from 'lucide-react'
import { host, regions, edges, status, matches, bundles, type simulate, type Op } from './model'
export type Context = {
  s: ReturnType<typeof simulate>
  act: (op: Op, v?: number) => void
  t: number
  edge: number
  select: (n: number) => void
}
const labels = [
  'DNS',
  'TCP',
  'TLS hello',
  'Certificate',
  'Validation',
  'HTTP',
  'Routing',
  'Service',
  'Database',
  'Response',
]
const icons = [
  Globe,
  Cable,
  Handshake,
  FileKey,
  ShieldCheck,
  Send,
  Network,
  Server,
  Database,
  ShoppingBag,
]
export function Journey({ s, t, act, edge, select }: Context) {
  const [step, set] = useState(4),
    [device, useDevice] = useState(0),
    [offset, skew] = useState(0),
    [open, reuse] = useState(false)
  const target = s.cache[edge],
    id = 2 * target + (edge % 2),
    existing = open && t >= 120 && t < 300
  const check = existing
    ? 'Session reused'
    : target === 3
      ? 'DNS failed'
      : status(s.active[id], t, offset)
  const stop = existing
    ? 10
    : target === 3
      ? 0
      : check !== 'Trusted'
        ? 4
        : s.loads[target] > 450
          ? 6
          : 10
  const notes = [
    'A resolver finds the address. Its saved answer lasts until T+' + s.until[edge] + '.',
    'The client opens a connection to port 443.',
    'ClientHello names ' + host + ' using SNI. ServerHello selects TLS 1.3.',
    'The server presents its certificate chain and proves it owns the matching key.',
    'The browser checks the name, time and issuer before finishing the handshake.',
    'Only now can the browser send the checkout request.',
    'The gateway chooses a checkout service. Above 450 requests per second, some requests queue or fail.',
    'Checkout checks the cart.',
    'The database records an order.',
    'The customer receives an order confirmation.',
  ]
  return (
    <section className="lo-card tls-journey">
      <small className="lo-tag">01　/　REQUEST TRACE</small>
      <h2>Connection Journey</h2>
      <div className="lo-row">
        <select
          aria-label="Origin"
          value={Math.floor(edge / 2)}
          onChange={(e) => select(+e.target.value * 2 + (edge % 2))}
        >
          {regions.map((r, i) => (
            <option key={r} value={i}>
              {r}
            </option>
          ))}
        </select>
        <select
          aria-label="Resolver"
          value={edge % 2}
          onChange={(e) => select(edge - (edge % 2) + +e.target.value)}
        >
          <option value={0}>Resolver A</option>
          <option value={1}>Resolver B</option>
        </select>
        <select aria-label="Client" value={device} onChange={(e) => useDevice(+e.target.value)}>
          <option value={0}>Desktop</option>
          <option value={1}>Mobile</option>
        </select>
        <button aria-pressed={open} onClick={() => reuse(!open)}>
          {open ? 'Reuse pre-expiry session' : 'Fresh connection'}
        </button>
      </div>
      <div className="tls-path" key={edge + '-' + stop + '-' + existing}>
        {icons.map((Icon, i) => (
          <button
            key={i}
            style={{ animationDelay: i * 65 + 'ms' }}
            className={(existing && i < 5) || i > stop ? 'idle' : i === stop ? 'bad' : 'good'}
            aria-pressed={step === i}
            onClick={() => {
              set(i)
              if (i === 4 && stop === 4 && offset === 0) act('trace')
            }}
          >
            <Icon size={19} />
            {labels[i]}
            <small>
              {existing && i < 5 ? 'reused' : i < stop ? '✓' : i === stop ? 'Failed' : '—'}
            </small>
          </button>
        ))}
      </div>
      <div className="tls-pair">
        <div className="tls-window">
          <small>
            ●　●　●　 {device ? 'Mobile' : 'Desktop'} / {host}
          </small>
          <h3 className={stop < 10 ? 'bad' : 'good'}>
            {stop === 4
              ? 'Your connection is not private'
              : stop === 0
                ? 'Site unreachable'
                : stop === 6
                  ? 'Checkout under pressure'
                  : 'Secure checkout'}
          </h3>
          <b>
            {check} · {existing ? 'existing socket' : edges[id] || 'No address'}
          </b>
          <p>
            {stop === 4
              ? device
                ? 'Secure connection failed'
                : 'TLS validation stopped before HTTP'
              : 'New traffic succeeds at ' + s.success / 10 + '% across all regions.'}
          </p>
        </div>
        <div>
          <small>
            STEP {step + 1}　/　{labels[step]}
          </small>
          <p>{notes[step]}</p>
          <label>
            Device clock{' '}
            <select value={offset} onChange={(e) => skew(+e.target.value)}>
              {[-180, 0, 180].map((x) => (
                <option key={x} value={x}>
                  {x ? x + ' seconds' : 'Accurate'}
                </option>
              ))}
            </select>
          </label>
          {open && (
            <p>Existing sockets skip a new handshake from T+120 until T+300 in this replay.</p>
          )}
        </div>
      </div>
      {!s.goals[0] && t >= 120 && stop !== 4 && (
        <button onClick={() => act('trace')}>
          Inspect incident sample · expired certificate stopped validation before HTTP
        </button>
      )}
    </section>
  )
}
export function Vault({ s, t, act, edge, select }: Context) {
  const [name, test] = useState(host),
    [bundle, change] = useState(0)
  const live = s.active[edge]
  return (
    <section className="lo-card">
      <h2>Certificate Vault</h2>
      <p>
        Compare what is stored with what a new browser actually receives. SNI is the name the
        browser asks the server for.
      </p>
      <div className="tls-edges">
        {edges.map((x, i) => (
          <button key={i} aria-pressed={edge === i} onClick={() => select(i)}>
            {x}
            <br />
            <span className={status(s.active[i], t) === 'Trusted' ? 'good' : 'bad'}>
              {status(s.active[i], t)}
            </span>
            <br />
            <small>
              {s.active[i] < 0 ? 'Legacy' : bundles[s.active[i]]} ·{' '}
              {s.staged[i] < 0 ? '—' : bundles[s.staged[i]] + ' staged'}
            </small>
          </button>
        ))}
      </div>
      <h3>
        {edges[edge]} · {live === 3 ? 'api.nexa.example' : host} →{' '}
        {live === 1 ? 'Missing issuer' : 'Nexa Intermediate'} →{' '}
        {live === 4 ? 'Unknown root' : 'Trusted root'}
      </h3>
      <small>
        {live < 0
          ? 'Legacy · expires at 00:00 UTC'
          : 'Replacement · valid for 90 simulated days from T+0'}{' '}
        · {live === 3 ? 'SNI mismatch' : 'SNI matches'} · key paired
      </small>
      <progress
        max={live < 0 ? 120 : 7776000}
        value={Math.max(0, (live < 0 ? 120 : 7776000) - t)}
        aria-label="Remaining validity"
      />
      <div className="lo-row">
        <button onClick={() => act('inspect')}>Inspect served certificate</button>
        <label>
          Test *.nexa.example <input value={name} onChange={(e) => test(e.target.value)} />
        </label>
        {matches('*.nexa.example', name) ? 'Matches' : 'Outside wildcard'}
      </div>
      <h3>Deploy one edge</h3>
      <p>
        Stored ·{' '}
        {s.issued
          ? 'New fleet certificate'
          : 'Frankfurt reference only · available for guided rescue'}
        . Stage a copy, then activate it. Check the first edge before continuing.
      </p>
      <div className="lo-row">
        <select aria-label="Bundle" value={bundle} onChange={(e) => change(+e.target.value)}>
          {bundles.map((x, i) => (
            <option key={x} value={i}>
              {x}
            </option>
          ))}
        </select>
        <button onClick={() => act('stage', 5 * edge + bundle)}>Stage</button>
        <button className="lo-primary" onClick={() => act('activate', edge)}>
          Activate
        </button>
      </div>
      <div className="lo-row">
        {regions.map((r, i) => (
          <button key={r} onClick={() => act('probe', i)}>
            Probe {r}
            {s.probes[i] ? ' ✓' : ''}
          </button>
        ))}
        <b>{s.observed} / 30 s stable</b>
      </div>
    </section>
  )
}
export function DNS({ s, act, t }: Context) {
  return (
    <section className="lo-card">
      <h2>DNS Explorer</h2>
      <p>
        Resolver → root → .example → nexa.example → checkout. Change the destination below. Each
        resolver keeps its previous answer until its own timer runs out.
      </p>
      <label>
        New DNS lifetime{' '}
        <select value={s.ttl} onChange={(e) => act('ttl', +e.target.value)}>
          {[10, 60, 300].map((n) => (
            <option key={n} value={n}>
              {n} seconds
            </option>
          ))}
        </select>
      </label>
      {regions.map((r, i) => (
        <div className="lo-row" key={r}>
          <b>{r} →</b>
          <select
            aria-label={r + ' destination'}
            value={s.routes[i]}
            onChange={(e) => act('route', i * 4 + +e.target.value)}
          >
            {[...regions, 'No record'].map((x, j) => (
              <option key={x} value={j}>
                {x}
              </option>
            ))}
          </select>
          {[2 * i, 2 * i + 1].map((j) => (
            <small key={j}>
              {j % 2 ? 'B' : 'A'} · {regions[s.cache[j]] || 'Empty'} / {s.until[j] - t}s
            </small>
          ))}
        </div>
      ))}
      <p>
        Renewal worker → {s.zone ? 'Current' : 'Retired'} zone · Public _acme-challenge.checkout TXT
        → {s.zone && !s.method && s.ready >= 0 && s.ready <= t ? 'visible' : 'absent'}
      </p>
      <button onClick={() => act('lookup')}>Compare DNS records</button>
    </section>
  )
}
