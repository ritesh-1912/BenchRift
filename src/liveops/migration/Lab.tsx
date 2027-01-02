import { useState } from 'react'
import { routes, shadowRates, triggers, journeys, consistency, drills, num } from './model'
import type { Ctx } from './Control'
export function Schema({ s, act }: Ctx) {
  const [version, set] = useState(1)
  return (
    <section className="lo-card">
      <h2>Schema evolution</h2>
      <p>
        Keep the old address column available while current applications learn to read structured
        fields.
      </p>
      <div className="lo-row">
        {['Original', 'Expand', 'Backfill', 'Contract'].map((x, i) => (
          <button key={x} aria-pressed={s.schema === i} onClick={() => act('schema', i)}>
            {x}
          </button>
        ))}
      </div>
      <pre>
        customers · id, full_name, address{s.schema ? '\n+ address_line, city, postal_code' : ''}
        {s.schema === 2 ? '\n12 Park Road | Mumbai | 400001\nAmbiguous input → manual review' : ''}
      </pre>
      <h3>Application compatibility</h3>
      <div className="lo-row">
        {['v1 Legacy', 'v2 Transitional', 'v3 New'].map((x, i) => (
          <button key={x} aria-pressed={version === i} onClick={() => set(i)}>
            {x}
          </button>
        ))}
      </div>
      <div className="mig-grid">
        {['Old', 'Expanded', 'New only'].map((x, i) => {
          const ok = version === 1 || Math.abs(version - i) < 2
          return (
            <div key={x} className="mig-window">
              {x}
              <p className={ok ? 'good' : 'bad'}>{ok ? 'Compatible' : 'Blocked'}</p>
            </div>
          )
        })}
      </div>
      <button className="lo-primary" onClick={() => act('legacy', Number(!s.legacy))}>
        {s.legacy ? 'Retire legacy readers' : 'Reactivate legacy readers'}
      </button>
      <p>
        Contract removes the old column. It stays locked throughout this rollback window. The
        transitional client supports both formats.
      </p>
    </section>
  )
}
function Fence({ s, act }: Pick<Ctx, 's' | 'act'>) {
  return (
    <div className="lo-row">
      <button onClick={() => act('fence')}>Fence writer</button>
      <button className="lo-primary" onClick={() => act(s.writer ? 'rollback' : 'promote')}>
        {s.writer ? 'Safe rollback' : 'Promote destination'}
      </button>
      {s.fenced >= 0 && <button onClick={() => act('release')}>Release buffer</button>}
      <small>
        {num(s.buffer)} buffered · {s.fenced >= 0 ? 'fenced' : 'writer active'}
      </small>
    </div>
  )
}
export function Cutover({ s, act, go }: Ctx) {
  return (
    <section className="lo-card">
      <h2>Traffic Cutover Studio</h2>
      <p>
        A shadow read asks both databases the same question. The extra response is used for
        comparison only. Run for at least 750 aligned samples.
      </p>
      <div className="lo-row">
        <label>
          Shadow reads{' '}
          <select value={s.shadow} onChange={(e) => act('shadow', e.target.selectedIndex)}>
            {shadowRates.map((x) => (
              <option key={x} value={x}>
                {x}%
              </option>
            ))}
          </select>
        </label>
        <b>{num(s.samples)} comparisons</b>
      </div>
      <div className="mig-window">
        <b>
          {100 - s.traffic}% source　/　{s.traffic}% destination
        </b>
        <progress aria-label="Destination reads" max="100" value={s.traffic} />
        <p>
          {s.latency} ms P95 · {s.clean ? 'Aligned' : 'Validation needed'}
        </p>
        <div className="lo-row">
          {routes.map((x, i) => (
            <button key={i} aria-pressed={s.route === i} onClick={() => act('route', i)}>
              {x}
            </button>
          ))}
        </div>
        <button onClick={() => act('advance')}>Advance reads</button>
      </div>
      <h3>Read rollback triggers</h3>
      <div className="lo-row">
        {triggers.map((x, i) => (
          <label key={x}>
            <input type="checkbox" checked={s.automatic[i]} onChange={() => act('trigger', i)} />{' '}
            {x}
          </label>
        ))}
      </div>
      <p>
        Before promotion, return reads to source on a failed worker, more than 3,000 queued changes,
        a mismatch or P95 above 250 ms. After promotion, changing writers requires verification.
      </p>
      <div className="lo-row">
        <button onClick={() => act('checkpoint')}>
          {s.backup ? 'Save checkpoint again' : 'Save checkpoint'}
        </button>
        <button aria-pressed={s.reverse} onClick={() => act('reverse', Number(!s.reverse))}>
          {s.reverse ? 'Reverse CDC armed' : 'Arm reverse CDC'}
        </button>
      </div>
      <h3>
        {s.writer
          ? 'Destination owns writes'
          : s.canPromote
            ? 'Ready to fence source'
            : 'Promotion locked'}
      </h3>
      <p>
        Finish the read rollout, preserve a recovery point and arm reverse replication first. A
        five-second fence buffers new requests before switching authority.
      </p>
      <Fence s={s} act={act} />
      <button onClick={() => go(5)}>Inspect rollback readiness →</button>
    </section>
  )
}
export function Recovery({ s, act, run, go }: Ctx) {
  return (
    <section className="lo-card">
      <h2>Rollback laboratory</h2>
      <p>
        After promotion the original database becomes the follower. Sending writes back before it
        catches up could hide acknowledged orders.
      </p>
      <div className="mig-window">
        <small>RECOVERY OBJECTIVES　/　0 lost writes · 60s to restore</small>
        <h3>
          {s.regression >= 0
            ? 'Regression · ' + (run.t - s.regression) + 's elapsed'
            : s.rolled
              ? 'Restored in ' + s.rto + 's'
              : 'Watch destination latency'}
        </h3>
        <p>
          New destination writes · {num(s.acceptedAfter)}
          <br />
          Changes at risk if switched now · {num(s.gap)}
          <br />
          Checkpoint · {s.backup ? 'Saved' : 'Missing'}
          <br />
          Old columns · Retained
          <br />
          Reverse worker · {s.failed.size ? 'Stopped' : s.reverse ? 'Armed' : 'Paused'}
          <br />
          Source verification · {s.verified ? 'Passed' : 'Pending'}
        </p>
      </div>
      <div className="lo-row">
        <button onClick={() => act('reverse', Number(!s.reverse))}>
          {s.reverse ? 'Pause reverse CDC' : 'Resume reverse CDC'}
        </button>
        {[...s.failed].map((i) => (
          <button key={i} onClick={() => act('restart', i)}>
            Restart 0{i + 1}
          </button>
        ))}
        <button onClick={() => act('verify')}>Verify source</button>
      </div>
      <Fence s={s} act={act} />
      <p>
        After rollback, fix the destination query before replaying the cutover. If the recovery
        exceeds 60s, rewind to try again.
      </p>
      <div className="lo-row">
        <button disabled={!s.rolled || s.writer} onClick={() => act('patch')}>
          {s.patched ? 'Query repaired' : 'Patch query'}
        </button>
        <button onClick={() => go(4)}>Return to cutover</button>
      </div>
    </section>
  )
}
export function Customers({ s, act }: Ctx) {
  const [policy, set] = useState(0)
  return (
    <section className="lo-card">
      <h2>Customer’s Eye</h2>
      <p>
        Probe a fresh write and an immediate read. Eventual reads use the follower. Version-aware
        reads fall back to the writer when the follower is stale.
      </p>
      <div className="lo-row">
        {consistency.map((x, i) => (
          <button key={i} aria-pressed={policy === i} onClick={() => set(i)}>
            {x}
          </button>
        ))}
      </div>
      <div className="mig-window">
        <small>NEXA　/　ORDER NX-18421</small>
        <h3>Wireless headphones · ₹4,999</h3>
        <div className="mig-grid">
          {journeys.map((x, i) => (
            <button key={x} onClick={() => act('read', policy * 6 + i)}>
              {x}
            </button>
          ))}
        </div>
        <p>{s.customer || 'Choose a journey to see which database answers.'}</p>
      </div>
      <small>These isolated probes do not add writes to the modeled production stream.</small>
    </section>
  )
}
export function Rehearsal({ s, act }: Ctx) {
  return (
    <section className="lo-card">
      <h2>Migration rehearsal</h2>
      <p>
        Exercise the current configuration against ten failure conditions. Each isolated check
        evaluates the safeguard needed for its scenario.
      </p>
      <div className="mig-grid">
        {drills.map((x, i) => (
          <button key={x} aria-pressed={s.drill === i} onClick={() => act('rehearse', i)}>
            {x}
          </button>
        ))}
      </div>
      <button className="lo-primary" onClick={() => act('rehearse', 10)}>
        Run all ten
      </button>
      {s.drill === 10 && <h3>{s.tests.filter((x) => x.pass).length} / 10 passed</h3>}
      {s.tests.map((x, i) =>
        s.drill === 10 || s.drill === i ? (
          <div className="mig-window" key={i}>
            <b className={x.pass ? 'good' : 'bad'}>
              {x.pass ? 'Pass' : 'Review'} · {x.name}
            </b>
            <p>{x.lesson}</p>
            <small>
              Peak queue {num(x.peak)} · {num(x.gap)} pending at 60 s
            </small>
          </div>
        ) : null,
      )}
    </section>
  )
}
