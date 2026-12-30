import { exposure, seed, ranking } from './feed.ts'
export const official = {
  users: 50000000,
  active: 10000000,
  posts: 100000,
  followers: 10000000,
  budget: 6000,
}
export type Brief = typeof official
export const fields = {
  users: ['Registered users', 10000, 500000000],
  active: ['Active users', 1000, 100000000],
  posts: ['Posts per hour', 100, 2000000],
  followers: ['Celebrity followers', 1000, 100000000],
  budget: ['Credits', 100, 50000],
} as const
export const keys = Object.keys(fields) as (keyof Brief)[]
export function invalid(b: Brief) {
  for (const k of keys) {
    const [title, min, max] = fields[k]
    if (!b || !Number.isSafeInteger(b[k]) || b[k] < min || b[k] > max)
      return title + ' must be an integer from ' + fmt(min) + ' to ' + fmt(max) + '.'
  }
  return b.active > b.users || b.followers > b.users
    ? 'Active users and followers cannot exceed registrations.'
    : ''
}
export function parse(s: string) {
  const found: Partial<Brief> = {}
  let issue = ''
  for (const [, n, u, w] of s
    .toLowerCase()
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .matchAll(
      /(?:^|[^\w.])(-?\d+(?:\.\d+)?)\s*(m|million|k|thousand)?\s*((?:daily )?active users?|(?:registered )?users?|(?:celebrity )?followers?|posts?|credits?)\b/g,
    )) {
    const k = w.includes('active')
      ? 'active'
      : (keys.find((k) => w.includes(k.slice(0, -1))) ?? 'budget')
    const value = +n * (u?.startsWith('m') ? 1e6 : u ? 1000 : 1)
    if (found[k] !== undefined && found[k] !== value)
      issue = 'Give one number for ' + fields[k][0] + '.'
    found[k] = value
  }
  return { found, issue }
}
const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })
export const fmt = (n: number) => (Number.isFinite(n) ? number.format(n) : 'Pending')
export const compact = (n: number) =>
  n >= 1e6 ? fmt(n / 1e6) + 'M' : n >= 1000 ? fmt(n / 1000) + 'K' : fmt(n)
export const clock = (tick: number) =>
  [20 + Math.floor(tick / 720), Math.floor(tick / 12) % 60, Math.floor(tick % 12) * 5]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
export const events = [
  [0, 'Published'],
  [24, 'Shared'],
  [60, 'Celebrity'],
  [96, 'Trending'],
  [144, 'Hot key'],
  [216, 'Cold cache'],
  [300, 'Alerts'],
  [360, 'Retries'],
  [420, 'Edited'],
  [480, 'Private'],
  [540, 'Deleted'],
  [720, 'Review'],
] as const
export const workloads = [
  'Viral post',
  'Weekday',
  'Celebrity news',
  'Sports final',
  'Breaking news',
  'Alert storm',
  'Regional outage',
  'Mass deletion',
] as const
export type Load = (typeof workloads)[number]
export const incidents = [
  'Cache failure',
  'Slow fan-out',
  'Hot shard',
  'Broker outage',
  'Retry storm',
  'Slow ranking',
  'Region down',
  'Delayed purge',
  'Alert outage',
] as const
export type Fault = (typeof incidents)[number]
export const modes = ['Push', 'Pull', 'Hybrid'] as const
export const counters = ['Direct', 'Sharded', 'Buffered', 'Event-driven'] as const
export const deletes = [
  'Database only',
  'Soft delete',
  'Invalidation',
  'Versioned',
  'Guard + purge',
] as const
export const plans = ['Economy', 'Performance', 'Intelligent Hybrid']
export const settings = {
  threshold: ['Celebrity threshold', 1000, 10000000, 1000],
  workers: ['Feed workers', 1, 40, 1],
  batch: ['Write batch', 50, 1000, 50],
  read: ['Read workers', 1, 32, 1],
  shards: ['Counter shards', 1, 32, 1],
  flush: ['Flush interval (s)', 5, 60, 5],
  retries: ['Retry rate (%)', 0, 40, 1],
  tolerance: ['Counter lag limit (s)', 5, 120, 5],
  engagement: ['Engagement', 0, 100, 5],
  freshness: ['Freshness', 0, 100, 5],
  relationship: ['Relationship', 0, 100, 5],
  interest: ['Interest', 0, 100, 5],
  diversity: ['Diversity', 0, 100, 5],
  topic: ['Favorite topic', 0, 5, 1],
  purge: ['Cleanup workers', 1, 20, 1],
  alerts: ['Alert workers', 1, 16, 1],
  rankers: ['Ranking workers', 1, 20, 1],
  ttl: ['Cache lifetime (s)', 30, 600, 30],
} as const
export const switches = {
  activeOnly: 'Active followers only',
  cache: 'Feed cache',
  protect: 'Collapse cache misses',
  dedup: 'Unique reaction IDs',
  durable: 'Durable events',
  limit: 'Rotate creators',
  group: 'Group alerts',
  replica: 'Regional backup',
}
export type Num = keyof typeof settings
export type Flag = keyof typeof switches
export const nums = Object.keys(settings) as Num[],
  flags = Object.keys(switches) as Flag[]
export type Design = Record<Num, number> &
  Record<Flag, boolean> & {
    mode: (typeof modes)[number]
    counter: (typeof counters)[number]
    deletion: (typeof deletes)[number]
    rank: (typeof ranking)[number]
  }
export function valid(d: Design) {
  return (
    !!d &&
    modes.includes(d.mode) &&
    counters.includes(d.counter) &&
    deletes.includes(d.deletion) &&
    ranking.includes(d.rank) &&
    flags.every((k) => typeof d[k] === 'boolean') &&
    nums.every((k) => {
      const [, a, b, c] = settings[k]
      return Number.isSafeInteger(d[k]) && d[k] >= a && d[k] <= b && (d[k] - a) % c === 0
    })
  )
}
export const starter: Design = {
  threshold: 100000,
  workers: 4,
  batch: 250,
  read: 4,
  shards: 1,
  flush: 10,
  retries: 8,
  tolerance: 15,
  engagement: 30,
  freshness: 25,
  relationship: 20,
  interest: 15,
  diversity: 10,
  topic: 0,
  purge: 1,
  alerts: 2,
  rankers: 3,
  ttl: 300,
  activeOnly: false,
  cache: true,
  protect: false,
  dedup: false,
  durable: false,
  limit: false,
  group: false,
  replica: false,
  mode: 'Push',
  counter: 'Direct',
  deletion: 'Database only',
  rank: 'Popularity',
}
export function plan(b: Brief, i: number): Design {
  const read = Math.min(28, Math.max(2, Math.ceil(b.active / 1000000))),
    workers = Math.min(32, Math.max(2, Math.ceil(b.posts / 12500)))
  if (!i)
    return {
      ...starter,
      mode: 'Pull',
      rank: 'Latest',
      cache: false,
      workers: 1,
      read: 3,
      deletion: 'Soft delete',
    }
  if (i === 1)
    return {
      ...starter,
      workers: 20,
      batch: 500,
      read: 14,
      rankers: 10,
      shards: 12,
      alerts: 8,
      dedup: true,
      protect: true,
      replica: true,
      counter: 'Sharded',
      deletion: 'Invalidation',
      purge: 4,
    }
  return {
    ...starter,
    mode: 'Hybrid',
    counter: 'Event-driven',
    rank: 'Hybrid',
    deletion: 'Guard + purge',
    workers,
    read,
    shards: 8,
    tolerance: 40,
    batch: 500,
    purge: 6,
    alerts: 5,
    rankers: 8,
    activeOnly: true,
    protect: true,
    dedup: true,
    durable: true,
    limit: true,
    group: true,
    replica: true,
  }
}
export const cost = (d: Design) =>
  290 +
  d.workers * 62 +
  d.read * 95 +
  d.rankers * 115 +
  d.shards * 46 +
  d.purge * 75 +
  d.alerts * 78 +
  flags.filter((k) => d[k]).length * 116
export const surfaces = ['Feeds', 'Search', 'Media', 'Reposts', 'Notifications', 'Replicas']
export function removal(b: Brief, d: Design, mult = 1) {
  const guarded = d.deletion === 'Guard + purge' || d.deletion === 'Versioned'
  const times = surfaces.map((_, i) => {
    const factor = [1, 0.22, 0.65, 0.83, 0.4, 0.72][i]
    const sec = Math.ceil((b.active * factor * mult) / (d.purge * 52000))
    return d.deletion === 'Database only'
      ? i === 3
        ? 3600
        : d.ttl
      : d.deletion === 'Soft delete'
        ? d.ttl
        : d.deletion === 'Versioned'
          ? Math.max(d.ttl, sec)
          : sec
  })
  return { guarded, times, cleanup: Math.max(...times), block: guarded ? 0 : Math.max(...times) }
}
export const fan = (n: number, d: Design) =>
  d.mode === 'Hybrid' ? (n >= d.threshold ? 'Pull' : 'Push') : d.mode
const clamp = (x: number) => Math.max(0, Math.min(1, x))
const sample = seed()
function percentile(rows: { ms: number; n: number }[]) {
  let left = rows.reduce((a, r) => a + r.n, 0) * 0.95
  for (const r of rows.sort((a, b) => a.ms - b.ms)) if ((left -= r.n) <= 0) return r.ms
  return 0
}
// A tick is five simulated seconds. Cohorts let an entire hour fit in 721 samples.
export function simulate(b: Brief, d: Design, load: Load = 'Viral post', faults: Fault[] = []) {
  const light = load === 'Weekday',
    outage = load === 'Regional outage'
  const factor = [1, 0.25, 1.3, 1.6, 1.8, 1, 1, 1][workloads.indexOf(load)]
  const fault = (x: Fault) => faults.includes(x)
  const deletion = removal(
    b,
    d,
    (load === 'Mass deletion' ? 6 : 1) * (fault('Delayed purge') ? 5 : 1),
  )
  const push = fan(b.followers, d) === 'Push'
  const normal = fan(2500, d) === 'Push'
  const audience = Math.round(b.followers * (d.activeOnly ? b.active / b.users : 1))
  const credits = cost(d),
    fair = exposure(sample, d)
  const reads: { ms: number; n: number }[] = [],
    writes: { ms: number; n: number }[] = []
  let backlog = 0,
    offered = 0,
    fresh = 0,
    fanWrites = 0,
    reach = 0,
    impressions = 0,
    likes = 0,
    lost = 0,
    duplicates = 0,
    counter = 0,
    pending = 0,
    maxLag = 0,
    notifications = 0,
    alertPeak = 0,
    alertRecovery = 0,
    unsafe = 0,
    peak = 0
  let lastEmpty = 0
  const frames = Array.from({ length: 721 }, (_, t) => {
    const viral = !light && t >= 60 && t < 480
    const interest =
      t >= 540
        ? 0
        : t >= 480
          ? 0.004
          : viral
            ? t < 96
              ? 0.5
              : t < 144
                ? 0.92
                : t < 240
                  ? 1
                  : t < 360
                    ? 0.65
                    : 0.36
            : t >= 24
              ? 0.015
              : 0.001
    const cold = fault('Cache failure') || (t >= 216 && t < 252)
    const region = fault('Region down') || (outage && t >= 120 && t < 300)
    const online = region && !d.replica ? 0.45 : 1
    const rate = (interest * factor * b.active) / 1e7
    const posts =
      t === 720 ? 0 : Math.round(((t + 1) * b.posts) / 720) - Math.round((t * b.posts) / 720)
    const requests = t === 720 ? 0 : Math.round((b.active / 1500 + rate * 70000) * 5)
    const hit = !d.cache
      ? 0
      : cold
        ? d.protect
          ? 0.68
          : 0.06
        : Math.min(0.98, 0.78 + d.ttl / 2000)
    const readWork = requests * (1 - hit) * (normal ? 1 : 4) * (push ? 1 : 1.4)
    const readCap = d.read * 12500 * online
    const rankingCap = d.rankers * 54000 * (fault('Slow ranking') ? 0.3 : 1) * online
    const feed = Math.round(
      32 +
        (80 * readWork) / readCap +
        ((58 * requests) / rankingCap) * (d.rank === 'Hybrid' ? 1 : 0.55) +
        (d.deletion === 'Guard + purge' ? 8 : 0),
    )
    const incoming = posts * 2500 + (t === 60 && !light ? b.followers : t === 0 ? 2400 : 0)
    const refs =
      (normal ? posts * 2500 : 0) * (d.activeOnly ? b.active / b.users : 1) +
      (t === 60 && !light && push
        ? audience
        : t === 0 && fan(2400, d) === 'Push'
          ? 2400 * (d.activeOnly ? b.active / b.users : 1)
          : 0)
    const added = Math.round(refs),
      capacity = Math.floor(d.workers * d.batch * 50 * online * (fault('Slow fan-out') ? 0.1 : 1))
    const late = added - Math.min(added, Math.max(0, capacity - backlog))
    backlog = Math.max(0, backlog + added - capacity)
    peak = Math.max(peak, backlog)
    fanWrites += added
    offered += incoming
    const misses = Math.min(
      incoming,
      Math.round(late * (d.activeOnly ? b.users / b.active : 1)) +
        (feed > 5000 ? Math.max(0, incoming - added) : 0),
    )
    fresh += incoming - misses
    const publish = Math.round(
      22 +
        (posts * 5) / d.workers +
        Math.min(3500, (backlog / capacity) * 180) +
        (d.durable ? 10 : 0),
    )
    reads.push({ ms: feed, n: requests })
    if (posts) writes.push({ ms: publish, n: posts })
    const seen = Math.round(
      rate * 72000 * (0.25 + 0.75 * clamp(capacity / Math.max(1, added))) * clamp(300 / feed),
    )
    impressions += seen
    reach += Math.min(b.active - reach, Math.round(seen * (1 - reach / b.active)))
    const newLikes = Math.min(reach - likes, Math.round(seen * 0.25))
    likes += newLikes
    const broker = fault('Broker outage') || (t >= 300 && t < 306)
    const dropped = broker && !d.durable ? newLikes : 0
    lost += dropped
    const repeat = d.dedup
      ? 0
      : Math.round(
          (newLikes - dropped) *
            (fault('Retry storm') || (t >= 360 && t < 420) ? d.retries / 100 : 0.005),
        )
    duplicates += repeat
    pending += newLikes - dropped + repeat
    const counterCap = Math.floor(
      [3200, 3200 * d.shards, 9500 * d.shards, 6500 * d.shards][counters.indexOf(d.counter)] *
        (fault('Hot shard') ? 0.25 : 1) *
        online,
    )
    const flush = d.counter === 'Buffered' || d.counter === 'Event-driven'
    if ((!flush || t % (d.flush / 5) === 0) && !(broker && d.counter === 'Event-driven')) {
      const take = Math.min(pending, counterCap * (flush ? d.flush / 5 : 1))
      pending -= take
      counter += take
    }
    const lag = pending ? (t - lastEmpty) * 5 : 0
    if (!pending) lastEmpty = t
    maxLag = Math.max(lag, maxLag)
    const notices = Math.ceil(
      (newLikes * (t >= 300 && t < 330 ? 6 : 1) * (load === 'Alert storm' ? 4 : 1)) /
        (d.group ? 12 : 1),
    )
    const drain = fault('Alert outage') || broker ? 0 : d.alerts * 14000
    notifications = Math.max(0, notifications + notices - drain)
    alertPeak = Math.max(alertPeak, notifications)
    if (t >= 306 && notifications) alertRecovery = (t - 305) * 5
    const age = t >= 540 ? (t - 540) * 5 : t >= 480 ? (t - 480) * 5 : -1
    if (age >= 0 && !deletion.guarded) unsafe += deletion.times.filter((s) => age < s).length
    const copies = t < 540 ? 6 : deletion.times.filter((s) => s > age).length
    return {
      t,
      reach,
      impressions,
      likes,
      counter,
      pending,
      lost,
      duplicates,
      lag,
      notifications,
      hit,
      feed,
      publish,
      backlog,
      fanWrites,
      capacity,
      added,
      posts,
      requests,
      newLikes,
      unsafe,
      copies,
      broker,
      cold,
      region,
      viral,
      readCap,
      rankingCap,
      counterCap,
      shares: Math.round(likes * 0.2),
      comments: Math.round(likes * 0.16),
    }
  })
  const end = frames[720],
    p95 = percentile(reads),
    ack = percentile(writes),
    freshness = (fresh * 100) / offered
  const targets = [
    p95 <= 300,
    ack <= 200,
    freshness >= 95,
    lost === 0 && pending === 0,
    !duplicates,
    !unsafe,
    deletion.cleanup <= 60,
    alertRecovery <= 30 && !notifications,
    credits <= b.budget,
  ]
  const why = [
    !targets[2] || !targets[1] || !targets[0]
      ? 'Try Hybrid, larger batches, cache protection and more read workers.'
      : '',
    !d.dedup || !d.durable || lost || duplicates || pending || maxLag > d.tolerance
      ? 'Persist events, deduplicate retries and keep the public counter within its delay limit.'
      : '',
    fair.breadth < 3 || fair.creators < 4 || fair.small < 2
      ? 'Rotate creators and surface at least three topics and two smaller accounts in the first five slots.'
      : '',
    !targets[5] || !targets[6]
      ? 'Guard reads immediately and clear every reference within 60 seconds.'
      : '',
    !targets[7]
      ? 'Group notifications or increase alert workers.'
      : !targets[8]
        ? 'Reduce infrastructure credits.'
        : '',
  ]
  return {
    d,
    frames,
    end,
    credits,
    p95,
    ack,
    freshness,
    maxLag,
    alertPeak,
    peak,
    alertRecovery,
    deletion,
    fair,
    targets,
    why,
    pass: why.filter((x) => !x).length,
  }
}
export type Result = ReturnType<typeof simulate>
export function optimize(b: Brief, d: Design) {
  let best: Design | undefined
  for (const workers of [3, 5, 8])
    for (const read of [5, 8, 10])
      for (const rankers of [4, 7])
        for (const purge of [4, 6]) {
          const x = { ...d, workers, read, rankers, purge }
          if (cost(x) >= cost(best ?? d)) continue
          if (simulate(b, x).pass === 5) best = x
        }
  return best
}
