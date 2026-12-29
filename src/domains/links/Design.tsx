import { useState, useEffect } from 'react'
import { ArrowRight, Layers, SlidersHorizontal } from 'lucide-react'
import { generate, stopQuestion, useEngine } from '../../interviews/maya/engine'
import { Maya } from '../../architect/Brief'
import {
  fmt,
  keys,
  fields,
  parse,
  invalid,
  official,
  price,
  starter,
  variants,
  ranges,
  costs,
  type Design,
  type Brief,
  type Key,
} from './model'

export function Proposals({ b, apply }: { b: Brief; apply: (d: Design) => void }) {
  const list = variants(b)
  const engine = useEngine()
  const [note, say] = useState('')
  useEffect(() => {
    say('')
  }, [b])
  useEffect(() => () => stopQuestion(), [])
  async function ask() {
    const result = (
      await generate(
        JSON.stringify({
          domain: 'Short URL redirects',
          reads: b.peak,
          writes: b.writes,
          budget: b.budget,
        }),
        'pattern',
      )
    )
      .trim()
      .toLowerCase()
    const v = result === 'direct' ? list[1] : result === 'cache' ? list[0] : undefined
    say(
      v
        ? 'Local AI suggests ' +
            (v.d.cache ? 'cached reads' : 'direct reads') +
            '. Simulation · ' +
            v.price +
            ' credits and ' +
            v.pass +
            '/5 checks. ' +
            (v.pass < 5
              ? 'Review the failures before using it.'
              : 'Review the trade-off before using it.')
        : 'No valid AI suggestion. Use the local comparison.',
    )
  }
  return (
    <section className="ar-card ar-pad">
      <Maya />
      <div className="ac-row">
        <h2>Generated designs</h2>
        {engine.phase === 'ready' && (
          <button className="ar-link" onClick={ask}>
            Ask AI for a route
          </button>
        )}
        {engine.phase === 'thinking' && <button onClick={stopQuestion}>Cancel AI</button>}
      </div>
      <p>
        Both designs use the same peaks. Capacity is rounded up to whole servers. Standard Maya
        works without a download.
      </p>
      {note && (
        <p className="ar-notice" role="status">
          {note}
        </p>
      )}
      <div className="ac-pair">
        {list.map((v) => (
          <div key={String(v.d.cache)} className="ac-box">
            <b>
              {v.d.cache ? 'Cache first' : 'Replica first'} · {v.price} credits
            </b>
            <p>
              {v.d.servers} API copies · {v.d.readers} extra readers · {v.d.length} characters
            </p>
            <small>
              {v.d.cache
                ? 'Avoid most database reads. Watch for stale copies and cache outages.'
                : 'Read from storage every time. Keep extra capacity for the peak.'}
            </small>
            <strong className={v.pass === 5 ? 'ar-good' : 'ar-warn'}>
              {v.pass}/5 modeled checks
            </strong>
            {v.pass < 5 && <small>{v.checks.find((t) => !t.ok)?.reason}</small>}
            <button className="btn" onClick={() => apply(v.d)}>
              Use {v.d.cache ? 'cache' : 'replica'} design <ArrowRight />
            </button>
          </div>
        ))}
      </div>
    </section>
  )
}
export function Contract({ text, begin }: { text: string; begin: (b: Brief, d: Design) => void }) {
  const [prompt, type] = useState(text)
  const [parsed, read] = useState(() => parse(text)),
    [b, edit] = useState<Brief>(() => ({ ...official, ...parsed.found }))
  const [changed, mark] = useState<Key[]>([])
  const error = parsed.issue || invalid(b)
  return (
    <>
      <div className="ac-row">
        <div>
          <div className="ac-label">URL Shortener · Beginner</div>
          <h1>The One-Billion-Link Challenge</h1>
        </div>
        <button className="btn primary" onClick={() => begin({ ...official }, starter)}>
          Start guided missions <ArrowRight />
        </button>
      </div>
      <div className="ac-contract">
        <div className="ar-card ar-pad">
          <div className="pg-symbol">
            <Layers />
          </div>
          <h2>From a long URL to a short code</h2>
          <p>
            One billion links already exist. Issue the next code, survive a viral campaign and keep
            expired links closed. Only aggregate counts and small examples run on this device.
          </p>
          <label>
            Link service brief
            <textarea
              rows={4}
              placeholder="Shorten 1 billion links for 50k redirects/s and 500 writes/s under 400 credits"
              value={prompt}
              onChange={(e) => type(e.target.value)}
            />
          </label>
          <button
            className="btn"
            onClick={() => {
              const p = parse(prompt)
              read(p)
              edit({ ...official, ...p.found })
              mark([])
            }}
          >
            Extract requirements
          </button>
          <small>
            Use the default contract to start guided missions. Edit the numbers or pick a design
            below to experiment. Custom targets count as practice.
          </small>
        </div>
        <section className="ar-card ar-pad">
          <h2>Requirements contract</h2>
          <div className="ac-fields">
            {keys.map((k) => (
              <label key={k}>
                {fields[k][0]}
                <input
                  aria-label={fields[k][0]}
                  type="number"
                  min={fields[k][1]}
                  max={fields[k][2]}
                  value={b[k] || ''}
                  onChange={(e) => {
                    edit({ ...b, [k]: +e.target.value })
                    mark([...changed, k])
                  }}
                />
                <small>
                  {changed.includes(k)
                    ? 'Edited'
                    : parsed.found[k] !== undefined
                      ? 'Read from brief'
                      : 'Suggested'}
                </small>
              </label>
            ))}
          </div>
          {error ? (
            <p role="alert">{error}</p>
          ) : (
            <div className="ar-notice">
              {fmt(b.visits / b.creates)} redirects per new link · {fmt(b.visits / 86400)} average
              redirects/s. Confirm peak rates separately.
            </div>
          )}
          <button className="btn primary" disabled={!!error} onClick={() => begin(b, starter)}>
            Build from contract <ArrowRight />
          </button>
        </section>
      </div>
      {!error && <Proposals key={JSON.stringify(b)} b={b} apply={(d) => begin(b, d)} />}
    </>
  )
}

export function Controls({ d, change }: { d: Design; change: (d: Design) => void }) {
  const names = {
    length: 'Code length',
    servers: 'API copies',
    readers: 'Extra readers',
    hits: 'Cache hits (%)',
    ttl: 'Cache TTL (s)',
  }
  const toggles = {
    cache: 'Read cache',
    deadline: 'Check deadline',
    unique: 'Unique codes',
    retry: 'Retry conflicts',
    edge: 'Edge routing',
    standby: 'Regional standby',
  }
  return (
    <section className="ar-card ar-pad">
      <div className="ac-row">
        <h2>
          <SlidersHorizontal />
          Design
        </h2>
        <b>{price(d)} credits</b>
      </div>
      <div className="lk-controls">
        {(Object.keys(names) as (keyof typeof names)[]).map((k) => {
          const [min, max] = ranges[k]
          return (
            <label key={k}>
              {names[k]}
              <input
                aria-label={names[k]}
                type="number"
                value={d[k]}
                min={min}
                max={max}
                onFocus={(e) => e.target.select()}
                disabled={!d.cache && (k === 'hits' || k === 'ttl')}
                onChange={(e) =>
                  change({ ...d, [k]: Math.max(min, Math.min(max, Math.round(+e.target.value))) })
                }
              />
            </label>
          )
        })}
      </div>
      <div className="lk-checks">
        {(Object.keys(toggles) as (keyof typeof toggles)[]).map((k) => (
          <label key={k}>
            <input type="checkbox" checked={d[k]} onChange={() => change({ ...d, [k]: !d[k] })} />
            {toggles[k]}
          </label>
        ))}
      </div>
      <small>62 characters per position · {fmt(62 ** d.length)} possible codes</small>
      <details>
        <summary>Cost breakdown</summary>
        {Object.entries(costs(d)).map(([k, n]) => (
          <div className="ac-row" key={k}>
            <small>{k}</small>
            {n}
          </div>
        ))}
        <p>
          TTL means how long a cached copy lasts. A retry needs a unique constraint to catch
          collisions.
        </p>
      </details>
    </section>
  )
}
