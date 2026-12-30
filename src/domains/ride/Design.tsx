import { useState, useEffect, useMemo } from 'react'
import { ArrowRight, CarFront, MapPinned } from 'lucide-react'
import { Maya } from '../../architect/Brief'
import { generate, useEngine, stopQuestion } from '../../interviews/maya/engine'
import { MapView } from './MapView'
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
  settings,
  switches,
  matches,
  policies,
  type Result,
  type Design,
  type Brief,
  type Fault,
  type Num,
  type Flag,
} from './model'
import { gate, missions, replace, type Props } from './projects'
export type View = Props & {
  result: Result
  preview: Result
  frame: Result['end']
  zone: number
  t: number
  faults: Fault[]
  inject: (x: Fault) => void
}
export const groups = {
  Matching: ['window', 'preference', 'timeout', 'reroute'],
  Pricing: ['cap', 'cool', 'bonus', 'sensitivity', 'base', 'commission'],
  Fleet: ['predict', 'move', 'reserve', 'response'],
  Pooling: ['pooling', 'seats', 'extra', 'detour', 'saving', 'discount'],
  Infrastructure: [
    'api',
    'gps',
    'dispatch',
    'queue',
    'interval',
    'heartbeat',
    'backup',
    'lock',
    'lease',
    'retry',
    'safe',
  ],
} satisfies Record<string, (Num | Flag)[]>
export function Controls({
  v,
  update,
  group,
}: { group: keyof typeof groups } & Pick<Props, 'v' | 'update'>) {
  const d = v.d
  function edit(patch: Partial<Design>) {
    update({ d: { ...d, ...patch } })
  }
  return (
    <div className="pl-fields">
      {group === 'Matching' && (
        <Select
          label="Dispatch strategy"
          items={matches}
          value={d.match}
          change={(s) => edit({ match: s as Design['match'] })}
        />
      )}
      {group === 'Pricing' && (
        <Select
          label="Pricing policy"
          items={policies}
          value={d.policy}
          change={(s) => edit({ policy: s as Design['policy'] })}
        />
      )}
      {groups[group].map((k) => {
        if (k in switches)
          return (
            <label key={k}>
              <input type="checkbox" checked={d[k as Flag]} onChange={() => edit({ [k]: !d[k] })} />
              {switches[k as Flag]}
            </label>
          )
        const [label, min, max, step] = settings[k as Num]
        return (
          <label key={k}>
            <span>
              {label} <b>{d[k as Num]}</b>
            </span>
            <input
              aria-label={label}
              type="range"
              min={min}
              max={max}
              step={step}
              value={d[k as Num]}
              onChange={(e) => edit({ [k]: +e.target.value })}
            />
          </label>
        )
      })}
    </div>
  )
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
    <div className="dr-checks">
      {[
        'Completed ≥95%',
        'Mean pickup ≤6 min',
        '95th percentile ≤12 min',
        'Cancelled ≤5%',
        'Peak fare ≤2.5×',
        'Double bookings',
        'Extra charges',
        'Within budget',
        'Worst zone ≥85%',
      ].map((s, j) => (
        <div key={s} className="ac-row">
          <small>
            {r.targets[j] ? '✓' : '×'} {s}
          </small>
          <b className={r.targets[j] ? '' : 'dr-warn'}>
            {
              [
                fmt(e.success) + '%',
                fmt(e.average) + ' min',
                e.p95 + ' min',
                fmt((e.cancel * 100) / e.requested) + '%',
                fmt(e.maxPrice) + '×',
                fmt(e.duplicates),
                fmt(e.charges),
                fmt(e.credits),
                fmt(r.worst) + '%',
              ][j]
            }
          </b>
        </div>
      ))}
    </div>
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
        'drift',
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
        <h2>Choose a fleet</h2>
        {engine.phase === 'ready' && (
          <button className="btn" onClick={ask}>
            Ask Maya for a fleet plan
          </button>
        )}
        {engine.phase === 'thinking' && (
          <button className="btn" onClick={stopQuestion}>
            Cancel AI
          </button>
        )}
      </div>
      <p>
        Each plan faces the same {fmt(b.rides)} requests. Maya checks every result locally. Everyone
        who requests a ride counts, including people who cancel.
      </p>
      {msg && <b role="status">{msg}</b>}
      <div className="pl-three">
        {options.map((r, i) => (
          <article key={i} className={'ac-box ' + (r.pass === 5 ? 'dr-good' : '')}>
            <div className="ac-row">
              <b>{plans[i]}</b>
              <strong>{r.pass}/5</strong>
            </div>
            <h2>{fmt(r.end.credits)} credits</h2>
            <p>
              {
                [
                  'Keep fares fixed. Take the closest available car.',
                  'Dispatch by pickup time with aggressive surge and bonuses.',
                  'Forecast demand, smooth prices and pool compatible trips.',
                ][i]
              }
            </p>
            <small>
              {fmt(r.end.success)}% completed · {fmt(r.end.cancel)} cancelled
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
            <CarFront /> Drift &nbsp; / &nbsp; Ride hailing
          </div>
          <h1>
            The Surge
            <br /> Hour<span>.</span>
          </h1>
          <p>
            The match is over. The rain has started. Can 15,000 drivers get 100,000 passengers home
            without a spike in fares?
          </p>
          <div className="ac-actions">
            <button className="btn primary" onClick={() => begin(official)}>
              Start guided shift <ArrowRight />
            </button>
            <button className="btn" aria-expanded={open} onClick={() => show(!open)}>
              Custom brief
            </button>
          </div>
          <small>5 missions · 6 districts · Runs locally</small>
        </div>
        <div className="pl-poster">
          <MapView
            frame={city}
            t={80}
            layer={0}
            path={[27, 14, 15, 28, 29, 30, 31, 32, 45, 58, 71, 84]}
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
              aria-label="Ride brief"
              maxLength={500}
              placeholder="Ride hailing for 30k rides, 5000 drivers and 3500 credits"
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
        Verification uses the original rush. Practice faults, manual actions and sample rides stay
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
          onClick={() => go(['SQL lab', 'Pricing', 'SQL lab', 'Fleet', 'SQL lab'][i])}
        >
          {['Pairing SQL', 'Price lab', 'Claim SQL', 'View forecast', 'Coverage SQL'][i]}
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
