import { useState, useMemo } from 'react'
import { Controls, Readings, Select, type View } from './Design'
import { allowed, mutate } from './feed'
import { type Social, Stadium } from './Timeline'
import { fmt, fan, compact, incidents, surfaces, clock, simulate, type Result } from './model'
import { services } from './services'

function Curve({
  r,
  field,
  t,
}: {
  r: Result
  field: 'backlog' | 'likes' | 'counter' | 'reach' | 'notifications'
  t: number
}) {
  const { path, high } = useMemo(() => {
    const high = Math.max(1, ...r.frames.map((f) => f[field]))
    return {
      high,
      path: r.frames
        .map(
          (f) =>
            (f.t ? 'L' : 'M') +
            (10 + 0.75 * f.t) +
            ' ' +
            (135 - (f[field] * 100) / high).toFixed(1),
        )
        .join(' '),
    }
  }, [r, field])
  return (
    <svg
      role="img"
      aria-label={field + ' over the hour, peak ' + fmt(high)}
      className="rp-lines"
      viewBox="0 0 560 164"
    >
      <path d="M10 35h540M10 85h540M10 135h540" stroke="#45345b" strokeDasharray="4 5" />
      <path d={path + 'L550 135H10Z'} fill="#aa80ff23" />
      <path d={path} fill="none" stroke="#bc9afa" strokeWidth="2" />
      <path d={'M' + (10 + t * 0.75) + ' 24v112'} stroke="#fa92ad" strokeWidth="2" />
      <text x="12" y="21" fill="#fff" fontSize="13">
        {field} · peak {compact(high)}
      </text>
      {[0, 180, 360, 540, 720].map((x) => (
        <text key={x} x={30 + x * 0.69} y="155" textAnchor="middle" fill="#e8dffc" fontSize="13">
          {clock(x).slice(0, 5)}
        </text>
      ))}
    </svg>
  )
}
function Back({ go }: View) {
  return (
    <div className="ac-actions">
      <button className="btn" onClick={() => go('Network')}>
        Back to mission
      </button>
      <button className="btn" onClick={() => go('SQL lab')}>
        Open SQL lab
      </button>
    </div>
  )
}
export function Distribution(v: View) {
  const { b, d } = v.v,
    f = v.frame
  const rows = useMemo(
    () =>
      ['Push', 'Pull', 'Hybrid'].map((m) =>
        simulate(b, { ...d, mode: m as typeof d.mode }, 'Viral post', v.faults),
      ),
    [b, d, v.faults],
  )
  return (
    <div className="pl-layout">
      <section className="ar-card ar-pad">
        <div className="ac-label">Fan-out lab</div>
        <h2>One post, how many writes?</h2>
        <p>
          Push prepares a feed when a creator posts. Pull finds posts when a reader opens the app.
          Hybrid switches to pull at your threshold.
        </p>
        <Controls {...v} group="Distribution" />
        <div className="pl-two">
          {[2500, b.followers].map((x, i) => (
            <div className="ac-box" key={i}>
              <small>
                {i ? 'Celebrity' : 'Typical creator'} · {compact(x)} followers
              </small>
              <b>
                {fan(x, d)} ·{' '}
                {fan(x, d) === 'Pull'
                  ? 0
                  : fmt(Math.round(x * (d.activeOnly ? b.active / b.users : 1)))}{' '}
                writes
              </b>
            </div>
          ))}
        </div>
        <Curve r={v.preview} t={v.t} field="backlog" />
        <Readings
          items={{
            'Added this interval': f.added,
            'Capacity per 5 s': f.capacity,
            'Still queued': f.backlog,
            'Reference storage at 32 bytes each': fmt((f.fanWrites * 32) / 1e6) + ' MB',
          }}
        />
        <Back {...v} />
      </section>
      <section className="ar-card ar-pad">
        <h2>Same hour, three policies</h2>
        {rows.map((r) => (
          <article className="ac-box" key={r.d.mode}>
            <div className="ac-row">
              <b>{r.d.mode}</b>
              <small>{compact(r.end.fanWrites)} writes</small>
            </div>
            <div className="rp-meter">
              <i
                style={{
                  width:
                    (r.end.fanWrites * 100) / Math.max(1, ...rows.map((x) => x.end.fanWrites)) +
                    '%',
                  background: '#bc8fff',
                }}
              />
            </div>
            <Readings
              items={{
                'Feed P95': r.p95 + ' ms',
                'Post P95': r.ack + ' ms',
                'Fresh in 5 s': fmt(r.freshness) + '%',
              }}
            />
            <button
              className="btn"
              aria-pressed={r.d.mode === d.mode}
              onClick={() => v.update({ d: r.d })}
            >
              Use {r.d.mode}
            </button>
          </article>
        ))}
        <p>
          P95 is the delay at or below which 95% of the modeled requests finish. A fast feed can
          still be missing recent posts.
        </p>
      </section>
    </div>
  )
}
export function Counters(v: View) {
  const f = v.frame,
    d = v.v.d
  const [taps, tap] = useState(0)
  const shown = taps ? (d.dedup ? 1 : taps) : 0
  const n = d.counter === 'Direct' ? 1 : d.shards
  return (
    <div className="pl-layout">
      <section className="ar-card ar-pad">
        <div className="ac-label">Engagement / post 482</div>
        <h2>{compact(f.likes)} acknowledged likes</h2>
        <Curve r={v.preview} field="counter" t={v.t} />
        <Controls {...v} group="Counters" />
        <div className="rp-shards">
          {Array.from({ length: n }, (_, i) => (
            <div key={i}>
              <span>#{i + 1}</span>
              <b>{compact(Math.floor((f.counter + i) / n))}</b>
            </div>
          ))}
        </div>
        <p>
          Direct uses one row. Sharded splits the total. Buffered combines increments. Event-driven
          waits when the broker stops. Move to 20:25, then advance 30 seconds.
        </p>
        <Back {...v} />
      </section>
      <section className="ar-card ar-pad">
        <h2>Where did the likes go?</h2>
        <Readings
          items={{
            Acknowledged: f.likes,
            'Stored unique': f.likes - f.lost,
            'Public counter': f.counter,
            'Awaiting flush': f.pending,
            Duplicates: f.duplicates,
            Lost: f.lost,
            'Time behind': f.lag + ' s',
            'Worst lag': v.preview.maxLag + ' s',
          }}
        />
        <div className="ac-box">
          <h2>Retry a like</h2>
          <p>One account, one post. Repeat the same request to test uniqueness.</p>
          <div className="ac-actions">
            <button className="btn" onClick={() => tap(taps + 1)}>
              {taps ? 'Retry like' : 'Tap like'}
            </button>
            <button className="btn" onClick={() => tap(0)}>
              Reset taps
            </button>
          </div>
          <Readings
            items={{ 'Your heart': taps ? 'Liked' : 'Empty', Requests: taps, 'After flush': shown }}
          />
        </div>
      </section>
    </div>
  )
}
export function Privacy(v: Social) {
  const { s, frame: f, preview: r } = v
  const [who, user] = useState(3),
    [age, advance] = useState(0),
    [stage, choose] = useState('Deleted')
  const p = s.posts.find((x) => x.id === 482)!
  const check = {
    ...p,
    deleted: stage === 'Deleted',
    scope: stage === 'Private' ? ('Followers' as const) : ('Public' as const),
  }
  const can = allowed(s, check, who)
  return (
    <div className="pl-layout">
      <section className="ar-card ar-pad">
        <div className="ac-label">Privacy inspector · simulated probes</div>
        <h2>Block now, clean up later</h2>
        <p>
          Test a hypothetical copy of #482. The actual practice feed always checks access. This
          inspector shows whether an unsafe design would return a stale reference.
        </p>
        <Controls {...v} group="Privacy" />
        <div className="pl-fields">
          <Select
            label="Probe account"
            value={s.names[who]}
            items={s.names}
            change={(x) => user(s.names.indexOf(x))}
          />
          <Select
            label="Original post"
            value={stage}
            items={['Public', 'Private', 'Deleted']}
            change={choose}
          />
        </div>
        <label>
          Seconds since change · {age}
          <input
            type="range"
            aria-label="Seconds since change"
            value={age}
            min={0}
            max={Math.max(r.deletion.cleanup, 60)}
            onChange={(e) => advance(+e.target.value)}
          />
        </label>
        <div className="ac-actions">
          {[0, 15, 60, r.deletion.cleanup]
            .filter((x, i, a) => a.indexOf(x) === i)
            .map((x) => (
              <button key={x} className="btn" onClick={() => advance(x)}>
                +{x} s
              </button>
            ))}
        </div>
        <div className="rp-grid">
          {surfaces.map((name, i) => {
            const cached = stage === 'Public' || age < r.deletion.times[i]
            return (
              <div key={i} className="ac-box">
                <small>{name}</small>
                <b>
                  {!cached
                    ? 'Cleared'
                    : can
                      ? 'Allowed'
                      : r.deletion.guarded
                        ? 'Blocked'
                        : 'Unsafe read'}
                </b>
                <small>{r.deletion.times[i]} s cleanup</small>
              </div>
            )
          })}
        </div>
        <Back {...v} />
      </section>
      <section className="ar-card ar-pad">
        <h2>{can ? 'Permission granted' : 'Permission denied'}</h2>
        <p>
          Private means followers only. Try Riya, a follower, and Isha, a non-follower. Change
          follows or blocks in Graph.
        </p>
        <Readings
          items={{
            'Time to block on deletion': r.deletion.block + ' s',
            'All copies removed': r.deletion.cleanup + ' s',
            'Unsafe probes in replay': f.unsafe,
            'Remaining surfaces': f.copies,
          }}
        />
        <p>
          In the replay each affected surface receives one unauthorized probe every five seconds
          after restriction and deletion. External screenshots are outside the model.
        </p>
        <h2>Moderation queue</h2>
        {!s.reports.length && (
          <small>Report a practice post in Feed to review its visibility here.</small>
        )}
        {s.reports.map((id) => (
          <div className="ac-box" key={id}>
            <b>Report · #{id}</b>
            <div className="ac-actions">
              <button
                className="btn"
                onClick={() => v.set({ ...s, reports: s.reports.filter((x) => x !== id) })}
              >
                Dismiss
              </button>
              <button
                className="btn"
                onClick={() => {
                  const target = s.posts.find((x) => x.id === id)!
                  if (target.photo) URL.revokeObjectURL(target.photo)
                  v.set({ ...mutate({ ...s, me: target.author }, id, 'Delete'), me: s.me })
                }}
              >
                Remove sample
              </button>
            </div>
          </div>
        ))}
      </section>
    </div>
  )
}
export function Architecture(v: View) {
  const {
    frame: f,
    v: { d },
    faults,
    inject,
  } = v
  const { service: i, inspect: select } = v
  const [edge, status] = useState('')
  const state = [
    compact(f.requests) + ' reads',
    'Signed in',
    'Directed',
    f.t >= 540 ? 'Deleted' : 'Stored',
    'Image',
    'Local',
    fmt(f.hit * 100) + '% hit',
    compact(f.backlog) + ' queued',
    f.feed + ' ms',
    d.rank,
    'Six groups',
    'Fictional',
    compact(f.pending) + ' pending',
    compact(f.comments),
    compact(f.notifications) + ' queued',
    'Indexed',
    d.deletion,
    'Review',
    f.broker ? 'Paused' : 'Online',
    compact(f.reach) + ' reached',
  ]
  return (
    <div className="pl-layout">
      <section className="ar-card ar-pad">
        <div className="ac-label">Service inspector</div>
        <h2>Inside Ripple</h2>
        <div className="rp-grid">
          {services.map(([name], j) => (
            <button key={j} className="ac-box" onClick={() => select(j)} aria-pressed={i === j}>
              <small>
                {j + 1} · {name}
              </small>
              <b>{state[j]}</b>
            </button>
          ))}
        </div>
        <p>
          <b>{services[i][0]} · </b>
          {services[i][1]}
        </p>
        <Controls {...v} group="Infrastructure" />
        <Back {...v} />
      </section>
      <section className="ar-card ar-pad">
        <h2>Combine failures</h2>
        <p>
          Overrides stay active across the practice hour. Switch them off to restore the scheduled
          incidents.
        </p>
        <div className="ac-actions">
          {incidents.map((x) => (
            <button
              className="btn"
              aria-pressed={faults.includes(x)}
              onClick={() => inject(x)}
              key={x}
            >
              {x}
            </button>
          ))}
        </div>
        <Curve r={v.preview} t={v.t} field="notifications" />
        <Readings
          items={{
            'Alert queue': f.notifications,
            'Peak alerts': v.preview.alertPeak,
            'Drain after scheduled pause': v.preview.alertRecovery + ' s',
            Location: f.region ? 'Failover' : 'Normal',
            'Counter capacity / 5 s': f.counterCap,
          }}
        />
        <button
          className="btn"
          onClick={async () => {
            try {
              const { pulse } = await import('./media')
              const result = pulse(f.cold)
              status(
                (f.cold ? 'Cold' : 'Warm') +
                  ' · ' +
                  fmt(result.hit * 100) +
                  '% hits · ' +
                  fmt(result.origin) +
                  ' Tb/s from origin',
              )
            } catch {
              status('Pulse unavailable. Retry.')
            }
          }}
        >
          Inspect Pulse media delivery
        </button>
        {edge && <b role="status">{edge}</b>}
        <small>
          A separate Pulse video example uses the current cache condition. Try Cache failure and
          inspect again.
        </small>
      </section>
    </div>
  )
}
export function Creator(v: View) {
  const f = v.frame
  return (
    <div className="pl-layout">
      <section className="ar-card ar-pad">
        <div className="ac-label">Creator studio / Aarav Sharma</div>
        <h2>One stadium photo</h2>
        {f.t < 540 ? (
          <>
            <Stadium />
            <p>
              {f.t >= 420
                ? 'The last ball. Bengaluru, thank you!'
                : 'The last ball. The whole stand held its breath.'}{' '}
              · {f.t >= 480 ? 'Followers only' : 'Public'}
            </p>
          </>
        ) : (
          <p>Deleted at 20:45. Aggregate analytics remain available.</p>
        )}
        <Curve t={v.t} r={v.preview} field="reach" />
        <p>
          Reach counts people once. Impressions count repeated views. Shares and comments are
          estimates from the simulated reaction volume.
        </p>
      </section>
      <section className="ar-card ar-pad">
        <h2>{clock(v.t)} · post 482</h2>
        <Readings
          items={{
            Impressions: f.impressions,
            'Unique reach': f.reach,
            Likes: f.likes,
            Comments: f.comments,
            Reposts: f.shares,
            'Engagement per view':
              fmt((100 * (f.likes + f.shares + f.comments)) / Math.max(1, f.impressions)) + '%',
            'New followers': Math.floor(f.reach * 0.008),
            'Estimated payout': '₹' + fmt(f.impressions * 0.002),
          }}
        />
        <small>
          Teaching assumptions · 0.8% of people follow and every thousand impressions pays ₹2. The
          six community shares are illustrative.
        </small>
        <button className="btn" onClick={() => v.go('Network')}>
          Explore community reach
        </button>
      </section>
    </div>
  )
}
