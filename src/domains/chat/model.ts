export const official = {
  users: 100000000,
  connections: 5000000,
  normal: 50000,
  peak: 1000000,
  group: 1000,
  target: 300,
  budget: 2000,
}
export type Brief = typeof official
export const fields = {
  users: ['Registered users', 1, 1e9],
  connections: ['Connections', 1, 1e8],
  normal: ['Normal messages/s', 1, 1e7],
  peak: ['Peak messages/s', 1, 1e7],
  group: ['Group members', 2, 10000],
  target: ['Online P95 (ms)', 1, 5000],
  budget: ['Credits', 1, 1e5],
} as const
export const keys = Object.keys(fields) as (keyof Brief)[]
export const guided = (b: Brief) => keys.every((k) => b[k] === official[k])
export const fmt = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 1 })
export function clock(t: number) {
  const v = (86340 + t) % 86400
  return [Math.floor(v / 3600), Math.floor((v % 3600) / 60), v % 60]
    .map((x) => String(x).padStart(2, '0'))
    .join(':')
}
export function invalid(b: Brief) {
  if (!b) return 'Missing workload.'
  for (const k of keys) {
    const [name, min, max] = fields[k]
    if (!Number.isSafeInteger(b[k]) || b[k] < min || b[k] > max)
      return name + ' needs a whole number from ' + fmt(min) + ' to ' + fmt(max) + '.'
  }
  if (b.connections > b.users || b.group > b.users)
    return 'Connections and group size cannot exceed registered users.'
  if (b.normal > b.peak) return 'Peak traffic must cover normal traffic.'
  return ''
}
export function parse(text: string) {
  const q = text
    .toLowerCase()
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/\bone\b/g, '1')
    .replace(/\bfive\b/g, '5')
  const found: Partial<Brief> = {}
  let issue = ''
  const patterns = {
    users: '(?:registered )?users?',
    connections: '(?:concurrent |active |websocket )*(?:connections?|devices?)',
    normal: '(?:normal|baseline) messages?',
    peak: '(?:peak )?(?:messages?|msg|mps)',
    group: '(?:group )?members?',
    target: '(?:ms|milliseconds?)',
    budget: 'credits?',
  }
  for (const k of keys)
    for (const [, v, u] of q.matchAll(
      new RegExp(
        '(?:^|[^\\w.])(-?\\d+(?:\\.\\d+)?)\\s*(million|thousand|[km])?\\s*' + patterns[k] + '\\b',
        'g',
      ),
    )) {
      const n = +v * (!u ? 1 : u.startsWith('m') ? 1e6 : 1000)
      if (found[k] !== undefined && n !== found[k])
        issue = 'Choose one value for ' + fields[k][0] + '.'
      found[k] = n
    }
  return { found, issue }
}
export const knobs = {
  gateways: ['Gateways', 1, 1500],
  brokers: ['Broker partitions', 1, 200],
  workers: ['Delivery workers', 1, 1000],
  heartbeat: ['Heartbeat (s)', 5, 120],
  capacity: ['Sockets per gateway', 10000, 100000],
} as const
export const flags = {
  balance: [
    'Load balancing',
    40,
    'Spread connections evenly instead of losing 20% of capacity to hot gateways.',
  ],
  scale: [
    'Auto scale',
    100,
    'Add 20% temporary gateway capacity after five seconds of saturation.',
  ],
  durable: ['Durable log', 120, 'Store before acknowledging. Survives a gateway crash.'],
  inbox: ['Offline sync', 65, 'Resume missed messages from history when a device reconnects.'],
  replica: ['Storage replica', 140, 'Use a synchronized storage copy during the primary outage.'],
  dedup: ['Stable IDs', 60, 'Reuse one message ID on retry and suppress duplicate bubbles.'],
  ordered: [
    'Ordered delivery',
    55,
    'Assign sequence numbers per conversation and sort buffered packets.',
  ],
  isolate: ['Private lane', 45, 'Serve direct messages before group work when queues build up.'],
  backoff: ['Backoff', 35, 'Space retries at increasing intervals after disconnects.'],
  jitter: ['Jitter', 30, 'Spread reconnect attempts across devices to protect the gateway.'],
} as const
export const modes = ['Write', 'Read', 'Hybrid'] as const
export type Mode = (typeof modes)[number]
export type Design = Record<keyof typeof knobs, number> &
  Record<keyof typeof flags, boolean> & { mode: Mode }
export const counts = Object.keys(knobs) as (keyof typeof knobs)[]
export const switches = Object.keys(flags) as (keyof typeof flags)[]
export const starter: Design = {
  gateways: 10,
  capacity: 100000,
  brokers: 6,
  workers: 4,
  heartbeat: 30,
  mode: 'Write',
  balance: false,
  scale: false,
  durable: false,
  inbox: false,
  replica: false,
  dedup: false,
  ordered: false,
  isolate: false,
  backoff: false,
  jitter: false,
}
export const valid = (d: Design) =>
  !!d &&
  modes.includes(d.mode) &&
  counts.every((k) => Number.isInteger(d[k]) && d[k] >= knobs[k][1] && d[k] <= knobs[k][2]) &&
  switches.every((k) => typeof d[k] === 'boolean')
export const cost = (d: Design) =>
  d.gateways * 10 +
  d.brokers * 28 +
  d.workers * 24 +
  (d.mode === 'Hybrid' ? 55 : d.mode === 'Read' ? 25 : 0) +
  switches.reduce((n, k) => n + (d[k] ? flags[k][1] : 0), 0)
export const missions = [
  [
    'Five Million Connections',
    'What spreads devices across gateways?',
    'Load balancing',
    'More storage',
    'Each gateway holds up to 100,000 sockets. Balance the connections and divide demand by capacity.',
  ],
  [
    'The Missing Message',
    'When should a sender see a check mark?',
    'Before storage',
    'After a durable write',
    'Use a durable log before acknowledging. Turn on offline sync, then test the history query in DuckDB.',
  ],
  [
    'Echoes in the Chat',
    'What should a retry keep?',
    'The same message ID',
    'A new message ID',
    'Stable IDs prevent duplicate bubbles. Order each conversation by its own sequence number. Try rearranging the three packets.',
  ],
  [
    'Group Chat Explosion',
    'How can we avoid writing every inactive member’s copy immediately?',
    'More heartbeats',
    'Read or hybrid fan-out',
    'Hybrid uses shared history for large groups. Add workers for active readers and reserve a private lane.',
  ],
  [
    'Midnight Storm',
    'What helps prevent a wave of simultaneous retries?',
    'Backoff with jitter',
    'Retry immediately',
    'Leave gateway headroom, spread reconnects, replicate storage and add broker capacity for the slowdown.',
  ],
] as const
export const times = [60, 78, 139, 65, 90]
export const loads = [
  'Midnight',
  'Private chats',
  'Family groups',
  'Communities',
  'Broadcast',
  'Unstable mobile',
] as const
export type Load = (typeof loads)[number]
export const network = {
  delay: 40,
  loss: 0,
  duplicate: 0,
  offline: 20,
  reconnect: 25,
  groupRate: 1,
  active: 40,
  dropAck: false,
  reorder: false,
  gateway: false,
  broker: false,
  storage: false,
  region: false,
  presence: false,
}
export type Network = typeof network
export const sliders = {
  delay: ['Latency (ms)', 0, 1000],
  loss: ['Packet loss (%)', 0, 100],
  duplicate: ['Duplicate rate (%)', 0, 100],
  offline: ['Offline recipients (%)', 0, 100],
  reconnect: ['Reconnect share (%)', 1, 100],
  groupRate: ['Group traffic (%)', 0, 100],
  active: ['Active members (%)', 0, 100],
} as const
export const incidents = {
  dropAck: 'Drop acknowledgments',
  reorder: 'Reorder packets',
  gateway: 'Crash gateways',
  broker: 'Pause broker',
  storage: 'Stop primary storage',
  region: 'Regional outage',
  presence: 'Pause presence',
} as const
export const ranges = Object.keys(sliders) as (keyof typeof sliders)[]
export const faults = Object.keys(incidents) as (keyof typeof incidents)[]
export const validNet = (n: Network) =>
  !!n &&
  ranges.every((k) => Number.isInteger(n[k]) && n[k] >= sliders[k][1] && n[k] <= sliders[k][2]) &&
  faults.every((k) => typeof n[k] === 'boolean')
export function fanout(mode: Mode, members: number, active: number, posts: number) {
  const copies = posts * (members - 1)
  const online = Math.round((copies * active) / 100)
  const shared = mode === 'Read' || (mode === 'Hybrid' && members > 64)
  return {
    copies,
    online,
    offline: copies - online,
    shared,
    work: shared ? online + posts : copies,
  }
}
// A tick is one second. We count accepted messages separately from logical
// recipient copies and the broker/worker operations required to deliver them.
export function replay(b: Brief, d: Design, m = 4, n: Network = network, load: Load = 'Midnight') {
  const frames = []
  const group =
    m < 3 || load === 'Private chats'
      ? 0
      : load === 'Family groups'
        ? 10
        : load === 'Communities'
          ? 3
          : load === 'Broadcast'
            ? 5
            : n.groupRate
  const size = load === 'Family groups' ? Math.min(12, b.group) : b.group
  const mobile = load === 'Unstable mobile'
  let backlog = 0,
    brokerQueue = 0,
    offlineQueue = 0,
    lost = 0,
    accepted = 0,
    rejected = 0,
    duplicates = 0,
    disorder = 0,
    peakQueue = 0,
    peakP95 = 0,
    privateDelay = 0,
    peakDisconnect = 0,
    recovery = 0,
    disconnected = 0,
    attempts = 0,
    offered = 0,
    blocked = 0,
    peakAttempts = 0,
    peakSockets = 0,
    queuedWork = 0
  const credits = cost(d),
    base = Math.floor(d.gateways * d.capacity * (d.balance ? 1 : 0.8))
  for (let t = 0; t <= 240; t++) {
    const between = (a: number, z: number) => t >= a && t < z
    const full = m === 4
    const window = between(60, 165)
    const crash = ((m === 1 || full) && t === 75) || (window && t === 60 && (n.gateway || n.region))
    const down = (full && between(75, 90)) || (window && (n.gateway || n.region))
    const storm = full && between(90, 120)
    const storage =
      ((full && between(120, 165)) || (window && (n.storage || n.region))) && !d.replica
    const paused = window && n.broker
    const ack = ((m === 2 || full) && between(135, 150)) || n.dropAck
    const reorder = ((m === 2 || full) && between(135, 150)) || n.reorder
    const loss = mobile ? Math.max(12, n.loss) : n.loss
    const demand =
      t < 60
        ? Math.round(b.normal * (t >= 30 ? 1.5 : 1))
        : t < 150
          ? b.peak
          : t < 180
            ? Math.round((b.peak + b.normal) / 2)
            : b.normal
    const rate = Math.min(demand, b.peak)
    const capacity = Math.floor(base * (d.scale && t >= 5 ? 1.2 : 1) * (down ? 0.8 : 1))
    const deficit = Math.max(0, b.connections - capacity)
    if (crash && m !== 1)
      disconnected = Math.max(disconnected, Math.ceil((b.connections * n.reconnect) / 100))
    if (t === 90 && full)
      disconnected = Math.max(disconnected, Math.ceil((b.connections * n.reconnect) / 100))
    const start = full && t >= 90 ? 90 : 60
    const age = t - start
    const retry =
      disconnected && !down
        ? Math.min(
            disconnected,
            d.jitter
              ? Math.ceil((b.connections * n.reconnect) / (100 * (d.backoff ? 10 : 4)))
              : !d.backoff || [0, 1, 3, 7, 15, 31].includes(age) || age > 31
                ? disconnected
                : 0,
          )
        : 0
    const reconnectCap = d.gateways * 3000
    const admitted = retry > reconnectCap * 2 && storm ? 0 : Math.min(retry, reconnectCap)
    disconnected = Math.max(deficit, disconnected - admitted)
    if (full && t >= 90 && (disconnected || admitted)) recovery = t - 89
    peakAttempts = Math.max(retry, peakAttempts)
    const connected = b.connections - disconnected

    const heartbeat = Math.ceil(connected / d.heartbeat) * (t >= 50 && t < 60 ? 2 : 1)
    const sockets = Math.min(
      connected,
      Math.max(0, capacity - Math.max(0, heartbeat - d.gateways * 10000)),
    )
    peakSockets = Math.max(peakSockets, b.connections - sockets)
    if (t < 60) peakDisconnect = Math.max(peakDisconnect, b.connections - sockets)
    const acceptedNow =
      (storage && d.durable) || loss === 100 ? 0 : Math.floor((rate * sockets) / b.connections)
    const refused = rate - acceptedNow
    const volatileLoss = !d.durable && (crash || storage) ? acceptedNow : 0
    const asleep = m === 0 ? 0 : Math.floor(((acceptedNow - volatileLoss) * n.offline) / 100)
    const missed = !d.inbox ? asleep : 0
    const safe = acceptedNow - volatileLoss - missed
    const retransmit = Math.min(100, loss + (ack ? 10 : 0) + n.duplicate)
    const repeated = d.dedup ? 0 : Math.ceil((safe * retransmit) / 100)
    const shuffled = reorder && !d.ordered ? Math.ceil(safe * 0.03) : 0
    offered += rate
    accepted += acceptedNow
    rejected += refused
    lost += volatileLoss + missed
    duplicates += repeated
    disorder += shuffled
    const groupPosts = Math.round((safe * group) / 100),
      direct = safe - groupPosts
    const f = fanout(d.mode, size, t < 180 ? n.active : 100, groupPosts)
    const hold = d.inbox && t < 180 ? Math.floor((direct * n.offline) / 100) : 0
    if (t < 180) offlineQueue += hold + f.offline
    else offlineQueue = Math.max(0, offlineQueue - Math.ceil(offlineQueue / Math.max(1, 220 - t)))
    const brokerCap = paused ? 0 : d.brokers * 250000 * (full && between(105, 135) ? 0.7 : 1)
    const retryCopies = Math.ceil((safe * retransmit) / 100)
    const traffic = safe + retryCopies
    // Retain queued work across outage boundaries, even when new input falls to zero.
    brokerQueue += traffic
    queuedWork += direct - hold + f.work + repeated
    const released = Math.min(brokerQueue, brokerCap)
    const work = Math.round((queuedWork * released) / Math.max(1, brokerQueue))
    brokerQueue -= released
    queuedWork -= work
    const workerCap = d.workers * 500000
    backlog = Math.max(0, backlog + work - workerCap)
    const queue = backlog + brokerQueue
    peakQueue = Math.max(peakQueue, queue)
    const waiting = Math.ceil(
      (brokerQueue * 1000) / Math.max(1, brokerCap || d.brokers * 250000) +
        (backlog * 1000) / workerCap,
    )
    const p95 = safe
      ? Math.round(
          n.delay +
            45 +
            (d.durable ? 18 : 0) +
            (d.mode === 'Read' ? 38 : 0) +
            loss * 3 +
            waiting +
            60 * Math.min(2, work / workerCap),
        )
      : 0
    const directMs = d.isolate
      ? Math.min(
          p95,
          n.delay + 90 + loss * 3 + Math.ceil((brokerQueue * 1000) / (d.brokers * 250000)),
        )
      : p95
    peakP95 = Math.max(peakP95, p95)
    privateDelay = Math.max(privateDelay, directMs)
    attempts += retry
    if (!admitted && retry) blocked++
    const alerts: string[] = []
    if (loss === 100) alerts.push('All packets dropped')
    if (disconnected) alerts.push('Connections missing')
    if (storage) alerts.push('Writer unavailable')
    if (volatileLoss || missed) alerts.push('Acknowledged messages lost')
    if (repeated) alerts.push('Duplicate bubbles')
    if (shuffled) alerts.push('Ordering gap')
    if (paused || queue) alerts.push('Queue building')
    if (p95 >= b.target) alerts.push('Delivery too slow')
    frames.push({
      t,
      connected,
      sockets,
      capacity,
      heartbeat,
      disconnected,
      peakDisconnect,
      peakSockets,
      rate,
      offered,
      accepted,
      rejected,
      lost,
      duplicates,
      disorder,
      offlineQueue,
      queue,
      peakQueue,
      p95,
      peakP95,
      privateDelay,
      recovery,
      peakAttempts,
      attempts,
      blocked,
      retry,
      credits,
      groupPosts,
      size,
      f,
      work,
      workerCap,
      brokerCap,
      brokerQueue,
      backlog,
      storage,
      down,
      paused,
      ack,
      alerts,
    })
  }
  return frames
}
export type Frame = ReturnType<typeof replay>[number]
export function reason(b: Brief, d: Design, r: Frame, m: number) {
  if (r.credits > b.budget) return 'Over budget'
  if (r.peakDisconnect || r.connected < b.connections)
    return 'Add gateway capacity and balance connections'
  if (m >= 1 && (!d.durable || !d.inbox || r.lost || r.offlineQueue))
    return 'Persist before acknowledging and synchronize missed history'
  if (m >= 2 && (!d.dedup || !d.ordered || r.duplicates || r.disorder))
    return 'Protect retries and sort by conversation sequence'
  if (m >= 3 && (r.queue || r.privateDelay >= b.target || !d.isolate))
    return 'Reserve a private lane and drain queued work'
  if (m === 4 && (!d.replica || !d.backoff || !d.jitter || r.recovery > 30))
    return 'Replicate storage and spread retries within 30 seconds'
  if (m >= 3 && !r.accepted) return 'Restore delivery before measuring latency'
  if (m >= 3 && r.peakP95 >= b.target)
    return 'Reduce online P95 with more workers or broker partitions'
  return ''
}
export function verify(b: Brief, d: Design) {
  return missions.map((_, i) => {
    const r = replay(b, d, i)[240],
      problem = reason(b, d, r, i)
    return { ok: !problem, reason: problem || 'Passed' }
  })
}
export const names = ['Lean', 'Throughput', 'Resilient']
const clamp = (n: number, max: number) => Math.max(1, Math.min(max, Math.ceil(n)))
export function generate(b: Brief, i: number): Design {
  const safe = i === 2,
    fast = i > 0
  return {
    ...starter,
    gateways: clamp(b.connections / (safe ? 80000 : 100000), 1500),
    brokers: clamp((b.peak * (safe ? 1.7 : 1)) / 250000, 200),
    workers: clamp((b.peak * (fast ? 1.6 + 0.004 * b.group : 1)) / 500000, 1000),
    balance: true,
    durable: true,
    inbox: true,
    dedup: fast,
    ordered: fast,
    isolate: fast,
    mode: fast ? 'Hybrid' : 'Write',
    replica: safe,
    backoff: safe,
    jitter: safe,
  }
}
export function plans(b: Brief) {
  return names.map((name, i) => {
    const d = generate(b, i),
      checks = verify(b, d)
    return {
      name,
      d,
      credits: cost(d),
      pass: checks.filter((x) => x.ok).length,
      fail: checks.find((x) => !x.ok)?.reason,
    }
  })
}
export function assess(list: ReturnType<typeof plans>, raw: string) {
  const answer = raw.trim().toUpperCase()
  const choice = list.find((v, i) => v.name.toUpperCase() === answer || 'ABC'[i] === answer)
  const best = list.filter((v) => !v.fail).sort((a, b) => a.credits - b.credits)[0]
  if (choice && !choice.fail) return 'Verified AI plan · ' + choice.name + ' · 5/5 checks.'
  return (
    (choice ? 'Rejected ' + choice.name + ' · ' + choice.pass + '/5. ' : 'No recognized choice. ') +
    (best
      ? 'Verified alternative · ' + best.name + ' · 5/5 checks.'
      : 'No plan meets the workload.')
  )
}
export function battle(b: Brief, ds: Design[], n = network, load: Load = 'Midnight') {
  const rows = ds.map((d) => {
    const r = replay(b, d, 4, n, load)[240]
    return { r, fail: reason(b, d, r, 4) }
  })
  const winners = rows
    .map((v, i) => i)
    .filter((i) => !rows[i].fail)
    .sort((i, j) => rows[i].r.credits - rows[j].r.credits || rows[i].r.peakP95 - rows[j].r.peakP95)
  return { rows, winner: winners[0] ?? -1 }
}
