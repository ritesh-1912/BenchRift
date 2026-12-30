import test from 'node:test'
import assert from 'node:assert/strict'
import {
  official as b,
  parse,
  valid,
  invalid,
  fan,
  starter,
  simulate,
  plan,
  workloads,
  incidents,
  removal,
  optimize,
  cost,
} from '../src/domains/social/model.ts'
import {
  seed,
  mutate,
  rank,
  ranking,
  allowed,
  follow,
  paths,
  exposure,
} from '../src/domains/social/feed.ts'
import { create, gate, proofKey, recent, save } from '../src/domains/social/projects.ts'

const d = plan(b, 2),
  reference = simulate(b, d)
test('Ripple parses a social brief and flags contradictions and impossible sizes', () => {
  const brief = parse(
    '50 million users, 10m active users, 100k posts, 10 million followers and 6,000 credits',
  )
  assert.deepEqual(brief.found, b)
  assert.equal(invalid(brief.found), '')
  assert.ok(parse('500 users and 2m users').issue)
  for (const patch of [{ users: 1e5 }, { posts: 0 }, { budget: 100.5 }, { active: Infinity }])
    assert.ok(invalid({ ...b, ...patch }))
  for (const opt of [starter, ...[0, 1, 2].map((i) => plan(b, i))]) assert.ok(valid(opt))
  for (const patch of [{ threshold: 0 }, { mode: 'bad' }, { read: 0 }, { protect: undefined }])
    assert.ok(!valid({ ...d, ...patch }))
})
test('An hour holds exactly the offered posts, with no extra work at review', () => {
  for (const n of [100, 721, 100000, 1999999]) {
    const { frames, end } = simulate({ ...b, posts: n }, d)
    assert.equal(frames.length, 721)
    assert.equal(
      frames.reduce((a, f) => a + f.posts, 0),
      n,
    )
    assert.equal(end.requests, 0)
    assert.equal(end.posts, 0)
  }
})
test('The celebrity cutoff switches from writes to reads at the boundary', () => {
  assert.equal(fan(d.threshold - 1, d), 'Push')
  assert.equal(fan(d.threshold, d), 'Pull')
  assert.equal(simulate(b, starter).end.fanWrites, 260002400)
  assert.equal(reference.end.fanWrites, 50000480)
  assert.equal(simulate(b, { ...d, mode: 'Pull' }).end.fanWrites, 0)
  assert.equal(simulate(b, { ...d, activeOnly: false }).end.fanWrites, 250002400)
})
test('Reference plans replay the PRD comparison and report all nine objectives', () => {
  assert.deepEqual(
    [0, 1, 2].map((i) => {
      const r = simulate(b, plan(b, i))
      return [r.credits, r.p95, r.ack, r.pass]
    }),
    [
      [1259, 4687, 717, 2],
      [5950, 111, 1622, 0],
      [4792, 201, 119, 5],
    ],
  )
  assert.deepEqual(reference.targets, Array(9).fill(true))
  assert.equal(reference.maxLag, 35)
  assert.equal(reference.end.likes, 5042952)
  assert.equal(simulate({ ...b, budget: 4791 }, d).pass, 4)
})
test('Every workload conserves reaction counts even under combined disruptions', () => {
  assert.equal(workloads.length, 8)
  for (const w of workloads)
    for (const faults of [[], incidents])
      for (const spec of [starter, d]) {
        const result = simulate(b, spec, w, faults)
        let prev = 0
        for (const f of result.frames) {
          assert.ok(f.reach >= prev && f.reach <= b.active && f.likes <= f.reach)
          prev = f.reach
          assert.equal(f.likes - f.lost + f.duplicates, f.counter + f.pending)
          assert.ok(f.backlog >= 0 && f.pending >= 0 && f.notifications >= 0)
        }
      }
})
test('Retry protection and durable writes have independent effects', () => {
  const retry = simulate(b, { ...d, dedup: false }, 'Viral post', ['Retry storm']).end
  assert.ok(retry.duplicates > 0 && retry.lost === 0)
  const drop = simulate(b, { ...d, durable: false }, 'Viral post', ['Broker outage']).end
  assert.ok(drop.lost > 0 && drop.duplicates === 0)
  const combo = simulate(b, d, 'Viral post', ['Cache failure', 'Alert outage'])
  assert.ok(combo.end.notifications > 0 && combo.frames[200].feed > reference.frames[200].feed)
  assert.equal(reference.end.notifications, 0)
})
test('Revocation blocks access even with stale replicas, but slow cleanup still fails', () => {
  const r = simulate(b, d, 'Viral post', ['Delayed purge'])
  assert.equal(r.end.unsafe, 0)
  assert.equal(r.targets[6], false)
  assert.equal(removal(b, d).cleanup, 33)
  assert.ok(simulate(b, { ...d, deletion: 'Invalidation' }).end.unsafe > 0)
  assert.equal(reference.frames[540].copies, 6)
  assert.equal(reference.frames[547].copies, 0)
})
test('Cheaper variant is retested and never mutates its parent', () => {
  const copy = structuredClone(d)
  const result = simulate(b, optimize(b, d))
  assert.deepEqual(
    [result.pass, result.credits, result.p95, result.ack, result.deletion.cleanup],
    [5, 3806, 280, 171, 49],
  )
  assert.equal(cost(d) - result.credits, 986)
  assert.deepEqual(copy, d)
  assert.equal(optimize({ ...b, budget: 101 }, d), undefined)
})
test('Ranking explains every slot, rotating voices increases creator exposure', () => {
  const s = seed()
  for (const rule of ranking) {
    const rows = rank(s, { ...d, rank: rule, limit: false })
    for (const x of rows)
      assert.equal(
        x.score,
        x.points.reduce((a, n) => a + n, 0),
      )
    assert.equal(new Set(rows.map((x) => x.p.id)).size, s.posts.length)
  }
  assert.deepEqual(exposure(s, d), {
    creators: 5,
    breadth: 3,
    small: 3,
    ids: [481, 482, 480, 479, 475],
  })
  assert.ok(exposure(s, starter).creators < 4)
})
test('Graph traversals stop at cycles and respect blocking', () => {
  const s = seed()
  assert.deepEqual(paths(s, 1).get(3), [1, 2, 3])
  assert.deepEqual(new Set(paths(s, 1, true).keys()), new Set(paths(s, 1).keys()))
  const banned = follow(s, 0, true)
  assert.ok(!paths(banned, 1).has(0))
  assert.ok(!allowed(banned, s.posts[0]))
  assert.equal(follow(banned, 0), banned)
})
test('An old bookmark, repost and comment cannot bypass private or deleted access', () => {
  const s = seed()
  assert.equal(mutate(s, 482, 'Delete'), s)
  const practice = mutate(mutate(mutate(s, 482, 'Bookmark'), 482, 'Repost'), 482, 'Comment', 'Hi')
  assert.equal(rank(practice, d, 'Bookmarks').length, 1)
  const restricted = mutate({ ...practice, me: 0 }, 482, 'Edit', 'Updated', -1, 'Followers')
  const reader = follow({ ...restricted, me: 1 }, 0)
  for (const tab of ['For you', 'Bookmarks', 'Reposts'])
    assert.ok(!rank(reader, d, tab).some((x) => x.p.id === 482))
  assert.equal(mutate(reader, 482, 'Like'), reader)
  const gone = mutate(restricted, 482, 'Delete')
  const post = gone.posts.find((p) => p.id === 482)
  assert.ok(
    post.deleted &&
      !post.caption &&
      !post.comments.length &&
      !post.shares.length &&
      !post.saved.length,
  )
  assert.equal(allowed(gone, post), false)
})
test('Each account toggles a single reaction, comments link to their parent', () => {
  const s = seed()
  const like = mutate(s, 482, 'Like')
  assert.deepEqual(like.posts[0].likes, [1])
  assert.deepEqual(mutate(like, 482, 'Like').posts[0].likes, [])
  const reply = mutate(mutate(like, 482, 'Comment', 'one'), 482, 'Comment', 'two', 0)
  assert.equal(reply.posts[0].comments[1].parent, 0)
  assert.equal(s.posts[0].comments.length, 0)
})
test('Mission evidence needs a prediction, SQL and the four earlier records', () => {
  const v = create(b, d)
  assert.match(gate(v), /Predict/)
  v.picks.fill(0)
  assert.match(gate(v), /feed SQL/)
  v.proofs = v.proofs.map((_, i) => ({
    key: proofKey(i),
    version: 'test',
    queries: [],
    rows: [],
    ms: [],
  }))
  assert.equal(gate(v), '')
  v.mission = 4
  assert.match(gate(v), /Record/)
  v.records.fill(d)
  assert.equal(gate(v), '')
  assert.ok(gate({ ...v, d: starter }))
})
test('Corrupt local saves are skipped and storage failure is recoverable', (t) => {
  const mock = {
    getItem(k) {
      return this[k]
    },
    setItem(k, v) {
      this[k] = v
    },
    'benchrift.ripple.1.bad': '{',
  }
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: mock })
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'localStorage', old)
    else delete globalThis.localStorage
  })
  const v = create(b, d)
  assert.equal(save(v), true)
  assert.deepEqual(
    recent().map((x) => x.id),
    [v.id],
  )
  save({ ...v, d: { ...d, read: -1 } })
  assert.equal(recent().length, 0)
  mock.setItem = () => {
    throw Error('quota')
  }
  assert.equal(save(v), false)
})
