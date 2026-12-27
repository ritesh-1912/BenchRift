import { EventQueue } from './events.ts'

export const reads = {
  replica: 'Read replica',
  primary: 'Primary',
  session: 'Read your own writes',
  bounded: 'Bounded staleness',
  wait: 'Wait for replication',
}
export const checkouts = {
  unsafe: 'Unsafe checkout',
  atomic: 'Atomic reservation',
  optimistic: 'Optimistic locking',
  lock: 'Pessimistic locking',
}
export type Rule = {
  read: keyof typeof reads
  checkout: keyof typeof checkouts
  bound: number
  deduplicate: boolean
}
export type Workload = {
  stock: number
  buyers: number
  replicas: number
  lag: number
  network: number
  deadline: number
  dev: number
  ashaBuy: number
  devBuy: number
  repeat: boolean
}
export type Cluster = { work: Workload; rule: Rule }
export const original: Rule = {
  read: 'replica',
  checkout: 'unsafe',
  bound: 100,
  deduplicate: false,
}
export const pair: Workload = {
  stock: 1,
  buyers: 2,
  replicas: 2,
  lag: 300,
  network: 0,
  deadline: 500,
  dev: 200,
  ashaBuy: 100,
  devBuy: 100,
  repeat: false,
}
export const cases = {
  pair: { label: 'The Last Pair', work: pair },
  race: { label: 'Simultaneous checkout', work: { ...pair, lag: 0, dev: 0 } },
  crowd: { label: '100 buyers', work: { ...pair, buyers: 100, stock: 10, dev: 0 } },
  retry: { label: 'Repeated requests', work: { ...pair, dev: 250, repeat: true, lag: 450 } },
}
export const buyerName = (id: number) => (id === 1 ? 'Asha' : id === 2 ? 'Dev' : 'Shopper ' + id)
export const dbName = (id: number) => (id ? 'Replica ' + String.fromCharCode(64 + id) : 'Primary')
const int = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max
function validRule(r: Rule) {
  return (
    !!r &&
    typeof r.read === 'string' &&
    Object.hasOwn(reads, r.read) &&
    typeof r.checkout === 'string' &&
    Object.hasOwn(checkouts, r.checkout) &&
    int(r.bound, 0, 2000) &&
    typeof r.deduplicate === 'boolean'
  )
}
export function validCluster(c: Cluster) {
  const w = c?.work
  return (
    !!w &&
    int(w.stock, 1, 100) &&
    int(w.buyers, 2, 500) &&
    int(w.replicas, 1, 5) &&
    int(w.lag, 0, 2000) &&
    int(w.network, 0, 500) &&
    int(w.deadline, 100, 2000) &&
    int(w.dev, 0, 2000) &&
    int(w.ashaBuy, 1, 1000) &&
    int(w.devBuy, 1, 1000) &&
    typeof w.repeat === 'boolean' &&
    validRule(c.rule)
  )
}
type Row = { version: number; stock: number; time: number }
export type Change = { after: number; rule: Rule }
export type Kind =
  | 'Read'
  | 'Wait'
  | 'Refresh'
  | 'Lock'
  | 'Queued'
  | 'Confirmed'
  | 'Sold out'
  | 'Conflict'
  | 'Applied'
  | 'Replay'
  | 'Timeout'
  | 'Retry'
export type Entry = {
  time: number
  kind: Kind
  buyer: number
  db: number
  stock: number
  version: number
  latest: number
  actual: number
  why: string
  repeat: boolean
  stale: boolean
  invalid: boolean
  changed: boolean
}
export type Packet = { db: number; sent: number; due: number; version: number; stock: number }
export type Receipt = { buyer: number; time: number; valid: boolean; repeat: boolean }
export const lagFor = (lag: number, id: number) => (lag ? Math.min(2000, lag + (id - 1) * 200) : 0)

// Time is measured in simulated ms. Copies carry committed versions only.
// At ties finish locks, deliver changes, then read, then attempt checkout.
// A zero-lag update is delivered synchronously with the commit.
export function simulateCluster(cluster: Cluster, changes: Change[] = []) {
  if (
    !validCluster(cluster) ||
    changes.some(
      (a, i) =>
        !int(a.after, -1, 100000) ||
        (i > 0 && a.after <= changes[i - 1].after) ||
        !validRule(a.rule),
    )
  )
    throw Error('Invalid consistency experiment')
  const { work: w } = cluster,
    queue = new EventQueue()
  const initial: Row = { version: 1, stock: w.stock, time: 0 }
  const rows: Row[] = Array.from({ length: w.replicas + 1 }, () => initial)
  const commits = [initial],
    events: Entry[] = [],
    packets: Packet[] = [],
    receipts: Receipt[] = []
  const seen = new Set<number>()
  const arrivals = Array.from({ length: w.buyers }, (_, i) =>
    i === 0 ? 0 : i === 1 ? w.dev : (i - 2) % 25,
  )
  let lockedUntil = 0,
    rule = cluster.rule,
    change = 0
  function policy() {
    while (change < changes.length && changes[change].after < queue.now)
      rule = changes[change++].rule
    return rule
  }
  function record(
    kind: Kind,
    buyer: number,
    why: string,
    db = 0,
    repeat = false,
    invalid = false,
    changed = false,
  ) {
    const row = rows[db]
    events.push({
      kind,
      time: queue.now,
      buyer,
      db,
      stock: row.stock,
      version: row.version,
      latest: rows[0].version,
      actual: rows[0].stock,
      why,
      repeat,
      invalid,
      changed,
      stale: row.version < rows[0].version,
    })
  }
  function replicate(row: Row, buyer: number) {
    for (let db = 1; db <= w.replicas; db++) {
      const due = queue.now + lagFor(w.lag, db)
      packets.push({ db, sent: queue.now, due, version: row.version, stock: row.stock })
      const apply = () => {
        rows[db] = row
        record(
          'Applied',
          buyer,
          dbName(db) + ' received v' + row.version + ' with ' + row.stock + ' left.',
          db,
        )
      }
      if (due === queue.now) apply()
      else queue.at(due, 1, apply)
    }
  }
  function read(buyer: number, required = 1) {
    const p = policy(),
      refresh = required > 1,
      copy = buyer <= 2 ? 1 : 1 + ((buyer - 1) % w.replicas)
    const current = rows[0],
      local = rows[copy]
    const age = local.version === current.version ? 0 : queue.now - commits[local.version].time
    let db = copy,
      reason = 'The store asked the local copy.'
    if (p.read === 'primary') {
      db = 0
      reason = 'The primary returned its latest committed inventory.'
    }
    if (p.read === 'session' && local.version < required) {
      db = 0
      reason = 'This shopper already wrote v' + required + '. The local copy has not caught up.'
    }
    if (p.read === 'bounded' && age > p.bound) {
      db = 0
      reason = 'An update has been missing for ' + age + ' ms, above the ' + p.bound + ' ms limit.'
    }
    const needed = p.read === 'wait' ? current.version : 1
    const finish = () => {
      const row = rows[db]
      record(
        refresh ? 'Refresh' : 'Read',
        buyer,
        reason +
          ' ' +
          (row.version < rows[0].version
            ? 'This copy still shows v' +
              row.version +
              ' while the primary has v' +
              rows[0].version +
              '.'
            : 'The version matches the primary.'),
        db,
      )
      if (refresh) return
      if (!row.stock) {
        record('Sold out', buyer, 'The product page already shows zero. No checkout was sent.', db)
        return
      }
      const buy = buyer === 1 ? w.ashaBuy : buyer === 2 ? w.devBuy : 100
      const due = queue.now + buy + w.network
      const deadline = arrivals[buyer - 1] + w.deadline
      if (due > deadline)
        queue.at(deadline, 4, () =>
          record('Timeout', buyer, 'The checkout missed its deadline. No order was written.'),
        )
      else queue.at(due, 3, () => reserve(buyer, row, deadline, false))
    }
    if (local.version < needed) {
      const due = current.time + lagFor(w.lag, copy)
      const deadline = arrivals[buyer - 1] + w.deadline
      record('Wait', buyer, 'Waiting for v' + needed + ' at ' + due + ' ms.', copy)
      reason = 'Waited for v' + needed + ' on ' + dbName(copy) + '.'
      if (!refresh && due > deadline)
        queue.at(deadline, 4, () =>
          record('Timeout', buyer, 'The replica could not catch up before the deadline.', copy),
        )
      else queue.at(due, 2, finish)
    } else finish()
  }
  function reserve(
    buyer: number,
    snapshot: Row,
    deadline: number,
    repeat: boolean,
    retried = false,
  ) {
    const p = policy()
    if (repeat) record('Retry', buyer, 'The same purchase key arrived again.', 0, true)
    if (p.deduplicate && seen.has(buyer)) {
      record('Replay', buyer, 'Returned the existing receipt for this key. No new order.', 0, true)
      return
    }
    const commit = () => {
      const primary = rows[0]
      if (p.checkout === 'optimistic' && primary.version !== snapshot.version) {
        const retry = primary.stock > 0 && !retried && queue.now + 10 <= deadline
        record(
          'Conflict',
          buyer,
          'Expected v' +
            snapshot.version +
            ', found v' +
            primary.version +
            '. ' +
            (retry ? 'Recheck once in 10 ms.' : 'The conditional update was rejected.'),
          0,
          repeat,
        )
        if (retry)
          queue.at(queue.now + 10, 3, () => reserve(buyer, primary, deadline, repeat, true))
        else if (!primary.stock)
          record('Sold out', buyer, 'The new version has no available pairs.', 0, repeat)
        return
      }
      if (p.checkout !== 'unsafe' && !primary.stock) {
        record(
          'Sold out',
          buyer,
          'The primary checked stock before granting the reservation. No pair remains.',
          0,
          repeat,
        )
        return
      }
      const duplicate = seen.has(buyer)
      const valid = primary.stock > 0 && !duplicate
      if (primary.stock) {
        rows[0] = { version: primary.version + 1, stock: primary.stock - 1, time: queue.now }
        commits.push(rows[0])
      }
      seen.add(buyer)
      receipts.push({ buyer, time: queue.now, valid, repeat })
      record(
        'Confirmed',
        buyer,
        duplicate
          ? 'The same purchase key created a second order.'
          : !valid
            ? 'Checkout trusted the old stock check and issued a receipt without a pair.'
            : p.checkout === 'unsafe'
              ? 'Checkout trusted the earlier display. A pair was still available.'
              : checkouts[p.checkout] + ' reserved one pair on the primary.',
        0,
        repeat,
        !valid,
        primary.stock > 0,
      )
      if (primary.stock) replicate(rows[0], buyer)
      if (!repeat) {
        const required = rows[0].version
        queue.at(queue.now + 20 + w.network, 2, () => read(buyer, required))
        if (w.repeat)
          queue.at(queue.now + 60 + w.network, 3, () =>
            reserve(buyer, snapshot, queue.now + w.deadline, true),
          )
      }
    }
    const enter = () => {
      if (p.checkout === 'lock') {
        record('Lock', buyer, 'This checkout holds the inventory row for 40 ms.', 0, repeat)
        queue.at(queue.now + 40, 0, commit)
      } else commit()
    }
    const start = Math.max(lockedUntil, queue.now),
      end = start + (p.checkout === 'lock' ? 40 : 0)
    if (end > deadline) {
      queue.at(deadline, 4, () =>
        record(
          'Timeout',
          buyer,
          'No time left for this reservation. The order was cancelled.',
          0,
          repeat,
        ),
      )
      return
    }
    lockedUntil = end
    if (start > queue.now) {
      record('Queued', buyer, 'The inventory row is busy until ' + start + ' ms.', 0, repeat)
      queue.at(start, 3, enter)
    } else enter()
  }
  arrivals.forEach((at, i) => {
    const due = at + w.network
    if (w.network > w.deadline)
      queue.at(at + w.deadline, 4, () =>
        record('Timeout', i + 1, 'The read did not reach the database in time.'),
      )
    else queue.at(due, 2, () => read(i + 1))
  })
  queue.run()
  const end = events.at(-1)!.time
  const finalOrders = events.filter(
    (e) => !e.repeat && ['Confirmed', 'Sold out', 'Timeout', 'Conflict'].includes(e.kind),
  )
  const responses = new Map(finalOrders.map((e) => [e.buyer, e.time - arrivals[e.buyer - 1]]))
  const metrics = {
    orders: receipts.length,
    invalid: receipts.filter((r) => !r.valid).length,
    oversold: Math.max(0, receipts.length - w.stock),
    stale: events.filter((e) => e.kind === 'Read' && e.stale).length,
    staleRefresh: events.filter((e) => e.kind === 'Refresh' && e.stale).length,
    conflicts: events.filter((e) => e.kind === 'Conflict').length,
    waits: events.filter((e) => e.kind === 'Queued').length,
    replays: events.filter((e) => e.kind === 'Replay').length,
    timeouts: events.filter((e) => e.kind === 'Timeout').length,
    slowest: Math.max(0, ...responses.values()),
    converged: Math.max(0, ...packets.map((p) => p.due)),
    stock: rows[0].stock,
  }
  return { cluster, changes, events, packets, receipts, arrivals, end, metrics }
}
export type Incident = ReturnType<typeof simulateCluster>
export function inspectAt(run: Incident, t: number) {
  const initial = { version: 1, stock: run.cluster.work.stock, time: 0 }
  const rows = Array.from({ length: run.cluster.work.replicas + 1 }, () => initial)
  const history = run.events.filter((e) => e.time <= t)
  for (const e of history)
    if (e.kind === 'Applied' || (e.kind === 'Confirmed' && e.version > rows[0].version))
      rows[e.db] = { version: e.version, stock: e.stock, time: e.time }
  const orders = run.receipts.filter((r) => r.time <= t)
  return { rows, history, orders, transit: run.packets.filter((p) => p.sent <= t && p.due > t) }
}
export function divergence(a: Incident, b: Incident) {
  for (let i = 0; i < Math.max(a.events.length, b.events.length); i++) {
    const l = a.events[i],
      r = b.events[i]
    if (
      !l ||
      !r ||
      l.time !== r.time ||
      l.kind !== r.kind ||
      l.buyer !== r.buyer ||
      l.db !== r.db ||
      l.version !== r.version ||
      l.invalid !== r.invalid
    )
      return Math.min(l?.time ?? Infinity, r?.time ?? Infinity)
  }
  return -1
}
export function solved(run: Incident) {
  const m = run.metrics,
    w = run.cluster.work
  return (
    m.orders === Math.min(w.stock, w.buyers) &&
    !m.invalid &&
    !m.timeouts &&
    m.slowest <= 500 &&
    m.converged <= 1000 &&
    (!w.repeat || m.replays === m.orders)
  )
}
