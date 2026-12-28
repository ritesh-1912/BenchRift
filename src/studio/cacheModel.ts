import { validCache, type CachePolicy } from './cachePolicy.ts'
import type { Trace, Span } from './tracing.ts'

export const sku = (key: number) => 'SKU-' + (1042 + key)
export const price = (key: number, v: number) => 4999 + (key % 17) * 100 - (v % 2 === 0 ? 1000 : 0)
export const kb = (k: number) => 16 + ((k + 1) % 3) * 8
export const pct = (n: number) => +n.toFixed(2) + '%'
export const stores = ['Shared', 'Server A', 'Server B', 'Server C']
export type Action = {
  at: number
  k: number
  type: 'Expire' | 'Remove' | 'Refresh' | 'Change price' | 'Flush' | 'Crash writer'
}
export type CustomCache = { name: string; at: number[]; capacity: number; hits: number }
export type Entry = {
  k: number
  node: number
  at: number
  until: number
  v: number
  last: number
  count: number
}
export type Event = {
  at: number
  k: number
  node: number
  label: string
  v?: number
  entry?: Entry
  drop?: boolean
  db?: boolean
  touch?: boolean
}
export type Visit = {
  id: number
  k: number
  node: number
  at: number
  end: number
  source: string
  v: number
  truth: number
  job?: number
  checkout?: string
  stock?: number
}
export type Read = {
  id: number
  k: number
  node: number
  at: number
  start: number
  end: number
  v: number
  purpose: string
  failed: boolean
  duplicate: boolean
  joined: number
}
export type Input = { lesson: number; p: CachePolicy; actions: Action[]; custom?: CustomCache }
type Task = { time: number; seq: number; go: () => void }
// Events at the same millisecond run in insertion order. Only simultaneous
// lookups that have actually started get a snapshot of the database version.
class Clock {
  pending: Task[] = []
  seq = 0
  now = 0
  before(a: Task, b: Task) {
    return a.time < b.time || (a.time === b.time && a.seq < b.seq)
  }
  add(time: number, go: () => void) {
    const a = this.pending,
      item = { time, go, seq: this.seq++ }
    let i = a.length
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (!this.before(item, a[parent])) break
      a[i] = a[parent]
      i = parent
    }
    a[i] = item
  }
  run() {
    const a = this.pending
    while (a.length) {
      const task = a[0],
        end = a.pop()!
      if (a.length) {
        let i = 0
        while (2 * i + 1 < a.length) {
          let child = 2 * i + 1
          if (child + 1 < a.length && this.before(a[child + 1], a[child])) child++
          if (!this.before(a[child], end)) break
          a[i] = a[child]
          i = child
        }
        a[i] = end
      }
      this.now = task.time
      task.go()
    }
  }
}
function mix(i: number) {
  return ((Math.imul(i, 1664525) + 1013904223) >>> 0) / 4294967296
}
export function arrivals(c: number, custom?: CustomCache) {
  const rows: { at: number; k: number }[] = []
  if (custom) return custom.at.map((at, i) => ({ at, k: i % 4 === 0 ? 0 : 1 + ((i * 7) % 30) }))
  for (let t = 0; t < 6000; t += 10) {
    if (c === 2) {
      for (let j = 0; j < 10; j++) {
        const idx = t + j
        rows.push({ at: t, k: j < 9 ? (t < 3000 ? 0 : 8000) + (idx % 23) : 100 + idx })
      }
    } else if (c === 1 || c === 3) {
      if (t % 50 === 0) rows.push({ at: t, k: 0 })
    } else if (t === 2000) {
      for (let i = 0; i < 1000; i++) rows.push({ at: t, k: c === 4 && i < 10 ? 1 : 0 })
    } else {
      const n = t < 2000 ? 5 : t < 3000 ? 100 : 10
      for (let j = 0; j < n; j++) {
        const i = rows.length
        rows.push({
          at: t,
          k: i % 5 === 0 ? 0 : i % 25 === 1 ? (i * 71) % 1000 : 1 + ((i * 31) % 59),
        })
      }
    }
  }
  return rows
}
type Pending = { job: Read; clients: Visit[]; dest: Set<number>; scope: string }
export function simulateCache(input: Input) {
  const { lesson: c, p, custom, actions } = input
  if (!validCache(p) || c < 0 || c > 4) throw Error('Check the cache policy.')
  const clock = new Clock(),
    schedule = (t: number, go: () => void) => clock.add(t, go)
  const reads: Read[] = [],
    visits: Visit[] = [],
    events: Event[] = []
  const layers = p.topology === 'Shared' ? [0] : p.topology === 'Local' ? [1, 2, 3] : [0, 1, 2, 3]
  const locals = p.topology !== 'Shared',
    both = p.topology === 'Local + shared'
  const size = custom ? 32 : c === 2 ? 10000 : c === 1 || c === 3 ? 16 : 1000
  const db = new Map<number, number>(),
    known = new Map<number, number>(),
    writes = new Map<number, number>()
  const version = (k: number) => db.get(k) ?? 17
  const mem = new Map<number, Entry>(),
    loc = (k: number, node: number) => k * 4 + node
  const flights = new Map<string, Pending>(),
    inFlight = new Map<number, number>()
  const service = p.timing ? Math.max(1, Math.ceil(p.timing.index)) : 100
  const hit = p.timing ? Math.max(1, Math.ceil(p.timing.cache)) : 5
  const slots = custom ? Math.max(1, Math.floor(custom.capacity / 10)) : 100
  const free = Array<number>(slots).fill(0)
  let used = 0,
    peak = 0,
    evicted = 0,
    refused = 0,
    prevented = 0,
    failed = false,
    epoch = 0,
    lost = 0
  let inventory = 2,
    incorrect = 0,
    oversold = 0,
    staleFills = 0,
    latestRecovery = 0
  const limit = p.memory * 1024
  const log = (k: number, node: number, label: string, extra: Partial<Event> = {}) =>
    events.push({ at: clock.now, k, node, label, ...extra })
  function remove(e: Entry, why: string) {
    if (mem.delete(loc(e.k, e.node))) {
      used -= kb(e.k)
      log(e.k, e.node, why, { drop: true })
    }
  }
  function victim() {
    const all = [...mem.values()]
    if (p.eviction === 'Random')
      return all[Math.floor(mix(Math.imul(evicted + p.seed, 9973)) * all.length)]
    const rank = (e: Entry) =>
      e.until <= clock.now
        ? -Infinity
        : p.eviction === 'LRU'
          ? e.last
          : p.eviction === 'LFU'
            ? e.count
            : e.at
    return all.reduce((a, b) => (rank(b) < rank(a) || (rank(b) === rank(a) && b.at < a.at) ? b : a))
  }
  function put(k: number, node: number, v: number, why: string, seed = false) {
    const id = loc(k, node),
      old = mem.get(id)
    if (p.guard && v < Math.max(known.get(id) ?? 0, old?.v ?? 0)) {
      prevented++
      log(k, node, 'Older fill refused', { v })
      return false
    }
    if (!old && used + kb(k) > limit) {
      if (p.eviction === 'No eviction') {
        refused++
        log(k, node, 'Full · not cached', { v })
        return false
      }
      while (used + kb(k) > limit) {
        const e = victim()
        remove(
          e,
          'Evicted · ' +
            p.eviction +
            ' for ' +
            sku(k) +
            ' · ' +
            e.count +
            ' hits · last use ' +
            e.last +
            ' ms',
        )
        evicted++
      }
    }
    if (!old) used += kb(k)
    peak = Math.max(peak, used)
    const factor =
      1 +
      (p.jitter / 100) *
        (mix(Math.imul(k + 1, 2654435761) ^ Math.imul(p.seed, 7919) ^ clock.now) - 0.5) *
        2
    const entry: Entry = {
      k,
      node,
      v,
      at: clock.now,
      until: clock.now + Math.max(1, Math.round(p.ttl * factor)),
      count: 0,
      last: clock.now,
    }
    if (!seed && v < version(k)) staleFills++
    mem.set(id, entry)
    log(k, node, why, { entry: { ...entry }, v })
    return true
  }
  // Memory is a total budget across copies. Populate in key order.
  const initial = custom ? Math.min(size, Math.round((size * custom.hits) / 100)) : size
  for (let k = 0; k < initial; k++) {
    if (used + kb(k) * layers.length > limit) break
    for (const node of layers) put(k, node, 17, 'Initial copy', true)
  }
  function invalidate(k: number, node: number, v: number) {
    const id = loc(k, node)
    known.set(id, Math.max(known.get(id) ?? 0, v))
    const e = mem.get(id)
    if (e && e.v < v) remove(e, 'Invalidated by v' + v)
    else log(k, node, 'Update received', { v })
  }
  function change(k: number) {
    const v = (writes.get(k) ?? version(k)) + 1
    writes.set(k, v)
    const ticket = epoch
    const commit = () => {
      if (ticket !== epoch) {
        lost++
        log(k, -1, 'Pending write lost', { v })
        return
      }
      if (v <= version(k)) return
      db.set(k, v)
      log(k, -1, 'Database committed', { db: true, v })
      for (const node of layers) {
        if (p.write === 'Write-through') {
          invalidate(k, node, v)
          put(k, node, v, 'Write-through')
        } else if (p.invalidate === 'Explicit') invalidate(k, node, v)
        else if (p.invalidate === 'Event channel') {
          const missed = (c === 3 || c === 4) && node === 3 && !custom
          schedule(clock.now + p.lag, () => {
            if (missed) {
              log(k, node, 'Message missed', { v })
              if (p.replay) schedule(clock.now + 200, () => invalidate(k, node, v))
            } else invalidate(k, node, v)
          })
        }
      }
    }
    if (p.write === 'Write-behind') {
      for (const node of layers) put(k, node, v, 'Write acknowledged')
      log(k, -1, 'Persistence queued', { v })
      schedule(clock.now + p.delay, commit)
    } else commit()
  }
  function reply(r: Visit, v: number, delay: number) {
    const finish = () => {
      r.v = v
      r.truth = version(r.k)
      r.end = clock.now
    }
    if (delay) schedule(clock.now + delay, finish)
    else finish()
  }
  function query(k: number, node: number, why: string, r?: Visit, retry = false) {
    const scope = k + '-' + (p.coordinate ? 'all' : node),
      running = flights.get(scope)
    if (
      (p.share || p.coordinate) &&
      running &&
      (!p.coordinate || clock.now - running.job.at < p.lease)
    ) {
      if (r) {
        running.clients.push(r)
        r.job = running.job.id
        r.source = 'Shared wait'
        running.job.joined++
      }
      running.dest.add(node)
      return
    }
    let slot = 0
    for (let i = 1; i < slots; i++) if (free[i] < free[slot]) slot = i
    const start = Math.max(clock.now, free[slot])
    const duration = service * (!custom && c === 4 && start >= 2000 && start < 2700 ? 2 : 1)
    free[slot] = start + duration
    const count = inFlight.get(k) ?? 0
    const job: Read = {
      id: reads.length,
      k,
      node,
      at: clock.now,
      start,
      end: start + duration,
      v: 0,
      purpose: why,
      failed: false,
      duplicate: count > 0,
      joined: 0,
    }
    inFlight.set(k, count + 1)
    reads.push(job)
    const active: Pending = { job, scope, clients: r ? [r] : [], dest: new Set([node]) }
    if (r) {
      r.job = job.id
      r.source = p.read === 'Read-through' ? 'Cache loader' : 'API loader'
    }
    flights.set(scope, active)
    schedule(start, () => {
      job.v = version(k)
      if (!custom && c === 4 && k === 1 && start >= 2000 && !failed) {
        job.failed = true
        failed = true
      }
    })
    schedule(job.end, () => {
      if (flights.get(scope) === active) flights.delete(scope)
      inFlight.set(k, inFlight.get(k)! - 1)
      if (job.failed) {
        log(k, node, 'Refresh failed', { v: job.v })
        if (p.retry && !retry) {
          schedule(Math.max(clock.now + 10, p.coordinate ? job.at + p.lease : 0), () => {
            log(k, node, 'Retry refresh')
            if (!active.clients.length) query(k, node, 'Retry', undefined, true)
            for (const client of active.clients) query(k, client.node, 'Retry', client, true)
          })
        } else
          for (const client of active.clients) {
            client.source = 'Refresh failed'
            reply(client, 0, client.at === clock.now ? 1 : 0)
          }
        return
      }
      const targets = both ? new Set([0, ...active.dest]) : active.dest
      if (why === 'Warm' && locals) for (const n of layers) targets.add(n)
      const obsolete = p.guard && [...targets].some((n) => (known.get(loc(k, n)) ?? 0) > job.v)
      for (const n of targets)
        put(k, n, job.v, why + ' · ' + (p.read === 'Read-through' ? 'cache' : 'API') + ' fill')
      for (const client of active.clients) {
        if (obsolete && !retry) query(k, client.node, 'Recheck', client, true)
        else reply(client, job.v, client.at === clock.now ? 1 : 0)
      }
      if (!custom && c === 4 && job.at >= 2000 && job.at < 3000)
        latestRecovery = Math.max(latestRecovery, clock.now)
    })
  }
  function request(k: number) {
    const id = visits.length + 1,
      node = locals ? 1 + ((id - 1) % 3) : 0
    const r: Visit = { id, k, node, at: clock.now, end: 0, v: 0, truth: 0, source: '' }
    visits.push(r)
    const local = mem.get(loc(k, node)),
      shared = both ? mem.get(loc(k, 0)) : undefined
    const entry =
      local && local.until > clock.now
        ? local
        : shared && shared.until > clock.now
          ? shared
          : (local ?? shared)
    const remaining = entry ? entry.until - clock.now : 0
    if (entry && (remaining > 0 || remaining + p.stale > 0)) {
      entry.count++
      entry.last = clock.now
      log(k, entry.node, 'Hit', { touch: true, v: entry.v })
      r.source = remaining <= 0 ? 'Grace period' : stores[entry.node] + ' hit'
      if (entry.node !== node && remaining > 0) {
        const saved = mem.get(loc(k, node))
        if (!saved || saved.v !== entry.v || saved.until <= clock.now) {
          put(k, node, entry.v, 'Local copy')
          const copy = mem.get(loc(k, node))
          if (copy) {
            copy.until = Math.min(copy.until, entry.until)
            const last = events.at(-1)?.entry
            if (last) last.until = copy.until
          }
        }
      }
      reply(r, entry.v, hit)
      if (remaining <= 0 || (p.early > 0 && remaining <= p.early)) query(k, node, 'Background')
    } else query(k, node, 'Miss', r)
  }
  function act(a: Action) {
    const { k, type } = a
    if (type === 'Crash writer') {
      epoch++
      log(k, -1, 'Writer stopped')
      return
    }
    if (type === 'Change price') {
      change(k)
      return
    }
    if (type === 'Refresh') {
      query(k, layers[0], 'Manual')
      return
    }
    if (type === 'Flush') {
      for (const e of [...mem.values()]) remove(e, 'Flushed')
      return
    }
    for (const n of layers) {
      const e = mem.get(loc(k, n))
      if (!e) continue
      if (type === 'Expire') {
        e.until = clock.now
        log(k, n, 'Expired', { entry: { ...e }, v: e.v })
      } else remove(e, 'Removed')
    }
  }
  if (!custom && [1, 3, 4].includes(c)) schedule(2050, () => change(0))
  if (!custom && c === 4) schedule(2000, () => act({ type: 'Expire', k: 1, at: 2000 }))
  for (const a of actions) schedule(a.at, () => act(a))
  for (let k = 0; k < Math.min(p.warm, size); k++)
    schedule(Math.max(0, 2000 - p.lead) + Math.floor((k * 1000) / p.pace), () =>
      query(k, layers[0], 'Warm'),
    )
  const rows = arrivals(c, custom)
  for (const row of rows) schedule(row.at, () => request(row.k))
  clock.run()
  // Replay three purchase attempts in timestamp order. Validation reads the
  // authoritative price and reserves stock as one indivisible operation.

  for (const r of visits
    .filter((r) => r.k === 0 && r.at >= 2050 && r.v)
    .slice(0, 3)
    .sort((a, b) => a.end - b.end)) {
    r.stock = inventory
    if (p.verify && r.truth !== r.v) r.checkout = 'Price changed · confirm again'
    else if (p.verify && !inventory) r.checkout = 'Sold out'
    else {
      if (r.truth !== r.v) incorrect++
      if (inventory <= 0) oversold++
      inventory = Math.max(0, inventory - 1)
      r.checkout = r.truth !== r.v ? 'Wrong price charged' : r.stock ? 'Reserved' : 'Oversold'
    }
  }
  const hits = visits.filter((r) => r.source.endsWith('hit') && r.v === r.truth).length
  const errors = visits.filter((r) => !r.v).length
  const stale = visits.filter((r) => r.v && r.v !== r.truth).length
  const late = visits.filter((r) => !r.v || r.end - r.at > 500).length
  const times = visits
    .filter((r) => r.v)
    .map((r) => r.end - r.at)
    .sort((a, b) => a - b)
  const p95 = times[Math.ceil(times.length * 0.95) - 1] ?? 0
  const dup = reads.filter((q) => q.duplicate).length
  const starts = reads.map((q) => q.start).sort((a, b) => a - b)
  let l = 0,
    peakRate = 0
  starts.forEach((v, i) => {
    while (starts[l] <= v - 1000) l++
    peakRate = Math.max(peakRate, i + 1 - l)
  })
  const total = visits.length,
    ratio = (a: number, b: number) => (100 * a) / Math.max(b, 1)
  const post = visits.filter((r) => r.at >= 3000)
  const after = ratio(
    post.filter((r) => r.source.endsWith('hit') && r.v === r.truth).length,
    post.length,
  )
  const outdated = (at: number) =>
    visits.filter((r) => r.at >= at && r.k === 0 && r.v !== r.truth).length
  const recovery = Math.max(0, latestRecovery - 3000)
  const fresh = ratio(hits, total),
    onTime = ratio(total - late, total),
    duplicates = ratio(dup, reads.length)
  const restored = [1, 2, 3].every((n) => {
    const changes = events.filter(
      (e) => e.at <= 2500 && e.k === 0 && e.node === n && (e.entry || e.drop),
    )
    const copy = changes.at(-1)?.entry
    return copy?.v === 18 && copy.until > 2500
  })
  const safe = !errors && !incorrect && !oversold && !lost
  const won =
    !custom &&
    total > 0 &&
    [
      onTime >= 99 && duplicates <= 5 && peakRate <= 1000,
      safe && !staleFills && !outdated(2250) && version(0) > 17,
      after >= 80 && p.memory <= 1,
      locals && !outdated(2500) && version(0) > 17 && restored,
      safe &&
        fresh >= 95 &&
        onTime >= 99 &&
        p95 <= 200 &&
        duplicates <= 1 &&
        recovery <= 5000 &&
        failed &&
        version(0) > 17,
    ][c]
  return {
    input,
    events,
    reads,
    visits,
    size,
    layers,
    end: Math.max(6000, clock.now),
    service,
    hit,
    slots,
    stats: {
      total,
      fresh,
      hits,
      grace: visits.filter((r) => r.source === 'Grace period').length,
      joined: reads.reduce((sum, q) => sum + q.joined, 0),
      stale,
      errors,
      onTime,
      p95,
      after,
      duplicates,
      dup,
      queries: reads.length,
      peakRate,
      peak,
      evicted,
      refused,
      prevented,
      staleFills,
      incorrect,
      oversold,
      lost,
      failed,
      recovery,
      won,
    },
  }
}
export type CacheRun = ReturnType<typeof simulateCache>

export function cacheSnapshot(run: CacheRun, t: number) {
  const mem = new Map<number, Entry>(),
    db = new Map<number, number>(),
    busy = new Set<number>()
  let used = 0,
    hits = 0,
    replies = 0,
    waiting = 0,
    running = 0,
    stale = 0,
    started = 0
  for (const e of run.events) {
    if (e.at > t) break
    const id = e.k * 4 + e.node
    if (e.db) db.set(e.k, e.v!)
    if (e.drop && mem.delete(id)) used -= kb(e.k)
    if (e.entry) {
      if (!mem.has(id)) used += kb(e.k)
      mem.set(id, { ...e.entry })
    }
    if (e.touch) {
      const item = mem.get(id)
      if (item) {
        item.count++
        item.last = e.at
      }
    }
  }
  for (const q of run.reads) {
    if (q.at > t) break
    if (q.start > t) waiting++
    else {
      started++
      if (q.end > t) running++
    }
    if (q.end > t) busy.add(q.k)
  }
  for (const r of run.visits) {
    if (r.at > t) break
    if (r.end > t) continue
    replies++
    if (r.v !== r.truth) {
      if (r.v) stale++
    } else if (r.source.endsWith('hit')) hits++
  }
  return { mem, db, busy, used, hits, replies, waiting, running, stale, started }
}
export type Snapshot = ReturnType<typeof cacheSnapshot>
export function cacheTrace(run: CacheRun, r: Visit): Trace {
  const spans: Span[] = []
  const add = (
    key: string,
    name: string,
    start: number,
    end: number,
    kind: Span['kind'],
    detail: string,
  ) => {
    if (start < end)
      spans.push({
        key,
        name,
        start,
        end,
        kind,
        detail,
        critical: true,
        parent: key === 'root' ? undefined : 'root',
      })
  }
  add('root', sku(r.k), r.at, r.end, 'service', r.source + ' · ' + (r.v ? 'v' + r.v : 'No reply'))
  if (r.job === undefined) add('hit', r.source, r.at, r.end, 'service', 'Returned the saved copy.')
  else {
    const j = run.reads[r.job]

    add(
      'retry',
      j.purpose === 'Recheck' ? 'Version check' : 'Retry wait',
      r.at,
      j.at,
      'retry',
      'Earlier work could not supply the requested value.',
    )
    add(
      'wait',
      'Database queue',
      Math.max(r.at, j.at),
      j.start,
      'wait',
      'All database slots occupied.',
    )
    add(
      'read',
      r.source === 'Shared wait' ? 'Shared read' : 'Database read',
      Math.max(j.start, r.at),
      j.end,
      'query',
      'Read #' +
        (j.id + 1) +
        ' · ' +
        j.joined +
        ' joined · ' +
        (j.failed ? 'failed' : 'snapshot v' + j.v),
    )
    add(
      'handoff',
      'Shared reply',
      j.end,
      r.end,
      'service',
      'The caller arrived just as the shared read finished.',
    )
  }
  return { id: r.id, start: r.at, end: r.end, spans, error: !r.v, broken: false }
}
