import { useState, useEffect } from 'react'
import { paths, ranges, fmt, guards, releases, type Num } from './model'
import { Select, type Props } from './Preview'
export function Monitor({ d, r, edit, go }: Props) {
  const [range, set] = useState(0),
    [failed, filter] = useState(false)
  const points = Array.from({ length: [12, 36, 72][range] }, (_, i) =>
    Math.round(
      r.latencies[d.endpoint] *
        (0.63 + 0.21 * Math.cos(i * 0.7) + 0.1 * Math.sin(i * 1.7) + (0.12 * i) / 12),
    ),
  )
  return (
    <>
      <h2>Nexa Monitor</h2>
      <div className="ga-note">
        <b>Isha · Support #204</b>“I typed Mumbai into search and the spinner wouldn’t stop.”
        Capture a trace and identify the lookup step.
      </div>
      <div className="ga-row">
        <Select
          label="Window"
          items={['Last hour', '3 hours', '6 hours']}
          value={range}
          set={set}
        />
        <button aria-pressed={failed} onClick={() => filter(!failed)}>
          Errors only
        </button>
      </div>
      <div className="fc-chart">
        <small>{paths[d.endpoint]} · modeled latency over time</small>
        <svg
          role="img"
          aria-label={'Modeled latency up to ' + Math.max(...points) + ' ms'}
          viewBox="0 0 510 116"
        >
          <defs>
            <linearGradient id="trend" x2="0" y2="1">
              <stop stopColor="#997aff" stopOpacity=".5" />
              <stop offset="1" stopColor="#997aff" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[20, 50, 80, 110].map((y) => (
            <path key={y} d={'M0 ' + y + 'h510'} stroke="var(--edge)" />
          ))}
          <polygon
            points={
              '0,115 ' +
              points
                .map(
                  (p, i) =>
                    (i * 510) / (points.length - 1) + ',' + (108 - (94 * p) / Math.max(...points)),
                )
                .join(' ') +
              ' 510,115'
            }
            fill="url(#trend)"
          />
          <polyline
            points={points
              .map(
                (p, i) =>
                  (i * 510) / (points.length - 1) + ',' + (108 - (94 * p) / Math.max(...points)),
              )
              .join(' ')}
            stroke="var(--purple)"
            strokeWidth="3"
            fill="none"
          />
        </svg>
        <div className="ga-row">
          <small>
            P50 {points.slice().sort((a, b) => a - b)[Math.floor(points.length * 0.5)]} ms
          </small>
          <small>P95 {r.latencies[d.endpoint]} ms</small>
          <small>{fmt(r.errors)}% errors</small>
        </div>
      </div>
      {paths.map((path, i) =>
        failed && !r.errors ? null : (
          <button
            key={path}
            className="ga-line"
            aria-pressed={i === d.endpoint}
            onClick={() => edit({ endpoint: i, inspect: false })}
          >
            {path}
            <b>{fmt(r.latencies[i])} ms</b>
          </button>
        ),
      )}
      <button aria-pressed={d.monitor} onClick={() => edit({ monitor: !d.monitor })}>
        {d.monitor ? 'Tracing enabled' : 'Enable tracing'}
      </button>
      {d.monitor && d.endpoint === 0 ? (
        <>
          <h3>Developer X-Ray · search</h3>
          {[
            'Gateway',
            'Identity',
            'Event service',
            'Connection wait',
            'Database lookup',
            'JSON response',
            'Render',
          ].map((name, i) => (
            <button
              key={name}
              className="ga-line"
              onClick={() => {
                if (i === 4) edit({ inspect: true })
                else go(i === 3 ? 3 : 2)
              }}
            >
              {name} · {r.trace[i]} ms{' '}
              <b>{i === 4 ? (d.inspect ? 'Inspected' : 'Inspect') : i === 3 ? 'Pool' : 'API'} →</b>
            </button>
          ))}
          {d.inspect && (
            <div className="ga-note">
              The lookup takes {r.trace[4]} ms in this model. Inspect the ID access plan separately.
              <button onClick={() => go(1)}>Open SQL Studio</button>
            </div>
          )}
        </>
      ) : (
        <p>Select the customer’s endpoint and enable tracing to inspect the search path.</p>
      )}
    </>
  )
}
export function Connections({ d, r, edit }: Props) {
  const [tick, seek] = useState(199),
    [playing, play] = useState(false)
  useEffect(() => {
    if (!playing) return
    const id = setInterval(() => seek((t) => Math.min(t + 1, 199)), 50)
    return () => clearInterval(id)
  }, [playing])
  useEffect(() => {
    if (tick === 199) play(false)
  }, [tick])
  const f = r.q.frames[tick]
  return (
    <>
      <h2>Connection Lab</h2>
      <p>
        A request borrows a connection.{' '}
        {d.leak
          ? 'After two seconds the error path keeps one in five connections.'
          : 'Every completed request returns its connection, even after an error.'}
      </p>
      <div className="ga-row">
        <button
          onClick={() => {
            if (tick === 199) seek(0)
            play(!playing)
          }}
        >
          {playing ? 'Pause pool' : 'Play pool'}
        </button>
        <b>{((tick + 1) / 20).toFixed(2)} s</b>
      </div>
      <input
        aria-label="Pool time"
        type="range"
        value={tick}
        max="199"
        onChange={(e) => {
          play(false)
          seek(+e.target.value)
        }}
      />
      <div className="fc-dots">
        {Array.from({ length: r.q.slots }, (_, i) => (
          <i
            key={i}
            style={{
              background:
                i < f.lost ? 'var(--scan)' : i < f.used ? 'var(--purple)' : 'var(--cache)',
            }}
          />
        ))}
      </div>
      <small>
        {f.lost} leaked · {f.used - f.lost} busy · {r.q.slots - f.used} available · {f.waiting}{' '}
        waiting · {f.rejected} rejected
      </small>
      <button aria-pressed={!d.leak} onClick={() => edit({ leak: !d.leak })}>
        {d.leak ? 'Release on error' : 'Release enabled'}
      </button>
      <div className="fc-two">
        {(['servers', 'per', 'limit', 'duration', 'queue', 'timeout', 'traffic'] as Num[]).map(
          (key, i) => {
            const [min, max, step] = ranges[key]
            return (
              <label key={key}>
                {
                  [
                    'Servers',
                    'Pool per server',
                    'Database limit',
                    'Query ms',
                    'Waiting room',
                    'Timeout ms',
                    'Requests/s',
                  ][i]
                }{' '}
                · {d[key]}
                <input
                  type="range"
                  min={min}
                  max={max}
                  step={step}
                  value={d[key]}
                  onChange={(e) => edit({ [key]: +e.target.value })}
                />
              </label>
            )
          },
        )}
      </div>
      <div className="ga-note">
        Potential {d.servers * d.per} / {d.limit} · average utilization {fmt(r.q.util)}% · errors{' '}
        {fmt(r.errors)}%. Each sample spans 50 ms. Unfinished requests at 10 seconds stay visible.
      </div>
    </>
  )
}
export function Deployment({ d, r, edit }: Props) {
  const [note, tell] = useState('')
  const steps = [[5, 10, 25, 50, 100], [25, 50, 75, 100], [100]][d.strategy]
  const next = steps.find((n) => n > d.percent)
  return (
    <>
      <h2>Release v2.0</h2>
      <Select
        label="Deployment strategy"
        items={releases}
        value={d.strategy}
        set={(strategy) => edit({ strategy, percent: 0, paused: false })}
      />
      <div className="fc-bar">
        <i style={{ width: d.percent + '%' }} />
      </div>
      <div className="ga-line">
        v1.4 · {100 - d.percent}%<b>v2.0 · {d.percent}%</b>
      </div>
      <p>
        At first exposure the festival price changes from ₹799 to ₹999. The old version checks the
        source. The new version must handle stale copies.
      </p>
      <div className="ga-row">
        <button
          className="ga-primary"
          disabled={!next || d.paused}
          onClick={() => next && edit({ percent: next })}
        >
          Release {next ?? 100}%
        </button>
        <button disabled={!d.percent} onClick={() => edit({ paused: !d.paused })}>
          {d.paused ? 'Resume' : 'Pause'}
        </button>
        <button
          disabled={!d.percent}
          onClick={() => {
            edit({ percent: 0, paused: false })
            tell('Rolled back to v1.4. Fix the candidate before trying again.')
          }}
        >
          Rollback
        </button>
      </div>
      <button aria-pressed={d.cache} onClick={() => edit({ cache: !d.cache })}>
        Event cache
      </button>
      <Select
        label="Price policy"
        items={guards}
        value={d.guard}
        set={(guard) => edit({ guard })}
      />
      <button aria-pressed={d.dedup} onClick={() => edit({ dedup: !d.dedup })}>
        Unique booking keys
      </button>
      <p>{note}</p>
      <div className="ga-note">
        <b>
          Candidate · {r.p95} ms P95 · {fmt(r.errors)}% errors
        </b>
        {r.risk} of 200 price probes stale · {r.duplicates} repeat bookings in six retries · ₹
        {r.price} displayed.
      </div>
      <p>
        Invalidation removes old entries when prices change. Versioned keys select the latest copy.
        TTL alone waits for the cached value to expire.
      </p>
    </>
  )
}
