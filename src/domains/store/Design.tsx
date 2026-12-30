import { useState, useEffect, useId } from 'react'
import { ArrowRight, SlidersHorizontal, ShoppingBag } from 'lucide-react'
import { Maya } from '../../architect/Brief'
import { generate as askAI, stopQuestion, useEngine } from '../../interviews/maya/engine'
import {
  cost,
  plans,
  assess,
  knobs,
  policies,
  counters,
  switches,
  keys,
  fields,
  official,
  starter,
  invalid,
  fmt,
  parse,
  type Design,
  type Brief,
} from './model'
import { title } from './projects'
export function Phones({ blue = false }: { blue?: boolean }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg className="nc-phones" viewBox="0 0 380 300" aria-hidden="true">
      <defs>
        <linearGradient id={id + 'body'} x2="1" y2="1">
          <stop stopColor="#ede9ff" />
          <stop offset=".45" stopColor={blue ? '#6582ff' : '#494866'} />
          <stop offset="1" stopColor="#191a35" />
        </linearGradient>
        <linearGradient id={id + 'light'} x1="0" y1="0" x2=".8" y2="1">
          <stop stopColor="#ffeac0" />
          <stop offset=".32" stopColor="#ff924e" />
          <stop offset=".72" stopColor="#bf3566" />
          <stop offset="1" stopColor="#431976" />
        </linearGradient>
        <clipPath id={id + 'screen'}>
          <rect width="120" height="245" rx="20" />
        </clipPath>
      </defs>
      <g transform="translate(69 40) rotate(-12 62 121)">
        <rect
          width="124"
          height="249"
          rx="23"
          fill={'url(#' + id + 'body)'}
          stroke="#d5cdea"
          strokeWidth="2"
        />
        <rect x="9" y="10" width="76" height="82" fill="#54536c" stroke="#aaa5c1" rx="17" />
        {[
          [30, 31],
          [63, 51],
          [30, 71],
        ].map(([x, y]) => (
          <g key={y}>
            <circle cx={x} cy={y} r="16" fill="#090b1c" stroke="#d2cee0" strokeWidth="2" />
            <circle cx={x} cy={y} r="8" stroke="#4a4771" fill="#110e25" />
            <circle cx={x - 3} cy={y - 3} r="3" fill="#50569c" />
          </g>
        ))}
        <circle cx="62" cy="25" r="6" fill="#fff5dd" />
        <path d="M53 144l10 -23 10 23 -10 -6Z" fill="#c9c4e6" />
      </g>
      <g transform="translate(171 18) rotate(13 60 122)">
        <rect
          x="-5"
          y="-5"
          width="130"
          height="255"
          rx="24"
          fill="#10101c"
          stroke="#e4defc"
          strokeWidth="2"
        />
        <g clipPath={'url(#' + id + 'screen)'}>
          <rect width="120" height="245" fill="#200e49" />
          {Array.from({ length: 8 }, (_, i) => (
            <ellipse
              key={i}
              cx={130 - i * 8}
              cy={60 + i * 29}
              rx="119"
              ry="66"
              transform={'rotate(-34 70 ' + (60 + i * 29) + ')'}
              fill={'url(#' + id + 'light)'}
              stroke="#ffbc82"
              strokeWidth=".6"
            />
          ))}
          <rect x="39" y="6" width="42" height="12" rx="6" fill="#12101c" />
        </g>
      </g>
    </svg>
  )
}
export function Plans({ b, apply }: { b: Brief; apply: (d: Design) => void }) {
  const engine = useEngine(),
    [note, tell] = useState('')
  const list = plans(b)
  useEffect(() => () => stopQuestion(), [])
  async function ask() {
    const result = await askAI(
      JSON.stringify({
        budget: b.budget,
        plans: list.map(({ name, credits, pass }) => ({ name, credits, passedOutOfFive: pass })),
      }),
      'store',
    )
    tell(assess(list, result))
  }
  return (
    <section className="ar-card ar-pad">
      <Maya />
      <div className="ac-row">
        <h2>Three ways to run the sale</h2>
        {engine.phase === 'ready' && (
          <button className="ar-link" onClick={ask}>
            Ask Maya for a plan
          </button>
        )}
        {engine.phase === 'thinking' && <button onClick={stopQuestion}>Cancel AI</button>}
      </div>
      <p>
        Standard Maya sizes each plan for the same peak. A plan can fail. Explore it, repair it or
        choose another.
      </p>
      {note && (
        <p role="status" className="ar-notice">
          {note}
        </p>
      )}
      <div className="nc-three">
        {list.map(({ name, d, credits, pass, fail }, i) => (
          <article className="ac-box" key={name}>
            <div className="ac-row">
              <b>{name}</b>
              <span className={fail ? 'ar-warn' : 'ar-good'}>{pass}/5 checks</span>
            </div>
            <h2>{fmt(credits)} credits</h2>
            <p>
              {
                [
                  'A basic cache and protected stock. Checkout waits for delivery jobs.',
                  'Edge copies and a queue keep checkout fast. No standby.',
                  'A waiting room protects payment capacity. A standby takes over if the writer fails.',
                ][i]
              }
            </p>
            <small>
              {d.api} API · {d.lanes} checkout · {d.workers} workers
            </small>
            <small>{fail ?? 'Passes the five modeled checks'}</small>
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
  const issue = parsed.issue || invalid(b)
  return (
    <>
      <section className="nc-hero">
        <div>
          <div className="ac-label">
            <ShoppingBag />
            NovaCart · E-commerce
          </div>
          <h1>{title}</h1>
          <p>
            Five million visitors. Ten thousand phones. Can you sell the last one exactly once when
            the bank stops replying?
          </p>
          <div className="ac-actions">
            <button className="btn primary" onClick={() => begin(official, starter)}>
              Start guided sale <ArrowRight />
            </button>
            <small>5 missions · 1,500 credits</small>
          </div>
        </div>
        <Phones />
      </section>
      <div className="ac-contract">
        <section className="ar-card ar-pad">
          <h2>Describe your store</h2>
          <p>Start with your own traffic numbers. Guided sale always uses the original brief.</p>
          <textarea
            aria-label="Store brief"
            rows={5}
            maxLength={650}
            value={text}
            onChange={(e) => type(e.target.value)}
            placeholder="Online store for 10 million visitors, 50k checkout requests/s and 2,000 credits. Checkout under 2 seconds."
          />
          <button
            className="btn"
            onClick={() => {
              const v = parse(text)
              read(v)
              edit({ ...official, ...v.found })
              mark([])
            }}
          >
            Read store brief
          </button>
          <small>
            Daily visitors, concurrent users and request rates count different things. Confirm each
            suggestion.
          </small>
        </section>
        <section className="ar-card ar-pad">
          <h2>Sale requirements</h2>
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
          {issue && <p role="alert">{issue}</p>}
          <button disabled={!!issue} className="btn primary" onClick={() => begin(b, starter)}>
            Build from requirements
            <ArrowRight />
          </button>
        </section>
      </div>
      {!issue && <Plans key={JSON.stringify(b)} b={b} apply={(d) => begin(b, d)} />}
    </>
  )
}
export function Controls({ d, change }: { d: Design; change: (v: Design) => void }) {
  return (
    <section className="ar-card ar-pad">
      <div className="ac-row">
        <h2>
          <SlidersHorizontal /> Design
        </h2>
        <b>{fmt(cost(d))} credits</b>
      </div>
      <div className="nc-three">
        {counters.map((k) => (
          <label key={k}>
            {knobs[k][0]}
            <input
              aria-label={knobs[k][0]}
              type="number"
              value={d[k]}
              min={knobs[k][1]}
              max={knobs[k][2]}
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
      </div>
      <div className="nc-policies">
        {switches.map((k) => (
          <label key={k} title={policies[k][2]}>
            <input type="checkbox" checked={d[k]} onChange={() => change({ ...d, [k]: !d[k] })} />
            {policies[k][0]}
          </label>
        ))}
      </div>
      <details>
        <summary>How protections and credits work</summary>
        <p>
          Base services cost 100. Each API or checkout copy adds 18, each catalog store 35 and each
          worker 15. Queue blocks of 500 slots and retry steps each cost 5. Queue settings take
          effect with Async queue.
        </p>
        {switches.map((k) => (
          <p key={k}>
            <b>
              {policies[k][0]} · {policies[k][1]}
            </b>{' '}
            {policies[k][2]}
          </p>
        ))}
      </details>
    </section>
  )
}
