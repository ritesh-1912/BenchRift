import { useState, useEffect, useMemo } from 'react'
import { ArrowRight, Radio, MapPinned } from 'lucide-react'
import { Maya } from '../../architect/Brief'
import { generate, useEngine, stopQuestion } from '../../interviews/maya/engine'
import { Universe } from './Universe'
import { ranking, topics } from './feed'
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
  modes,
  counters,
  deletes,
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
  service: number
  inspect: (index: number) => void
  selected: number
  t: number
  faults: Fault[]
  inject: (x: Fault) => void
}
export const groups = {
  Distribution: [
    'threshold',
    'workers',
    'batch',
    'read',
    'rankers',
    'activeOnly',
    'cache',
    'protect',
  ],
  Counters: ['shards', 'flush', 'retries', 'tolerance', 'dedup', 'durable'],
  Ranking: ['engagement', 'freshness', 'relationship', 'interest', 'diversity', 'limit'],
  Privacy: ['purge', 'ttl'],
  Infrastructure: [
    'workers',
    'read',
    'rankers',
    'alerts',
    'purge',
    'group',
    'replica',
    'cache',
    'protect',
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
      {group === 'Distribution' && (
        <Select
          label="Fan-out strategy"
          value={d.mode}
          items={modes}
          change={(x) => edit({ mode: x as Design['mode'] })}
        />
      )}
      {group === 'Counters' && (
        <Select
          label="Counter strategy"
          value={d.counter}
          items={counters}
          change={(x) => edit({ counter: x as Design['counter'] })}
        />
      )}
      {group === 'Ranking' && (
        <>
          <Select
            label="Ranking rule"
            value={d.rank}
            items={ranking}
            change={(x) => edit({ rank: x as Design['rank'] })}
          />
          <Select
            label="Favorite topic"
            value={topics[d.topic]}
            items={topics}
            change={(x) => edit({ topic: topics.indexOf(x) })}
          />
        </>
      )}
      {group === 'Privacy' && (
        <Select
          label="Deletion strategy"
          value={d.deletion}
          items={deletes}
          change={(x) => edit({ deletion: x as Design['deletion'] })}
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
  const labels = [
    'Feed P95 ≤300 ms',
    'Publish P95 ≤200 ms',
    'Fresh in 5 s ≥95%',
    'Lost or pending likes',
    'Duplicate likes',
    'Unauthorized probes served',
    'Cleanup ≤60 s',
    'Alerts drained ≤30 s',
    'Within budget',
  ]
  return (
    <div className="rp-checks">
      {[
        r.p95 + ' ms',
        r.ack + ' ms',
        fmt(r.freshness) + '%',
        fmt(e.lost + e.pending),
        fmt(e.duplicates),
        fmt(e.unsafe),
        r.deletion.cleanup + ' s',
        r.alertRecovery + ' s',
        fmt(r.credits),
      ].map((x, i) => (
        <div className="ac-row" key={i}>
          <small>
            {r.targets[i] ? '✓' : '×'} {labels[i]}
          </small>
          <b className={r.targets[i] ? '' : 'rp-warn'}>{x}</b>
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
            .map((r, i) => 'ABC'[i] + ' passed ' + r.pass + ' of 5 for ' + r.credits + ' credits.')
            .join(' '),
        'ripple',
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
        <h2>Choose a network</h2>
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
        Each plan faces the same {fmt(b.active)} active readers. Maya verifies the results locally.
        Compare publishing with the cost of reading a feed.
      </p>
      {msg && <b role="status">{msg}</b>}
      <div className="pl-three">
        {options.map((r, i) => (
          <article key={i} className={'ac-box ' + (r.pass === 5 ? 'rp-good' : '')}>
            <div className="ac-row">
              <b>{plans[i]}</b>
              <strong>{r.pass}/5</strong>
            </div>
            <h2>{fmt(r.credits)} credits</h2>
            <p>
              {
                [
                  'Pull posts on demand and sort by time.',
                  'Push to every follower. Cache feeds and split like counts.',
                  'Merge celebrity posts on read and guard every cached reference.',
                ][i]
              }
            </p>
            <small>
              {r.p95} ms feed P95 · {fmt(r.freshness)}% fresh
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
  const preview = useMemo(() => simulate(official, plan(official, 2)).frames[214], [])
  return (
    <>
      <section className="pl-hero">
        <div>
          <div className="ac-label">
            <Radio /> Ripple &nbsp; / &nbsp; Social media
          </div>
          <h1>
            The Viral
            <br /> Post<span>.</span>
          </h1>
          <p>
            One stadium photo. A celebrity repost. Ten million people open the app. Can you keep
            feeds fresh and take the photo down everywhere?
          </p>
          <div className="ac-actions">
            <button className="btn primary" onClick={() => begin(official)}>
              Start guided replay <ArrowRight />
            </button>
            <button className="btn" aria-expanded={open} onClick={() => show(!open)}>
              Custom brief
            </button>
          </div>
          <small>5 missions · 6 communities · Runs locally</small>
        </div>
        <div className="pl-poster">
          <Universe frame={preview} />
          <div className="ac-row">
            <b>
              <MapPinned /> Viral network
            </b>
            <span>20:17 &nbsp; / &nbsp; TRENDING</span>
          </div>
        </div>
      </section>
      {open && (
        <section className="ar-card ar-pad">
          <h2>Plan your own network</h2>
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
              aria-label="Social brief"
              maxLength={500}
              placeholder="Social media for 50m users, 5m active users and 6000 credits"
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
        Verification uses the scheduled hour. Practice faults and local feed actions stay separate.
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
          onClick={() => go(['Distribution', 'Counters', 'Ranking', 'Privacy', 'Battle'][i])}
        >
          {['Try fan-out', 'Inspect likes', 'Tune feed', 'Test access', 'Compare plans'][i]}
        </button>
      </div>
      {i < 4 && (
        <button className="ar-link" onClick={() => go('SQL lab')}>
          {v.proofs[i] ? '✓ ' : ''}Open SQL lab
        </button>
      )}
      {msg && <b role="status">{msg}</b>}
      {v.records[i] && (
        <button className="ar-link" onClick={next}>
          {i === 4 ? 'Defend design' : 'Next mission'} <ArrowRight />
        </button>
      )}
    </section>
  )
}
