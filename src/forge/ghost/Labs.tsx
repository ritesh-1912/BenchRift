import { useState, useEffect } from 'react'
import { replay, type Tape, type Patch } from './replay.js'
import {
  decode,
  dna,
  names,
  original,
  generate,
  settings,
  rules,
  sample,
  minimize,
  issues,
  counter,
  schedules,
  patches,
  maya,
  costs,
  letter,
} from './model'
import { download, type Props } from './book'
export function Recorder({ b, change, load }: Props) {
  const [text, edit] = useState(''),
    [message, tell] = useState('')
  const { t, branches } = b,
    mini = minimize(t, original)
  const code = dna(t)
  return (
    <section className="fg-panel fg-pad">
      <div className="fg-kicker">GH1 / REPLAY ARCHIVE</div>
      <h2>Ghost DNA</h2>
      <p>
        Every row records an intent, a start time and two delays. Equal timestamps use send, commit,
        then reply order. Import restores the original code. Apply repairs separately.
      </p>
      <pre>{code}</pre>
      <div className="fg-row">
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code)
              tell('DNA copied')
            } catch {
              edit(code)
              tell('Copy the code from the input below.')
            }
          }}
        >
          Copy DNA
        </button>
        <button onClick={() => download('ghost-recording.json', JSON.stringify(t, null, 2))}>
          Recording JSON
        </button>
        <button
          disabled={branches.length >= 5}
          onClick={() => change({ branches: [...branches, t] })}
        >
          Save branch
        </button>
      </div>
      <label>
        Import DNA or recording JSON
        <textarea maxLength={12000} value={text} onChange={(e) => edit(e.target.value)} />
      </label>
      <button
        onClick={() => {
          const x = decode(text)
          if (x) {
            load(x)
            change({ p: original })
          }
          tell(x ? 'Recording loaded' : 'Invalid GH1 recording')
        }}
      >
        Import recording
      </button>
      <p role="status">{message}</p>
      {branches.map((x, i) => (
        <div className="fg-row" key={i}>
          <button onClick={() => load(x)}>Open branch {i + 1}</button>
          <small>
            {x.actions.length} actions · seed {x.seed}
          </small>
          <button onClick={() => change({ branches: branches.filter((_, k) => k !== i) })}>
            Delete {i + 1}
          </button>
        </div>
      ))}
      <h2>Failure minimizer</h2>
      <p>
        Remove one action, replay the original code and check the same set of failed rules. Keep the
        deletion only if those failures persist.
      </p>
      <button disabled={!mini.target} onClick={() => change({ small: mini.tape })}>
        Minimize failure
      </button>
      {!mini.target && <p>The original policy passes this recording. Try the opening failure.</p>}
      {b.small && (
        <>
          <p className="fg-good">
            {t.actions.length} → {b.small.actions.length} actions · {mini.checks} replays · no
            single action can now be removed.
          </p>
          <pre>{dna(b.small)}</pre>
          <p>{issues(mini.target).join(' / ')}</p>
          <div className="fg-row">
            <button onClick={() => load(b.small!, true)}>Inspect minimum</button>
            <button
              onClick={() => download('minimal-ghost.json', JSON.stringify(b.small, null, 2))}
            >
              Minimal JSON
            </button>
          </div>
          <small>
            This is a local minimum for this failure signature. Other smaller recordings may exist.
          </small>
        </>
      )}
    </section>
  )
}
export function Race({ b, load, change }: Props) {
  const [order, send] = useState(''),
    [atomic, protect] = useState(false),
    [all, explore] = useState(false)
  const run = counter(order, atomic)
  const outcomes = schedules().map((x) => ({ x, ok: counter(x, atomic).likes === 102 }))
  const [effect, observe] = useState<number[]>([])
  return (
    <section className="fg-panel fg-pad">
      <div className="fg-kicker">SCHEDULE LAB</div>
      <h2>Six race experiments</h2>
      <div className="gh-list">
        {names.slice(1).map((name, i) => (
          <button
            key={name}
            aria-pressed={b.k === i + 1}
            onClick={() => {
              load(sample(i + 1))
              change({ p: original })
            }}
          >
            {name}
            <small>{rules[i + 1]}</small>
          </button>
        ))}
      </div>
      <h2>The missing increment</h2>
      <p>
        Two people like a post with 100 likes. Give each person three turns to read, calculate and
        save. Try A, B, A, B, A, B.
      </p>
      <div className="gh-stats">
        {run.users.map((u, i) => (
          <div key={i}>
            <small>
              {letter(i)} · local {u.step ? u.value : '—'}
            </small>
            <button disabled={u.step === 3} onClick={() => send(order + letter(i))}>
              Run {letter(i)}
            </button>
          </div>
        ))}
        <div>
          <small>Stored likes</small>
          <strong>{run.likes}</strong>
        </div>
        <div>
          <small>Expected</small>
          <strong>102</strong>
        </div>
      </div>
      <p>{run.events.join(' → ') || 'Choose the first person.'}</p>
      <div className="fg-row">
        <button onClick={() => send('')}>Reset turns</button>
        <button aria-pressed={atomic} onClick={() => protect(!atomic)}>
          Atomic increment
        </button>
        <button onClick={() => explore(true)}>Explore all schedules</button>
      </div>
      {all && (
        <>
          <p>
            {outcomes.filter((x) => !x.ok).length} of 20 schedules lose a like. Each person’s three
            steps stay in order. Select a schedule to replay it.
          </p>
          <div className="fg-row">
            {outcomes.map(({ x, ok }) => (
              <button key={x} aria-pressed={order === x} onClick={() => send(x)}>
                {ok ? '✓' : '×'} {x}
              </button>
            ))}
          </div>
        </>
      )}
      <h2>Observer effect</h2>
      <p>
        Replay 1,000 two-edit mobile traces with identical seeds and original code. Simulated
        logging adds 80 ms before the second send. Timing can hide a bug.
      </p>
      <button
        onClick={() =>
          observe(
            [false, true].map((logging) => {
              let n = 0
              for (let i = 0; i < 1000; i++)
                if (
                  replay(
                    generate((b.s.seed + i) >>> 0, { ...settings, logging }, 0, 2),
                    original,
                    false,
                  ).signature
                )
                  n++
              return n
            }),
          )
        }
      >
        Compare logging
      </button>
      {effect.map((n, i) => (
        <div key={i} className="gh-meter">
          <small>
            {i ? 'Logging on' : 'Logging off'} · {n} failures / 1,000
          </small>
          <div style={{ width: n / 10 + '%' }} />
        </div>
      ))}
    </section>
  )
}
function Display({ t, p, pos, title }: { t: Tape; p: Patch; pos: number; title: string }) {
  const r = replay(t, p),
    f = r.frames[pos]
  return (
    <div className="gh-card">
      <b>{title}</b>
      <p>{f.note}</p>
      <small>{names[f.k]}</small>
      <div>Stored · {f.after.db}</div>
      <div>Visible · {f.after.ui}</div>
      <div>Intent · {f.after.want}</div>
      <p className={r.signature ? 'gh-warn' : 'fg-good'}>
        {r.signature ? 'Final · ' + issues(r.signature).join(', ') : 'Final · verified'}
      </p>
    </div>
  )
}
export function Repair({ b, change }: Pick<Props, 'b' | 'change'>) {
  const [playing, play] = useState(false),
    [raw, seek] = useState(999),
    pos = Math.min(raw, b.t.actions.length * 3 - 1)
  useEffect(() => {
    play(false)
    seek(999)
  }, [b.t])
  useEffect(() => {
    if (!playing) return
    if (pos === b.t.actions.length * 3 - 1) {
      play(false)
      return
    }
    const timer = setTimeout(() => {
      if (document.hidden) play(false)
      else seek(pos + 1)
    }, 520)
    return () => clearTimeout(timer)
  }, [b.t, playing, pos])
  return (
    <section className="fg-panel fg-pad">
      <div className="fg-kicker">REPAIR WORKBENCH / {costs(b.p)} CREDITS</div>
      <h2>Parallel universes</h2>
      <p>
        Scrub all three runs at the same time. Client cancellation can hide an old response while an
        older database write still wins.
      </p>
      <div className="gh-three">
        {[original, { ...original, cancel: true }, b.p].map((p, i) => (
          <Display
            key={i}
            {...{ p, t: b.t, pos }}
            title={['Original', 'Cancel only', 'Your patch'][i]}
          />
        ))}
      </div>
      <label>
        Shared event · {pos + 1} / {b.t.actions.length * 3}
        <input
          type="range"
          aria-label="Parallel event"
          min={0}
          max={b.t.actions.length * 3 - 1}
          value={pos}
          onChange={(e) => {
            play(false)
            seek(+e.target.value)
          }}
        />
      </label>
      <div className="fg-row">
        <button
          onClick={() => {
            if (pos === b.t.actions.length * 3 - 1) seek(0)
            play(!playing)
          }}
        >
          {playing ? 'Pause comparison' : 'Play comparison'}
        </button>
        <button onClick={() => change({ p: original })}>Clear patches</button>
        <button onClick={() => change({ p: maya })}>Maya’s repair</button>
      </div>
      <p>
        Toggle a code change to rerun the recording. The snippets describe the model. An ordered
        revision must be assigned across all tabs before requests race.
      </p>
      {patches.map(([key, name, code, note]) => (
        <div className="gh-patch" key={key}>
          <button
            aria-pressed={b.p[key]}
            onClick={() => change({ p: { ...b.p, [key]: !b.p[key] } })}
          >
            {name}
          </button>
          <div>
            <code>{code}</code>
            <small>{note}</small>
          </div>
        </div>
      ))}
    </section>
  )
}
