import { useEffect, useState } from 'react'
import { Activity, Database, Play, Pause, RotateCcw, Terminal } from 'lucide-react'
import { clock, num, strategies, stages, features } from './model'
import { pipeline } from './pipeline'
import type { Props } from './state'
export function Room({ b, r, change, act }: Props) {
  const { p, time } = b,
    f = r.frames[time],
    observed = r.frames[Math.max(0, time - f.lag)]
  const [speed, pace] = useState(5),
    [playing, play] = useState(false),
    [slot, pick] = useState(0),
    [cmd, type] = useState(''),
    [output, tell] = useState('')
  const reason = !f.live
    ? 'Stable only'
    : f.paused
      ? 'Paused'
      : f.blocked
        ? 'Guard breached'
        : f.target === 100
          ? 'Full traffic'
          : f.boot
            ? 'Starting'
            : f.windowReady
              ? 'Ready to promote'
              : 'Observing'
  useEffect(() => {
    if (!playing) return
    if (time >= 719) {
      play(false)
      return
    }
    const timer = setTimeout(
      () => {
        if (document.hidden) play(false)
        else change({ time: Math.min(719, time + Math.max(1, speed / 5)) })
      },
      1000 / Math.min(speed, 5),
    )
    return () => clearTimeout(timer)
  }, [time, speed, playing])
  const logs = r.log.filter((x) => x.t <= time)
  const data = logs.map((x) => clock(x.t) + '  ' + x.text)
  const active = slot > 0,
    number = Math.abs(slot) || 1,
    total = active ? f.newCount : f.oldCount
  const healthy = active
    ? !f.boot && f.schema !== 0 && !(f.crashed && number === f.newCount)
    : f.schema !== 2
  const current = active ? f.sent : f.stable
  const online = total - Number(active && f.crashed)
  const count =
    number > online ? 0 : Math.floor(current / online) + Number(number <= current % online)

  function command() {
    const x = cmd
      .toLowerCase()
      .trim()
      .replace(/^benchrift +/, '')
      .replace(/ checkout$/, '')
    let msg = ''
    if (x === 'status')
      msg = reason + ' · ' + f.target + '% target · ' + f.failed + ' cumulative failures'
    else if (x === 'pipeline run')
      msg = pipeline(p.pipe).ready ? 'Pipeline passed' : pipeline(p.pipe).issues.join('\n')
    else if (x === 'logs') msg = data.slice(-10).join('\n')
    else if (x === 'flags') msg = features.map((v, i) => v + ' ' + f.flags[i] + '%').join('\n')
    else if (
      x === 'deploy' ||
      x === 'rollback' ||
      x === 'pause' ||
      x === 'promote' ||
      x === 'resume' ||
      x === 'hotfix'
    ) {
      act(x)
      msg = 'Decision recorded. See release log.'
    } else if (/^canary (100|[1-9]?\d)$/.test(x)) {
      act('canary', Number(x.split(' ')[1]))
      msg = 'Traffic override requested.'
    } else msg = 'Unknown command. Use a listed simulator command.'
    tell('$ ' + cmd + '\n' + msg)
    type('')
  }
  return (
    <>
      <div className="rl-stats">
        {[
          ['Success', f.attempts ? ((1 - f.failed / f.attempts) * 100).toFixed(3) + '%' : '—'],
          ['Failed', num(f.failed)],
          ['Budget left', num(r.budget - f.failed)],
          ['New traffic', num(f.exposed)],
          ['At risk', '₹' + num(f.failed * 1500)],
        ].map(([x, y]) => (
          <div key={x}>
            <small>{x}</small>
            <strong>{y}</strong>
          </div>
        ))}
      </div>
      <div className="rl-layout">
        <section className="fg-panel">
          <div className="fg-head">
            <b>
              <Activity /> Deployment Command Center
            </b>
            <small>
              {strategies[p.strategy]} · {clock(time)}
            </small>
          </div>
          <div className="rl-map">
            <div className="rl-balancer">{num(f.n)} req/s · Load balancer</div>
            <div className="rl-link" />
            <div className="rl-fleets">
              {[f.oldCount, f.newCount].map((n, i) => (
                <div key={i} className={'rl-fleet ' + (i ? 'rl-new' : '')}>
                  <div className="fg-head">
                    <b>{i ? (f.hot ? 'v2.4.1' : 'v2.4.0') : 'v2.3.0'}</b>
                    <strong>{((100 * (i ? f.sent : f.stable)) / f.n).toFixed(1)}%</strong>
                  </div>
                  <div className="rl-slots">
                    {Array.from({ length: n }, (_, j) => {
                      const k = i ? j + 1 : -j - 1
                      const state = i
                        ? f.crashed && j === n - 1
                          ? 'Offline'
                          : f.boot
                            ? 'Starting'
                            : f.vBad || f.critical || f.latency > 250
                              ? 'Degraded'
                              : 'Healthy'
                        : f.schema === 2
                          ? 'Incompatible'
                          : 'Healthy'
                      return (
                        <button
                          key={j}
                          title={state}
                          aria-label={(i ? 'New ' : 'Stable ') + (j + 1) + ' ' + state}
                          aria-pressed={(slot || -1) === k}
                          data-state={state}
                          onClick={() => pick(k)}
                        >
                          <i />
                          {j + 1}
                        </button>
                      )
                    })}
                    {!n && <small>Inactive</small>}
                  </div>
                  <small>
                    {n} instances · {num(i ? f.sent : f.stable)} requests
                  </small>
                </div>
              ))}
            </div>
            <div className="rl-link" />
            <div className="rl-balancer">
              <Database /> {['Legacy', 'Dual format', 'New only'][f.schema]} · shared database
            </div>
          </div>
          <div className="rl-controls">
            <div className="fg-head">
              <b>
                {clock(time)} · {stages[Math.floor(time / 60)]}
              </b>
              <small>12 min · 1M requests</small>
            </div>
            <svg
              viewBox="0 0 720 62"
              className="rl-chart"
              preserveAspectRatio="none"
              role="img"
              aria-label="Candidate traffic share and failed requests per second"
            >
              <polyline
                fill="none"
                stroke="var(--purple)"
                strokeWidth="2"
                points={r.frames.map((x) => x.t + ',' + (59 - (55 * x.sent) / x.n)).join(' ')}
              />
              <polyline
                fill="none"
                stroke="var(--scan)"
                strokeWidth="2"
                points={r.frames
                  .map((x) => x.t + ',' + (59 - 55 * Math.sqrt(x.errors / x.n)))
                  .join(' ')}
              />
              <path d={'M' + time + ' 0v62'} stroke="var(--text)" strokeWidth={2} />
            </svg>
            <small>
              Violet · new traffic share &nbsp; / &nbsp; Orange · error share (square root scale)
            </small>
            <input
              type="range"
              min={0}
              max={719}
              value={time}
              aria-label="Deployment second"
              onChange={(e) => {
                play(false)
                change({ time: +e.target.value })
              }}
            />
            <div className="fg-row">
              <button
                aria-label="Rewind"
                onClick={() => {
                  play(false)
                  change({ time: 0 })
                }}
              >
                <RotateCcw />
              </button>
              <button
                onClick={() => {
                  if (time === 719) change({ time: 0 })
                  play(!playing)
                }}
              >
                {playing ? (
                  <>
                    <Pause /> Stop replay
                  </>
                ) : (
                  <>
                    <Play /> Play
                  </>
                )}
              </button>
              <select aria-label="Speed" value={speed} onChange={(e) => pace(+e.target.value)}>
                {[1, 5, 20, 60].map((x) => (
                  <option value={x} key={x}>
                    {x}×
                  </option>
                ))}
              </select>
              <select
                aria-label="Timeline event"
                value={Math.floor(time / 60)}
                onChange={(e) => {
                  play(false)
                  change({ time: +e.target.value * 60 })
                }}
              >
                {stages.map((x, i) => (
                  <option value={i} key={i}>
                    {clock(60 * i)} · {x}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>
        <aside aria-label="Instance inspector">
          <section className="fg-panel fg-pad">
            <div className="fg-kicker">RELEASE CONTROL · {f.target}%</div>
            <h2>{reason}</h2>
            <small>
              Telemetry at {clock(observed.t)} · {f.lag} s lag
            </small>
            {[
              'Candidate samples',
              'Cohort coverage',
              'Stage error rate',
              'Candidate latency',
              'CPU',
              'UPI requests',
            ].map((l, i) => (
              <div key={i} className="rl-metric">
                <small>{l}</small>
                <b>
                  {
                    [
                      num(observed.sample),
                      observed.coverage + '/5',
                      observed.badRate.toFixed(2) + '%',
                      observed.sent ? observed.latency + ' ms' : '—',
                      observed.cpu + '%',
                      observed.upi,
                    ][i]
                  }
                </b>
              </div>
            ))}
            <div className="fg-row">
              {(['deploy', 'promote', 'pause', 'resume', 'rollback', 'hotfix'] as const).map(
                (x, i) => (
                  <button
                    key={x}
                    className={i === 1 ? 'fg-main' : ''}
                    onClick={() => {
                      play(false)
                      act(x)
                    }}
                  >
                    {['Deploy', 'Promote', 'Hold', 'Resume', 'Roll back', 'Hotfix'][i]}
                  </button>
                ),
              )}
            </div>
            <p role="status">{data.at(-1)}</p>
            <small>
              Errors this second · stable {observed.stableBad}/{observed.stable} · candidate{' '}
              {observed.vBad}/{observed.sent}
            </small>
          </section>
          <section className="fg-panel fg-pad">
            <div className="fg-kicker">INSTANCE INSPECTOR</div>
            <p>
              {active ? 'Candidate' : 'Stable'} #{number} ·{' '}
              {number > total ? 'Inactive' : healthy ? 'Ready' : 'Unavailable'} · {count} assigned/s
            </p>
            <small>
              {active && f.live ? 'Deployment began ' + clock(f.deployed) : 'Baseline at 00:00'} ·{' '}
              {active ? f.latency : 120} ms modeled service time.{' '}
              {p.drain ? 'Draining enabled.' : 'Abrupt termination.'}
            </small>
          </section>
        </aside>
      </div>
      <details className="fg-panel fg-pad">
        <summary>Release log and simulated terminal</summary>
        <pre tabIndex={0}>{data.join('\n')}</pre>
        <form
          className="fg-row"
          onSubmit={(e) => {
            e.preventDefault()
            command()
          }}
        >
          <Terminal />
          <input
            aria-label="Deployment command"
            placeholder="benchrift status"
            value={cmd}
            maxLength={80}
            onChange={(e) => type(e.target.value)}
          />
          <button>Execute</button>
        </form>
        <small>
          status · pipeline run · deploy checkout · canary 5 · promote · pause · resume · logs ·
          rollback · hotfix · flags. Local commands only.
        </small>
        {output && <pre tabIndex={0}>{output}</pre>}
      </details>
    </>
  )
}
