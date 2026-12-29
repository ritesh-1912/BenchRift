import { useState, useRef, useEffect } from 'react'
import {
  ArrowUpRight,
  Brain,
  Check,
  ChevronRight,
  Lightbulb,
  FlaskConical,
  Send,
  Sparkles,
  Square,
  RotateCcw,
  Target,
} from 'lucide-react'
import type { Work } from '../Room'
import { stages, time } from '../cases'
import { hint, attempts, type Session } from '../session'
import {
  coach,
  topics,
  identity,
  runCheck,
  applyQuestion,
  prompt,
  coaching,
  type Finding,
} from './coach'
import { Setup } from './Setup'
import { Voice } from './Voice'
import { useEngine, generate, stopQuestion } from './engine'

function Evidence({ v, x }: { v: Finding; x: Session }) {
  const item = topics[v.topic]
  return (
    <article className="my-evidence">
      <small>
        {time(v.at)} · {item.source}
        {v.key !== identity(x) ? ' · Earlier design' : ''}
      </small>
      <b>{item.name}</b>
      <p>{item.prompt}</p>
      <div className="iv-row">
        <span>
          Predicted <b>{v.expected ? 'Yes' : 'No'}</b>
        </span>
        <ChevronRight />
        <span>
          Observed <b>{v.actual ? 'Yes' : 'No'}</b>
        </span>
      </div>
      <p>{v.summary}</p>
    </article>
  )
}
export function Recap({ x }: { x: Session }) {
  const runs = x.maya?.findings ?? []
  const [summary, question, tip] = coaching(x)
  return (
    <section className="iv-box my-recap">
      <div className="iv-kicker">
        <Sparkles />
        Maya · coaching notes
      </div>
      <h2>{question}</h2>
      <p>
        {summary} {tip}
      </p>
      {runs.length > 0 && (
        <>
          <b>
            Prediction review · {runs.filter((v) => v.expected === v.actual).length} of{' '}
            {runs.length} matched
          </b>
          <div className="iv-grid">
            {runs.map((v, i) => (
              <Evidence key={i} v={v} x={x} />
            ))}
          </div>
        </>
      )}
      <small>
        Coaching and predictions don’t add points. SQL evidence counts under Database. Review your
        reasoning with a person.
      </small>
    </section>
  )
}
export function Panel({ x, put, go }: Work & { go: (i: number) => void }) {
  const [q, write] = useState(''),
    [busy, working] = useState(false),
    [error, warn] = useState(''),
    [prediction, predict] = useState<boolean>(),
    [remember, show] = useState(false)
  const messages = useRef<HTMLDivElement>(null)
  const latest = useRef(x),
    job = useRef<AbortController | null>(null),
    ticket = useRef(0)
  latest.current = x
  const state = useEngine()
  const thinking = state.phase === 'thinking'
  const mem = x.maya,
    offer = mem?.proposal,
    current = offer && topics[offer.topic]
  const last = mem?.findings?.at(-1)
  const capped = x.mode === 2 && attempts(x) >= 10
  const key = identity(x)
  useEffect(
    () => () => {
      ticket.current++
      job.current?.abort()
      stopQuestion()
    },
    [],
  )
  useEffect(() => {
    predict(undefined)
    warn('')
  }, [key, offer])
  useEffect(() => {
    const list = messages.current
    if (list) list.scrollTop = remember ? 0 : list.scrollHeight
  }, [x.chat, offer, thinking, error, remember])
  async function question(next: Session) {
    const token = ++ticket.current
    const raw = await generate(prompt(next))
    const now = latest.current
    if (token !== ticket.current || !raw) return
    if (now.chat !== next.chat || identity(now) !== identity(next)) return
    const result = applyQuestion(now, raw)
    if (result === now) warn('Using standard Maya for this turn.')
    else put(result)
  }
  function send(text: string) {
    if (!text.trim() || busy || thinking) return
    show(false)
    warn('')
    const next = coach(x, text.trim())
    put(next)
    if (state.phase === 'ready' && next.maya?.proposal) void question(next)
  }
  async function check() {
    if (!offer || prediction === undefined || busy || capped) return
    warn('')
    working(true)
    const controller = new AbortController()
    job.current = controller
    try {
      const sql =
        offer.topic === 'seat'
          ? await (await import('../sql')).runSQL(0, x.design, controller.signal)
          : undefined
      if (controller.signal.aborted) return
      const now = latest.current
      if (key !== identity(now) || now.maya?.proposal !== offer)
        throw Error('The design changed. Predict again to test the new version.')
      const next = runCheck(now, prediction, sql)
      put(next)
      if (state.phase === 'ready' && !thinking) void question(next)
    } catch (e) {
      if (!controller.signal.aborted)
        warn(e instanceof Error ? e.message : 'Check unavailable. Please retry.')
    } finally {
      if (!controller.signal.aborted) working(false)
    }
  }
  function open(i: number) {
    go(i)
    requestAnimationFrame(() =>
      document.querySelector('.iv-work')?.scrollIntoView({ block: 'start' }),
    )
  }
  return (
    <aside className="iv-chat my-panel" aria-label="Maya interviewer">
      <div className="iv-line my-head">
        <div className="iv-row">
          <div className={'iv-avatar' + (thinking ? ' my-pulse' : '')}>M</div>
          <div>
            <b>Maya</b>
            <Setup compact />
          </div>
        </div>
        <button
          className="icon"
          aria-pressed={remember}
          aria-label="Interview memory"
          title="Interview memory"
          onClick={() => show(!remember)}
        >
          <Brain />
        </button>
      </div>
      <div
        className="iv-convo"
        ref={messages}
        role="log"
        aria-label="Interview conversation"
        tabIndex={0}
      >
        {remember ? (
          <section className="my-memory">
            <div className="iv-kicker">Interview memory</div>
            <b>Current design</b>
            <p>{x.design.graph.parts.map((p) => p.name).join(' · ') || 'Empty canvas'}</p>
            <p>
              {x.design.fleet.servers} copies · {x.design.fleet.shards} partitions
            </p>
            <b>Your statements</b>
            {mem?.claims?.map((c, i) => (
              <p key={i}>{c.text}</p>
            ))}
            {!mem?.claims?.length && <p>Tell me how you plan to protect H12.</p>}
            {x.decisions.map((d) => (
              <p key={d.target}>
                {d.choice} · {d.risk}
              </p>
            ))}
            <b>Evidence</b>
            {mem?.findings?.map((v, i) => (
              <Evidence key={i} x={x} v={v} />
            ))}
            {!last && <p>Run a prediction to collect evidence.</p>}
            <button className="iv-link" onClick={() => show(false)}>
              Back to conversation
            </button>
          </section>
        ) : (
          <>
            {x.chat.map((m, i) => (
              <div
                key={i}
                className={m.who === 'You' ? 'iv-mine' : m.who === 'Maya · AI' ? 'my-ai' : ''}
              >
                <small>{m.who}</small>
                <p>{m.text}</p>
              </div>
            ))}
            {thinking && <small role="status">Maya is preparing a follow-up…</small>}
            {offer && current && (
              <section className="my-lab">
                <div className="iv-kicker">
                  <FlaskConical />
                  {current.source === 'Model' ? 'Simulation' : 'Local SQL'}
                </div>
                <b>
                  {current.name}
                  {offer.topic === 'cache' ? ' · ' + offer.hit + '%' : ''}
                </b>
                <p>{current.detail}</p>
                <button className="iv-link" onClick={() => open(current.target)}>
                  Open {stages[current.target]} <ArrowUpRight />
                </button>
                <div className="my-predict">{current.prompt}</div>
                <div className="my-vote">
                  {[true, false].map((v) => (
                    <button
                      disabled={busy || capped}
                      key={String(v)}
                      aria-pressed={prediction === v}
                      onClick={() => predict(v)}
                    >
                      {prediction === v && <Check />}
                      {v ? 'Yes' : 'No'}
                    </button>
                  ))}
                </div>
                <button
                  className="btn primary"
                  disabled={busy || thinking || prediction === undefined || capped}
                  onClick={check}
                >
                  {busy
                    ? 'Running…'
                    : capped
                      ? 'Test limit reached'
                      : offer.topic === 'seat'
                        ? 'Run SQL experiment'
                        : 'Run experiment'}
                </button>
                {busy && (
                  <button
                    className="iv-link"
                    onClick={() => {
                      job.current?.abort()
                      working(false)
                    }}
                  >
                    Cancel check
                  </button>
                )}
                {x.mode === 2 && <small>{attempts(x)} / 10 tests used · shared with Verify</small>}
              </section>
            )}
            {!offer && last && <Evidence x={x} v={last} />}
            {error && <p role="status">{error}</p>}
          </>
        )}
      </div>
      <div className="my-tools">
        {thinking ? (
          <button className="iv-link" onClick={stopQuestion}>
            <Square /> Stop generating
          </button>
        ) : (
          <>
            <button disabled={busy} onClick={() => send('Challenge my design')}>
              <Target />
              Challenge my design
            </button>
            {x.mode === 0 && (
              <button disabled={busy} onClick={() => send('Explain simply')}>
                Explain simply
              </button>
            )}
            {x.stage === 6 && (
              <button
                disabled={busy}
                onClick={() =>
                  send(
                    mem?.defense === undefined || mem.defense === 2
                      ? 'Defend my design'
                      : 'Next defense question',
                  )
                }
              >
                Defense {mem?.defense === undefined || mem.defense === 2 ? 1 : mem.defense + 2}/3
              </button>
            )}
            {state.phase === 'ready' && (
              <button
                disabled={busy}
                onClick={() => {
                  warn('')
                  show(false)
                  void question(x)
                }}
              >
                <RotateCcw />
                AI follow-up
              </button>
            )}
          </>
        )}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!busy && !thinking) {
            send(q)
            write('')
          }
        }}
      >
        <textarea
          aria-label="Ask Maya"
          placeholder="Ask Maya or explain a decision…"
          value={q}
          maxLength={360}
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
            className="iv-link"
            type="button"
            disabled={busy || thinking || (x.mode === 2 && x.hintCount >= 2)}
            onClick={() => {
              show(false)
              put(hint(x))
            }}
          >
            <Lightbulb />
            Hint · {x.hintCount}
            {x.mode === 2 ? '/2' : ''}
          </button>
          <Voice write={write} text={x.chat.at(-1)?.text ?? ''} />
          <button className="btn primary" disabled={busy || thinking || !q.trim()}>
            <Send />
            Ask
          </button>
        </div>
      </form>
      {state.phase === 'error' && (
        <small role="status">Local AI stopped. Standard Maya is active.</small>
      )}
    </aside>
  )
}
