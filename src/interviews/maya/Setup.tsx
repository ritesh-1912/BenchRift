import { useState, useRef, useEffect } from 'react'
import { X, Sparkles, Cpu, ShieldCheck, Settings2, ArrowUpRight, Brain } from 'lucide-react'
import { disable, startModel, useEngine } from './engine'
import { areas, weights, assess, type Session } from '../session'
import { downloadJSON } from '../../studio/projects'
const pref = 'benchrift.maya.profile.v1'
function since() {
  try {
    return Number(localStorage.getItem(pref)) || 0
  } catch {
    return 0
  }
}
export function Profile({ history }: { history: Session[] }) {
  const [start, set] = useState(since),
    [error, warn] = useState(false)
  function save(n: number) {
    try {
      if (n) localStorage.setItem(pref, String(n))
      else localStorage.removeItem(pref)
    } catch {
      warn(true)
    }
    set(n)
  }
  const records = start
    ? history.filter((x) => !x.caseId && x.finished >= start).map((x) => assess(x).points)
    : []
  const progress = areas.map((name, i) => ({
    name,
    percent: Math.round(
      (records.reduce((n, p) => n + p[i], 0) / Math.max(1, records.length) / weights[i]) * 100,
    ),
  }))
  const weakest = [...progress].sort((a, b) => a.percent - b.percent)[0]
  return (
    <details className="iv-box my-profile">
      <summary>Learning profile · {start ? 'On this device' : 'Off'}</summary>
      <p>
        Use completed Million Fan Rush reviews in this browser to find a practice goal. These
        averages come from the engineering rubric. Disabling the profile leaves your interviews in
        History.
      </p>
      {error && <p role="alert">Your browser could not save this preference.</p>}
      {start ? (
        <>
          {records.length ? (
            <>
              <h3>Practise {weakest.name.toLowerCase()} next</h3>
              <p>{records.length} completed · average share of points earned</p>
              <div className="iv-grid">
                {progress.map((p) => (
                  <label key={p.name}>
                    {p.name} · {p.percent}%<progress value={p.percent} max={100} />
                  </label>
                ))}
              </div>
            </>
          ) : (
            <p>Finish an interview to see your practice goals.</p>
          )}
          <div className="iv-row">
            <button
              className="btn"
              onClick={() => downloadJSON({ progress, completed: records.length }, 'maya-profile')}
            >
              Export profile
            </button>
            <button className="btn" onClick={() => save(Date.now())}>
              Reset averages
            </button>
            <button className="iv-link" onClick={() => save(0)}>
              Forget profile
            </button>
          </div>
        </>
      ) : (
        <button className="btn" onClick={() => save(1)}>
          <Brain />
          Use my interview history
        </button>
      )}
    </details>
  )
}
export function Setup({ compact = false }: { compact?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { phase, note, progress } = useEngine()
  const [gpu, device] = useState('Checking…'),
    [space, storage] = useState<number>()
  const active = phase === 'ready' || phase === 'thinking',
    busy = phase === 'loading' || phase === 'clearing'
  const label = active
    ? 'On-device AI'
    : phase === 'loading'
      ? 'Loading ' + progress + '%'
      : phase === 'error'
        ? 'Standard · Retry AI'
        : 'Standard Maya'
  useEffect(() => {
    return () => {
      dialog.current?.close()
    }
  }, [])
  async function inspect() {
    dialog.current?.showModal()
    try {
      const adapter = await navigator.gpu?.requestAdapter()
      device(adapter ? 'WebGPU available' : 'WebGPU unavailable')
    } catch {
      device('WebGPU unavailable')
    }
    try {
      const { quota, usage } = await navigator.storage.estimate()
      if (quota != null) storage(Math.max(0, quota - (usage ?? 0)))
    } catch {
      /* Some browser profiles hide the quota. */
    }
  }
  const low = space != null && space < 340000000
  return (
    <>
      {compact ? (
        <button className="my-state" onClick={inspect} aria-label={label + ' · Maya settings'}>
          <span className={active ? 'my-dot active' : 'my-dot'} />
          {label}
          <Settings2 />
        </button>
      ) : (
        <div className="my-entry">
          <div className="iv-row">
            <span className="my-emblem">
              <Sparkles />
            </span>
            <div>
              <b>Maya Intelligence</b>
              <small>
                {active
                  ? 'On-device AI is ready.'
                  : 'Predict a result, test your design and defend your choices.'}
              </small>
            </div>
          </div>
          <button className="btn" onClick={inspect}>
            <Cpu />
            {active ? 'AI settings' : busy ? label : 'Set up local AI'}
            <ArrowUpRight />
          </button>
        </div>
      )}
      <dialog className="iv-dialog my-dialog" ref={dialog} aria-label="Maya Intelligence settings">
        <div className="iv-line">
          <div className="iv-kicker">
            <Sparkles />
            Maya Intelligence
          </div>
          <button
            className="icon"
            aria-label="Close Maya settings"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <h2>Run AI on this device</h2>
        <p>
          Optional Qwen 2.5 · 0.5B via WebLLM. Maya can ask a new follow-up based on your reasoning.
          AI questions may be mistaken. Benchrift calculates all scores and results.
        </p>
        <div className="my-facts">
          <span>
            Graphics <b>{gpu}</b>
          </span>
          <span>
            First download <b>About 300 MB</b>
          </span>
          <span>
            GPU memory needed <b>About 1.1 GB</b>
          </span>
          <span>
            Browser space{' '}
            <b>{space == null ? 'Unknown' : (space / 1e9).toFixed(1) + ' GB estimated'}</b>
          </span>
        </div>
        <p>
          <ShieldCheck /> Only enabling AI requests model files from Hugging Face and GitHub.
          Responses run here. No account or API key. Your browser may keep the model for future
          sessions.
        </p>
        {phase === 'loading' && <progress aria-label="Model progress" max={100} value={progress} />}
        <div role="status">
          {note ||
            (busy
              ? phase === 'clearing'
                ? 'Clearing…'
                : 'Loading · ' + progress + '%'
              : active
                ? 'On-device AI ready'
                : gpu.includes('unavailable')
                  ? 'Use standard Maya on this device.'
                  : low
                    ? 'Free some browser storage to enable AI.'
                    : 'Standard Maya works without a model download.')}
        </div>
        <div className="iv-row">
          {active || busy ? (
            <button className="btn" disabled={phase === 'clearing'} onClick={() => disable()}>
              {active ? 'Turn off AI' : 'Cancel download'}
            </button>
          ) : (
            <button
              className="btn primary"
              disabled={gpu !== 'WebGPU available' || low}
              onClick={() => startModel()}
            >
              {phase === 'error' ? 'Retry local AI' : 'Enable local AI'}
            </button>
          )}
          <button className="btn" onClick={() => dialog.current?.close()}>
            {active || busy ? 'Continue' : 'Use standard Maya'}
          </button>
          {!busy && !active && (
            <button className="iv-link" onClick={() => startModel(true)}>
              Clear model cache
            </button>
          )}
        </div>
        <small>
          Voice controls use available local English voices and dictation. When unavailable, you can
          always type.
        </small>
      </dialog>
    </>
  )
}
