import { useEffect, useState } from 'react'
import { ArrowLeft, Ghost as Icon, Sparkles } from 'lucide-react'
import { read, save, type Book, questions } from './book'
import {
  dna,
  sample,
  original,
  complaints,
  names,
  nightmare,
  opening,
  issues,
  patches,
} from './model'
import { replay, type Tape } from './replay.js'
import { Observatory } from './Observatory'
import { Race, Recorder, Repair } from './Labs'
import { Hunter } from './Hunter'
import { Report } from './Report'
import '../forge.css'
import './ghost.css'
const tabs = ['Catch', 'Replay', 'Races', 'Repair', 'Challenge']
const hints = [
  'Try the mobile profile and inspect a failed experiment.',
  'Pin a breakpoint at the older write. Compare stored and visible values.',
  'Read both counters before saving either. Can you reach 101?',
  'Compare cancellation alone with an ordered revision and a response guard.',
  'Keep the same seed to compare two policies. A speed target can fail even when values agree.',
]
export default function Ghost() {
  const [b, store] = useState(read),
    [role, pick] = useState(0),
    [offline, warn] = useState(false)
  function change(x: Partial<Book>) {
    store((old) => ({ ...old, ...x }))
  }
  function load(t: Tape, fork = false) {
    change({ t, k: t.actions[0][0], small: null, ...(fork ? {} : { origin: t }) })
  }
  useEffect(() => {
    try {
      save(b)
    } catch {
      warn(true)
    }
  }, [b])
  const props = { b, change, load }
  const { step, k } = b
  const sig = replay(b.t, b.p, false).signature
  const hidden = b.mode === 1 && b.guess !== 7
  function mode(i: number) {
    const x = i === 0 ? opening : i === 2 ? nightmare : sample(Math.floor(Math.random() * 7))
    load(x)
    change({ mode: i, guess: -1, step: 0, p: original })
  }
  return (
    <main className="forge gh">
      <div className="fg-top">
        <a className="fg-link" href="#forge">
          <ArrowLeft /> Forge
        </a>
        <div className="fg-row">
          <small>{offline ? 'Session only' : 'Local progress'}</small>
          {['Guided', 'Mystery', 'Nightmare'].map((x, i) => (
            <button key={x} aria-pressed={b.mode === i} onClick={() => mode(i)}>
              {x}
            </button>
          ))}
        </div>
      </div>
      <div className="fg-kicker">
        <Icon /> NEXA / INCIDENT 09 · INC-4830
      </div>
      <h1>
        {hidden ? 'It happened again' : 'The Ghost Bug'}
        <span>.</span>
      </h1>
      <p>
        {hidden
          ? complaints[k]
          : b.mode === 2 && dna(b.t) === dna(nightmare)
            ? 'Nightmare · Four races overlap. Resolve each failure, then test your patch under load.'
            : dna(b.t) === dna(opening)
              ? 'A shopper chose five. Checkout showed two. Rewind the last 840 ms and find the write that changed the order.'
              : 'Test the recording, inspect the first conflict and compare your repair.'}
      </p>
      {hidden ? (
        <section className="fg-panel fg-pad">
          <h2>Which rule is at risk?</h2>
          <p>
            Read the customer complaint, then inspect these two anonymized requests. Identify the
            affected feature to open the trace.
          </p>
          <pre>
            A · send 0 ms → finish 800 ms{'.'}
            {'\n'}B · send 100 ms → finish 180 ms.
          </pre>
          <div className="fg-row">
            {names.map((x, i) => (
              <button
                key={x}
                aria-pressed={b.guess === i}
                onClick={() => change({ guess: i === k ? 7 : i })}
              >
                {x}
              </button>
            ))}
          </div>
          {b.guess >= 0 && <p>Try again. Follow what the customer expected to change.</p>}
        </section>
      ) : (
        <>
          <div className="fg-steps">
            {tabs.map((x, i) => (
              <button
                key={x}
                aria-current={step === i ? 'step' : undefined}
                onClick={() => change({ step: i })}
              >
                0{i + 1} {x}
              </button>
            ))}
          </div>
          {step !== 4 && <Observatory {...props} />}
          <div className="gh-body">
            <div>
              {step === 0 || step === 4 ? (
                <Hunter key={step} {...props} />
              ) : step === 1 ? (
                <Recorder {...props} />
              ) : step === 2 ? (
                <Race {...props} />
              ) : (
                <Repair {...props} />
              )}
              {step === 4 && <Report {...props} />}
              {step < 4 && (
                <button className="fg-main gh-next" onClick={() => change({ step: step + 1 })}>
                  Continue to {tabs[step + 1]}
                </button>
              )}
            </div>
            <aside>
              <section className="fg-panel fg-pad">
                <div className="fg-head">
                  <b>
                    <Sparkles /> Maya
                  </b>
                  <select
                    aria-label="Maya role"
                    value={role}
                    onChange={(e) => pick(+e.target.value)}
                  >
                    {['Mentor', 'Detective', 'Debugger', 'Reviewer', 'Interviewer'].map((x, i) => (
                      <option value={i} key={x}>
                        {x}
                      </option>
                    ))}
                  </select>
                </div>
                <p>
                  {
                    [
                      hints[step],
                      sig
                        ? 'Inspect ' +
                          issues(sig)[0] +
                          '. Which earlier request changed that value?'
                        : 'Try another schedule before trusting this fix.',
                      'Step to the first conflicting write. Follow its dashed link in Causality.',
                      sig
                        ? b.p.cancel
                          ? 'Cancellation can leave the server wrong.'
                          : 'Check whether all writers obey the same rule.'
                        : 'Rerun a larger workload. Look for a counterexample.',
                      questions[step][0],
                    ][role]
                  }
                </p>
                <small>Local guidance · GH1</small>
              </section>
              <section className="fg-panel fg-pad">
                <div className="fg-kicker">RECORDING / SEED {b.t.seed}</div>
                <p>
                  {b.t.actions.length} actions · {b.t.actions.length * 3} events
                </p>
                <p className={sig ? 'gh-warn' : 'fg-good'}>
                  {issues(sig).join(' / ') || 'Final state verified'}
                </p>
                <small>
                  {patches
                    .filter(([x]) => b.p[x])
                    .map(([, label]) => label)
                    .join(' · ') || 'Original policy'}
                </small>
                <p>
                  All customer interactions and timings are simulated. Only this browser stores your
                  progress.
                </p>
              </section>
            </aside>
          </div>
        </>
      )}
    </main>
  )
}
