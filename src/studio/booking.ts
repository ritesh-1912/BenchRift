import {
  duration,
  indices,
  isSale,
  validBooking,
  disruptions,
  seat,
  type BookingPlan,
} from './bookingPlan.ts'
export type Op = { at: number; label: string }
export type Request = {
  id: number
  server: number
  seats: number[]
  at: number
  ops: Op[]
  end: number
  ticket: boolean
  order: number
  again: number
  wait: number
  versions: number[]
}
export type Hold = {
  who: number
  key: string
  seat: number
  start: number
  end: number
  token: number
  renewals: number[]
  expires: number
  expired: boolean
}
export type Wait = { who: number; owner: number; seat: number; start: number; end: number }
export type Cycle = { at: number; ids: number[] }
type Task = () => void
const quantile = (sorted: number[], q: number) => sorted[Math.ceil(q * sorted.length) - 1] ?? 0
export function simulateBookings(input: BookingPlan) {
  const { p, timing, lesson, target, custom, faults, guard } = input
  const sale = isSale(input),
    end = duration(input)
  const tick = (t: number) => Number.isInteger(t) && t >= 0 && t <= end && t % 10 === 0
  if (
    (lesson === 3 && target === 0) ||
    (input.extra !== undefined &&
      (!Number.isInteger(input.extra) ||
        input.extra === target ||
        input.extra < 0 ||
        input.extra >= (sale ? 1000 : 100))) ||
    !validBooking(p) ||
    !Number.isInteger(lesson) ||
    lesson < 0 ||
    lesson > 4 ||
    !Number.isInteger(target) ||
    target < 0 ||
    target >= (sale ? 1000 : 100) ||
    timing.length !== 2 ||
    timing.some(
      (t) =>
        ![t.read, t.pay, t.write].every(tick) ||
        t.pay <= t.read ||
        t.write <= t.pay ||
        t.write > 1500,
    ) ||
    faults.length > 16 ||
    faults.some(
      (f) =>
        !tick(f.at) ||
        !disruptions.includes(f.kind) ||
        !Number.isInteger(f.worker) ||
        f.worker < 0 ||
        f.worker >= p.servers,
    ) ||
    (guard !== undefined && !tick(guard)) ||
    (custom &&
      (custom.counts.length !== 10 ||
        custom.counts.some((v) => !Number.isInteger(v) || v < 0) ||
        custom.counts.reduce((a, b) => a + b, 0) > 500))
  )
    throw Error('Check booking settings and operation order.')
  const requests: Request[] = [],
    holds: Hold[] = [],
    waits: Wait[] = [],
    cycles: Cycle[] = []
  // Every delay is a multiple of ten milliseconds. Process equal-time tasks
  // in insertion order so the same workload can be replayed and forked.
  const jobs = indices(end / 10 + 1).map(() => [] as Task[])
  // A lease is valid strictly before its deadline. Process expirations
  // before any write at that tick, even if a renewal was queued later.
  const expirations = indices(jobs.length).map(() => [] as Task[])
  const owners = Array<number>(sale ? 1000 : 100).fill(-1),
    versions = owners.map(() => 17)
  const active = new Map<string, Hold>(),
    waiting = new Map<number, Wait>(),
    tokens = owners.map(() => 40)
  const local = p.method === 'Local mutex',
    lease = p.method === 'Timed lock' || p.method === 'Protected lease',
    protectedLease = p.method === 'Protected lease'
  const locks = local || lease || p.method === 'Row lock',
    conditional = p.method === 'Atomic reservation' || p.method === 'Version check'
  let serial = 0,
    now = 0,
    failed = 0,
    renewed = 0,
    rollbacks = 0,
    retries = 0,
    stale = 0,
    blocked = 0,
    db = 0,
    duplicateOrders = 0,
    prevented = 0
  const schedule = (at: number, fn: Task) => {
    if (at <= end) jobs[at / 10].push(fn)
  }
  const guarded = () => guard !== undefined && now > guard
  const record = (r: Request, label: string) => r.ops.push({ at: now, label })
  const bad = (kind: string, server: number, length: number) =>
    faults.some(
      (f) =>
        f.kind === kind &&
        (kind === 'Lock service outage' || f.worker === server) &&
        f.at <= now &&
        now < f.at + length,
    )
  const disconnected = (r: Request) =>
    bad('Lock service outage', r.server, 300) || bad('Disconnect lock client', r.server, 600)
  function release(h: Hold, expired = false) {
    if (active.get(h.key) !== h) return
    h.end = now
    h.expired = expired
    active.delete(h.key)
    if (expired) record(requests[h.who], 'Lease expired · ' + seat(h.seat))
  }
  function expiration(h: Hold) {
    const due = h.expires
    if (due > end) return
    expirations[due / 10].push(() => {
      if (h.expires === due) release(h, true)
    })
  }
  function renew(h: Hold, r: Request) {
    const next = now + p.renew
    if (!p.renew || next >= h.expires) return
    schedule(next, () => {
      if (active.get(h.key) !== h) return
      if (r.end >= 0) return
      if (!disconnected(r) && !bad('Freeze worker', r.server, 350)) {
        h.renewals.push(now)
        renewed++
        h.expires = now + p.ttl
        expiration(h)
      }
      renew(h, r)
    })
  }
  function stopWaiting(r: Request) {
    const w = waiting.get(r.id)
    if (w) {
      w.end = now
      r.wait += now - w.start
      waiting.delete(r.id)
    }
  }
  function cycle(id: number) {
    const path: number[] = []
    const seen = new Set<number>()
    let i = id
    while (waiting.has(i) && !seen.has(i)) {
      const w = waiting.get(i)!
      const key = local ? requests[i].server + ':' + w.seat : String(w.seat)
      if (active.get(key)?.who !== w.owner) return []
      seen.add(i)
      path.push(i)
      i = w.owner
    }
    return i === id ? path : []
  }
  function add(
    at: number,
    id: number,
    group: number[],
    payDelay: number,
    writeDelay: number,
    duplicate: boolean,
  ) {
    const server = id % p.servers
    const r: Request = {
      at,
      id,
      seats: group,
      server,
      ops: [],
      end: -1,
      ticket: false,
      order: 0,
      again: -1,
      wait: 0,
      versions: [],
    }
    requests.push(r)
    const held: Hold[] = []
    let tries = 0,
      done = false,
      waitStart = -1,
      slow = false,
      delayed = false
    const key = (s: number) => (local ? server + ':' + s : String(s))
    const acquired = (s: number) => {
      const h: Hold = {
        who: id,
        key: key(s),
        seat: s,
        start: now,
        end: -1,
        token: lease ? ++tokens[s] : 0,
        renewals: [],
        expires: lease ? now + p.ttl : -1,
        expired: false,
      }
      held.push(h)
      holds.push(h)
      active.set(h.key, h)
      record(
        r,
        (conditional
          ? 'Held '
          : local
            ? 'Local lock '
            : lease
              ? 'Lease #' + h.token + ' · '
              : 'Row lock ') + seat(s),
      )
      if (lease) {
        expiration(h)
        renew(h, r)
      }
    }
    function clear() {
      stopWaiting(r)
      held.forEach((h) => release(h))
      held.length = 0
      waitStart = -1
    }
    function finish(label: string) {
      if (done || r.end >= 0) return
      clear()
      record(r, label)
      r.end = now
      done = true
    }
    function rollback(reason: string, retry = false) {
      rollbacks++
      clear()
      if (retry && tries < p.retry) {
        tries++
        retries++
        record(r, reason + ' · retry ' + tries)
        later(50 * tries + (id % 3) * 10, () => take(0))
      } else finish(reason)
    }
    function later(delay: number, fn: Task) {
      const execute = () => {
        if (done || r.end >= 0) return
        const freeze = faults.find(
          (f) =>
            f.kind === 'Freeze worker' && f.worker === server && f.at <= now && now < f.at + 350,
        )
        if (freeze) {
          record(r, 'Worker paused')
          schedule(freeze.at + 350, execute)
          return
        }
        if (bad('Crash worker', server, 500)) {
          rollback('Worker offline')
          return
        }
        fn()
      }
      schedule(now + delay, execute)
    }
    const sold = () => group.some((s) => owners[s] >= 0)
    function take(k: number) {
      const s = group[k]
      if (lease && disconnected(r)) {
        rollback('Lock service unavailable', true)
        return
      }
      const other = active.get(key(s))
      if (other && other.who !== id) {
        failed++
        if (waitStart < 0) waitStart = now
        const prior = waiting.get(id)
        if (prior?.owner !== other.who) {
          stopWaiting(r)
          const wait = { who: id, owner: other.who, seat: s, start: now, end: -1 }
          waits.push(wait)
          waiting.set(id, wait)
          record(r, 'Waiting for ' + seat(s))
          const chain = cycle(id)
          if (chain.length) {
            cycles.push({ at: now, ids: chain })
            if (p.detect) {
              rollback('Deadlock victim', true)
              return
            }
          }
        }
        if (p.timeout && now - waitStart >= p.timeout) {
          rollback('Lock timeout', true)
          return
        }
        later(lease ? 10 : 50, () => take(k))
        return
      }
      stopWaiting(r)
      waitStart = -1
      if (locks) {
        acquired(s)
        if (k + 1 < group.length) {
          later(50, () => take(k + 1))
          return
        }
      }
      db++
      r.versions = group.map((s) => versions[s])
      if (sold() || (conditional && group.some((s) => active.has(key(s))))) {
        finish('Already reserved')
        return
      }
      record(r, 'Read available · v' + r.versions[0])
      later(payDelay, pay)
    }
    function pay() {
      if (conditional) {
        db++
        if (p.method === 'Version check' && group.some((s, j) => r.versions[j] !== versions[s])) {
          finish('Version changed')
          return
        }
        if (sold() || group.some((s) => active.has(key(s)))) {
          finish('Reservation rejected')
          return
        }
        group.forEach((s) => {
          acquired(s)
          versions[s]++
        })
      }
      if (!slow && bad('Slow payment', server, 400)) {
        slow = true
        record(r, 'Payment delayed')
        later(500, authorize)
        return
      }
      authorize()
    }
    function authorize() {
      if (bad('Payment timeout', server, 400)) {
        rollback('Payment timed out')
        return
      }
      record(r, 'Payment authorized')
      later(writeDelay, write)
    }
    // Check the complete group before touching any row. Capture and ticket
    // together only after this simulated storage boundary accepts the write.
    function write() {
      if (!delayed && bad('Delay write', server, 500)) {
        delayed = true
        record(r, 'Write delayed')
        later(400, write)
        return
      }
      db++
      const outdated =
        lease && held.some((h) => active.get(h.key) !== h || tokens[h.seat] !== h.token)
      if (outdated) stale++
      if ((protectedLease || guarded()) && outdated) {
        blocked++
        rollback('Stale token rejected')
        return
      }
      if ((guarded() || protectedLease || conditional || p.method === 'Row lock') && sold()) {
        rollback('Seat already sold')
        return
      }
      const conflict = sold()
      for (const s of group) {
        owners[s] = id
        versions[s]++
      }
      r.order = ++serial
      r.ticket = true
      finish(conflict ? 'Overwrite · ticket issued' : 'Committed · ticket issued')
      if (duplicate) schedule(now + 50, () => repeat(r))
    }
    schedule(at, () => later(0, () => take(0)))
  }
  function repeat(r: Request) {
    if (!r.ticket || r.again >= 0) return
    if (p.dedupe || protectedLease || guarded()) {
      prevented++
      record(r, 'Repeat blocked')
      return
    }
    r.again = now
    duplicateOrders++
    record(r, 'Repeated charge and ticket')
  }
  for (const f of faults)
    schedule(f.at, () => {
      if (f.kind === 'Crash worker') {
        for (const r of requests)
          if (r.server === f.worker && r.at < now && r.end < 0) {
            stopWaiting(r)
            for (const h of active.values()) if (h.who === r.id && !lease) release(h)
            r.end = now
            record(r, 'Worker crashed')
            rollbacks++
          }
      }
      if (f.kind === 'Expire lock' && lease)
        for (const h of active.values()) if (requests[h.who].server === f.worker) release(h, true)
      if (f.kind === 'Duplicate request') {
        const r = requests.find((r) => r.ticket && r.server === f.worker)
        if (r) repeat(r)
      }
    })
  const count = custom ? custom.counts.reduce((a, b) => a + b, 0) * 20 : sale ? p.buyers : 2
  let seed = 316
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const arrivals = custom
    ? indices(200).flatMap((t) => Array<number>(custom.counts[t % 10]).fill(t * 100))
    : []
  for (let i = 0; i < count; i++) {
    const bulk = sale && i >= 2
    const s = bulk
      ? random() * 100 < p.hot
        ? Math.floor(random() * 100)
        : 100 + Math.floor(random() * 900)
      : target
    const group =
      !bulk && input.extra !== undefined
        ? [target, input.extra]
        : lesson === 3
          ? [target - 1, target]
          : bulk && i % 20 === 3
            ? [s, s % 100 === 99 ? s - 1 : s + 1]
            : [s]
    if (!p.ordered && input.reverse && i % 2) group.reverse()
    if (p.ordered) group.sort((a, b) => a - b)
    const t = timing[i % 2]
    const at = custom ? arrivals[i] : bulk ? Math.floor((i * 2500) / count) * 10 : t.read
    const duplicate = sale && (i * 37) % 100 < p.duplicates
    add(
      at,
      i,
      group,
      bulk ? 30 + Math.floor(random() * 12) * 10 : t.pay - t.read,
      bulk ? 40 + Math.floor(random() * 12) * 10 : t.write - t.pay,
      duplicate,
    )
  }
  for (now = 0; now <= end; now += 10) {
    for (const expire of expirations[now / 10]) expire()
    for (const fn of jobs[now / 10]) fn()
  }
  const issued = requests.filter((r) => r.ticket)
  const tickets = issued.reduce((a, r) => a + r.seats.length * (r.again >= 0 ? 2 : 1), 0)
  const booked = owners.filter((i) => i >= 0).length
  const waitsMs = requests
    .map((r) => r.wait + (waiting.has(r.id) ? end - waiting.get(r.id)!.start : 0))
    .sort((a, b) => a - b)
  const latencies = issued.map((r) => r.end - r.at).sort((a, b) => a - b)
  const pending = requests.filter((r) => r.end < 0).length
  const excess = tickets - booked
  const unclean = active.size
  const safe = excess === 0 && !duplicateOrders && !pending && !unclean
  const won =
    !input.free &&
    !custom &&
    safe &&
    [
      booked === 1,
      booked === 1 && p.servers >= 2,
      booked === 1 && owners[target] === 1 && blocked > 0,
      booked === 2 && issued.length === 1,
      booked >= 900,
    ][lesson]
  const stats = {
    won,
    booked,
    tickets,
    excess,
    charges: issued.length + duplicateOrders,
    duplicateOrders,
    prevented,
    stale,
    blocked,
    unclean,
    pending,
    deadlocks: cycles.length,
    rollbacks,
    retries,
    acquired: holds.length,
    renewed,
    failed,
    db,
    avg: Math.round(latencies.reduce((a, b) => a + b, 0) / Math.max(1, latencies.length)),
    p95: quantile(latencies, 0.95),
    p99: quantile(latencies, 0.99),
    wait: quantile(waitsMs, 0.95),
    peakWait: waitsMs.at(-1) ?? 0,
    throughput: Math.round((issued.length * 10000) / end) / 10,
  }
  return { input, end, requests, holds, waits, cycles, owners, stats }
}
export type BookingResult = ReturnType<typeof simulateBookings>
export function findRace(m: BookingPlan) {
  // Search only the competing pair. Preserve operation dependencies and test the real scheduler.
  let tested = 0
  for (const offset of [0, 10, 50, 100, 200, 320, 500, 700])
    for (const span of [100, 200, 400, 800, 1200]) {
      const plan = {
        ...m,
        extra: undefined,
        lesson: 0,
        custom: undefined,
        free: true,
        guard: undefined,
        faults: [],
        target: m.target % 100,
        timing: [
          { read: 0, pay: 50, write: span },
          { read: offset, pay: offset + 20, write: offset + 60 },
        ],
      }
      const result = simulateBookings(plan)
      tested++
      if (result.stats.excess) return { tested, result }
    }
  return { tested, result: null }
}
