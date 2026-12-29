import { Setup, Profile } from './maya/Setup'
import { useState, useEffect } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Clock3,
  Mic2,
  Ticket,
  Link2,
  Truck,
  MessagesSquare,
  Tv,
  Check,
  History,
  Trash2,
  ChevronRight,
} from 'lucide-react'
import { cases, modes, time } from './cases'
import { create, assess, elapsed, type Session, type Entry } from './session'
import { historyList, save, remove } from './history'
import { Room } from './Room'
import { Review } from './Review'
import '@xyflow/react/dist/style.css'
import '../studio/studio.css'
import './interview.css'
import './maya/maya.css'

const symbols = [Ticket, Link2, Truck, MessagesSquare, Tv]
const descriptions = [
  'Go at your own pace with question prompts, hints and editable examples.',
  '45 minutes. Discover the brief through questions. The clock keeps running when you leave.',
  '25 minutes, ten verification runs and two hints. The clock keeps running when you leave.',
]
function Arena() {
  return (
    <svg className="iv-arena" viewBox="0 0 480 270" aria-hidden="true">
      <defs>
        <linearGradient id="iv-ticket" x2="1" y2=".8">
          <stop stopColor="#e6dcff" />
          <stop offset=".6" stopColor="#b59aff" />
          <stop offset="1" stopColor="#9271f7" />
        </linearGradient>
        <radialGradient id="iv-spot">
          <stop stopColor="#9873ff" stopOpacity=".43" />
          <stop offset="1" stopColor="#9873ff" stopOpacity="0" />
        </radialGradient>
        <pattern id="iv-dots" width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="5" cy="5" r="1" fill="#ddd2ff" opacity=".26" />
        </pattern>
      </defs>
      <ellipse cx="252" cy="130" rx="265" ry="181" fill="url(#iv-spot)" />
      <rect width="480" height="270" fill="url(#iv-dots)" />
      <g transform="translate(77 62) rotate(-10 162 78)">
        <rect x="10" y="13" width="325" height="160" rx="14" fill="#030217" opacity=".45" />
        <path
          fill="url(#iv-ticket)"
          d="M13 0H238a10 10 0 0 0 20 0H312Q325 0 325 13V147Q325 160 312 160H258a10 10 0 0 0-20 0H13Q0 160 0 147V93a13 13 0 0 0 0-26V13Q0 0 13 0"
        />
        <path d="M248 15V145" stroke="#49307c" strokeDasharray="3 5" />
        <g fill="#241449" style={{ fontFamily: 'Mono' }}>
          <text x="21" y="26" fontSize="10" letterSpacing="2">
            BENCHRIFT LIVE
          </text>
          <text x="21" y="72" fontSize="34" fontWeight="800" style={{ fontFamily: 'Geist' }}>
            ADMIT ONE
          </text>
          <path d="M21 90H225" stroke="#241449" strokeOpacity=".4" />
          {['GATE', 'ROW', 'SEAT'].map((v, i) => (
            <g key={v} transform={'translate(' + (21 + i * 75) + ' 111)'}>
              <text fontSize="9">{v}</text>
              <text y="27" fontSize="23" fontWeight="650">
                {['03', 'H', '12'][i]}
              </text>
            </g>
          ))}
          {Array.from({ length: 34 }, (_, i) => (
            <rect
              key={i}
              x="268"
              y={18 + i * 3.65}
              width={28 + (i % 3) * 6}
              height={i % 4 === 0 ? 2.6 : 1.3}
            />
          ))}
        </g>
      </g>
    </svg>
  )
}
export default function Interviews({ route }: { route: string }) {
  const [list, store] = useState<Session[] | null>(null),
    [mode, pick] = useState(0),
    [timed, timer] = useState(false),
    [chosen, choose] = useState(0),
    [deleting, confirm] = useState(''),
    [error, fail] = useState('')
  const [, , id] = route.split('/')
  useEffect(() => {
    let live = true
    historyList().then((l) => {
      if (live) store(l)
    })
    return () => {
      live = false
    }
  }, [])
  function start(i: number, m: number, t: boolean, entry?: Entry) {
    const next = create(i, m, t, Date.now(), entry)
    void save(next)
    location.hash = 'interviews/session/' + next.id
  }
  if (!list) return <main className="wrap iv">Loading interview history…</main>
  const current = list.find((x) => x.id === id)
  if (current) {
    if (current.finished)
      return (
        <Review
          x={current}
          again={(entry) =>
            start(current.caseId, entry ? 0 : current.mode, !entry && !!current.limit, entry)
          }
        />
      )
    return (
      <Room
        initial={current}
        end={(x) => {
          void save(x)
          store(list.map((item) => (item.id === x.id ? x : item)))
        }}
      />
    )
  }
  const s = cases[chosen],
    Icon = symbols[chosen]
  const done = list.filter((v) => v.finished)
  return (
    <main className="wrap iv iv-home">
      <div className="iv-line">
        <div>
          <div className="iv-kicker">
            <Mic2 /> System design
          </div>
          <h1>Interview Room</h1>
        </div>
        <a href="#interviews/history" className="btn">
          <History />
          History · {list.length}
        </a>
      </div>
      {route === '#interviews/history' ? (
        <>
          <a className="iv-link" href="#interviews">
            <ArrowLeft />
            All scenarios
          </a>
          <h2>Interview history</h2>
          <Profile history={list} />
          {done.length > 0 && (
            <div className="iv-box">
              <div className="iv-line">
                <b>Last {Math.min(10, done.length)} completed interviews</b>
                <span>Learning scores out of 100</span>
              </div>
              <div className="iv-bars">
                {done
                  .slice(0, 10)
                  .reverse()
                  .map((v) => {
                    const score = assess(v).total
                    return (
                      <a
                        key={v.id}
                        title={cases[v.caseId].name}
                        href={'#interviews/session/' + v.id}
                      >
                        <b>{score}</b>
                        <i style={{ height: Math.max(3, score) + 'px' }} />
                      </a>
                    )
                  })}
              </div>
            </div>
          )}
          {!list.length && <p>Start an interview to save your decisions on this device.</p>}
          {list.map((v) => (
            <div key={v.id} className="iv-card iv-line">
              <div>
                <h3>{cases[v.caseId].name}</h3>
                <p>
                  {modes[v.mode]} · {new Date(v.modified).toLocaleString()} · {time(elapsed(v))} ·{' '}
                  {v.finished ? assess(v).total + '/100' : 'In progress'}
                </p>
              </div>
              <div className="iv-row">
                <a className="btn" href={'#interviews/session/' + v.id}>
                  {v.finished ? 'Review' : 'Resume'}
                </a>
                {deleting === v.id ? (
                  <>
                    <button className="btn" onClick={() => confirm('')}>
                      Cancel
                    </button>
                    <button
                      className="btn"
                      onClick={async () => {
                        if (await remove(v.id)) store(list.filter((n) => n.id !== v.id))
                        else fail('Could not delete from local history.')
                      }}
                    >
                      Delete interview
                    </button>
                  </>
                ) : (
                  <button
                    aria-label={'Delete ' + cases[v.caseId].name}
                    className="icon"
                    onClick={() => confirm(v.id)}
                  >
                    <Trash2 />
                  </button>
                )}
              </div>
            </div>
          ))}
          {error && <p role="alert">{error}</p>}
        </>
      ) : (
        <>
          {list.some((x) => !x.finished) && (
            <a
              href={'#interviews/session/' + list.find((x) => !x.finished)!.id}
              className="iv-resume"
            >
              <History />
              Resume {cases[list.find((x) => !x.finished)!.caseId].name}
              <ChevronRight />
            </a>
          )}
          <div className="iv-hero">
            <div>
              <small>
                SCENARIO 0{chosen + 1}　 /　 {s.level.toUpperCase()}
              </small>
              <h2>{s.name}</h2>
              <p>{s.brief}</p>
              <div className="iv-row">
                <span>
                  <Icon /> {s.topic}
                </span>
                <span>
                  <Clock3 />{' '}
                  {mode === 0 && !timed ? 'Self-paced' : mode === 2 ? '25 min' : '45 min'}
                </span>
                {chosen === 0 ? (
                  <a href="#review" style={{ textDecoration: 'underline' }}>
                    600-Credit Challenge
                  </a>
                ) : (
                  <span>Maya · Local interviewer</span>
                )}
              </div>
            </div>
            {chosen === 0 ? (
              <Arena />
            ) : (
              <div className="iv-emblem">
                <Icon />
              </div>
            )}
          </div>
          {chosen === 0 && <Setup />}
          <div className="iv-homegrid">
            <section>
              <h2>Choose a scenario</h2>
              {cases.map((v, i) => {
                const Symbol = symbols[i]
                return (
                  <button
                    className="iv-option"
                    key={v.id}
                    aria-pressed={chosen === i}
                    onClick={() => choose(i)}
                  >
                    <span className="iv-icon">
                      <Symbol />
                    </span>
                    <span>
                      <b>{v.name}</b>
                      <small>{v.topic}</small>
                    </span>
                    <small>{v.level}</small>
                    {chosen === i ? <Check /> : <ChevronRight />}
                  </button>
                )
              })}
            </section>
            <section className="iv-box">
              <h2>How do you want to practise?</h2>
              {modes.map((v, i) => (
                <button
                  className="iv-mode"
                  key={v}
                  aria-pressed={mode === i}
                  onClick={() => pick(i)}
                >
                  <i />
                  <span>
                    <b>{v}</b>
                    <small>{descriptions[i]}</small>
                  </span>
                </button>
              ))}
              {!mode && (
                <label>
                  <input type="checkbox" checked={timed} onChange={() => timer(!timed)} /> Add a
                  45-minute practice timer
                </label>
              )}
              <button className="btn primary" onClick={() => start(chosen, mode, timed)}>
                Start interview <ArrowRight />
              </button>
            </section>
          </div>
          <p>
            Five scenarios · No account required. Answers and decisions stay in this browser unless
            you export them. Use fictional data.
          </p>
        </>
      )}
    </main>
  )
}
