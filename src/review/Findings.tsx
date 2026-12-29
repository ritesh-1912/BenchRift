import { useState, useRef, useEffect } from 'react'
import { ArrowRight, Sparkles, Lightbulb, ChevronRight } from 'lucide-react'
import { Setup as Settings } from '../interviews/maya/Setup'
import { generate, useEngine, stopQuestion } from '../interviews/maya/engine'
import { topics, validateQuestion } from '../interviews/maya/coach'
import type { Finding } from './model'

export function Findings({
  items,
  index,
  choose,
  open,
}: {
  items: Finding[]
  index: number
  choose: (n: number) => void
  open: () => void
}) {
  const focus = items[index] ?? items[0]
  const engine = useEngine()
  const [quiz, set] = useState(false),
    [hint, explain] = useState(''),
    [question, reply] = useState('')
  const request = useRef(0)
  useEffect(() => {
    request.current++
    reply('')
    set(false)
    explain('')
  }, [focus])
  useEffect(
    () => () => {
      request.current++
      stopQuestion()
    },
    [],
  )
  async function ask() {
    const id = ++request.current
    const area = {
      cache: 'how to protect the database from cache misses when the cache hit rate falls',
      load:
        focus.test === 8
          ? 'how to reduce server cost without sacrificing capacity'
          : 'how to identify a performance bottleneck under load',
      seat: 'preventing two people from reserving the same seat',
      retry: 'avoiding duplicate payments when a customer retries',
      region: 'confirming replication before regional failover',
    }[focus.topic]
    const text = await generate(
      'Candidate: I am reviewing a ticket service. My finding is ' +
        JSON.stringify(focus.title) +
        '. Focus: ' +
        area +
        '.',
    )
    if (id !== request.current) return
    const valid = validateQuestion(text, focus.topic)
    const fallback =
      focus.test === 8
        ? 'Where could you trim server costs without creating a bottleneck?'
        : topics[focus.topic].question
    reply(valid ? 'On-device AI · ' + valid : 'Standard Maya · ' + fallback)
  }
  return (
    <aside className="ar-card ar-side">
      <div className="ar-line">
        <b>
          <Sparkles />
          Maya’s review
        </b>
        <div className="iv">
          <Settings compact />
        </div>
      </div>
      <small>Benchrift checks · optional AI questions</small>
      <div className="ar-findings">
        {items.map((f, i) => (
          <button key={f.title} aria-pressed={focus === f} onClick={() => choose(i)}>
            <span className={'ar-level ' + f.severity}>{f.severity}</span>
            <span>{f.title}</span>
            <ChevronRight />
          </button>
        ))}
      </div>
      <div className="ar-note" aria-live="polite">
        <small>
          {focus.source} · {focus.title}
        </small>
        <p>{focus.detail}</p>
        {quiz ? (
          <>
            <b>What would you try first?</b>
            {[
              'Add server capacity',
              'Protect the write path',
              'Increase storage capacity',
              'Trim unused capacity',
              'Inspect traces',
              'Simplify the request path',
            ].map((a, i) => (
              <button
                key={a}
                className="ar-answer"
                onClick={() => {
                  const expected =
                    focus.title === 'Review extra hops'
                      ? 5
                      : focus.source === 'Advisory'
                        ? 4
                        : focus.test === 8
                          ? 3
                          : ['seat', 'retry', 'region'].includes(focus.topic)
                            ? 1
                            : focus.compute
                              ? 0
                              : 2
                  explain(
                    (expected === i
                      ? 'A useful starting point. '
                      : 'Consider the bottleneck first. ') + focus.fix,
                  )
                }}
              >
                {a}
              </button>
            ))}
            {hint && <p>{hint}</p>}
          </>
        ) : (
          <p>{focus.fix}</p>
        )}
        {question && <p className="ar-ai">{question}</p>}
        <div className="ar-actions">
          <button className="ar-link" onClick={() => set(!quiz)}>
            <Lightbulb />
            {quiz ? 'Show guidance' : 'Fix it with me'}
          </button>
          {engine.phase === 'ready' && (
            <button className="ar-link" onClick={ask}>
              AI follow-up
            </button>
          )}
          {engine.phase === 'thinking' && (
            <button className="ar-link" onClick={stopQuestion}>
              Stop generating
            </button>
          )}
        </div>
        {engine.phase === 'error' && (
          <small>AI unavailable. Standard guidance remains active.</small>
        )}
      </div>
      {focus.title === 'Trace coverage unknown' ? (
        <a className="ar-link" href="#studio/invisible-bottleneck">
          Explore Trace Lab <ArrowRight />
        </a>
      ) : (
        <button className="ar-link" onClick={open}>
          Inspect test evidence <ArrowRight />
        </button>
      )}
    </aside>
  )
}
