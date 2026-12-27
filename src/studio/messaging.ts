import { EventQueue } from './events.ts'

export const channels = ['Shipping', 'Email', 'Analytics'] as const
export type Lane = (typeof channels)[number]
export const delays = {
  immediate: 'Immediate',
  fixed: 'Fixed delay',
  exponential: 'Exponential',
  jitter: 'Exponential + jitter',
}
export type Policy = {
  outbox: boolean
  dedup: boolean
  early: boolean
  dlq: boolean
  pressure: boolean
  retry: keyof typeof delays
  limit: number
  delay: number
  timeout: number
  workers: number
  batch: number
  process: number
  capacity: number
}
export type Traffic = {
  orders: number
  interval: number
  fanout: boolean
  publisher: number
  crash: number
  second: number
  malformed: number
}
export type Broker = { policy: Policy; traffic: Traffic }
export const basic: Policy = {
  outbox: false,
  dedup: false,
  early: false,
  dlq: true,
  pressure: false,
  retry: 'immediate',
  limit: 2,
  delay: 150,
  timeout: 300,
  workers: 1,
  batch: 1,
  process: 50,
  capacity: 50,
}
export const missing: Traffic = {
  orders: 1,
  interval: 20,
  fanout: false,
  publisher: 150,
  crash: 0,
  second: 0,
  malformed: 0,
}
export const standard: Broker = { policy: basic, traffic: missing }
export const presets = {
  missing: {
    title: 'The Missing Order',
    traffic: missing,
    goal: 'Recover the unsent event. The outbox must exist when the order is saved.',
  },
  double: {
    title: 'The Double Delivery',
    traffic: { ...missing, publisher: 0, crash: 350, fanout: true },
    goal: 'Keep one shipment through a crash after shipping. Try reusing the first result.',
  },
  poison: {
    title: 'The Poison Message',
    traffic: { ...missing, publisher: 0, orders: 6, malformed: 1 },
    goal: 'Find the invalid address in Dead letters. Repair and redrive it.',
  },
  backlog: {
    title: 'The Backlog',
    traffic: { ...missing, publisher: 0, orders: 100, interval: 5 },
    goal: 'Finish 100 orders in 5 s. Try backpressure and more workers.',
  },
  chaos: {
    title: 'Black Friday Chaos',
    traffic: {
      ...missing,
      orders: 500,
      interval: 10,
      fanout: true,
      crash: 550,
      second: 2250,
      malformed: 3,
    },
    goal: 'Finish 500 orders on all three queues in 30 s with at most eight workers per queue. Repair all invalid addresses.',
  },
}
export type Level = keyof typeof presets
const integer = (v: number, min: number, max: number) => Number.isInteger(v) && v >= min && v <= max
export function validPolicy(p: Policy) {
  return (
    !!p &&
    [p.outbox, p.dedup, p.early, p.dlq, p.pressure].every((x) => typeof x === 'boolean') &&
    typeof p.retry === 'string' &&
    Object.hasOwn(delays, p.retry) &&
    integer(p.workers, 1, 10) &&
    integer(p.batch, 1, 20) &&
    integer(p.capacity, 1, 1000) &&
    integer(p.process, 10, 2000) &&
    integer(p.limit, 0, 5) &&
    integer(p.timeout, 50, 5000) &&
    integer(p.delay, 50, 2000)
  )
}
export function validBroker(value: Broker) {
  const t = value?.traffic
  return (
    !!t &&
    validPolicy(value.policy) &&
    integer(t.orders, 1, 500) &&
    integer(t.interval, 0, 100) &&
    typeof t.fanout === 'boolean' &&
    integer(t.malformed, 0, t.orders) &&
    [t.publisher, t.crash, t.second].every((v) => integer(v, 0, 30000))
  )
}
export const commands = {
  crash: 'Crash worker 1',
  restart: 'Restart worker 1',
  pause: 'Pause queue',
  resume: 'Resume queue',
  add: 'Add worker',
  stop: 'Stop incoming orders',
  poison: 'Invalidate address',
  retry: 'Retry message',
  repair: 'Repair & redrive',
  all: 'Repair all dead letters',
  publisher: 'Crash publisher',
}
export type Action =
  | { at: number; type: 'policy'; policy: Policy }
  | { at: number; type: keyof typeof commands; lane: Lane; id: number }
export const states = [
  'Pending',
  'Waiting',
  'In flight',
  'Retrying',
  'Dead letters',
  'Completed',
  'Lost',
] as const
export type Status = (typeof states)[number]
export type Message = {
  id: number
  lane: Lane
  state: Status
  attempt: number
  worker: number
  due: number
  effect: number
  bad: boolean
  acked: boolean
  time: number
}
export type Entry = {
  at: number
  title: string
  why: string
  lane?: Lane
  msg?: Message
  personal?: boolean
}
export const firstId = 1042
export const key = (lane: Lane, id: number) => lane + '-' + id
export const horizon = 30000
export const eventId = (id: number) => 'EVT-' + id
export function payload(m: Message) {
  return {
    eventId: eventId(m.id),
    eventType: 'OrderConfirmed',
    orderId: 'BR-' + m.id,
    productId: 'BR-001',
    quantity: 1,
    customerId: 'USR-' + String(m.id - firstId + 1).padStart(3, '0'),
    schemaVersion: 1,
    address: m.bad ? null : 'Demo address',
  }
}
export function retryDelay(p: Policy, attempt: number, id: number) {
  const backoff = p.delay * 2 ** (attempt - 1)
  switch (p.retry) {
    case 'immediate':
      return 0
    case 'fixed':
      return p.delay
    case 'exponential':
      return backoff
    case 'jitter':
      return Math.round(backoff * (0.5 + ((id * 313 + attempt * 107) % 500) / 1000))
  }
}
type Job = Message & { generation: number; failures: number; durable: boolean }
type Pool = {
  lane: Lane
  paused: boolean
  down: boolean
  waiting: Job[]
  busy: number[]
  extra: number
  generation: number
}
const terminal = (state: Status) =>
  state === 'Completed' || state === 'Lost' || state === 'Dead letters'

// One stable event ID per order, one independent delivery record per subscription.
// Timers capture the attempt generation so old callbacks cannot acknowledge a new delivery.
export function simulateBroker(config: Broker, actions: Action[] = []) {
  const { traffic: t } = config
  const lanes: Lane[] = t.fanout ? [...channels] : ['Shipping']
  if (
    !validBroker(config) ||
    actions.length > 100 ||
    actions.some(
      (a, i) =>
        !integer(a.at, -1, horizon) ||
        (i && a.at < actions[i - 1].at) ||
        (a.type === 'policy'
          ? !validPolicy(a.policy)
          : a.at < 0 ||
            !Object.hasOwn(commands, a.type) ||
            !lanes.includes(a.lane) ||
            !integer(a.id, firstId, firstId + t.orders - 1)),
    )
  )
    throw Error('Invalid broker settings')
  let p = config.policy
  const q = new EventQueue(),
    events: Entry[] = [],
    messages: Job[] = []
  const pools = new Map<Lane, Pool>(
    lanes.map((lane) => [
      lane,
      {
        lane,
        paused: false,
        down: false,
        waiting: [],
        busy: Array(10).fill(0),
        extra: 0,
        generation: 0,
      },
    ]),
  )
  let stopped = false,
    offline = false,
    publisherVersion = 0,
    maxWorkers = p.workers
  const blocked: Job[][] = []
  const at = (time: number, phase: number, fn: () => void) => {
    if (time <= horizon) q.at(time, phase, fn)
  }
  const note = (title: string, why: string, lane?: Lane, personal = false) =>
    events.push({ at: q.now, title, why, lane, personal })
  function log(m: Job, title: string, why: string) {
    const { id, lane, state, attempt, worker, due, effect, bad, acked, time } = m
    events.push({
      at: q.now,
      title,
      why,
      lane,
      msg: { id, lane, state, attempt, worker, due, effect, bad, acked, time },
    })
  }
  function state(m: Job, next: Status, due = 0) {
    if (next !== 'In flight') m.worker = 0
    m.state = next
    m.time = q.now
    m.due = due
  }
  function lose(m: Job, why: string) {
    state(m, 'Lost')
    log(m, 'Lost', why)
  }
  function fail(m: Job, why: string) {
    m.generation++
    if (m.acked) {
      lose(m, why + ' The queue already received an early ACK.')
      return
    }
    if (m.failures >= p.limit) {
      if (!p.dlq) {
        lose(m, why + ' No retries or dead-letter queue remain.')
        return
      }
      state(m, 'Dead letters')
      log(m, 'Dead letter', why + ' Retry limit reached. Inspect the payload before redrive.')
      return
    }
    const wait = retryDelay(p, ++m.failures, m.id),
      generation = m.generation
    state(m, 'Retrying', q.now + wait)
    log(m, 'Retry scheduled', why + ' Return to the queue after ' + wait + ' ms.')
    at(m.due, 4, () => {
      if (m.generation === generation) enqueue(m, 'Redelivered')
    })
  }
  function dispatch(pool: Pool) {
    if (pool.paused) return
    const workers = Math.min(10, p.workers + pool.extra)
    maxWorkers = Math.max(maxWorkers, workers)
    for (let i = 0; i < workers && pool.waiting.length; i++) {
      if (i === 0 && pool.down) continue
      while (pool.busy[i] < p.batch && pool.waiting.length && pool.waiting[0].due <= q.now) {
        const m = pool.waiting.shift()!
        const settings = p,
          token = ++m.generation
        pool.busy[i]++
        m.worker = i + 1
        m.attempt++
        m.acked = settings.early
        const finish = q.now + settings.process,
          ack = finish + 100
        state(m, 'In flight', settings.early ? finish : q.now + settings.timeout)
        log(m, 'Received', 'Worker ' + m.worker + ' took delivery ' + m.attempt + '.')
        if (m.acked) log(m, 'Early ACK', 'The broker removed this message before work completed.')
        const release = () => {
          pool.busy[i]--
          dispatch(pool)
        }
        if (!settings.early)
          at(m.due, 3, () => {
            if (m.generation === token) {
              fail(m, 'No ACK before the delivery timeout.')
              release()
            }
          })
        at(finish, 1, () => {
          if (m.generation !== token) return
          if (m.bad) {
            fail(m, 'Shipping address is missing.')
            release()
            return
          }
          if (settings.dedup && m.effect)
            log(
              m,
              'Duplicate prevented',
              'The stored result for BR-' +
                m.id +
                ' already exists. Return it without repeating work.',
            )
          else {
            m.effect++
            log(
              m,
              m.lane === 'Shipping'
                ? 'Shipment created'
                : m.lane === 'Email'
                  ? 'Email sent'
                  : 'Sale counted',
              m.effect > 1
                ? 'This delivery repeated a completed business action.'
                : 'Saved the result for BR-' + m.id + '.',
            )
          }
          if (settings.early) {
            state(m, 'Completed')
            log(m, 'Completed', 'The worker finished after acknowledging.')
            release()
          } else
            at(ack, 2, () => {
              if (m.generation !== token) return
              m.generation++
              m.acked = true
              state(m, 'Completed')
              log(m, 'Acknowledged', 'The broker received the ACK and closed this delivery.')
              release()
            })
        })
      }
    }
    flush()
  }
  function enqueue(m: Job, title: string) {
    const pool = pools.get(m.lane)!
    state(m, 'Waiting', q.now + 50)
    m.worker = 0
    m.acked = false
    pool.waiting.push(m)
    log(m, title, 'Queued for ' + m.lane + '. A worker can receive it after 50 ms.')
    at(m.due, 5, () => dispatch(pool))
  }
  // Capacity applies to new publications. Already accepted retries retain a place.
  function flush() {
    if (offline) return
    while (blocked.length && lanes.every((l) => pools.get(l)!.waiting.length < p.capacity)) {
      const batch = blocked.shift()!
      for (const m of batch) enqueue(m, 'Published')
    }
  }
  function publish(batch: Job[]) {
    if (batch[0].state !== 'Pending') return
    if (offline && !batch[0].durable) {
      for (const m of batch) lose(m, 'The publisher was offline and no outbox row exists.')
      return
    }
    const full = lanes.some((l) => pools.get(l)!.waiting.length >= p.capacity)
    if (full && !p.pressure && !batch[0].durable) {
      for (const m of batch)
        lose(m, 'A destination queue was full. The publisher dropped the event.')
      return
    }
    if (full || offline)
      for (const m of batch) {
        m.due = 0
        log(
          m,
          'Held',
          offline
            ? 'The outbox will retry after restart.'
            : 'Waiting for space before publishing to every subscription.',
        )
      }
    blocked.push(batch)
    flush()
  }
  function crashPublisher() {
    offline = true
    const token = ++publisherVersion
    note(
      'Publisher offline',
      'Checkout saved the order separately from the publisher. Recovery takes 300 ms.',
    )
    for (const m of messages)
      if (m.state === 'Pending' && !m.durable)
        lose(m, 'The publisher crashed before sending. No outbox row survived.')
    for (let i = blocked.length - 1; i >= 0; i--) if (!blocked[i][0].durable) blocked.splice(i, 1)
    at(q.now + 300, 0, () => {
      if (publisherVersion === token) {
        offline = false
        note('Publisher online', 'Publishing resumes for saved events.')
        flush()
      }
    })
  }
  function restart(pool: Pool) {
    pool.down = false
    pool.generation++
    note('Worker online', 'Worker 1 can take messages again.', pool.lane)
    dispatch(pool)
  }
  function crash(pool: Pool, automatic: boolean) {
    pool.down = true
    const token = ++pool.generation
    note(
      'Worker offline',
      automatic ? 'Worker 1 restarts after 200 ms.' : 'Restart worker 1 manually.',
      pool.lane,
    )
    for (const m of messages)
      if (m.lane === pool.lane && m.state === 'In flight' && m.worker === 1 && m.generation > 0) {
        if (m.acked) {
          m.generation++
          if (m.effect) {
            state(m, 'Completed')
            log(m, 'Completed', 'The early ACK and business action both succeeded.')
          } else lose(m, 'Worker crashed after the early ACK but before finishing.')
        } else {
          // Leave the broker lease alive even though the worker has gone away.
          const generation = ++m.generation
          m.worker = 0
          log(m, 'Interrupted', 'No ACK. The broker will wait until ' + m.due + ' ms.')
          at(m.due, 3, () => {
            if (m.generation === generation) fail(m, 'The crashed worker never acknowledged.')
          })
        }
        m.worker = 0
      }
    pool.busy[0] = 0
    dispatch(pool)
    if (automatic)
      at(q.now + 200, 0, () => {
        if (pool.generation === token) restart(pool)
      })
  }
  function intervene(a: Action) {
    if (a.type === 'policy') {
      p = a.policy
      note(
        'Policy applied',
        'Future deliveries use the new settings. Existing orders keep their original outbox status.',
        undefined,
        true,
      )
      pools.forEach(dispatch)
      return
    }
    const pool = pools.get(a.lane)!
    note(commands[a.type], 'Manual action on ' + a.lane + ' for BR-' + a.id + '.', a.lane, true)
    switch (a.type) {
      case 'crash':
        crash(pool, false)
        break
      case 'restart':
        restart(pool)
        break
      case 'publisher':
        crashPublisher()
        break
      case 'stop':
        stopped = true
        break
      case 'pause':
        pool.paused = true
        break
      case 'resume':
        pool.paused = false
        dispatch(pool)
        break
      case 'add':
        pool.extra = Math.min(10 - p.workers, pool.extra + 1)
        dispatch(pool)
        break
      default:
        for (const m of messages) {
          if (m.lane !== a.lane || (a.type !== 'all' && m.id !== a.id)) continue
          if (a.type === 'poison') {
            if (!terminal(m.state) && m.lane === 'Shipping') {
              m.bad = true
              log(m, 'Address removed', 'The simulated address is now empty.')
            }
          } else if (m.state === 'Dead letters' || (a.type === 'retry' && m.state === 'Retrying')) {
            const repair = a.type !== 'retry'
            m.generation++
            m.failures = 0
            if (repair) m.bad = false
            enqueue(m, repair ? 'Repaired & redriven' : 'Manual retry')
          }
        }
    }
  }
  if (t.publisher) at(t.publisher, 0, crashPublisher)
  for (const time of [t.crash, t.second])
    if (time) at(time, 0, () => crash(pools.get('Shipping')!, true))
  for (let i = 0; i < t.orders; i++)
    at(100 + i * t.interval, 1, () => {
      if (stopped) return
      const batch = lanes.map((lane): Job => ({
        id: firstId + i,
        lane,
        state: 'Pending',
        attempt: 0,
        worker: 0,
        due: q.now + 100,
        effect: 0,
        bad: lane === 'Shipping' && i < t.malformed,
        acked: false,
        time: q.now,
        generation: 0,
        failures: 0,
        durable: p.outbox,
      }))
      messages.push(...batch)
      for (const m of batch)
        log(
          m,
          'Order saved',
          m.durable
            ? 'Order and pending event committed together in the outbox.'
            : 'Order saved. The unsent event lives only in memory.',
        )
      at(q.now + 100, 2, () => publish(batch))
    })
  for (const a of actions)
    if (a.type === 'policy' && a.at === -1) {
      p = a.policy
      maxWorkers = p.workers
    } else at(a.at, 8, () => intervene(a))
  q.run()
  const unfinished = messages.filter((m) => !terminal(m.state)).length
  const last = events.at(-1)?.at ?? 0
  const end = unfinished ? horizon : Math.min(horizon, Math.max(800, last + 100))
  const shipping = messages.filter((m) => m.lane === 'Shipping')
  const total = (lane: Lane) => messages.reduce((n, m) => n + (m.lane === lane ? m.effect : 0), 0)
  const metrics = {
    orders: shipping.length,
    published: events.filter((e) => e.title === 'Published' && e.lane === 'Shipping').length,
    shipments: total('Shipping'),
    unique: shipping.filter((m) => m.effect > 0).length,
    emails: total('Email'),
    analytics: total('Analytics'),
    missing: shipping.filter((m) => !m.effect).length,
    duplicates: messages.reduce((n, m) => n + Math.max(0, m.effect - 1), 0),
    prevented: events.filter((e) => e.title === 'Duplicate prevented').length,
    deliveries: messages.reduce((n, m) => n + m.attempt, 0),
    retries: messages.reduce((n, m) => n + Math.max(0, m.attempt - 1), 0),
    dead: messages.filter((m) => m.state === 'Dead letters').length,
    lost: messages.filter((m) => m.state === 'Lost').length,
    unfinished,
    maxWorkers,
    last,
  }
  return { config, actions, events, end, lanes, metrics }
}
export type Run = ReturnType<typeof simulateBroker>
export function snapshot(run: Run, t: number) {
  const messages = new Map<string, Message>()
  const entries: Entry[] = []
  const paused = new Set<Lane>(),
    down = new Set<Lane>()
  let offline = false
  for (const e of run.events) {
    if (e.at > t) break
    entries.push(e)
    if (e.msg) messages.set(key(e.msg.lane, e.msg.id), e.msg)
    if (e.title === 'Publisher offline') offline = true
    if (e.title === 'Publisher online') offline = false
    if (e.lane) {
      if (e.title === 'Worker offline') down.add(e.lane)
      if (e.title === 'Worker online') down.delete(e.lane)
      if (e.title === commands.pause) paused.add(e.lane)
      if (e.title === commands.resume) paused.delete(e.lane)
    }
  }
  return { messages: [...messages.values()], entries, paused, down, offline }
}
export function won(run: Run, level: Level) {
  const m = run.metrics
  return (
    m.orders === presets[level].traffic.orders &&
    m.unique === m.orders &&
    !m.duplicates &&
    !m.dead &&
    !m.lost &&
    !m.unfinished &&
    m.last <= (level === 'backlog' ? 5000 : horizon) &&
    (level !== 'chaos' || m.maxWorkers <= 8)
  )
}
export function firstChange(a: Run, b: Run) {
  const visible = (r: Run) => r.events.filter((e) => !e.personal)
  const x = visible(a),
    y = visible(b)
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const l = x[i],
      r = y[i]
    if (
      !l ||
      !r ||
      l.title !== r.title ||
      l.at !== r.at ||
      l.why !== r.why ||
      l.lane !== r.lane ||
      l.msg?.due !== r.msg?.due ||
      l.msg?.id !== r.msg?.id
    )
      return Math.min(l?.at ?? Infinity, r?.at ?? Infinity)
  }
  return -1
}
