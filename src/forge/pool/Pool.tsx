import { useState, useEffect } from 'react'
import { ArrowLeft, Radio } from 'lucide-react'
import { Observatory, Mission } from './Observatory'
import { Investigation, Mentor } from './Investigation'
import { Rescue } from './Rescue'
import { read, fresh, key, tabs, mitigated, command, type Book } from './case'
import type { Policy } from './model'
import '../forge.css'
import './pool.css'
export default function Pool() {
  const [b, store] = useState(read),
    [failure, warn] = useState(false),
    [pending, confirm] = useState(-1)
  function change(x: Partial<Book>) {
    store((old) => ({ ...old, ...x }))
  }
  function set(x: Partial<Policy>) {
    change({ p: { ...b.p, ...x }, ran: false })
  }
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(b))
    } catch {
      warn(true)
    }
  }, [b])
  const hidden = b.mode !== 0 && (!mitigated(b) || (b.mode === 2 && !command(b)))
  const modes = ['Guided', 'Mystery', 'On call']
  const board = <Investigation key={b.incident + '-' + b.deadline} {...{ b, change }} />
  function start(mode: number) {
    const incident = mode === 0 ? 0 : (b.incident + 1 + Math.floor(Math.random() * 6)) % 7
    store({
      ...fresh(),
      mode,
      incident,
      deadline: mode === 2 ? Date.now() + 900000 : 0,
      branches: b.branches,
    })
    confirm(-1)
  }
  return (
    <main className="forge cp">
      <div className="fg-top">
        <a className="fg-link" href="#forge">
          <ArrowLeft /> Forge
        </a>
        <div className="fg-row">
          <small>{failure ? 'Session only' : 'Local progress'}</small>
          {modes.map((x, i) => (
            <button key={x} aria-pressed={b.mode === i} onClick={() => confirm(i)}>
              {x}
            </button>
          ))}
        </div>
      </div>
      {pending >= 0 && (
        <section className="fg-panel fg-pad">
          <p>
            Start {modes[pending]}? This replaces your current investigation and lab progress. Saved
            branches stay available.
            {pending === 2 ? ' The 15-minute timer starts immediately.' : ''}
          </p>
          <div className="fg-row">
            <button className="fg-main" onClick={() => start(pending)}>
              Start drill
            </button>
            <button onClick={() => confirm(-1)}>Keep current case</button>
          </div>
        </section>
      )}
      <div className="fg-kicker">
        <Radio /> NEXA / INCIDENT 08 · {hidden ? 'CASE ' + (4829 + b.incident) : 'SIMULATION'}
      </div>
      <h1>
        {hidden ? 'Checkout requests timing out' : 'The Connection Pool Crisis'}
        <span>.</span>
      </h1>
      <p>
        {hidden
          ? '08:47 PM · Trace the outage before opening the training lab.'
          : '08:47 PM · Checkout is stalling. Follow a connection from the moment it leaves the pool until it comes back.'}
      </p>
      {hidden ? (
        board
      ) : (
        <>
          <div className="fg-steps">
            {tabs.map((x, i) => (
              <button
                key={x}
                aria-current={b.step === i ? 'step' : undefined}
                onClick={() => change({ step: i })}
              >
                0{i + 1} {x}
              </button>
            ))}
          </div>
          {b.step < 4 && <Observatory p={b.p} trace={(traced) => change({ traced })} />}
          <div className="cp-split">
            <div>
              {b.step === 4 ? (
                <Rescue {...{ b, change, set }} />
              ) : (
                <Mission {...{ b, change, set }} />
              )}
            </div>
            <aside>
              <Mentor b={b} />
              <section className="fg-panel fg-pad">
                <div className="fg-kicker">INVESTIGATION</div>
                <p>
                  {b.traced ? '✓' : '○'} {b.traced || 'Trace a leaked slot'}
                  <br />
                  {b.compared ? '✓' : '○'} Compare strategies
                  <br />
                  {b.verified ? '✓' : '○'} Verify cleanup
                  <br />
                  {mitigated(b) ? '✓' : '○'} Resolve the case file
                </p>
                <button
                  onClick={() =>
                    document.getElementById('cp-board')?.scrollIntoView({ block: 'center' })
                  }
                >
                  Go to hypothesis board
                </button>
              </section>
            </aside>
          </div>
          <div id="cp-board">{board}</div>
        </>
      )}
    </main>
  )
}
