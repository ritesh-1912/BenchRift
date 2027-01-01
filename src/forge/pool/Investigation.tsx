import { useEffect, useState } from 'react'
import { Sparkles, Search } from 'lucide-react'
import { type Props, cases, diagnosed, mitigated, command, evidence, tabs } from './case'
import { clock } from './model'
export const updates = [
  'Confirm impact and begin tracing',
  'Announce recovery without checking',
  'Describe mitigation and schedule a recheck',
]
export function Investigation({ b, change }: Props) {
  const [guess, choose] = useState(1),
    [action, respond] = useState(3),
    [now, time] = useState(Date.now)
  const record = cases[b.incident],
    identified = diagnosed(b),
    fixed = mitigated(b)
  const remaining = b.deadline - (b.finished || now)
  useEffect(() => {
    if (!b.deadline || b.finished) return
    const timer = setInterval(() => time(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [b.deadline, b.finished])
  const wrong = b.attempts.length && !identified
  return (
    <section className="fg-panel fg-pad">
      <div className="fg-head">
        <b>
          <Search /> Hypothesis board
        </b>
        <small>INC-{4829 + b.incident} · archived evidence</small>
      </div>
      {b.mode === 2 && (
        <>
          <h2>
            {remaining > 0 ? clock(remaining) : 'Time expired'} ·{' '}
            {b.finished ? 'Drill closed' : 'On call'}
          </h2>
          <p>
            Resolve the case and send both updates in 15 minutes. The clock keeps running across
            reloads. You can finish late.
          </p>
        </>
      )}
      <p>
        Checkout requests are timing out. Collect two sources, test a cause and choose a response.
        This case file is separate from the sale replay.
      </p>
      <div className="fg-row">
        {evidence.map((x, i) => (
          <button
            key={x}
            disabled={b.seen.includes(i)}
            onClick={() => change({ seen: [...b.seen, i] })}
          >
            {b.seen.includes(i) ? '✓ ' : ''}
            {x}
          </button>
        ))}
      </div>
      {b.seen.map((i) => (
        <p key={i}>
          <b>{evidence[i]} · </b>
          {record[i + 1]}
        </p>
      ))}
      <div className="cp-controls">
        <label>
          Suspected cause
          <select
            disabled={identified}
            value={identified ? b.incident : guess}
            onChange={(e) => choose(+e.target.value)}
          >
            {cases.map(([x], i) => (
              <option value={i} key={x}>
                {x}
              </option>
            ))}
          </select>
        </label>
        <button
          disabled={b.seen.length < 2 || identified}
          onClick={() => change({ attempts: [...b.attempts, guess] })}
        >
          Test hypothesis
        </button>
      </div>
      {!!wrong && (
        <p role="status">
          Recheck {cases[b.attempts.at(-1)!][0].toLowerCase()}. Compare the expected sign “
          {cases[b.attempts.at(-1)!][2]}” with this trace. {record[2]}
        </p>
      )}
      {identified && (
        <>
          <p className="fg-good">Confirmed · {record[0]}</p>
          <div className="cp-controls">
            <label>
              Incident response
              <select
                disabled={fixed}
                value={fixed ? b.incident : action}
                onChange={(e) => respond(+e.target.value)}
              >
                {cases.map((x, i) => (
                  <option key={x[5]} value={i}>
                    {x[5]}
                  </option>
                ))}
              </select>
            </label>
            <button disabled={fixed} onClick={() => change({ actions: [...b.actions, action] })}>
              Apply mitigation
            </button>
          </div>
          {fixed ? (
            <p>
              {record[6]}{' '}
              {b.mode !== 2 && 'Case resolved. Try the same principles in the checkout lab.'}
            </p>
          ) : (
            !!b.actions.length && (
              <p>That response leaves the original cause in place. Revisit the request trace.</p>
            )
          )}
        </>
      )}
      {b.mode === 2 && (
        <div className="cp-drop">
          <div className="fg-kicker">SIMULATED TEAM CHANNEL</div>
          <p>Support · Customers cannot pay. Can we acknowledge the impact?</p>
          {b.seen.includes(2) && <p>Infrastructure · {record[3]}</p>}
          {identified && <p>Maya · What will you do about {record[0].toLowerCase()}?</p>}
          {b.updates.map((i) => (
            <p key={i}>
              You · {updates[i]}
              {i === 2 ? ' · ' + record[5] + '. Check error rates in five minutes.' : ''}
            </p>
          ))}
          {b.updates.includes(1) && (
            <p>Support · Recovery was unverified. Please correct the update.</p>
          )}
          {!b.finished &&
            updates.map((x, i) => (
              <button
                key={x}
                disabled={b.updates.includes(i) || (i === 2 && (!fixed || !b.updates.includes(0)))}
                onClick={() =>
                  change({ updates: [...b.updates, i], finished: i === 2 ? Date.now() : 0 })
                }
              >
                {x}
              </button>
            ))}
          {command(b) && (
            <p>
              Commander assessment ·{' '}
              {remaining <= 0
                ? 'Late handoff'
                : b.updates.includes(1)
                  ? 'Premature all-clear corrected'
                  : 'Timely, evidence-based handoff'}
            </p>
          )}
        </div>
      )}
    </section>
  )
}
export function Mentor({ b }: Pick<Props, 'b'>) {
  const [role, select] = useState(0)
  const hints = [
    'Follow a red slot past the last event. Did the owner return it?',
    'A finally block runs even after an exception. What if the transaction is still open?',
    'A provider can take seconds to respond. Only the database writes need a loan.',
    'Double the server count before choosing a pool size.',
    'Save a branch before changing a setting and rerun the same demand.',
  ]
  return (
    <section className="fg-panel fg-pad">
      <div className="fg-head">
        <b>
          <Sparkles /> Maya
        </b>
        <select aria-label="Maya role" value={role} onChange={(e) => select(+e.target.value)}>
          {['Mentor', 'Detective', 'Commander', 'Reviewer', 'Interviewer'].map((x, i) => (
            <option key={x} value={i}>
              {x}
            </option>
          ))}
        </select>
      </div>
      <p>
        {
          [
            hints[b.step],
            b.seen.length < 2
              ? 'Collect a trace and a second source.'
              : diagnosed(b)
                ? cases[b.incident][6]
                : 'Compare when SQL ended with when its owner released the connection.',
            mitigated(b)
              ? 'Confirm recovery against a repeatable workload.'
              : 'Acknowledge customer impact before announcing recovery.',
            b.p.fix !== 2
              ? 'Test rollback failure before reusing a connection.'
              : !b.p.atomic
                ? 'Restore atomic writes.'
                : b.p.payment
                  ? 'Payment still holds a slot.'
                  : 'Try scaling during a traffic spike.',
            [
              'Who owns an idle slot?',
              'Is release enough after a failed transaction?',
              'How do you avoid charging twice?',
              'What happens when replicas double?',
              'What was the cost of your fix?',
            ][b.step],
          ][role]
        }
      </p>
      <small>Local guidance · {tabs[b.step]}</small>
    </section>
  )
}
