export const ticket = 'NX-4824'
export const layers = ['Redis', 'API cache', 'Venue edge']
export const clients = ['Mobile', 'Desktop', 'Support', 'Scanner', 'Booking']
export const faults = [
  'Lost message',
  'Duplicate',
  'Delayed',
  'Out of order',
  'Offline edge',
  'Publisher down',
  'Partition',
]
export const safeguards = [
  'Transactional outbox',
  'Acknowledge applied events',
  'Retry delivery',
  'Dead-letter queue',
  'Reconcile copies',
]
export const admissions = [
  'Trust cached ticket',
  'Reject all',
  'Wait and recheck',
  'Manual verification',
]
export const units = [
  'The Ghost Ticket',
  'The Race Against Time',
  'The Message That Never Arrived',
  'Five Screens, Five Truths',
  'The Night of a Million Tickets',
]
export const lines = [
  ['cache.get(id);', 'cache.delete(id);'],
  ['cache.set(id, reply);', 'cache.putIfCurrent(id, reply);'],
]
export const sql = [
  "UPDATE tickets SET status = 'CANCELLED' WHERE id = 4824;",
  "UPDATE tickets SET status = 'CANCELLED', version = version + 1 WHERE id = 4824 AND version = 42;",
]
export const match = (s: string, v: string) =>
  s
    .trim()
    .replace(/;$/, '')
    .replace(/\s*([(),.])\s*/g, '$1')
    .replace(/\s+/g, ' ') === v.replace(/;$/, '').replace(/\s*([(),.])\s*/g, '$1')
export const codeOk = (d: Design, i: number) => match(d.code[i], i === 2 ? sql[1] : lines[i][1])
export const original = {
  code: [lines[0][0], lines[1][0], sql[0]],
  ttl: 1200,
  late: 80,
  delivery: 50,
  faults: [0] as number[],
  guards: [] as number[],
  own: false,
  verify: false,
  atomic: false,
  offline: 0,
  banner: 60,
  traffic: 100,
}
export type Design = typeof original
export const champion: Design = {
  ...original,
  code: [lines[0][1], lines[1][1], sql[1]],
  guards: [0, 1, 2, 3, 4],
  own: true,
  verify: true,
  atomic: true,
  offline: 2,
  banner: 30,
}
export const all = faults.map((_, i) => i)
export const codeKey = (d: Design) => JSON.stringify(d.code)
export type Copy = { version: number; time: number; source: string }
export class Store {
  data = new Map<number, Copy>()
  floor = new Map<number, number>()
  get(key: number, t: number, ttl: number) {
    const v = this.data.get(key)
    if (v && t - v.time >= ttl) {
      this.data.delete(key)
      return
    }
    return v
  }
  invalidate(key: number, version: number) {
    this.floor.set(key, Math.max(this.floor.get(key) ?? 0, version))
    if ((this.data.get(key)?.version ?? 0) < version) this.data.delete(key)
  }
  put(key: number, v: Copy, guarded: boolean) {
    if (guarded && v.version < Math.max(this.floor.get(key) ?? 0, this.data.get(key)?.version ?? 0))
      return false
    this.data.set(key, v)
    return true
  }
}
export type Action = { at: string; kind: number }
export const interventions = [
  'Purge API once',
  'Reject old fills from here',
  'Verify reads from here',
]
export type Read = {
  client: number
  version: number
  time: number
  path: string
  answer: string
  hit: boolean
  unsafe: boolean
}
export type Frame = {
  id: string
  time: number
  title: string
  detail: string
  source: number
  copies: (Copy | null)[]
  floors: number[]
  reads: Read[]
  log: string[]
  blocked: number
  error: boolean
}
export function trace(d: Design, action?: Action) {
  const cache = new Store(),
    rows: Frame[] = [],
    reads: Read[] = [],
    log: string[] = []
  const guard = (n: number) => d.guards.includes(n),
    fault = (n: number) => d.faults.includes(n)
  let source = 42,
    blocked = 0,
    force = false,
    protect = codeOk(d, 1)
  const pending: { id: string; time: number; title: string; run: () => string }[] = []
  const add = (time: number, id: string, title: string, run: () => string) =>
    pending.push({ id, time, title, run })
  const write = (i: number, v: number, time: number, from: string) => {
    const ok = cache.put(i, { version: v, time, source: from }, protect)
    if (!ok) blocked++
    return ok
  }
  const sync = (t: number, reason: string) => {
    cache.invalidate(2, 43)
    write(2, 43, t, reason)
    log.push(reason + ' · v43' + (guard(1) ? ' · ACK' : ''))
  }
  const unavailable = fault(4) || fault(6)
  const lost = fault(0) || unavailable || fault(5)
  add(0, 'start', 'Active ticket', () => {
    layers.forEach((_, i) => write(i, 42, 0, 'Database'))
    return 'A paid ticket worth ₹4,999 is copied to three layers.'
  })
  add(
    10,
    'begin',
    'Read A starts',
    () => 'Booking API reads ACTIVE v42. Its network response is still in flight.',
  )
  add(
    20,
    'cancel',
    'Anaya cancels',
    () => 'Cancellation requested. The transaction has not yet committed.',
  )
  add(30, 'commit', 'Database commits', () => {
    source = 43
    write(0, 43, 30, 'Write-through')
    return (
      'CANCELLED v43 · Redis updated. ' +
      (guard(0) ? 'Update and notification saved together.' : 'Notification has no durable outbox.')
    )
  })
  add(40, 'delete', 'Invalidate API', () => {
    if (codeOk(d, 0)) cache.invalidate(1, 43)
    return codeOk(d, 0)
      ? 'Removed the saved value. The minimum version is 43.'
      : 'get() read the cache instead of removing the old ticket.'
  })
  add(d.late, 'fill', 'Read A returns', () =>
    write(1, 42, d.late, 'Read A')
      ? 'The old reply writes ACTIVE v42.'
      : 'Rejected v42 against the minimum known version.',
  )
  const arrival = d.delivery + (fault(2) ? 220 : 0)
  add(arrival, 'send', 'Deliver to edge', () => {
    if (lost) {
      const why = fault(5)
        ? 'Publisher unavailable'
        : unavailable
          ? 'Edge unreachable'
          : 'Notification lost'
      log.push(why)
      return why + '. ' + (guard(0) ? 'Pending in outbox.' : 'No durable copy.')
    }
    sync(arrival, 'Cancellation delivered')
    return 'The venue now has v43.'
  })
  if (fault(1))
    add(arrival + 2, 'dup', 'Duplicate event', () => {
      if (lost) return 'Delivery still unavailable.'
      log.push('Duplicate ignored · v43')
      return 'The same version leaves the state unchanged.'
    })
  if (fault(3))
    add(arrival + 5, 'old', 'Delayed v42 event', () => {
      if (unavailable) return 'The link is down.'
      const ok = write(2, 42, arrival + 5, 'Old activation')
      log.push(ok ? 'v42 accepted' : 'v42 rejected')
      return ok ? 'An older event overwrote the edge.' : 'The edge refused an older version.'
    })
  if (lost)
    add(arrival + 12, 'queue', 'Delivery audit', () => {
      const retryable = guard(2) && guard(1) && (!fault(5) || guard(0))
      if (retryable && !unavailable && !fault(5)) sync(arrival + 12, 'Retry delivered')
      else
        log.push(
          retryable && guard(3)
            ? 'Retries exhausted · parked in DLQ'
            : retryable
              ? 'Retry exhausted'
              : 'No confirmed retry',
        )
      return log.at(-1)!
    })
  clients.forEach((name, i) => {
    const time = 100 + i * 10
    add(time, 'read' + i, name + ' reads', () => {
      const layer = [1, 0, -1, 2, -1][i]
      const strict = force || layer < 0 || (i === 0 && d.own) || (i === 3 && d.verify)
      const offline = i === 3 && unavailable
      let path = layer < 0 ? 'Database' : layers[layer],
        answer = '',
        version = source,
        hit = false,
        unsafe = false
      if (offline && !d.offline && !cache.get(2, time, d.ttl)) {
        version = 0
        answer = 'Held · no cached ticket'
        path = 'Offline edge'
      } else if (offline && d.offline !== 0) {
        version = 0
        answer = ['', 'Denied', 'Held for recheck', 'Manual review'][d.offline]
        path = 'Offline policy'
      } else {
        const saved = layer < 0 ? undefined : cache.get(layer, time, d.ttl)
        if (saved && (!strict || offline)) {
          version = saved.version
          hit = true
        } else {
          if (layer >= 0) write(layer, source, time, 'Database')
          path = layer < 0 ? 'Database' : path + ' → Database'
        }
        unsafe = i === 3 && version === 42
        answer = [
          version === 42 ? 'Active' : 'Cancelled',
          version === 42 ? 'Active' : 'Cancelled',
          'Refund completed',
          unsafe ? 'Entry permitted' : 'Entry denied',
          'Seat released',
        ][i]
      }
      reads.push({ client: i, version, time, path, answer, hit, unsafe })
      return path + ' → ' + answer + (version ? ' · v' + version : '')
    })
  })
  add(500, 'restore', 'Network restored', () => {
    if (lost && guard(0) && guard(1) && guard(2) && guard(3)) {
      sync(500, 'Outbox / DLQ replay')
      return 'Parked update replayed and acknowledged.'
    }
    return 'Links restored. A lost notification does not repair itself.'
  })
  add(520, 'audit', 'Reconciliation', () => {
    if (guard(4)) {
      for (let i = 0; i < 3; i++) {
        cache.invalidate(i, 43)
        write(i, 43, 520, 'Reconciler')
      }
      log.push('All copies audited')
      return 'Each layer checked against the database.'
    }
    return 'No audit scheduled. Inspect the remaining copies.'
  })
  for (const e of pending.sort((a, b) => a.time - b.time)) {
    if (action?.at === e.id) {
      if (action.kind === 0) cache.invalidate(1, source)
      if (action.kind === 1) protect = true
      if (action.kind === 2) force = true
    }
    const detail = e.run()
    const copies = layers.map((_, i) => cache.get(i, e.time, d.ttl) ?? null)
    const error =
      (e.id === 'fill' && source === 43 && copies[1]?.version === 42) ||
      (e.id === 'old' && copies[2]?.version === 42) ||
      (e.id.startsWith('read') && reads.at(-1)?.version === 42)
    rows.push({
      id: e.id,
      time: e.time,
      title: e.title,
      detail,
      source,
      copies,
      floors: layers.map((_, i) => cache.floor.get(i) ?? 0),
      reads: [...reads],
      log: [...log],
      blocked,
      error,
    })
  }
  return rows
}
export const last = (r: Frame[]) => r[r.length - 1]
export function metrics(r: Frame[]) {
  const end = last(r),
    hits = end.reads.filter((x) => x.hit),
    stale = end.reads.filter((x) => x.version === 42)
  const delivered = r.find((f) => f.copies[2]?.version === 43)
  return {
    hit: hits.length,
    fresh: hits.filter((x) => x.version === 43).length,
    stale: stale.length,
    maxAge: Math.max(0, ...stale.map((x) => x.time - 30)),
    invalid: stale.filter((x) => x.unsafe).length,
    delay: delivered ? delivered.time - 30 : null,
  }
}
