import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Radio, Signal, ShieldCheck, Timer, Wallet } from 'lucide-react'
import { Maya } from '../../architect/Brief'
import { generate, stopQuestion, useEngine } from '../../interviews/maya/engine'
import { Pitch } from './Pitch'
import {
  parse,
  invalid,
  keys,
  official,
  fields,
  plan,
  report,
  starters,
  fmt,
  qualities,
  algorithms,
  routes,
  bounds,
  practice,
  regions,
  type Brief,
  type Design,
  type Stats,
} from './model'
import type { Props } from './projects'
export const seconds = (n: number) => (isFinite(n) ? fmt(n) + ' s' : 'Unavailable')
export function Select({
  label,
  items,
  value,
  change,
}: {
  label: string
  items: readonly (string | number)[]
  value: string | number
  change: (x: string) => void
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
export function StatsList({ s }: { s: Stats }) {
  return (
    <div className="pl-readings">
      {Object.entries({
        'Start P95': seconds(s.startup),
        'Live P95': seconds(s.delay),
        Rebuffering: fmt(s.stall) + '%',
        'Waiting after 2 s': fmt(s.unserved) + '%',
        'Edge hits': fmt(s.cache) + '%',
        'Peak origin': fmt(s.peak) + ' Tb/s',
        'Goal within 8 s': fmt(s.goal) + '%',
        'Friends apart': seconds(s.spread),
        Reroute: seconds(s.recovery),
        'Mean height': s.quality + 'p',
      }).map(([k, value]) => (
        <div className="ac-row" key={k}>
          <small>{k}</small>
          <b>{value}</b>
        </div>
      ))}
    </div>
  )
}
export function Plans({ b, apply }: { b: Brief; apply: (d: Design) => void }) {
  const plans = useMemo(() => starters.map((_, i) => report(b, plan(b, i))), [b])
  const [note, say] = useState(''),
    engine = useEngine()
  useEffect(() => () => stopQuestion(), [])
  async function ask() {
    const answer = (
      await generate(
        'Budget ' +
          b.budget +
          ' credits. ' +
          plans
            .map(
              ({ pass, stats }, i) =>
                'ABC'[i] + ' passed ' + pass + ' of 5 checks for ' + stats.credits + ' credits.',
            )
            .join(' '),
        'pulse',
      )
    )
      .trim()
      .toUpperCase()
    const i = /^[ABC]$/.test(answer) ? 'ABC'.indexOf(answer) : -1
    const ok = plans[i]?.pass === 5
    const j = ok ? i : plans.findIndex((r) => r.pass === 5)
    say(
      j < 0
        ? 'No plan passed all five checks. Review the limits.'
        : (ok
            ? 'Verified AI plan'
            : 'AI choice unavailable or failed checks. Verified alternative') +
            ' · ' +
            starters[j] +
            ' · 5/5 checks',
    )
  }
  return (
    <section className="ar-card ar-pad">
      <Maya />
      <div className="ac-row">
        <h2>Choose a broadcast design</h2>
        {engine.phase === 'ready' && (
          <button className="btn" onClick={ask}>
            Ask Maya for a broadcast
          </button>
        )}
        {engine.phase === 'thinking' && (
          <button className="btn" onClick={stopQuestion}>
            Cancel AI
          </button>
        )}
      </div>
      <p>
        Each design faces the same five minutes. Maya checks the numbers locally. You decide what to
        apply.
      </p>
      {note && <b role="status">{note}</b>}
      <div className="pl-three">
        {plans.map(({ d, stats: s, pass, why }, i) => {
          const Icon = [Wallet, Timer, ShieldCheck][i]
          return (
            <article className={'ac-box ' + (pass === 5 ? 'pl-win' : '')} key={i}>
              <div className="ac-row">
                <b>
                  <Icon />
                  {starters[i]}
                </b>
                <strong>{pass}/5</strong>
              </div>
              <h2>{fmt(s.credits)} credits</h2>
              <p>
                {
                  [
                    'Fewer locations and long segments keep the bill down.',
                    'One-second pieces keep the crowd close to live.',
                    'Spare encoders and a second provider protect the goal.',
                  ][i]
                }
              </p>
              <small>
                {d.workers} workers · {d.sites.filter(Boolean).length} edges · {d.buffer} s buffer
              </small>
              <small>{why.find(Boolean) || 'Passed all five simulated checks.'}</small>
              <button className="btn" onClick={() => apply(d)}>
                Use {starters[i]} <ArrowRight />
              </button>
            </article>
          )
        })}
      </div>
    </section>
  )
}
export function Contract({
  prompt = '',
  begin,
}: {
  prompt?: string
  begin: (b: Brief, d?: Design) => void
}) {
  const [text, type] = useState(prompt),
    [parsed, set] = useState(() => parse(prompt))
  const [b, edit] = useState({ ...official, ...parsed.found })
  const [show, toggle] = useState(!!prompt)
  const issue = parsed.issue || invalid(b)
  return (
    <>
      <section className="pl-hero">
        <div>
          <div className="ac-label">
            <Radio /> Pulse &nbsp; / &nbsp; Video streaming
          </div>
          <h1>
            The Final
            <br /> Whistle<span>.</span>
          </h1>
          <p>
            Twelve million fans. One winning goal. Can you keep the match playing when Mumbai goes
            dark?
          </p>
          <div className="ac-actions">
            <button className="btn primary" onClick={() => begin(official)}>
              Start guided final <ArrowRight />
            </button>
            <button className="btn" aria-expanded={show} onClick={() => toggle(!show)}>
              Custom brief
            </button>
          </div>
          <small>5 missions · Simulated match · Runs on your device</small>
        </div>
        <div className="pl-poster">
          <Pitch time={209.54} />
          <div className="ac-row">
            <b>
              <Signal /> Stadium feed
            </b>
            <span>90:29 &nbsp; / &nbsp; PENALTY</span>
          </div>
        </div>
      </section>
      {show && (
        <section className="ar-card ar-pad">
          <h2>Set your broadcast limits</h2>
          <form
            className="ac-actions"
            onSubmit={(e) => {
              e.preventDefault()
              const x = parse(text)
              set(x)
              edit({ ...official, ...x.found })
            }}
          >
            <input
              className="pl-wide"
              aria-label="Streaming brief"
              placeholder="Streaming for 8m viewers, 720p, 6 s and 2500 credits"
              value={text}
              maxLength={650}
              onChange={(e) => type(e.target.value)}
            />
            <button className="btn">Read requirements</button>
          </form>
          <p>Review the numbers. Unspecified fields start at the guided defaults.</p>
          <div className="pl-fields">
            {keys.map((k) =>
              k === 'quality' ? (
                <Select
                  key={k}
                  label={fields[k][0]}
                  items={qualities}
                  value={b[k]}
                  change={(x) => edit({ ...b, quality: +x })}
                />
              ) : (
                <label key={k}>
                  {fields[k][0]}
                  <input
                    type="number"
                    min={fields[k][1]}
                    max={fields[k][2]}
                    value={b[k] || ''}
                    onChange={(e) => edit({ ...b, [k]: +e.target.value })}
                  />
                </label>
              ),
            )}
          </div>
          {issue && <b role="alert">{issue}</b>}
          <button disabled={!!issue} className="btn primary" onClick={() => begin(b)}>
            Build from requirements
          </button>
        </section>
      )}
      {(!show || !issue) && (
        <Plans
          key={show ? JSON.stringify(b) : 'default'}
          b={show ? b : official}
          apply={(d) => begin(show ? b : official, d)}
        />
      )}
    </>
  )
}
export function Controls({ v, update }: Props) {
  const { d, p, b } = v
  const edit = (a: Partial<Design>) => update({ d: { ...d, ...a } })
  return (
    <section className="ar-card ar-pad">
      <div className="ac-row">
        <h2>Playback & capacity</h2>
        <small>Changes replay from kickoff</small>
      </div>
      <div className="pl-fields">
        <Select
          label="Bitrate strategy"
          value={d.abr}
          items={algorithms}
          change={(x) => edit({ abr: x as Design['abr'] })}
        />
        <Select
          label="Resolution cap"
          value={d.quality}
          items={qualities.filter((x) => x <= b.quality)}
          change={(x) => edit({ quality: +x })}
        />
        <Select
          label="Segment (s)"
          value={d.segment}
          items={[1, 2, 4]}
          change={(x) => edit({ segment: +x })}
        />
        <Select
          label="Routing"
          value={d.route}
          items={routes}
          change={(x) => edit({ route: x as Design['route'] })}
        />
        {Object.entries(bounds).map(([key, [a, z]], i) => {
          const k = key as keyof typeof bounds
          return (
            <Select
              key={k}
              label={['Buffer (s)', 'Workers', 'Per edge (Tb/s)', 'Origin (Tb/s)'][i]}
              value={d[k]}
              items={Array.from({ length: z - a + 1 }, (_, j) => a + j)}
              change={(x) => edit({ [k]: +x })}
            />
          )
        })}
      </div>
      <div className="ac-actions">
        {(['catchup', 'gpu', 'shield'] as const).map((k, i) => (
          <label key={k}>
            <input type="checkbox" checked={d[k]} onChange={() => edit({ [k]: !d[k] })} />
            {['Catch-up', 'Acceleration', 'Origin shield'][i]}
          </label>
        ))}
      </div>
      <p>
        {
          [
            'Fixed requests the full resolution even on a slow link.',
            'Throughput uses recent download speed to choose a safe quality.',
            'Buffer switches up as more seconds of video accumulate.',
            'Hybrid starts small, then checks both speed and buffered time.',
          ][algorithms.indexOf(d.abr)]
        }{' '}
        A player stores whole segments, rounding its starting buffer up.
      </p>
      <div className="ac-actions">
        {regions.map((name, j) => (
          <label key={name}>
            <input
              type="checkbox"
              checked={d.sites[j]}
              onChange={() => edit({ sites: d.sites.map((v, k) => (k === j ? !v : v)) })}
            />
            {name}
          </label>
        ))}
      </div>
      <div className="ac-row">
        <b>Practice network</b>
        <button className="ar-link" onClick={() => update({ p: practice })}>
          Restore network
        </button>
      </div>
      <label>
        Viewer bandwidth · {p.speed}%
        <input
          type="range"
          min="0"
          max="200"
          step="5"
          aria-label="Viewer bandwidth"
          value={p.speed}
          onChange={(e) => update({ p: { ...p, speed: +e.target.value } })}
        />
      </label>
      <div className="ac-actions">
        <Select
          label="Force outage"
          items={['None', ...regions]}
          value={regions[p.outage] ?? 'None'}
          change={(x) => update({ p: { ...p, outage: regions.indexOf(x) } })}
        />
        <label>
          <input
            type="checkbox"
            checked={p.slow}
            onChange={() => update({ p: { ...p, slow: !p.slow } })}
          />
          Slow encoders
        </label>
        <label>
          <input
            type="checkbox"
            checked={p.miss}
            onChange={() => update({ p: { ...p, miss: !p.miss } })}
          />
          Cold caches
        </label>
      </div>
    </section>
  )
}
