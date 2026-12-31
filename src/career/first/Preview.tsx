import { useState, useMemo } from 'react'
import { Heart, Music, Mic, Ticket, Activity } from 'lucide-react'
import { mutation, methods, networks, fmt, type Design, type Stats } from './model'
export type Props = {
  d: Design
  r: Stats
  edit: (x: Partial<Design>) => void
  go: (i: number) => void
}
export function Select({
  label,
  items,
  value,
  set,
}: {
  label: string
  items: string[]
  value: number
  set: (i: number) => void
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => set(+e.target.value)}>
        {items.map((a, i) => (
          <option key={i} value={i}>
            {a}
          </option>
        ))}
      </select>
    </label>
  )
}
const cities = ['Bengaluru', 'Mumbai', 'Delhi', 'Pune'],
  categories = ['Music', 'Comedy', 'Sports']
const buildCatalog = () =>
  Array.from({ length: 10000 }, (_, i) => ({
    id: i + 1,
    title: [
      'Neon Nights',
      'Stand-up Saturday',
      'City Cup',
      'Sunset Sessions',
      'Open Mic',
      'Stadium Derby',
    ][i % 6],
    city: cities[i % 4],
    category: categories[i % 3],
    price: i === 0 ? 799 : 299 + ((i * 13) % 19) * 100,
  }))
export function Preview({ d, r, edit, go }: Props) {
  const [city, choose] = useState(0),
    [category, pick] = useState(0),
    [text, search] = useState(''),
    [sort, order] = useState(0),
    [page, show] = useState(0),
    [saved, like] = useState<number[]>([]),
    [details, view] = useState(0),
    [qty, amount] = useState(1),
    [notice, tell] = useState('')
  const [events] = useState(buildCatalog)
  type EventRow = (typeof events)[number]
  const [cursors, remember] = useState<EventRow[]>([])
  const list = useMemo(() => {
    const needle = text.toLowerCase()
    const filtered = events.filter(
      (e) =>
        (!city || e.city === cities[city - 1]) &&
        (!category || e.category === categories[category - 1]) &&
        e.title.toLowerCase().includes(needle),
    )
    // Keep the API, price order and checkout on the same release.
    if (filtered[0]?.id === 1) filtered[0] = { ...filtered[0], price: r.price }
    if (sort) filtered.sort((a, b) => a.price - b.price || a.id - b.id)
    return filtered
  }, [events, city, category, text, sort, r.price])
  const size = d.method ? d.page : 10000
  const cursor = d.method === 2 && page ? cursors[page - 1] : undefined
  // Seek the first key strictly after the last event on the previous page.
  let start = cursor ? 0 : page * size
  if (cursor) {
    let high = list.length
    while (start < high) {
      const mid = (start + high) >>> 1
      const item = list[mid]
      const diff = (sort ? item.price - cursor.price : 0) || item.id - cursor.id
      if (diff <= 0) start = mid + 1
      else high = mid
    }
  }
  const rows = list.slice(start, start + size),
    last = rows.at(-1)
  const response = {
    events: rows.slice(0, 3),
    pageCount: rows.length,
    hasMore: start + size < list.length,
    nextCursor:
      d.method === 2 && last && start + size < list.length
        ? sort
          ? [last.price, last.id]
          : last.id
        : null,
  }
  function configure(v: Partial<Design>) {
    show(0)
    edit({ ...v, checked: false })
  }
  return (
    <>
      <h2>API Playground</h2>
      <div className="fc-two">
        <Select
          label="Pagination"
          items={methods}
          value={d.method}
          set={(method) => configure({ method })}
        />
        <Select
          label="Connection"
          items={networks}
          value={d.network}
          set={(network) => edit({ network })}
        />
      </div>
      <label>
        Page size · {d.page}
        <input
          type="range"
          min="5"
          max="50"
          step="5"
          disabled={!d.method}
          value={d.page}
          onChange={(e) => configure({ page: +e.target.value })}
        />
      </label>
      <p>
        Response estimate · {fmt(r.kb)} KB · {r.latencies[1]} ms. Offset skips rows. A cursor
        resumes after a stable key.
      </p>
      <button onClick={() => edit({ checked: true })}>Test catalog changes</button>
      {d.checked && <div className="ga-note">{mutation(d.method, d.page)}</div>}
      <div className="fc-phone">
        <div className="ga-row">
          <h2>Nexa.</h2>
          <small>♡ {saved.length} saved</small>
        </div>
        <input
          aria-label="Find events"
          placeholder="Search events…"
          value={text}
          onChange={(e) => {
            show(0)
            search(e.target.value)
          }}
        />
        <div className="fc-two">
          <Select
            label="City"
            items={['All cities', ...cities]}
            value={city}
            set={(n) => {
              choose(n)
              show(0)
            }}
          />
          <Select
            label="Category"
            items={['All types', ...categories]}
            value={category}
            set={(n) => {
              pick(n)
              show(0)
            }}
          />
        </div>
        <div className="ga-row">
          <small>
            {fmt(list.length)} events · Page {page + 1}
          </small>
          <button
            aria-pressed={!!sort}
            onClick={() => {
              show(0)
              order(1 - sort)
            }}
          >
            Price ↑
          </button>
        </div>
        <div className="fc-list">
          {rows.slice(0, 50).map((e) => {
            const Icon = [Music, Mic, Ticket][(e.id - 1) % 3],
              price = e.price
            return (
              <div className="fc-item" key={e.id}>
                <div className={'fc-art art' + (e.id % 3)}>
                  <Icon />
                </div>
                <button
                  onClick={() => {
                    view(e.id === details ? 0 : e.id)
                    tell('')
                  }}
                >
                  {e.title} · #{e.id}
                  <small>
                    {e.city} · ₹{price}
                  </small>
                </button>
                <button
                  aria-label={'Save event ' + e.id}
                  aria-pressed={saved.includes(e.id)}
                  onClick={() =>
                    like(
                      saved.includes(e.id) ? saved.filter((id) => id !== e.id) : [...saved, e.id],
                    )
                  }
                >
                  <Heart />
                </button>
                {details === e.id && (
                  <div className="fc-detail">
                    <p>
                      {e.category} · {e.city} · Fictional ticket
                    </p>
                    <label>
                      Tickets · {qty}
                      <input
                        type="range"
                        min="1"
                        max="4"
                        value={qty}
                        onChange={(x) => amount(+x.target.value)}
                      />
                    </label>
                    <button
                      onClick={() =>
                        tell(
                          e.id === 1 && r.risk
                            ? 'Stale price detected. Refresh before paying.'
                            : r.errors > 1
                              ? 'Timed out. Repair the pool and retry.'
                              : 'Simulated booking · ₹' + price * qty,
                        )
                      }
                    >
                      Checkout ₹{price * qty}
                    </button>
                    <p role="status">{notice}</p>
                  </div>
                )}
              </div>
            )
          })}
        </div>
        {!rows.length && <p>No matches. Try another filter.</p>}
        <div className="ga-row">
          <button disabled={!page} onClick={() => show(page - 1)}>
            Previous
          </button>
          <button
            disabled={!response.hasMore}
            onClick={() => {
              if (d.method === 2 && last) remember([...cursors.slice(0, page), last])
              show(page + 1)
            }}
          >
            Next page
          </button>
          <button onClick={() => go(0)}>
            <Activity /> X-Ray
          </button>
        </div>
      </div>
      <details>
        <summary>Inspect JSON · first three rows</summary>
        <pre>{JSON.stringify(response, null, 2)}</pre>
      </details>
      <small>
        Local preview · lists render up to 50 cards. X-Ray shows the modeled search path.
      </small>
    </>
  )
}
