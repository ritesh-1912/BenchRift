import { useState, useMemo, useRef, useId } from 'react'
import {
  Heart,
  MessageCircle,
  Repeat2,
  Send,
  Bookmark,
  Plus,
  Radio,
  Flag,
  Search,
} from 'lucide-react'
import {
  allowed,
  blocked,
  follow,
  mutate,
  post,
  rank,
  paths,
  topics,
  colors,
  weights,
  exposure,
  visibility,
  type Space,
  type Post,
} from './feed'
import { Controls, Select, Readings, type View } from './Design'
import { fmt, compact } from './model'
import { services } from './services'
export type Social = View & { s: Space; set: (next: Space) => void }
function Avatar({ s, i }: { s: Space; i: number }) {
  return (
    <span className="rp-avatar" style={{ background: colors[i % 6] }} aria-hidden="true">
      {s.names[i]
        .split(' ')
        .map((x) => x[0])
        .join('')
        .slice(0, 2)}
    </span>
  )
}
function Account({ s, set }: Social) {
  return (
    <div className="ac-row">
      <div className="ac-actions">
        <Avatar s={s} i={s.me} />
        <b>{s.names[s.me]}</b>
      </div>
      <Select
        label="Switch account"
        items={s.names}
        value={s.names[s.me]}
        change={(x) => set({ ...s, me: s.names.indexOf(x) })}
      />
    </div>
  )
}
// Original vector illustration keeps the fixture local and avoids a photo request.
export function Stadium() {
  const id = useId().replace(/[^a-z0-9]/gi, '')
  return (
    <svg
      className="rp-art"
      viewBox="0 0 640 260"
      role="img"
      aria-label="Stadium lights at sunset in Bengaluru"
    >
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="#33137d" />
          <stop offset=".5" stopColor="#ab57d4" />
          <stop offset=".91" stopColor="#ffa980" />
        </linearGradient>
        <radialGradient id={id + 'b'}>
          <stop stopColor="white" />
          <stop offset="1" stopColor="#fff1a2" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="640" height="260" fill={'url(#' + id + ')'} />
      <circle cx="436" cy="119" r="90" fill={'url(#' + id + 'b)'} />
      <circle cx="436" cy="119" r="34" fill="#ffe6ad" />
      {Array.from({ length: 42 }, (_, i) => (
        <rect
          key={i}
          x={i * 16}
          y={114 - ((i * i * 17) % 49)}
          width={19}
          height="84"
          fill="#30215d"
          opacity=".58"
        />
      ))}
      <path d="M0 60Q270 172 640 70V260H0" fill="#251940" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <path
          key={i}
          d={'M0 ' + (73 + i * 13) + ' Q290 ' + (182 + i * 4) + ' 640 ' + (80 + i * 13)}
          stroke={i === 3 ? '#fc8fa1' : i % 2 ? '#ffd898' : '#9a88ff'}
          strokeWidth={i === 3 ? 5 : 3}
          strokeDasharray={i === 3 ? '' : '3 5'}
          fill="none"
        />
      ))}
      {[86, 538].map((x, i) => (
        <g key={x} transform={'translate(' + x + ' 38) rotate(' + (i ? -8 : 8) + ')'}>
          <path stroke="#20123e" strokeWidth="6" d="M0 0v100" />
          <circle r="60" fill={'url(#' + id + 'b)'} />
          <rect x="-29" y="-11" width="58" height="22" rx="3" fill="#322658" />
          {[0, 1, 2].map((y) => (
            <path
              key={y}
              d={'M-25 ' + (-6 + y * 6) + 'h52'}
              stroke="white"
              strokeWidth="4"
              strokeDasharray="5 2"
            />
          ))}
        </g>
      ))}
      <ellipse cx="320" cy="242" rx="316" ry="76" fill="#38726d" stroke="#efb798" strokeWidth="5" />
      <ellipse cx="320" cy="231" rx="243" ry="54" fill="#54ac82" stroke="#e5e7ab" strokeWidth="2" />
      <path d="M300 185h40l35 66H266" fill="#eac293" />
      {Array.from({ length: 9 }, (_, i) => (
        <g key={i} transform={'translate(' + (123 + i * 61) + ' ' + (197 + ((i * 19) % 39)) + ')'}>
          <circle r="3" fill="#ffe4b6" />
          <path d="M0 2v9" stroke={i % 3 ? '#312596' : '#da354a'} strokeWidth="6" />
        </g>
      ))}
      <path d="M0 173Q83 240 220 260H0M640 164Q556 239 440 260H640" fill="#120f31" />
    </svg>
  )
}
function Scoring({ row }: { row: ReturnType<typeof rank>[number] }) {
  return (
    <details>
      <summary>Why am I seeing this?</summary>
      {weights.map((w, i) => (
        <div className="ac-row" key={w}>
          <small>{w}</small>
          <b>+{fmt(row.points[i])}</b>
        </div>
      ))}
      <small>
        Optional rotation deducts 100 points per earlier slot by this creator. Final score ·{' '}
        {fmt(row.score)}
      </small>
    </details>
  )
}
export function Ranking(v: Social) {
  const { s } = v,
    d = v.v.d,
    rows = rank(s, d).slice(0, 5),
    data = exposure(s, d)
  return (
    <div className="pl-layout">
      <section className="ar-card ar-pad">
        <div className="ac-label">Ranking studio</div>
        <h2>Who gets the first five spots?</h2>
        <Account {...v} />
        <Controls {...v} group="Ranking" />
        <p>
          Hybrid divides each weight by the total. Diversity rewards a new topic as each slot fills.
          Other rules use just one signal. Rotation works with any rule.
        </p>
        {!weights.some((k) => d[k]) && d.rank === 'Hybrid' && (
          <b>All weights are zero. Ties use the original post order.</b>
        )}
        <Readings
          items={{
            Creators: data.creators,
            Topics: data.breadth,
            'Small accounts under 10k': data.small,
            'Reference topics': v.result.fair.breadth,
          }}
        />
        <small>
          The mission always checks Riya’s original five slots. Your account and posts are for
          practice.
        </small>
        <button className="btn" onClick={() => v.go('Network')}>
          Back to mission
        </button>
      </section>
      <section className="ar-card ar-pad">
        <h2>For you</h2>
        {rows.map(({ p, score, points }, i) => (
          <article className="ac-box rp-rank" key={p.id + '-' + i}>
            <div className="ac-row">
              <b>
                {i + 1} · {s.names[p.author]}
              </b>
              <small>{fmt(score)} pts</small>
            </div>
            <span>{p.caption}</span>
            <small>
              {topics[p.topic]} · {compact(p.base + p.likes.length)} likes
            </small>
            <div className="rp-meter">
              {points.map((x, j) => (
                <i key={j} style={{ width: x + '%', background: colors[j] }} />
              ))}
            </div>
            <Scoring row={{ p, score, points }} />
          </article>
        ))}
      </section>
    </div>
  )
}
export function Graph(v: Social) {
  const { s, set } = v,
    [name, type] = useState(''),
    [method, walk] = useState('BFS'),
    [group, pick] = useState('All'),
    [storage, db] = useState('Adjacency list')
  const links = paths(s, s.me, method === 'DFS')
  const n = s.names.length
  return (
    <div className="pl-layout">
      <section className="ar-card ar-pad">
        <h2>Who follows whom?</h2>
        <Account {...v} />
        <div className="ac-actions">
          <Select label="Traversal" items={['BFS', 'DFS']} value={method} change={walk} />
          <Select
            label="Storage"
            items={['Adjacency list', 'Matrix']}
            value={storage}
            change={db}
          />
        </div>
        <p>
          {method === 'BFS'
            ? 'Breadth first finds the shortest follow path.'
            : 'Depth first follows a branch as far as possible. Its first path can be longer.'}{' '}
          {storage === 'Matrix'
            ? n * n + ' slots for every possible pair.'
            : s.following.flat().length + ' stored edges for actual follows.'}
        </p>
        <div className="rp-links">
          {Array.from(links.values()).map((path) => (
            <div key={path.at(-1)} className="ac-box">
              <small>{path.length - 1} hops</small>
              {path.map((i) => s.names[i]).join(' → ')}
            </div>
          ))}
        </div>
        <form
          className="ac-actions"
          onSubmit={(e) => {
            e.preventDefault()
            if (!name.trim() || s.names.includes(name.trim()) || n >= 24) return
            set({
              ...s,
              names: [...s.names, name.trim()],
              audiences: [...s.audiences, 0],
              following: [...s.following, []],
              blocks: [...s.blocks, []],
            })
            type('')
          }}
        >
          <input
            className="pl-wide"
            aria-label="Fictional profile"
            placeholder="Fictional profile"
            maxLength={32}
            value={name}
            onChange={(e) => type(e.target.value)}
          />
          <button
            className="btn"
            disabled={!name.trim() || s.names.includes(name.trim()) || n >= 24}
          >
            Add profile
          </button>
        </form>
        <small>
          Up to 24 local profiles. Create a community by following one another. A star changes the
          creator’s sample audience to ten million.
        </small>
      </section>
      <section className="ar-card ar-pad">
        <Select
          label="Connections"
          items={['All', 'Mutual', 'Two hops']}
          value={group}
          change={pick}
        />
        {s.names.map((name, i) => {
          if (
            i === s.me ||
            (group === 'Mutual' &&
              !(s.following[i].includes(s.me) && s.following[s.me].includes(i))) ||
            (group === 'Two hops' && links.get(i)?.length !== 3)
          )
            return null
          const star = s.audiences[i] >= 1e6
          return (
            <div className="ac-box" key={i}>
              <div className="ac-actions">
                <Avatar s={s} i={i} />
                <b>{name}</b>
              </div>
              <small>
                {compact(s.audiences[i])} followers ·{' '}
                {s.following[i].filter((x) => s.following[s.me].includes(x)).length} common follows
              </small>
              <div className="ac-actions">
                <button
                  className="btn"
                  disabled={blocked(s, i, s.me)}
                  onClick={() => set(follow(s, i))}
                >
                  {s.following[s.me].includes(i) ? 'Unfollow' : 'Follow'}
                </button>
                <button
                  className="btn"
                  disabled={s.blocks[i].includes(s.me) && !s.blocks[s.me].includes(i)}
                  onClick={() => set(follow(s, i, true))}
                >
                  {s.blocks[s.me].includes(i) ? 'Unblock' : 'Block'}
                </button>
                <button
                  className="btn"
                  aria-pressed={star}
                  onClick={() =>
                    set({
                      ...s,
                      audiences: s.audiences.map((x, j) =>
                        i === j ? (star ? 1000 : 10000000) : x,
                      ),
                    })
                  }
                >
                  {star ? 'Remove star' : 'Star'}
                </button>
              </div>
            </div>
          )
        })}
      </section>
    </div>
  )
}
export function Feed(v: Social) {
  const { s, set } = v
  return (
    <div className="pl-layout">
      <Timeline key={s.me} {...v} />
      <div className="ar-stack">
        <section className="ar-card ar-pad">
          <Account {...v} />
          <div className="ac-actions">
            <button className="btn" onClick={() => v.go('Graph')}>
              Manage follows
            </button>
            <button className="btn" onClick={() => v.go('Ranking')}>
              Tune ranking
            </button>
          </div>
          <small>
            Sample accounts and media disappear on reload. No content leaves your browser.
          </small>
        </section>
        <section className="ar-card ar-pad">
          <div className="ac-label">Post X-Ray</div>
          <h2>{s.trace[0]?.label ?? 'Follow an action'}</h2>
          <p>Tap a heart or publish to see the service path. Times are simulated.</p>
          {s.trace[0]?.steps.map((i) => (
            <button
              key={i}
              className="ac-box"
              onClick={() => {
                v.inspect(i)
                v.go('Architecture')
              }}
            >
              <b>
                {services[i][0]} · {services[i][2]} ms
              </b>
              <small>{services[i][1]}</small>
            </button>
          ))}
          {s.trace.slice(1, 5).map((x, i) => (
            <small key={i}>
              {x.label} · #{x.id}
            </small>
          ))}
        </section>
        <section className="ar-card ar-pad">
          <h2>Notifications</h2>
          {!s.alerts.some((a) => a.to === s.me) && (
            <small>No activity yet. Switch accounts and try liking this account’s post.</small>
          )}
          {s.alerts
            .filter((a) => a.to === s.me)
            .map((a, i) => {
              const p = s.posts.find((p) => p.id === a.id)
              return p && allowed(s, p) && !blocked(s, s.me, a.from) ? (
                <button key={i} className="ac-box" onClick={() => set(mutate(s, a.id, 'View'))}>
                  {s.names[a.from]} · {a.action} #{p.id}
                  <small>{p.caption}</small>
                </button>
              ) : (
                <small key={i}>Post unavailable</small>
              )
            })}
        </section>
      </div>
    </div>
  )
}
function Timeline(v: Social) {
  const { s, set } = v,
    d = v.v.d
  const [filter, choose] = useState('For you'),
    [search, find] = useState(''),
    [caption, type] = useState(''),
    [topic, pick] = useState(0),
    [media, file] = useState<File>(),
    [error, warn] = useState('')
  const rows = useMemo(() => rank(s, d, filter, search), [s, d, filter, search])
  const input = useRef<HTMLInputElement>(null)
  function publish() {
    const p = post(s.posts[0].id + 1, s.me, topic, caption.trim())
    if (media) p.photo = URL.createObjectURL(media)
    set({
      ...s,
      posts: [p, ...s.posts],
      trace: [
        { id: p.id, label: 'Published', steps: [0, 1, 16, 3, ...(media ? [4, 5, 6] : []), 18, 7] },
        ...s.trace,
      ].slice(0, 32),
    })
    type('')
    find('')
    file(undefined)
    if (input.current) input.current.value = ''
    choose('My posts')
  }
  return (
    <section className="ar-card ar-pad">
      <div className="ac-row">
        <h2>
          <Radio /> Ripple
        </h2>
        <span className="ac-label">{d.rank} feed</span>
      </div>
      <textarea
        aria-label="Write a post"
        maxLength={480}
        value={caption}
        placeholder="What happened at the match?"
        onChange={(e) => type(e.target.value)}
      />
      <div className="ac-actions">
        <Select
          label="Topic"
          items={topics}
          value={topics[topic]}
          change={(s) => pick(topics.indexOf(s))}
        />
        <input
          ref={input}
          aria-label="Attach image"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            const f = e.target.files?.[0],
              bad =
                f &&
                (f.size > 4 * 1024 * 1024 ||
                  !['image/jpeg', 'image/png', 'image/webp'].includes(f.type))
            warn(bad ? 'Choose a PNG, JPEG or WebP up to 4 MB.' : '')
            file(bad ? undefined : f)
          }}
        />
        <button
          className="btn primary"
          disabled={!caption.trim() || !!error || s.posts.length >= 80}
          onClick={publish}
        >
          <Plus />
          Publish
        </button>
      </div>
      {error && <b role="alert">{error}</b>}
      {s.posts.length >= 80 && (
        <small>Session limit reached. Reload to reset the sample feed.</small>
      )}
      <div className="ac-actions">
        {['For you', 'Following', 'Bookmarks', 'My posts', 'Reposts'].map((x) => (
          <button key={x} className="btn" aria-pressed={filter === x} onClick={() => choose(x)}>
            {x}
          </button>
        ))}
      </div>
      <div className="ac-actions">
        <Search />
        <input
          className="pl-wide"
          aria-label="Find posts"
          placeholder="Search creators, posts and topics"
          value={search}
          onChange={(e) => find(e.target.value)}
        />
      </div>
      {!rows.length && <p>No visible posts here. Try another tab or follow someone in Graph.</p>}
      {rows.map((row) => (
        <Card key={row.p.id} {...v} row={row} />
      ))}
    </section>
  )
}
function Card({ s, set, row }: Social & { row: ReturnType<typeof rank>[number] }) {
  const { p } = row,
    u = s.me
  const [edit, open] = useState(false),
    [text, type] = useState(p.caption),
    [scope, choose] = useState(p.scope),
    [comment, write] = useState(''),
    [reply, respond] = useState(-1),
    [send, share] = useState(false),
    [notice, notify] = useState('')
  const author = s.names[p.author]
  function action(c: Parameters<typeof mutate>[2]) {
    set(mutate(s, p.id, c))
  }
  return (
    <article className="rp-post" aria-label={'Post ' + p.id}>
      <div className="ac-row">
        <div className="ac-actions">
          <Avatar s={s} i={p.author} />
          <b>{author}</b>
        </div>
        <small>
          #{p.id} · {p.age}m · {p.scope}
        </small>
      </div>
      {p.shares.some((i) => s.following[u].includes(i)) && (
        <small>
          Reposted by{' '}
          {p.shares
            .filter((i) => s.following[u].includes(i))
            .map((i) => s.names[i])
            .join(', ')}
        </small>
      )}
      <p>{p.caption}</p>
      {p.photo ? (
        <img src={p.photo} loading="lazy" alt={p.caption} />
      ) : p.id === 482 ? (
        <Stadium />
      ) : null}
      <div className="ac-actions">
        <button
          className="btn"
          aria-label={'Like ' + p.id + ' · ' + compact(p.base + p.likes.length)}
          aria-pressed={p.likes.includes(u)}
          onClick={() => action('Like')}
        >
          <Heart />
          {compact(p.base + p.likes.length)}
        </button>
        <button
          className="btn"
          aria-label={'Repost ' + p.id + ' · ' + p.shares.length}
          aria-pressed={p.shares.includes(u)}
          onClick={() => action('Repost')}
        >
          <Repeat2 />
          {p.shares.length}
        </button>
        <button
          className="btn"
          aria-label={'Bookmark ' + p.id}
          aria-pressed={p.saved.includes(u)}
          onClick={() => action('Bookmark')}
        >
          <Bookmark />
        </button>
        <button className="btn" onClick={() => share(!send)}>
          <Send />
          Orbit
        </button>
        {p.author !== u ? (
          <>
            <button className="btn" onClick={() => set(follow(s, p.author))}>
              {s.following[u].includes(p.author) ? 'Unfollow' : 'Follow'}
            </button>
            <button
              className="btn"
              onClick={() => action('Report')}
              disabled={s.reports.includes(p.id)}
            >
              <Flag />
              {s.reports.includes(p.id) ? 'Reported' : 'Report'}
            </button>
          </>
        ) : (
          <button className="btn" onClick={() => open(!edit)}>
            Edit
          </button>
        )}
      </div>
      {send && (
        <div className="ac-box">
          <small>
            Share a reference with a fictional account. Access is checked again on open.
          </small>
          <div className="ac-actions">
            {s.names.map(
              (name, i) =>
                i !== u &&
                allowed(s, p, i) &&
                !blocked(s, u, i) && (
                  <button
                    className="btn"
                    key={i}
                    onClick={async () => {
                      set(mutate(s, p.id, 'Share', '', -1, undefined, i))
                      share(false)
                      try {
                        const { orbit } = await import('./media')
                        notify(orbit(p.id) + ' to ' + name)
                      } catch {
                        notify('Local reference stored. Orbit preview unavailable.')
                      }
                    }}
                  >
                    {name}
                  </button>
                ),
            )}
          </div>
        </div>
      )}
      {notice && <small role="status">{notice}</small>}
      {edit && (
        <div className="ac-box">
          <textarea
            aria-label="Edit caption"
            maxLength={480}
            value={text}
            onChange={(e) => type(e.target.value)}
          />
          <Select
            label="Visibility"
            items={visibility}
            value={scope}
            change={(s) => choose(s as Post['scope'])}
          />
          <div className="ac-actions">
            <button
              className="btn"
              disabled={!text.trim()}
              onClick={() => {
                set(mutate(s, p.id, 'Edit', text, -1, scope))
                open(false)
              }}
            >
              Save changes
            </button>
            <button
              className="btn"
              onClick={() => {
                if (p.photo) URL.revokeObjectURL(p.photo)
                action('Delete')
              }}
            >
              Delete sample post
            </button>
          </div>
        </div>
      )}
      <Scoring row={row} />
      {p.comments.map(
        (c, i) =>
          !blocked(s, c.user, u) && (
            <div key={i} className="ac-row">
              <small>
                {c.parent >= 0 ? '↳ ' : ''}
                {s.names[c.user]} · {c.text}
              </small>
              <button className="ar-link" onClick={() => respond(i)}>
                Reply
              </button>
            </div>
          ),
      )}
      <form
        className="ac-actions"
        onSubmit={(e) => {
          e.preventDefault()
          set(mutate(s, p.id, 'Comment', comment, reply))
          write('')
          respond(-1)
        }}
      >
        <MessageCircle />
        <input
          className="pl-wide"
          aria-label={'Comment ' + p.id}
          placeholder={reply < 0 ? 'Add a comment' : 'Reply to ' + s.names[p.comments[reply].user]}
          maxLength={200}
          value={comment}
          onChange={(e) => write(e.target.value)}
        />
        <button className="btn" disabled={!comment.trim()}>
          Send
        </button>
      </form>
    </article>
  )
}
