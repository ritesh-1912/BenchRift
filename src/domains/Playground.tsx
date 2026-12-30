import { screen } from '../screen'
import { useEffect, useState, type CSSProperties } from 'react'
import {
  ArrowRight,
  Link2,
  Ticket,
  ShoppingBag,
  MessagesSquare,
  Play,
  MapPin,
  Heart,
  CarFront,
  Route,
  Trash2,
  Layers,
  GitCompare,
} from 'lucide-react'
import { domains, detect, dimensions, live } from './catalog'
import '../review/review.css'
import '../architect/architect.css'
import './playground.css'

const Ripple = screen(() => import('./social/Lab'))
const Drift = screen(() => import('./ride/Lab'))
const Dash = screen(() => import('./food/Lab'))
const Pulse = screen(() => import('./stream/Lab'))
const Orbit = screen(() => import('./chat/Lab'))
const Store = screen(() => import('./store/Lab'))
const Tickets = screen(() => import('../architect/Architect'))
const Links = screen(() => import('./links/Lab'))
const icons = [Link2, Ticket, ShoppingBag, MessagesSquare, Play, MapPin, CarFront, Heart]
type Domain = (typeof domains)[number]
function tone(domain: Domain) {
  return { '--hue': domain.tone } as CSSProperties
}
export default function Playground({ route }: { route: string }) {
  const [, domain, id] = route.split('/')
  const [brief, set] = useState<{ domain: string; text: string }>()
  const prompt = id === 'brief' && brief?.domain === domain ? brief.text : undefined
  return domain === 'social' ? (
    <Ripple key={route} id={id} prompt={prompt} />
  ) : domain === 'ride' ? (
    <Drift key={route} id={id} prompt={prompt} />
  ) : domain === 'food' ? (
    <Dash key={route} id={id} prompt={prompt} />
  ) : domain === 'stream' ? (
    <Pulse key={route} id={id} prompt={prompt} />
  ) : domain === 'chat' ? (
    <Orbit key={route} id={id} prompt={prompt} peer={route.split('/')[3]} />
  ) : domain === 'store' ? (
    <Store key={route} id={id} prompt={prompt} />
  ) : domain === 'tickets' ? (
    <Tickets key={route} id={id} prompt={prompt} />
  ) : domain === 'links' ? (
    <Links key={route} id={id} prompt={prompt} />
  ) : (
    <Gallery
      start={(domain, text) => {
        set({ domain, text })
        location.hash = '#architect/' + domain + '/brief'
      }}
    />
  )
}
// Import validators only for labs with local data. The gallery needs small summaries.
type Summary = {
  id: string
  name: string
  time: number
  domain: string
  done: number
  remove?: () => void
}
const readers = [
  ['links', 'links', () => import('./links/projects')],
  ['store', 'store', () => import('./store/projects')],
  ['chat', 'orbit', () => import('./chat/projects')],
  ['stream', 'pulse', () => import('./stream/projects')],
  ['food', 'dash', () => import('./food/projects')],
  ['ride', 'drift', () => import('./ride/projects')],
  ['social', 'ripple', () => import('./social/projects')],
] as const
async function loadLibrary() {
  let keys: string[]
  try {
    keys = Object.keys(localStorage)
  } catch {
    return []
  }
  const has = (name: string) => keys.some((k) => k.startsWith('benchrift.' + name + '.1.'))
  const rows: Summary[] = []
  await Promise.all(
    readers.map(async ([domain, prefix, load]) => {
      if (!has(prefix)) return
      const { recent, erase } = await load()
      for (const p of recent()) {
        const { id, name, time } = p
        rows.push({
          id,
          name,
          time,
          domain,
          done: p.records.filter(Boolean).length,
          remove: () => erase(id),
        })
      }
    }),
  )
  if (has('architect')) {
    const { restore } = await import('../architect/library')
    for (const t of restore())
      rows.push({
        id: t.id,
        name: 'Ticket Booking · ' + t.steps[t.at].name,
        time: t.time,
        domain: 'tickets',
        done: t.at + 1,
      })
  }
  return rows.sort((a, b) => b.time - a.time)
}
function Gallery({ start }: { start: (domain: string, text: string) => void }) {
  const [filter, choose] = useState('All domains'),
    [text, type] = useState(''),
    [issue, warn] = useState(''),
    [left, a] = useState(0),
    [right, b] = useState(1)
  const [projects, refresh] = useState<Summary[]>([])
  const [deleting, ask] = useState('')
  useEffect(() => {
    let active = true
    loadLibrary()
      .then((rows) => {
        if (active) refresh(rows)
      })
      .catch(() => {
        if (active) warn('Could not load saves. Retry by reopening Architect.')
      })
    return () => {
      active = false
    }
  }, [])
  const selected = detect(text)
  const saved = filter === 'Saved',
    compare = filter === 'Compare'
  function select(d: Domain) {
    const i = domains.indexOf(d)
    a(i)
    b(i === 0 ? 1 : 0)
    choose('Compare')
  }
  return (
    <main className="wrap ar ac pg">
      <section className="pg-hero">
        <div className="ac-label">
          <Layers />
          Benchrift Architect
        </div>
        <h1>Architecture Playground</h1>
        <p>
          Describe a system or pick a challenge. Build the request path and see what a customer
          experiences.
        </p>
        <form
          className="pg-ask"
          onSubmit={(e) => {
            e.preventDefault()
            if (!selected)
              warn(
                'Choose one supported domain. Try “Shorten URLs for 50k redirects/s” or “Book concert tickets for a million fans”.',
              )
            else if (!live(selected.id)) select(selected)
            else start(selected.id, text)
          }}
        >
          <Route />
          <input
            maxLength={650}
            aria-label="Describe a system"
            placeholder="Build a URL shortener for 50k redirects/s and 400 credits…"
            value={text}
            onChange={(e) => {
              warn('')
              type(e.target.value)
            }}
          />
          <button className="btn primary" disabled={!text.trim()}>
            {selected && !live(selected.id) ? 'Explore profile' : 'Read brief'} <ArrowRight />
          </button>
        </form>
        <div className="ac-actions">
          <small>
            {selected
              ? selected.name + (live(selected.id) ? ' · Ready' : ' · Profile only')
              : 'Examples'}
          </small>
          {[
            'Shorten URLs for 50k redirects/s',
            'Sell tickets to 1 million fans',
            'Online store for 20k checkouts/s',
            'Messaging for 5m connections',
            'Streaming for 12m viewers',
            'Food delivery for 50k orders',
            'Ride hailing for 100k rides',
            'Social media for 50m users',
          ].map((q) => (
            <button
              className="ac-tag"
              key={q}
              onClick={() => {
                type(q)
                warn('')
              }}
            >
              {q}
            </button>
          ))}
        </div>
        {issue && <p role="alert">{issue}</p>}
      </section>
      <div className="ar-tabs" role="group" aria-label="Explore architecture domains">
        {['All domains', 'Beginner', 'Intermediate', 'Advanced', 'Saved', 'Compare'].map((name) => (
          <button key={name} aria-pressed={filter === name} onClick={() => choose(name)}>
            {name === 'Compare' && <GitCompare />}
            {name}
            {name === 'Saved' ? ' · ' + projects.length : ''}
          </button>
        ))}
        <span>8 live domains</span>
      </div>
      {compare ? (
        <section className="ar-card ar-pad">
          <h2>Architecture DNA</h2>
          <p>
            These teaching profiles compare typical priorities on a five-point scale. Actual demand
            depends on the brief.
          </p>
          <div className="ac-pair">
            {[left, right].map((n, j) => {
              const d = domains[n]
              return (
                <div key={j} className="ac-box" style={tone(d)}>
                  <select
                    aria-label={j ? 'Right domain' : 'Left domain'}
                    value={n}
                    onChange={(e) => (j ? b : a)(Number(e.target.value))}
                  >
                    {domains.map((v, k) => (
                      <option value={k} key={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                  <b>{d.focus}</b>
                  {dimensions.map((key, i) => (
                    <div key={key}>
                      <div className="ac-row">
                        <small>{key}</small>
                        <b>{d.dna[i]}/5</b>
                      </div>
                      <div className="pg-meter">
                        <i style={{ width: d.dna[i] * 20 + '%' }} />
                      </div>
                    </div>
                  ))}
                  <p>{d.risk}</p>
                  {live(d.id) ? (
                    <a className="ar-link" href={'#architect/' + d.id}>
                      Open {d.name}
                      <ArrowRight />
                    </a>
                  ) : (
                    <small>Upcoming · profile only</small>
                  )}
                </div>
              )
            })}
          </div>
          <div className="ar-notice">
            {left === right
              ? 'Choose a different domain to compare.'
              : domains[left].name +
                ' prioritizes ' +
                domains[left].focus.toLowerCase() +
                '. ' +
                domains[right].name +
                ' focuses on ' +
                domains[right].focus.toLowerCase() +
                '. Which failure would customers notice first?'}
          </div>
        </section>
      ) : saved ? (
        <section className="ar-card ar-pad">
          <h2>Saved in this browser</h2>
          {!projects.length && <p>Start a project in a live domain to see it here.</p>}
          {projects.map((p) => (
            <div className="ac-row ac-project" key={p.domain + p.id}>
              <a className="ar-link" href={'#architect/' + p.domain + '/' + p.id}>
                {p.name}
                {p.remove ? ' · ' + p.done + '/5' : ''}
              </a>
              <small>
                {!p.remove ? 'V' + p.done + ' · ' : ''}
                {new Date(p.time).toLocaleString()}
              </small>
              {p.remove &&
                (deleting === p.domain + p.id ? (
                  <>
                    <button onClick={() => ask('')}>Cancel</button>
                    <button
                      onClick={() => {
                        try {
                          p.remove?.()
                          refresh((old) => old.filter((x) => x !== p))
                          ask('')
                        } catch {
                          warn('Unable to delete this save.')
                        }
                      }}
                    >
                      Delete project
                    </button>
                  </>
                ) : (
                  <button
                    className="icon"
                    aria-label={'Remove ' + p.name}
                    onClick={() => ask(p.domain + p.id)}
                  >
                    <Trash2 />
                  </button>
                ))}
            </div>
          ))}
        </section>
      ) : (
        <div className="pg-cards">
          {domains.map((d, i) => {
            if (filter !== 'All domains' && filter !== d.level) return null
            const Icon = icons[i]
            const local = projects.filter((p) => p.domain === d.id)
            const progress =
              d.id === 'tickets'
                ? local.length + ' saved'
                : Math.max(0, ...local.map((p) => p.done)) + '/5 missions'
            return (
              <article key={d.id} style={tone(d)} className="ar-card pg-card pg-live">
                <div className="ac-row">
                  <span className="pg-symbol">
                    <Icon />
                  </span>
                  <small>{d.level}</small>
                </div>
                <svg className="pg-mini" viewBox="0 0 160 56" aria-hidden="true">
                  <path
                    d="M5 28H40Q46 28 46 22V16Q46 10 52 10H105Q112 10 112 18V38Q112 46 120 46H154M46 22V38Q46 46 53 46H74Q80 46 80 40V34Q80 28 88 28H154"
                    fill="none"
                    stroke="currentColor"
                    strokeDasharray="3 4"
                  />
                  {[
                    [8, 28],
                    [46, 28],
                    [80, 10],
                    [112, 28],
                    [150, 46],
                    [80, 46],
                  ].map(([x, y], j) => (
                    <rect
                      key={j}
                      x={x - 4}
                      y={y - 4}
                      width="8"
                      height="8"
                      rx={i % 2 ? 4 : 2}
                      fill={j === (i + 1) % 6 ? 'currentColor' : 'var(--panel)'}
                      stroke="currentColor"
                    />
                  ))}
                </svg>
                <h2>{d.name}</h2>
                <p>{d.story}</p>
                <small>{d.focus}</small>
                <div className="ac-row">
                  <a className="btn" href={'#architect/' + d.id} aria-label={'Open ' + d.name}>
                    Open {d.name} <ArrowRight />
                  </a>

                  <small>{progress}</small>
                  <button
                    className="ar-link"
                    aria-label={'Compare profile for ' + d.name}
                    onClick={() => select(d)}
                  >
                    Compare profile
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </main>
  )
}
