import type { Design } from './model.ts'
export const topics = ['Sport', 'Design', 'Engineering', 'Travel', 'Music', 'Food']
export const colors = ['#fca274', '#739af9', '#c38aff', '#6aceb4', '#fa82ad', '#edc260']
export const users = [
  'Aarav Sharma',
  'Riya Sen',
  'Kabir Rao',
  'Isha Kapoor',
  'Dev Nair',
  'Nila Das',
  'Zara Khan',
  'Leo Park',
]
export const audiences = [2400, 816, 10000000, 14600, 820, 40500, 3100, 1200000]
export const ranking = ['Latest', 'Popularity', 'Relationships', 'Interests', 'Hybrid'] as const
export const weights = ['engagement', 'freshness', 'relationship', 'interest', 'diversity'] as const
export const visibility = ['Public', 'Followers', 'Only me'] as const
export type Post = {
  id: number
  author: number
  topic: number
  caption: string
  photo: string
  age: number
  likes: number[]
  base: number
  shares: number[]
  saved: number[]
  comments: { user: number; text: string; parent: number }[]
  scope: (typeof visibility)[number]
  deleted: boolean
  version: number
  views: number
}
export function post(
  id: number,
  author: number,
  topic: number,
  caption: string,
  age = 0,
  base = 0,
): Post {
  return {
    id,
    author,
    topic,
    caption,
    age,
    base,
    photo: '',
    likes: [],
    shares: [],
    saved: [],
    comments: [],
    scope: 'Public',
    deleted: false,
    version: 1,
    views: Math.max(1, base * 4),
  }
}
export function seed() {
  return {
    names: [...users],
    audiences: [...audiences],
    me: 1,
    following: [[2, 5], [0, 2, 4], [0, 3, 7], [2, 6], [0, 3, 5], [6], [5, 7], [2]],
    blocks: users.map(() => [] as number[]),
    posts: [
      post(482, 0, 0, 'The last ball. The whole stand held its breath.', 5, 120),
      post(481, 2, 0, 'What a finish in Bengaluru! Who else was there?', 120, 1200000),
      post(480, 4, 2, 'I made my feed faster with one index. Here’s the query plan.', 30, 8000),
      post(479, 7, 0, 'A final for the history books.', 10, 500000),
      post(478, 3, 1, 'Three ways to draw a city in the rain.', 16, 914),
      post(477, 5, 3, 'First light on the hill trail.', 45, 230),
      post(476, 6, 4, 'A quiet soundcheck before the crowd arrives.', 14, 87),
      post(475, 1, 5, 'The best dosa near the stadium?', 2, 28),
      post(474, 2, 0, 'See you under the floodlights.', 190, 950000),
      post(473, 7, 0, 'My picks for the final.', 220, 734000),
      post(472, 4, 2, 'How a single write reaches a million people.', 36, 320),
      post(471, 0, 1, 'Working on a match-day poster.', 100, 67),
    ],
    alerts: [] as { to: number; from: number; id: number; action: string }[],
    reports: [] as number[],
    trace: [] as { id: number; steps: number[]; label: string }[],
  }
}
export type Space = ReturnType<typeof seed>
export const toggle = (list: number[], id: number) =>
  list.includes(id) ? list.filter((n) => n !== id) : [...list, id]
export function blocked(s: Space, a: number, b: number) {
  return s.blocks[a].includes(b) || s.blocks[b].includes(a)
}
export function allowed(s: Space, p: Post, user = s.me) {
  return (
    !p.deleted &&
    !blocked(s, p.author, user) &&
    (p.author === user ||
      p.scope === 'Public' ||
      (p.scope === 'Followers' && s.following[user].includes(p.author)))
  )
}
export function follow(s: Space, user: number, block = false) {
  if (user === s.me || (!block && blocked(s, user, s.me))) return s
  const next = { ...s, following: [...s.following], blocks: [...s.blocks] }
  if (block) {
    next.blocks[s.me] = toggle(s.blocks[s.me], user)
    next.following[user] = s.following[user].filter((x) => x !== s.me)
    next.following[s.me] = s.following[s.me].filter((x) => x !== user)
  } else next.following[s.me] = toggle(s.following[s.me], user)
  return next
}
export function paths(s: Space, start: number, dfs = false) {
  const out = new Map<number, number[]>(),
    q = [[start]]
  while (q.length) {
    const path = dfs ? q.pop()! : q.shift()!,
      u = path.at(-1)!
    if (out.has(u) || blocked(s, start, u)) continue
    out.set(u, path)
    for (const v of s.following[u]) if (!out.has(v)) q.push([...path, v])
  }
  return out
}
export function rank(s: Space, d: Design, filter = 'For you', query = '') {
  const me = s.me
  const pool = s.posts.filter(
    (p) =>
      allowed(s, p) &&
      (filter === 'Following'
        ? s.following[me].includes(p.author) || p.shares.some((x) => s.following[me].includes(x))
        : filter === 'Bookmarks'
          ? p.saved.includes(me)
          : filter === 'My posts'
            ? p.author === me
            : filter === 'Reposts'
              ? p.shares.includes(me)
              : true) &&
      [s.names[p.author], p.caption, topics[p.topic]]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase()),
  )
  const seen = new Set<number>(),
    creators = new Map<number, number>()
  const results = [] as { p: Post; score: number; points: number[] }[]
  const w =
    d.rank === 'Hybrid'
      ? weights.map((k) => d[k])
      : weights.map((_, i) => Number(i === [1, 0, 2, 3][ranking.indexOf(d.rank)]))
  const total = w.reduce((a, x) => a + x, 0) || 1
  while (pool.length) {
    let high = -1,
      at = 0,
      parts: number[] = []
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i],
        prior = creators.get(p.author) ?? 0
      const raw = [
        Math.min(
          1,
          Math.log10(1 + p.base + p.likes.length + p.comments.length * 2 + p.shares.length * 4) /
            6.5,
        ),
        1 / (1 + p.age / 30),
        s.following[me].includes(p.author) ? 1 : p.author === me ? 0.6 : 0,
        p.topic === d.topic ? 1 : 0,
        Number(!seen.has(p.topic)),
      ]
      const points = raw.map((v, k) => (100 * v * w[k]) / total)
      const score = points.reduce((a, x) => a + x, 0) - (d.limit && prior ? prior * 100 : 0)
      if (score > high || !i) {
        high = score
        at = i
        parts = points
      }
    }
    const [p] = pool.splice(at, 1)
    results.push({ p, score: high, points: parts })
    seen.add(p.topic)
    creators.set(p.author, (creators.get(p.author) ?? 0) + 1)
  }
  return results
}
export function exposure(s: Space, d: Design) {
  const top = rank(s, d).slice(0, 5)
  const creators = new Set(top.map((x) => x.p.author)).size
  const breadth = new Set(top.map((x) => x.p.topic)).size
  const small = top.filter((x) => s.audiences[x.p.author] < 10000).length
  return { creators, breadth, small, ids: top.map((x) => x.p.id) }
}
export function mutate(
  s: Space,
  id: number,
  cmd: 'Like' | 'Bookmark' | 'Comment' | 'Repost' | 'Edit' | 'Delete' | 'Report' | 'Share' | 'View',
  text = '',
  parent = -1,
  scope?: Post['scope'],
  to = 0,
) {
  const p = s.posts.find((x) => x.id === id)
  if (!p || !allowed(s, p) || (['Edit', 'Delete'].includes(cmd) && s.me !== p.author)) return s
  const next = { ...p },
    u = s.me
  let reports = s.reports
  if (cmd === 'Like') next.likes = toggle(p.likes, u)
  if (cmd === 'Bookmark') next.saved = toggle(p.saved, u)
  if (cmd === 'Repost') next.shares = toggle(p.shares, u)
  if (cmd === 'Report' && !reports.includes(id)) reports = [id, ...reports]
  if (cmd === 'Comment' && text.trim())
    next.comments = [...p.comments, { user: u, text: text.trim(), parent }]
  if (cmd === 'View') next.views++
  if (cmd === 'Edit') {
    next.caption = text.trim()
    next.scope = scope ?? p.scope
    next.version++
  }
  if (cmd === 'Delete') {
    Object.assign(next, {
      ...post(id, u, p.topic, ''),
      version: p.version + 1,
      deleted: true,
      views: 0,
    })
    reports = reports.filter((x) => x !== id)
  }
  const notify = cmd === 'Share' ? to : p.author
  const send =
    notify !== u &&
    allowed(s, next, notify) &&
    !blocked(s, u, notify) &&
    (cmd === 'Share' ||
      cmd === 'Comment' ||
      (cmd === 'Like' && next.likes.includes(u)) ||
      (cmd === 'Repost' && next.shares.includes(u)))
  const steps =
    cmd === 'Delete'
      ? [0, 1, 3, 16, 18, 7, 15]
      : cmd === 'Comment'
        ? [0, 1, 13, 18, 14]
        : cmd === 'Like'
          ? [0, 1, 12, 18, 7, 14]
          : cmd === 'Share'
            ? [0, 16, 18, 14]
            : cmd === 'Report'
              ? [0, 17]
              : [0, 1, 16, 3, 8, 9]
  return {
    ...s,
    posts: s.posts.map((x) => (x === p ? next : x)),
    reports,
    alerts: send ? [{ from: u, to: notify, id, action: cmd }, ...s.alerts].slice(0, 80) : s.alerts,
    trace: [{ id, steps, label: cmd }, ...s.trace].slice(0, 32),
  }
}
