import { lazy, Suspense, useMemo, useState, type CSSProperties } from 'react'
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
import { restore } from '../architect/library'
import { domains, detect, dimensions, live } from './catalog'
import { recent, erase } from './links/projects'
import '../review/review.css'
import '../architect/architect.css'
import './playground.css'

import { recent as sales, erase as removeSale } from './store/projects'
import { recent as rooms, erase as removeRoom } from './chat/projects'
import { recent as matches, erase as removeMatch } from './stream/projects'
import { recent as dinners, erase as removeDinner } from './food/projects'
import { recent as shifts, erase as removeShift } from './ride/projects'
const Drift = lazy(() => import('./ride/Lab'))
const Dash = lazy(() => import('./food/Lab'))
const Pulse = lazy(() => import('./stream/Lab'))
const Orbit = lazy(() => import('./chat/Lab'))
const Store = lazy(() => import('./store/Lab'))
const Tickets = lazy(() => import('../architect/Architect'))
const Links = lazy(() => import('./links/Lab'))
const icons = [Link2, Ticket, ShoppingBag, MessagesSquare, Play, MapPin, CarFront, Heart]
type Domain = (typeof domains)[number]
function tone(domain: Domain) {
  return { '--hue': domain.tone } as CSSProperties
}
export default function Playground({ route }: { route: string }) {
  const [, domain, id] = route.split('/')
  const [brief, set] = useState<{ domain: string; text: string }>()
  const prompt = id === 'brief' && brief?.domain === domain ? brief.text : undefined
  return (
    <Suspense fallback={<p className="wrap">Opening domain…</p>}>
      {domain === 'ride' ? (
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
      )}
    </Suspense>
  )
}
function Gallery({ start }: { start: (domain: string, text: string) => void }) {
  const [filter, choose] = useState('All domains'),
    [text, type] = useState(''),
    [issue, warn] = useState(''),
    [left, a] = useState(0),
    [right, b] = useState(1)
  const [projects, refresh] = useState(recent),
    [deleting, ask] = useState('')
  const [stores, refreshStores] = useState(sales)
  const [chats, refreshRooms] = useState(rooms)
  const [streams, refreshStreams] = useState(matches)
  const [rides, refreshRides] = useState(shifts)
  const [food, refreshFood] = useState(dinners)
  const tickets = useMemo(restore, [])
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
            {name === 'Saved'
              ? ' · ' +
                (projects.length +
                  tickets.length +
                  stores.length +
                  chats.length +
                  streams.length +
                  food.length +
                  rides.length)
              : ''}
          </button>
        ))}
        <span>7 live · 1 upcoming</span>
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
          {!rides.length &&
            !food.length &&
            !streams.length &&
            !chats.length &&
            !tickets.length &&
            !stores.length &&
            !projects.length && <p>Start a project in a live domain to see it here.</p>}
          {[...rides, ...food, ...streams, ...chats, ...stores, ...projects]
            .sort((a, b) => b.time - a.time)
            .map((p) => (
              <div className="ac-row ac-project" key={p.id}>
                <a
                  className="ar-link"
                  href={
                    '#architect/' +
                    ('drift' in p
                      ? 'ride'
                      : 'dash' in p
                        ? 'food'
                        : 'pulse' in p
                          ? 'stream'
                          : 'chat' in p
                            ? 'chat'
                            : 'receipts' in p
                              ? 'store'
                              : 'links') +
                    '/' +
                    p.id
                  }
                >
                  {p.name} · {p.records.filter(Boolean).length}/5
                </a>
                <small>{new Date(p.time).toLocaleString()}</small>
                {deleting === p.id ? (
                  <>
                    <button onClick={() => ask('')}>Cancel</button>
                    <button
                      onClick={() => {
                        try {
                          if ('drift' in p) {
                            removeShift(p.id)
                            refreshRides(shifts())
                          } else if ('dash' in p) {
                            removeDinner(p.id)
                            refreshFood(dinners())
                          } else if ('pulse' in p) {
                            removeMatch(p.id)
                            refreshStreams(matches())
                          } else if ('chat' in p) {
                            removeRoom(p.id)
                            refreshRooms(rooms())
                          } else if ('receipts' in p) {
                            removeSale(p.id)
                            refreshStores(sales())
                          } else {
                            erase(p.id)
                            refresh(recent())
                          }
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
                    onClick={() => ask(p.id)}
                  >
                    <Trash2 />
                  </button>
                )}
              </div>
            ))}
          {tickets.map((t) => (
            <div className="ac-row ac-project" key={t.id}>
              <a href={'#architect/tickets/' + t.id} className="ar-link">
                Ticket Booking · {t.steps[t.at].name}
              </a>
              <small>
                V{t.at + 1} · {new Date(t.time).toLocaleString()}
              </small>
            </div>
          ))}
        </section>
      ) : (
        <div className="pg-cards">
          {domains.map((d, i) => {
            if (filter !== 'All domains' && filter !== d.level) return null
            const Icon = icons[i],
              available = live(d.id)
            const progress =
              i === 0
                ? Math.max(0, ...projects.map((p) => p.records.filter(Boolean).length)) +
                  '/5 missions'
                : i === 2
                  ? Math.max(0, ...stores.map((p) => p.records.filter(Boolean).length)) +
                    '/5 missions'
                  : i === 3
                    ? Math.max(0, ...chats.map((p) => p.records.filter(Boolean).length)) +
                      '/5 missions'
                    : i === 4
                      ? Math.max(0, ...streams.map((p) => p.records.filter(Boolean).length)) +
                        '/5 missions'
                      : i === 5
                        ? Math.max(0, ...food.map((p) => p.records.filter(Boolean).length)) +
                          '/5 missions'
                        : i === 6
                          ? Math.max(0, ...rides.map((p) => p.records.filter(Boolean).length)) +
                            '/5 missions'
                          : tickets.length + ' saved'
            return (
              <article
                key={d.id}
                style={tone(d)}
                className={'ar-card pg-card ' + (available ? 'pg-live' : '')}
              >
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
                  {available ? (
                    <a className="btn" href={'#architect/' + d.id} aria-label={'Open ' + d.name}>
                      Open {d.name} <ArrowRight />
                    </a>
                  ) : (
                    <small>Upcoming</small>
                  )}
                  {available ? (
                    <small>{progress}</small>
                  ) : (
                    <button
                      className="ar-link"
                      aria-label={'Compare profile for ' + d.name}
                      onClick={() => select(d)}
                    >
                      Compare profile
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </main>
  )
}
