import { Panel } from './maya/Panel'
import { useState, useEffect, useRef } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Pause,
  Play,
  Lightbulb,
  Send,
  MessagesSquare,
  Clock3,
  Maximize2,
  Minimize2,
  History,
} from 'lucide-react'
import { cases, modes, stages, time } from './cases'
import { ask, say, hint, mark, elapsed, expired, finish, type Session } from './session'
import { save } from './history'
import {
  Requirements,
  Estimates,
  Architecture,
  Defend,
  Verification,
  Api,
  Schema,
} from './Workspace'
export type Work = { x: Session; put: (x: Session) => void }
function Conversation({ x, put }: Work) {
  const [q, write] = useState('')
  const messages = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (messages.current) messages.current.scrollTop = messages.current.scrollHeight
  }, [x.chat])
  return (
    <aside className="iv-chat">
      <div className="iv-row">
        <div className="iv-avatar">M</div>
        <div>
          <b>Maya</b>
          <small>Senior engineer · Simulated</small>
        </div>
      </div>
      <div
        ref={messages}
        tabIndex={0}
        className="iv-convo"
        role="log"
        aria-label="Interview conversation"
      >
        {x.chat.map((msg, i) => (
          <div className={msg.who === 'You' ? 'iv-mine' : ''} key={i}>
            <small>{msg.who}</small>
            <p>{msg.text}</p>
          </div>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (q.trim()) {
            put(ask(x, q.trim()))
            write('')
          }
        }}
      >
        <textarea
          aria-label="Ask Maya"
          placeholder="Ask about the problem…"
          maxLength={360}
          value={q}
          onChange={(e) => write(e.target.value)}
          onKeyDown={(e) => {
            if (!e.nativeEvent.isComposing && e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              e.currentTarget.form?.requestSubmit()
            }
          }}
        />
        <div className="iv-line">
          <button
            type="button"
            className="iv-link"
            disabled={x.mode === 2 && x.hintCount >= 2}
            onClick={() => put(hint(x))}
          >
            <Lightbulb />
            Hint · {x.hintCount}
            {x.mode === 2 ? '/2' : ''}
          </button>
          <button className="btn primary" disabled={!q.trim()}>
            <Send />
            Ask
          </button>
        </div>
      </form>
      <small>Local topic matching. Document trade-offs in Defend for a human to review.</small>
    </aside>
  )
}
const prompts = [
  'What would you like to clarify?',
  'Start with read demand. What does a concurrent visitor do each second?',
  'Trace one read and one write. Which component will fill up first?',
  'Which requests can safely be retried after a timeout?',
  'Which rule must the database enforce even when two clients read at the same moment?',
  'Make a claim, then run the opening test.',
  'Record a choice and its cost. What would make you reconsider?',
]
export function Room({ initial, end }: { initial: Session; end: (x: Session) => void }) {
  const [x, set] = useState(initial),
    [now, clock] = useState(Date.now),
    [persist, status] = useState('Saving…'),
    [focus, wide] = useState(false),
    [chat, show] = useState(true)
  const dialog = useRef<HTMLDialogElement>(null)
  const live = useRef(initial)
  const s = cases[x.caseId],
    age = elapsed(x, now),
    left = x.limit ? Math.max(0, x.limit - age) : age
  const put = (next: Session) => {
    if (live.current.finished) return
    if (expired(live.current)) {
      live.current = finish(live.current)
      end(live.current)
      return
    }
    live.current = { ...next, modified: Date.now() }
    status('Saving…')
    set(live.current)
  }
  useEffect(() => {
    let valid = true
    save(x).then((ok) => {
      if (valid) status(ok ? 'Saved locally' : 'Session only · export your report')
    })
    return () => {
      valid = false
    }
  }, [x])
  useEffect(() => {
    const tick = () => {
      clock(Date.now())
      if (!live.current.finished && expired(live.current)) {
        live.current = finish(live.current)
        end(live.current)
      }
    }
    const timer = setInterval(tick, 500)
    const key = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return
      if (e.key === 'Escape') wide(false)
      if (!live.current.paused && e.altKey && /^[1-7]$/.test(e.key)) {
        e.preventDefault()
        go(+e.key - 1, live.current)
      }
    }
    window.addEventListener('keydown', key)
    window.addEventListener('focus', tick)
    return () => {
      clearInterval(timer)
      window.removeEventListener('keydown', key)
      window.removeEventListener('focus', tick)
    }
  }, [])
  function go(stage: number, state = x) {
    if (stage === state.stage) return
    put(
      mark(
        say({ ...state, stage }, stage === 6 ? s.decision : prompts[stage]),
        'Opened ' + stages[stage],
      ),
    )
  }
  const pause = () => {
    const t = Date.now()
    put(
      mark(
        x.paused ? { ...x, idle: x.idle + t - x.paused, paused: 0 } : { ...x, paused: t },
        x.paused ? 'Practice resumed' : 'Practice paused',
        t,
      ),
    )
    clock(t)
  }
  const Page = [Requirements, Estimates, Architecture, Api, Schema, Verification, Defend][x.stage]
  const finishNow = () => {
    live.current = finish(live.current)
    end(live.current)
  }
  return (
    <main className={'iv wrap iv-room' + (focus ? ' iv-full' : '')}>
      <div className="iv-head iv-line">
        <div className="iv-row">
          <a className="icon" href="#interviews" aria-label="Back to interviews">
            <ArrowLeft />
          </a>
          <div>
            <small>
              {modes[x.mode]} · {persist}
            </small>
            <h1>{s.name}</h1>
          </div>
        </div>
        <div className="iv-row">
          <b className="iv-time">
            <Clock3 />
            {time(left)}
          </b>
          {x.mode === 0 && (
            <button
              className="icon"
              aria-label={x.paused ? 'Resume timer' : 'Pause interview'}
              onClick={pause}
            >
              {x.paused ? <Play /> : <Pause />}
            </button>
          )}
          <button
            className="icon"
            aria-label="Interviewer panel"
            aria-pressed={chat}
            onClick={() => show(!chat)}
          >
            <MessagesSquare />
          </button>
          <button
            className="icon"
            aria-label={focus ? 'Exit fullscreen' : 'Fullscreen'}
            onClick={() => wide(!focus)}
          >
            {focus ? <Minimize2 /> : <Maximize2 />}
          </button>
          <button className="btn primary" onClick={() => dialog.current?.showModal()}>
            Finish interview
          </button>
        </div>
      </div>
      <dialog ref={dialog} className="iv-dialog" aria-label="Submit interview">
        <h2>Finish and see your review?</h2>
        <p>
          Your decisions and results will be saved. You can practise again from any recorded step.
        </p>
        <div className="iv-line">
          <button className="btn" onClick={() => dialog.current?.close()}>
            Keep working
          </button>
          <button className="btn primary" onClick={finishNow}>
            Submit interview
          </button>
        </div>
      </dialog>
      {x.paused ? (
        <div className="iv-box">
          <h2>Practice paused</h2>
          <p>Your timer and work are safe to leave here.</p>
          <button className="btn" onClick={pause}>
            Resume practice
          </button>
        </div>
      ) : (
        <>
          <div className="iv-stages">
            {stages.map((name, i) => (
              <button
                aria-pressed={x.stage === i}
                key={name}
                onClick={() => go(i)}
                title={'Alt + ' + (i + 1)}
              >
                <span>{i + 1}</span>
                {name}
              </button>
            ))}
          </div>
          <div className={'iv-body' + (chat ? '' : ' no-chat')}>
            <section className="iv-work">
              <Page x={x} put={put} />
              <div className="iv-line iv-next">
                <button
                  className="iv-link"
                  onClick={() => go(Math.max(0, x.stage - 1))}
                  disabled={!x.stage}
                >
                  <ArrowLeft />
                  Previous
                </button>
                {x.stage < 6 ? (
                  <button className="btn" onClick={() => go(x.stage + 1)}>
                    Next · {stages[x.stage + 1]}
                    <ArrowRight />
                  </button>
                ) : (
                  <button className="btn" onClick={() => dialog.current?.showModal()}>
                    Review interview
                    <ArrowRight />
                  </button>
                )}
              </div>
            </section>
            {chat &&
              (x.caseId === 0 ? (
                <Panel x={x} put={put} go={go} />
              ) : (
                <Conversation x={x} put={put} />
              ))}
          </div>
          <details className="iv-scratch">
            <summary>Scratchpad · private notes</summary>
            <textarea
              aria-label="Private notes"
              value={x.notes}
              maxLength={3000}
              placeholder="Capture assumptions, calculations or questions…"
              onChange={(e) => put({ ...x, notes: e.target.value })}
            />
          </details>
          <div className="iv-bottom">
            <span>
              <History /> {x.history.length} recorded steps
            </span>
            <span>Alt + 1–7 switches stages · Esc exits fullscreen</span>
          </div>
        </>
      )}
    </main>
  )
}
