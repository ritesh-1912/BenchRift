import { useState, useEffect, useMemo } from 'react'
import { ArrowRight, Bike, MapPinned } from 'lucide-react'
import { Maya } from '../../architect/Brief'
import { generate, useEngine, stopQuestion } from '../../interviews/maya/engine'
import { clear, route, dispatch, modes, indexes, bridge, type Road } from './roads'
import { City } from './City'
import {
  simulate,
  plan,
  plans,
  fields,
  official,
  keys,
  invalid,
  parse,
  fmt,
  nums,
  flags,
  settings,
  switches,
  money,
  type Result,
  type Design,
  type Brief,
  type Fault,
} from './model'
import { gate, missions, replace, type Props } from './projects'
export type View = Props & {
  frame: Result['end']
  result: Result
  t: number
  road: Road
  shop: number
  home: number
  manual: number
  assign: (i: number) => void
  inspect: (i: number) => void
  faults: Fault[]
}
export function Select({
  label,
  value,
  items,
  change,
}: {
  label: string
  value: string | number
  items: readonly (string | number)[]
  change: (s: string) => void
}) {
  return (
    <label>
      {label}
      <select aria-label={label} value={value} onChange={(e) => change(e.target.value)}>
        {items.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  )
}
export function Settings({
  v,
  update,
  kind = 'all',
}: Pick<Props, 'v' | 'update'> & { kind?: string }) {
  const d = v.d,
    edit = (x: Partial<Design>) => update({ d: { ...d, ...x } })
  const player = kind === 'all' || kind === 'dispatch'
  return (
    <div className="pl-fields">
      {player && (
        <>
          <Select
            label="Spatial index"
            items={indexes}
            value={d.index}
            change={(x) => edit({ index: x as Design['index'] })}
          />
          <Select
            label="Dispatch"
            items={dispatch}
            value={d.match}
            change={(x) => edit({ match: x as Design['match'] })}
          />
          <Select
            label="Routing"
            items={modes}
            value={d.route}
            change={(x) => edit({ route: x as Design['route'] })}
          />
        </>
      )}
      {nums
        .filter(
          (k) =>
            kind === 'all' ||
            (kind === 'business'
              ? ['fee', 'pay', 'promo', 'commission', 'bonus']
              : kind === 'dispatch'
                ? ['weight', 'batch', 'extra', 'detour', 'fresh']
                : ['api', 'gps', 'broker', 'dispatchers', 'interval', 'capacity', 'shift']
            ).includes(k),
        )
        .map((k) => {
          const [label, a, z] = settings[k]
          return (
            <Select
              key={k}
              label={label}
              value={d[k]}
              items={Array.from({ length: z - a + 1 }, (_, j) => a + j)}
              change={(x) => edit({ [k]: +x })}
            />
          )
        })}
      {kind !== 'business' &&
        flags
          .filter((k) => kind !== 'dispatch' || k === 'reroute')
          .map((k) => (
            <label key={k}>
              <input type="checkbox" checked={d[k]} onChange={() => edit({ [k]: !d[k] })} />
              {switches[k]}
            </label>
          ))}
    </div>
  )
}
export function Readings({ items }: { items: Record<string, string | number> }) {
  return (
    <div className="pl-readings">
      {Object.entries(items).map(([k, v]) => (
        <div key={k} className="ac-row">
          <small>{k}</small>
          <b>{typeof v === 'number' ? fmt(v) : v}</b>
        </div>
      ))}
    </div>
  )
}
export function Stats({ r }: { r: Result }) {
  const e = r.end
  return (
    <Readings
      items={{
        'On time / requests': fmt(e.success) + '%',
        'On time / delivered': fmt(e.onTime) + '%',
        Delivered: e.delivered,
        Late: e.late,
        Cancelled: e.cancel,
        Rejected: e.rejected,
        'Still open': e.active,
        'Duplicate claims': e.duplicate,
        'Extra charges': e.double,
        'Pending refunds': e.refunds,
        'Peak utilization': fmt(e.peak * 100) + '%',
        'GPS stale (min)': e.staleMinutes,
        'Mean trip': fmt(e.average) + ' min',
        Contribution: money(e.profit),
      }}
    />
  )
}
export function Plans({ b, apply }: { b: Brief; apply: (d: Design) => void }) {
  const options = useMemo(() => plans.map((_, i) => simulate(b, plan(b, i))), [b])
  const [msg, set] = useState(''),
    engine = useEngine()
  useEffect(() => () => stopQuestion(), [])
  async function ask() {
    const answer = (
      await generate(
        'Budget ' +
          b.budget +
          '. ' +
          options
            .map(
              (r, i) => 'ABC'[i] + ' passed ' + r.pass + ' of 5 for ' + r.end.credits + ' credits.',
            )
            .join(' '),
        'dash',
      )
    )
      .trim()
      .toUpperCase()
    const id = /^[ABC]$/.test(answer) ? 'ABC'.indexOf(answer) : -1
    const ok = options[id]?.pass === 5
    const j = ok ? id : options.findIndex((r) => r.pass === 5)
    set(
      j < 0
        ? 'No plan met the current requirements.'
        : (ok ? 'Verified AI plan' : 'Verified alternative') + ' · ' + plans[j] + ' · 5/5 checks',
    )
  }
  return (
    <section className="ar-card ar-pad">
      <Maya />
      <div className="ac-row">
        <h2>Choose a delivery network</h2>
        {engine.phase === 'ready' && (
          <button className="btn" onClick={ask}>
            Ask Maya for a network plan
          </button>
        )}
        {engine.phase === 'thinking' && (
          <button className="btn" onClick={stopQuestion}>
            Cancel AI
          </button>
        )}
      </div>
      <p>
        Each plan faces the same {fmt(b.orders)} requests. Maya checks every result locally. The
        on-time rate includes customers turned away.
      </p>
      {msg && <b role="status">{msg}</b>}
      <div className="pl-three">
        {options.map((r, i) => (
          <article key={i} className={'ac-box ' + (r.pass === 5 ? 'ds-good' : '')}>
            <div className="ac-row">
              <b>{plans[i]}</b>
              <strong>{r.pass}/5</strong>
            </div>
            <h2>{fmt(r.end.credits)} credits</h2>
            <p>
              {
                [
                  'Use fewer workers and bundle up to three orders.',
                  'Prioritize arrival time and keep each rider on a single request.',
                  'Coordinate pickups, share short trips and keep a backup writer.',
                ][i]
              }
            </p>
            <small>
              {fmt(r.end.success)}% on time · {fmt(r.end.cancel)} cancelled
            </small>
            <small>{r.why.find(Boolean) || 'All five reference checks passed.'}</small>
            <button className="btn" onClick={() => apply(r.d)}>
              Use {plans[i]} <ArrowRight />
            </button>
          </article>
        ))}
      </div>
    </section>
  )
}
export function BriefForm({
  prompt = '',
  begin,
}: {
  prompt?: string
  begin: (b: Brief, d?: Design) => void
}) {
  const [text, type] = useState(prompt),
    [parsed, set] = useState(() => parse(prompt)),
    [b, edit] = useState({ ...official, ...parsed.found }),
    [open, show] = useState(!!prompt)
  const error = parsed.issue || invalid(b)
  const city = useMemo(() => simulate(official, plan(official, 2)).frames[80], [])
  return (
    <>
      <section className="pl-hero">
        <div>
          <div className="ac-label">
            <Bike /> Dash &nbsp; / &nbsp; Food delivery
          </div>
          <h1>
            The Dinner
            <br /> Rush<span>.</span>
          </h1>
          <p>
            Rain over Bengaluru. A bridge shuts down. Can your riders get 50,000 dinners to the door
            on time?
          </p>
          <div className="ac-actions">
            <button className="btn primary" onClick={() => begin(official)}>
              Start guided rush <ArrowRight />
            </button>
            <button className="btn" aria-expanded={open} onClick={() => show(!open)}>
              Custom brief
            </button>
          </div>
          <small>5 missions · 6 neighborhoods · Runs locally</small>
        </div>
        <div className="pl-poster">
          <City
            mini
            frame={city}
            road={{ ...clear, closed: [bridge], rain: true }}
            t={80}
            path={route(28, 58, 'A*', clear).path}
          />
          <div className="ac-row">
            <b>
              <MapPinned /> Bengaluru
            </b>
            <span>19:20 &nbsp; / &nbsp; RAIN</span>
          </div>
        </div>
      </section>
      {open && (
        <section className="ar-card ar-pad">
          <h2>Plan your own shift</h2>
          <form
            className="ac-actions"
            onSubmit={(e) => {
              e.preventDefault()
              const a = parse(text)
              set(a)
              edit({ ...official, ...a.found })
            }}
          >
            <input
              className="pl-wide"
              aria-label="Delivery brief"
              maxLength={500}
              placeholder="Food delivery for 30k orders, 5000 riders and 3500 credits"
              value={text}
              onChange={(e) => type(e.target.value)}
            />
            <button className="btn">Read requirements</button>
          </form>
          <p>Missing values use the guided defaults. Review them before building.</p>
          <div className="pl-fields">
            {keys.map((k) => (
              <label key={k}>
                {fields[k][0]}
                <input
                  type="number"
                  value={b[k] || ''}
                  onChange={(e) => edit({ ...b, [k]: +e.target.value })}
                />
              </label>
            ))}
          </div>
          {error && <b role="alert">{error}</b>}
          <button className="btn primary" disabled={!!error} onClick={() => begin(b)}>
            Build from requirements
          </button>
        </section>
      )}
      {(!open || !error) && (
        <Plans
          key={JSON.stringify(open ? b : official)}
          b={open ? b : official}
          apply={(d) => begin(open ? b : official, d)}
        />
      )}
    </>
  )
}
export function Mission({ v, update, result, next, go }: View & { next: () => void }) {
  const i = v.mission,
    info = missions[i],
    choice = v.picks[i]
  const [msg, set] = useState('')
  return (
    <section className="ar-card ar-pad">
      <Maya />
      <div className="ac-label">Mission 0{i + 1} / 05</div>
      <h2>{info[0]}</h2>
      <b>{info[1]}</b>
      <div className="ac-actions">
        {[0, 1].map((j) => (
          <button
            key={j}
            className="btn"
            aria-pressed={choice === j}
            onClick={() => {
              update({ picks: replace(v.picks, i, j) })
              set('')
            }}
          >
            {info[j + 2]}
          </button>
        ))}
      </div>
      {choice >= 0 && (
        <p className="ar-notice">
          {choice === i % 2 ? 'Good call. ' : 'Try ' + info[2 + (i % 2)] + '. '}
          {info[4]}
        </p>
      )}
      <small>
        Verification uses the original rush. Practice faults, street edits and sample orders stay
        separate.
      </small>
      <div className="ac-actions">
        <button
          className="btn primary"
          onClick={() => {
            const problem = gate(v, result)
            if (problem) return set(problem)
            update({ records: replace(v.records, i, v.d) })
            set('Verified and recorded.')
          }}
        >
          Verify mission
        </button>
        <button
          className="btn"
          onClick={() => go(['SQL lab', 'Routes', 'Dispatch', 'SQL lab', 'SQL lab'][i])}
        >
          {['Search SQL', 'Compare paths', 'Try batching', 'Claim SQL', 'Zone SQL'][i]}
        </button>
      </div>
      {msg && <b role="status">{msg}</b>}
      {v.records[i] && (
        <button className="ar-link" onClick={next}>
          {i === 4 ? 'Defend design' : 'Next mission'} <ArrowRight />
        </button>
      )}
    </section>
  )
}
