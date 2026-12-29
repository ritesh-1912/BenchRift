import { useState, useEffect } from 'react'
import {
  ArrowRight,
  Layers,
  PenTool,
  Sparkles,
  Ticket,
  Trash2,
  Blocks,
  ArrowLeft,
} from 'lucide-react'
import { generate, useEngine, stopQuestion } from '../interviews/maya/engine'
import { Setup } from '../interviews/maya/Setup'
import { fmt } from '../interviews/cases'
import {
  sample,
  assessPattern,
  parse,
  sale,
  keys,
  fields,
  invalid,
  reads,
  type Key,
  type Pattern,
} from './planner'
import { start, type Book, type Mode } from './journey'
import { restore, erase } from './library'

export function Maya() {
  return (
    <div className="ac-row">
      <b>
        <span className="ac-gem">
          <Sparkles />
        </span>
        Maya
      </b>
      <div className="iv">
        <Setup compact />
      </div>
    </div>
  )
}
export function Brief({
  open,
  initialPrompt,
}: {
  initialPrompt?: string
  open: (b: Book, play: boolean) => void
}) {
  const [mode, choose] = useState<Mode>('Guided'),
    [prompt, type] = useState(initialPrompt ?? ''),
    [issue, warn] = useState(''),
    [contract, show] = useState(false)
  const [library, refresh] = useState(restore),
    [remove, ask] = useState('')
  const [b, edit] = useState(sale),
    [known, confirm] = useState<Key[]>([]),
    [estimate, guess] = useState(''),
    [pattern, pick] = useState<Pattern>('cache'),
    [advice, say] = useState('')
  const engine = useEngine()
  useEffect(() => () => stopQuestion(), [])
  useEffect(() => {
    if (initialPrompt) begin('Custom')
  }, [])
  function begin(m: Mode) {
    const text = m === 'Custom' ? prompt : sample
    const { found, issue } = parse(text)
    if (issue) {
      warn(issue)
      return
    }
    choose(m)
    edit({ ...sale, ...found })
    confirm(m === 'Custom' ? (Object.keys(found) as Key[]) : keys.filter((k) => k !== 'hits'))
    warn('')
    show(true)
    guess('')
    say('')
    pick(/without (?:a )?cache|no cach|direct read/i.test(text) ? 'direct' : 'cache')
    window.scrollTo(0, 0)
  }
  const missing = keys.filter(
    (k) => !known.includes(k) && ['users', 'seconds', 'writes', 'budget'].includes(k),
  )
  const error = invalid(b)
  function change(k: Key, v: number) {
    edit({ ...b, [k]: v })
    if (!known.includes(k)) confirm([...known, k])
    say('')
  }
  async function ai() {
    const value = (
      await generate(
        JSON.stringify({
          description: mode === 'Custom' ? prompt : sample,
          reads: reads(b),
          writes: b.writes,
        }),
        'pattern',
      )
    )
      .trim()
      .toUpperCase()
    const result = assessPattern(b, value)
    if (!result) {
      say('No valid model choice. Keep the selected path or choose another.')
      return
    }
    const { chosen, other, recommended } = result
    const label = (p: Pattern) => (p === 'cache' ? 'cached reads' : 'direct reads')
    const summary = (v: typeof chosen) =>
      label(v.pattern) + ' (' + v.cost + ' credits, ' + v.checks + '/10 checks)'
    say(
      'On-device AI proposes ' +
        summary(chosen) +
        '. Benchrift also tested ' +
        summary(other) +
        '. ' +
        (!recommended
          ? 'The suggested design exceeds the budget. Your selection stays unchanged. '
          : recommended !== chosen.pattern
            ? 'The second route costs no more and performs at least as well. '
            : '') +
        'Review the selection before generating.',
    )
    if (recommended) pick(recommended)
  }
  if (!contract)
    return (
      <>
        <div className="ac-row ac-heading">
          <div className="ac-label">
            <PenTool />
            Benchrift Architect
          </div>
          <span className="ac-chip">Runs in your browser</span>
        </div>
        <section className="ac-hero">
          <div>
            <div className="ac-label">
              <Ticket />
              Guided challenge · 01
            </div>
            <h1>
              The Blank Canvas
              <br />
              Challenge
            </h1>
            <p>
              One million fans. Twenty thousand seats. Start with an empty canvas and design a
              ticket service that can survive opening night.
            </p>
            <div className="ac-actions">
              <button className="btn primary" onClick={() => begin('Guided')}>
                Start challenge <ArrowRight />
              </button>
              <button className="btn" onClick={() => begin('Manual')}>
                <Blocks />
                Start from scratch
              </button>
            </div>
            <small>600 steady credits · 300 ms read limit · 10 checks</small>
          </div>
          <div className="ac-blueprint" aria-hidden="true">
            <svg viewBox="0 0 436 284">
              <path
                d="M60 135H125Q148 135 148 110V71Q148 48 168 48H280Q305 48 305 73V217Q305 238 330 238H404M148 110V216Q148 238 170 238H236Q260 238 260 218V155Q260 135 280 135H380"
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2"
                strokeDasharray="5 6"
                className="ac-wire"
              />
              {[
                [41, 135],
                [148, 135],
                [305, 135],
                [382, 135],
                [148, 48],
                [260, 238],
                [390, 238],
              ].map(([x, y]) => (
                <circle
                  key={x + '-' + y}
                  cx={x}
                  cy={y}
                  r="6"
                  fill="var(--panel)"
                  stroke="var(--purple)"
                  strokeWidth="2"
                />
              ))}
            </svg>
            <div className="ac-ticket">
              <div className="ac-row">
                <span>ADMIT ONE</span>
                <Ticket />
              </div>
              <strong>Opening night</strong>
              <div className="ac-row">
                <span>FLOOR · H12</span>
                <span>20:00</span>
              </div>
              <i />
            </div>
          </div>
        </section>
        <div className="ac-pair">
          <section className="ar-card ar-pad">
            <Maya />
            <h2>Describe your own ticket service</h2>
            <form
              className="ac-stack"
              onSubmit={(e) => {
                e.preventDefault()
                begin('Custom')
              }}
            >
              <textarea
                aria-label="Describe your ticket service"
                rows={3}
                maxLength={650}
                placeholder="Build a ticket booking app for 250k fans arriving in 10 seconds, under 400 credits…"
                value={prompt}
                onChange={(e) => {
                  type(e.target.value)
                  warn('')
                }}
              />
              <div className="ac-row">
                <button
                  type="button"
                  className="ar-link"
                  onClick={() => {
                    type(sample)
                    warn('')
                  }}
                >
                  Use example
                </button>
                <button disabled={!prompt.trim()} className="btn" type="submit">
                  Read my brief <ArrowRight />
                </button>
              </div>
              {issue && <p role="alert">{issue}</p>}
            </form>
          </section>
          <section className="ar-card ar-pad">
            <h2>
              <Layers />
              Local projects
            </h2>
            {!library.length && (
              <>
                <p>
                  Generated designs and decisions will appear here. You can replay each step,
                  compare branches and export your journal.
                </p>
                <small>
                  Only ticket reservations are supported in this release. Standard Maya works
                  without downloads.
                </small>
              </>
            )}
            {library.map((l) => (
              <div className="ac-row ac-project" key={l.id}>
                <button className="ar-link" onClick={() => open(l, false)}>
                  {l.mode} · {l.steps[l.at].name}
                </button>
                <small>
                  {new Date(l.time).toLocaleString()} · {l.steps.length} versions
                </small>
                {remove === l.id ? (
                  <>
                    <button onClick={() => ask('')}>Cancel</button>
                    <button
                      className="ar-link"
                      onClick={() => {
                        try {
                          erase(l.id)
                          refresh(restore())
                        } catch {
                          warn('Could not remove this project.')
                        }
                      }}
                    >
                      Delete project
                    </button>
                  </>
                ) : (
                  <button
                    className="icon"
                    aria-label={'Remove ' + l.steps[l.at].name}
                    onClick={() => ask(l.id)}
                  >
                    <Trash2 />
                  </button>
                )}
              </div>
            ))}
          </section>
        </div>
      </>
    )
  const next = missing[0]
  const guided = mode === 'Guided' && keys.every((k) => b[k] === sale[k])
  return (
    <>
      <button
        className="ar-link"
        onClick={() => {
          stopQuestion()
          show(false)
        }}
      >
        <ArrowLeft />
        Architect home
      </button>
      <div className="ac-row">
        <div>
          <div className="ac-label">
            {guided ? 'Guided challenge' : mode === 'Manual' ? 'Manual design' : 'Custom practice'}
          </div>
          <h1>Requirements contract</h1>
        </div>
        <span className="ac-chip">Ticket booking</span>
      </div>
      <div className="ac-contract">
        <section className="ar-card ar-pad">
          <Maya />
          {next ? (
            <>
              <h2>
                {
                  {
                    users: 'How many fans will visit?',
                    seconds: 'How quickly will they arrive?',
                    budget: 'How much can the system cost?',
                    writes: 'How many writes arrive per second?',
                    hits: '',
                    ms: '',
                    recovery: '',
                    seats: '',
                  }[next]
                }
              </h2>
              <p>
                Choose a value or edit the highlighted requirement. A write is an attempt to update
                stored data.
              </p>
              <div className="ac-actions">
                {{
                  users: [100000, 1000000],
                  seconds: [10, 60, 3600],
                  writes: [500, 5000],
                  budget: [400, 600, 1000],
                }[next as 'users' | 'writes' | 'seconds' | 'budget'].map((n) => (
                  <button className="btn" key={n} onClick={() => change(next, n)}>
                    {fmt(n)} {next === 'seconds' ? 'seconds' : ''}
                  </button>
                ))}
              </div>
              <button className="ar-link" onClick={() => confirm([...known, ...missing])}>
                Use suggested values for the rest
              </button>
            </>
          ) : (
            <>
              <h2>How busy is opening night?</h2>
              <p>
                Assume each fan makes one read. Divide the number of fans by the number of seconds.
                Round up to a whole request.
              </p>
              <label>
                Your estimate in reads per second
                <input
                  type="number"
                  min="0"
                  value={estimate}
                  onChange={(e) => guess(e.target.value)}
                  placeholder="Optional prediction"
                />
              </label>
              {estimate && (
                <small>
                  {+estimate === reads(b)
                    ? 'Exactly right.'
                    : 'Check the arrival window and try again.'}
                </small>
              )}
              <p>
                One active claim per seat. Release unpaid holds after five minutes. A payment retry
                must return the same receipt.
              </p>
            </>
          )}
          <div className="ac-rule" />
          <small>
            Standard planning uses local rules. Optional AI can suggest a read path after you enable
            it in Maya settings.
          </small>
        </section>
        <section className="ar-card ar-pad">
          <div className="ac-row">
            <h2>Review the numbers</h2>
            <small>Editable before generation</small>
          </div>
          <div className="ac-fields">
            {keys.map((k) => (
              <label key={k}>
                {fields[k][0]}
                <input
                  disabled={engine.phase === 'thinking'}
                  aria-label={fields[k][0]}
                  type="number"
                  min={fields[k][1]}
                  max={fields[k][2]}
                  value={b[k] || (k === 'hits' ? 0 : '')}
                  onChange={(e) => change(k, +e.target.value)}
                />
                <small className={missing.includes(k) ? 'ar-warn' : ''}>
                  {missing.includes(k)
                    ? 'Missing · suggested'
                    : known.includes(k)
                      ? 'Confirmed'
                      : 'Assumed'}
                </small>
              </label>
            ))}
          </div>
          <div className="ac-row ar-notice">
            <b>{b.seconds ? fmt(reads(b)) : '—'} reads/s</b>
            <small>Calculated · fans ÷ seconds</small>
          </div>
          {mode !== 'Manual' && (
            <div className="ac-row">
              <label>
                Read path{' '}
                <select
                  aria-label="Read path"
                  disabled={engine.phase === 'thinking'}
                  value={pattern}
                  onChange={(e) => {
                    pick(e.target.value as Pattern)
                    say('')
                  }}
                >
                  <option value="cache">Cached reads</option>
                  <option value="direct">Direct reads</option>
                </select>
              </label>
              {engine.phase === 'ready' && (
                <button className="ar-link" disabled={!!error || !!next} onClick={ai}>
                  Suggest with AI
                </button>
              )}
              {engine.phase === 'thinking' && <button onClick={stopQuestion}>Cancel AI</button>}
            </div>
          )}
          {advice && <p role="status">{advice}</p>}
          <small>
            Only the steady fleet counts against the budget. Burst charges appear separately. Seat
            count describes inventory. Tests model peak attempts and one contested seat.
          </small>
          {error && (
            <p className="ar-bad" role="alert">
              {error}
            </p>
          )}
          <button
            disabled={!!error || !!next || engine.phase === 'thinking'}
            className="btn primary"
            onClick={() =>
              open(
                start(
                  guided ? 'Guided' : mode === 'Manual' ? 'Manual' : 'Custom',
                  b,
                  mode === 'Custom' ? prompt : sample,
                  pattern,
                  Number(estimate),
                ),
                mode !== 'Manual',
              )
            }
          >
            {mode === 'Manual' ? 'Open empty canvas' : 'Generate architecture'} <ArrowRight />
          </button>
        </section>
      </div>
    </>
  )
}
