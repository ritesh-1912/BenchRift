import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Radio, Sparkles } from 'lucide-react'
import { initial, clock, simulate, strategies, faults, type Plan, type Action } from './model'
import { pipeline } from './pipeline'
import { read, key, type Book } from './state'
import { Factory } from './Factory'
import { Canary, Recovery, Strategies } from './Labs'
import { Review } from './Review'
import { Room } from './Room'
import '../forge.css'
import './release.css'
const tabs = ['Pipeline', 'Deploy', 'Canary', 'Recover', 'Review']
export default function Release() {
  const [b, store] = useState(read),
    [offline, warn] = useState(false),
    [role, mentor] = useState(0)
  const { p, time, tab } = b
  function change(x: Partial<Book>) {
    store((prev) => ({ ...prev, ...x }))
  }
  function set(x: Partial<Plan>) {
    change({ p: { ...p, ...x } })
  }
  function act(op: Action['op'], value = 0) {
    set({ actions: [...p.actions.filter((x) => x.t <= time).slice(-99), { t: time, op, value }] })
  }
  const r = useMemo(() => simulate(p), [p]),
    f = r.frames[time],
    pipe = pipeline(p.pipe)
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(b))
    } catch {
      warn(true)
    }
  }, [b])
  const props = { b, r, change, set, act }
  const hints = [
    pipe.issues[0] ??
      'Your build depends on the checks. Compare the sequential schedule to see how parallelism saves time.',
    f.errors
      ? 'Compare stable and candidate errors. Redirect traffic before the remaining budget disappears.'
      : 'Watch the next rollout stage. Startup and draining affect in-flight orders.',
    f.coverage < 5
      ? 'Inspect the missing cohort before promotion.'
      : 'Compare stage errors and latency against the stable 120 ms service time.',
    f.schema === 2
      ? 'Restore the legacy column before routing traffic back.'
      : 'Check whether a feature switch can isolate this defect.',
    r.safe
      ? 'Inspect your credit use and explain the trade-off.'
      : 'Inspect the first failed safeguard. A passing run needs a healthy full release for 60 seconds.',
  ]
  return (
    <main className="forge rl">
      <div className="fg-top">
        <a className="fg-link" href="#forge">
          <ArrowLeft /> Forge
        </a>
        <div className="fg-row">
          <small>{offline ? 'Session only' : 'Local progress'}</small>
          {['Guided', 'Mystery', 'Nightmare'].map((x, i) => (
            <button
              key={x}
              aria-pressed={p.mode === i}
              onClick={() =>
                change({
                  p: { ...initial(), mode: i, seed: i === 1 ? (p.seed % 999999) + 1 : 847291 },
                  time: 325,
                })
              }
            >
              {x}
            </button>
          ))}
        </div>
      </div>
      <div className="fg-kicker">
        <Radio /> NEXA / INCIDENT 10 · INC-4831
      </div>
      <h1>
        The Deployment That Broke Everything<span>.</span>
      </h1>
      <p>
        Friday, 18:00 · Ship checkout v2.4 without losing orders. One million simulated requests.
        Twelve minutes. A budget of {r.budget} failed requests.
      </p>
      <div className="fg-head">
        <div className="fg-row">
          <select
            aria-label="Release strategy"
            value={p.strategy}
            onChange={(e) => set({ strategy: +e.target.value, actions: [] })}
          >
            {strategies.map((x, i) => (
              <option key={x} value={i}>
                {x}
              </option>
            ))}
          </select>
          {p.mode === 0 ? (
            <select
              aria-label="Injected defect"
              value={p.fault}
              onChange={(e) => set({ fault: +e.target.value })}
            >
              {faults.map((x, i) => (
                <option key={x} value={i}>
                  {x}
                </option>
              ))}
            </select>
          ) : (
            <b>{p.mode === 1 ? 'Hidden fault' : 'Combined incident'}</b>
          )}
          <small>
            Seed {p.seed} · {p.actions.length} decisions
          </small>
        </div>
        <div className="fg-row">
          <button onClick={() => change({ time: 120, p: { ...p, actions: [] } })}>
            Reset decisions
          </button>
          <button onClick={() => change({ tab: 4 })}>Review release</button>
        </div>
      </div>
      <div className="fg-steps">
        {tabs.map((x, i) => (
          <button
            key={x}
            aria-current={tab === i ? 'step' : undefined}
            onClick={() => change({ tab: i })}
          >
            0{i + 1} {x}
          </button>
        ))}
      </div>
      {tab !== 0 && tab !== 4 && <Room {...props} />}
      <div className="rl-layout">
        <div>
          {tab === 0 ? (
            <Factory {...props} />
          ) : tab === 1 ? (
            <Strategies {...props} />
          ) : tab === 2 ? (
            <Canary {...props} />
          ) : tab === 3 ? (
            <Recovery {...props} />
          ) : (
            <Review {...props} />
          )}
          {tab < 4 && (
            <button className="fg-main rl-next" onClick={() => change({ tab: tab + 1 })}>
              Continue to {tabs[tab + 1]}
            </button>
          )}
        </div>
        <aside aria-label="Release guidance">
          <section className="fg-panel fg-pad">
            <div className="fg-head">
              <b>
                <Sparkles /> Maya
              </b>
              <select aria-label="Maya role" value={role} onChange={(e) => mentor(+e.target.value)}>
                {['Guide', 'DevOps', 'SRE', 'Release manager', 'Commander', 'Interviewer'].map(
                  (x, i) => (
                    <option key={x} value={i}>
                      {x}
                    </option>
                  ),
                )}
              </select>
            </div>
            <p>
              {
                [
                  hints[tab],
                  hints[0],
                  hints[1],
                  hints[2],
                  hints[3],
                  'Why might a healthy application fail after a successful rollback?',
                ][role]
              }
            </p>
            <small>
              Local guidance · {pipe.ready ? 'CI verified' : 'CI blocked'} · {pipe.duration} s
            </small>
          </section>
          <section className="fg-panel fg-pad">
            <div className="fg-kicker">TEAM CHANNEL · {clock(time)}</div>
            <p>Marketing · We need a healthy release before the festival ends.</p>
            {f.failed > 0 && (
              <p>Support · {f.failed} requests have failed. Please acknowledge impact.</p>
            )}
            {f.wrong + f.duplicates > 0 && (
              <p>Finance · The order audit found incorrect receipts.</p>
            )}
            {time >= 360 && <p>Database · Check connection pressure before scaling up.</p>}
            <div className="fg-row">
              <button onClick={() => act('ack')}>Acknowledge impact</button>
              <button onClick={() => act('update')}>Share mitigation</button>
            </div>
            <small>
              {r.log.filter((x) => x.t <= time && x.text.startsWith('Team')).at(-1)?.text ??
                'Updates stay inside the exercise.'}
            </small>
          </section>
          <section className="fg-panel fg-pad">
            <div className="fg-kicker">HOW TO PLAY</div>
            <p>
              Change starting settings to rerun the full scenario. Commands act at the clock above.
              Save a branch in Review before switching modes or strategies. Rewinding and issuing a
              command replaces later actions.
            </p>
            <small>
              The database exercise runs local SQL. Traffic, incidents and delivery are simulations.
            </small>
          </section>
        </aside>
      </div>
    </main>
  )
}
