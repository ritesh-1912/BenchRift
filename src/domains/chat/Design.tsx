import { useState, useEffect } from 'react'
import { ArrowRight, Orbit, CheckCheck, SlidersHorizontal, Radio } from 'lucide-react'
import { Maya } from '../../architect/Brief'
import { generate, stopQuestion, useEngine } from '../../interviews/maya/engine'
import {
  official,
  starter,
  parse,
  invalid,
  fields,
  keys,
  plans,
  assess,
  cost,
  counts,
  knobs,
  flags,
  switches,
  modes,
  fmt,
  type Brief,
  type Design,
  type Mode,
} from './model'
import { title } from './projects'

export function Plans({ b, apply }: { b: Brief; apply: (d: Design) => void }) {
  const options = plans(b),
    engine = useEngine(),
    [note, say] = useState('')
  useEffect(() => () => stopQuestion(), [])
  async function ask() {
    const result = await generate(
      'Budget ' +
        b.budget +
        ' credits. ' +
        options
          .map(
            ({ pass, credits }, i) =>
              'ABC'[i] + ' passed ' + pass + ' of 5 checks for ' + credits + ' credits.',
          )
          .join(' '),
      'orbit',
    )
    say(assess(options, result))
  }
  return (
    <section className="ar-card ar-pad">
      <Maya />
      <div className="ac-row">
        <h2>Choose a starting network</h2>
        {engine.phase === 'ready' && (
          <button className="ar-link" onClick={ask}>
            Ask Maya for a network
          </button>
        )}
        {engine.phase === 'thinking' && <button onClick={stopQuestion}>Cancel AI</button>}
      </div>
      <p>
        Standard Maya tests all three designs locally. Choose a failing plan to investigate it, or
        start with a verified design.
      </p>
      {note && (
        <p className="ar-notice" role="status">
          {note}
        </p>
      )}
      <div className="ob-three">
        {options.map(({ name, d, pass, credits, fail }, i) => (
          <article className={'ac-box ' + (!fail ? 'ob-pass' : '')} key={name}>
            <div className="ac-row">
              <h2>{name}</h2>
              <b className={fail ? 'ar-warn' : 'ar-good'}>{pass}/5 checks</b>
            </div>
            <b>{fmt(credits)} credits</b>
            <p>
              {
                [
                  'Simple inboxes with a copy for each recipient.',
                  'Ordered messages and shared group history.',
                  'A synchronized replica and staggered reconnects.',
                ][i]
              }
            </p>
            <small>
              {d.gateways} gateways · {d.brokers} partitions · {d.workers} workers
            </small>
            <small>{fail ?? 'All modeled requirements met'}</small>
            <button className="btn" onClick={() => apply(d)}>
              Use {name}
              <ArrowRight />
            </button>
          </article>
        ))}
      </div>
    </section>
  )
}
export function Contract({
  prompt,
  begin,
}: {
  prompt: string
  begin: (b: Brief, d: Design) => void
}) {
  const [text, type] = useState(prompt),
    [parsed, read] = useState(() => parse(prompt)),
    [b, edit] = useState({ ...official, ...parsed.found }),
    [changed, mark] = useState<string[]>([])
  const error = parsed.issue || invalid(b)
  return (
    <>
      <section className="ob-hero">
        <div>
          <div className="ac-label">
            <Orbit />
            Orbit · Real-time messaging
          </div>
          <h1>{title}</h1>
          <p>
            Five million devices are counting down. Keep the conversation in order when a million
            messages arrive in a single second.
          </p>
          <div className="ac-actions">
            <button className="btn primary" onClick={() => begin(official, starter)}>
              Start guided storm <ArrowRight />
            </button>
            <small>5 missions · 2,000 credits</small>
          </div>
        </div>
        <div className="ob-art" aria-hidden="true">
          <i />
          <i />
          <i />
          <div className="ob-core">
            <Orbit />
          </div>
          <div className="ob-signal">
            <Radio />
            23:59:59
          </div>
          <div className="ob-ping">
            Happy New Year! <CheckCheck />
          </div>
          <span>R</span>
          <span>A</span>
          <span>I</span>
        </div>
      </section>
      <div className="ac-contract">
        <section className="ar-card ar-pad">
          <h2>Describe a chat app</h2>
          <p>
            Try your own network. Check the numbers below before starting. Guided mode uses the
            original brief.
          </p>
          <textarea
            aria-label="Messaging brief"
            rows={5}
            maxLength={650}
            value={text}
            onChange={(e) => type(e.target.value)}
            placeholder="Chat app for 5m connections, 1m messages/s and groups of 1,000 members under 2,000 credits"
          />
          <button
            className="btn"
            onClick={() => {
              const result = parse(text)
              read(result)
              edit({ ...official, ...result.found })
              mark([])
            }}
          >
            Read messaging brief
          </button>
          <small>
            All messages are simulated locally. Use sample text. No account or paid services
            required.
          </small>
        </section>
        <section className="ar-card ar-pad">
          <h2>Network requirements</h2>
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
                    : parsed.found[k] === undefined
                      ? 'Suggested'
                      : 'Read from brief'}
                </small>
              </label>
            ))}
          </div>
          {error && <p role="alert">{error}</p>}
          <button className="btn primary" disabled={!!error} onClick={() => begin(b, starter)}>
            Build from requirements
            <ArrowRight />
          </button>
        </section>
      </div>
      {!error && <Plans key={JSON.stringify(b)} b={b} apply={(d) => begin(b, d)} />}
    </>
  )
}
export function Controls({ d, change }: { d: Design; change: (v: Design) => void }) {
  return (
    <section className="ar-card ar-pad">
      <div className="ac-row">
        <h2>
          <SlidersHorizontal />
          Design
        </h2>
        <b>{fmt(cost(d))} credits</b>
      </div>
      <div className="ob-three">
        {counts.map((k) => (
          <label key={k}>
            {knobs[k][0]}
            <input
              aria-label={knobs[k][0]}
              type="number"
              value={d[k]}
              min={knobs[k][1]}
              max={knobs[k][2]}
              step={k === 'capacity' ? 10000 : 1}
              onFocus={(e) => e.target.select()}
              onChange={(e) =>
                change({
                  ...d,
                  [k]: Math.max(knobs[k][1], Math.min(knobs[k][2], Math.round(+e.target.value))),
                })
              }
            />
          </label>
        ))}
        <label>
          Group fan-out
          <select
            aria-label="Group fan-out"
            value={d.mode}
            onChange={(e) => change({ ...d, mode: e.target.value as Mode })}
          >
            {modes.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="ob-switches">
        {switches.map((k) => (
          <label key={k} title={flags[k][2]}>
            <input type="checkbox" checked={d[k]} onChange={() => change({ ...d, [k]: !d[k] })} />
            {flags[k][0]}
          </label>
        ))}
      </div>
      <details>
        <summary>What each protection costs</summary>
        <p>
          Gateways cost 10 each, partitions 28 and workers 24. Read fan-out costs 25 and Hybrid 55.
          Credits are fictional.
        </p>
        {switches.map((k) => (
          <p key={k}>
            <b>
              {flags[k][0]} · {flags[k][1]}
            </b>{' '}
            {flags[k][2]}
          </p>
        ))}
      </details>
    </section>
  )
}
