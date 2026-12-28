import {
  bulk,
  duration,
  disruptions,
  validPayment,
  price,
  keyOf,
  strategies,
  type PaymentPlan,
  type Intervention,
} from './chargePlan.ts'
export type Attempt = {
  id: number
  at: number
  server: number
  key: string
  amount: number
  source: string
}
export type Entry = {
  at: number
  step: string
  text: string
  attempt: number
  delta?: number
  ref?: string
  expires?: number
}
type Transaction = { at: number; ref: string; amount: number; refunded: boolean; attempt: number }
type Order = {
  id: number
  start: number
  attempts: number
  payments: Transaction[]
  receipt: number
  copies: number
  calls: number
  manual: number
  claims: Set<Claim>
  seen: Set<string>
  deliver?: () => void
}
type Claim = {
  key: string
  server: number
  order: Order
  a: Attempt
  expires: number
  state: string
}
export function simulateCharges(input: PaymentPlan, focus = 0) {
  const { lesson, p, custom, actions, guard } = input
  const sale = bulk(input),
    end = duration(input)
  const tick = (t: number) => Number.isInteger(t) && t >= 0 && t <= end && t % 10 === 0
  const count = custom
    ? custom.counts.reduce((a, b) => a + b, 0) * 20
    : sale
      ? p.buyers
      : lesson === 3
        ? 2
        : 1
  if (
    !validPayment(p) ||
    !Number.isInteger(lesson) ||
    lesson < 0 ||
    lesson > 4 ||
    (custom &&
      (custom.counts.length !== 10 ||
        custom.counts.some((n) => !Number.isInteger(n) || n < 0) ||
        count < 1 ||
        count > 10000)) ||
    !Number.isInteger(focus) ||
    focus < 0 ||
    focus >= count ||
    (guard !== undefined && !tick(guard)) ||
    actions.length > 24 ||
    actions.some(
      (f) =>
        !tick(f.at) ||
        !Number.isInteger(f.order) ||
        f.order < 0 ||
        f.order >= count ||
        ![...disruptions, 'Pay', 'Retry', 'Reconcile', 'Refund extras'].includes(f.kind) ||
        (f.count !== undefined && (![1, 10, 100, 1000].includes(f.count) || f.kind !== 'Retry')),
    ) ||
    actions.reduce((n, f) => n + (f.count ?? 1), 0) > 2024
  )
    throw Error('Check payment settings, action limits and order numbers.')
  const trace: Entry[] = [],
    attempts: Attempt[] = []
  const jobs = Array.from({ length: end / 10 + 1 }, () => [] as (() => void)[])
  const schedule = (t: number, fn: () => void) => {
    if (t <= end) jobs[t / 10].push(fn)
  }
  let time = 0,
    serial = 0,
    outage = -1
  const metrics = {
    requests: 0,
    deliveries: 0,
    executions: 0,
    calls: 0,
    charges: 0,
    duplicates: 0,
    receipts: 0,
    completed: 0,
    charged: 0,
    refunded: 0,
    extra: 0,
    reused: 0,
    conflicts: 0,
    recovered: 0,
    peakKeys: 0,
    blocked: 0,
  }
  const frames: { at: number; values: typeof metrics }[] = []
  const event = (o: Order, step: string, text: string, attempt = 0, meta: Partial<Entry> = {}) => {
    if (o.id === focus) trace.push({ at: time, step, text, attempt, ...meta })
  }
  const method = strategies.indexOf(p.method)
  const local = method === 2,
    cache = method === 3,
    durable = method === 4 || method === 6
  const protectedFlow = () => method === 6 || (guard !== undefined && time > guard)
  const useProvider = () => p.provider || method === 5 || protectedFlow()
  const registry = new Map<string, Claim>()
  const provider = new Map<string, Transaction & { expires: number }>()
  const slots = (o: Order) => o.claims
  const fault = (o: Order, kind: Intervention['kind'], length: number) =>
    actions.some((f) => f.order === o.id && f.kind === kind && f.at <= time && time < f.at + length)
  function update(c: Claim, state: string) {
    if (registry.get(c.key) !== c || (state === 'Completed' && c.state === state)) return
    c.state = state
    event(c.order, 'Registry', state, c.a.id, { ref: c.key, expires: c.expires })
  }
  function remove(c: Claim, reason: string) {
    if (registry.get(c.key) !== c) return
    update(c, reason)
    registry.delete(c.key)
    c.order.claims.delete(c)
  }
  function acknowledge(o: Order, id: number, tx: Transaction, recovery = false) {
    if (!o.seen.has(tx.ref)) {
      o.seen.add(tx.ref)
      event(o, 'Database', 'Recorded ' + tx.ref, id, { ref: tx.ref })
    }
    if (o.receipt < 0 || (!protectedFlow() && !recovery && method !== 5 && !p.provider)) {
      if (o.receipt < 0) {
        o.receipt = time
        metrics.completed++
      }
      o.copies++
      metrics.receipts++
      event(o, 'Receipt', 'Issued for ' + tx.ref, id, { ref: tx.ref })
    } else event(o, 'Receipt', 'Reused original receipt', id, { ref: tx.ref })
  }
  function reconcile(o: Order, refund = false) {
    const first = o.payments[0]
    if (!first) {
      event(o, 'Audit', 'Provider has no debit', 0)
      return
    }
    const missing = o.receipt < 0
    event(o, 'Audit', o.payments.length + ' provider debit(s) · ' + o.seen.size + ' recorded', 0)
    if (missing) {
      acknowledge(o, first.attempt, first, true)
      metrics.recovered++
    }
    for (const c of slots(o)) if (c.state !== 'Completed') update(c, 'Completed')
    if (refund)
      for (const tx of o.payments.slice(1)) {
        if (tx.refunded) continue
        tx.refunded = true
        metrics.refunded += tx.amount
        metrics.extra -= tx.amount
        event(o, 'Refund', 'Returned extra debit ' + tx.ref, tx.attempt, {
          delta: -tx.amount,
          ref: tx.ref,
        })
      }
  }
  // Deterministic assignments keep the same orders exposed when changing protection.
  const chosen = (i: number, seed: number, percent: number) =>
    (i * seed + Math.floor(i / 100) * 17) % 100 < percent
  function submit(o: Order, source: string, retry = 0, amount = price) {
    const id = ++o.attempts
    const server = (o.id + id - 1) % p.servers
    const key = keyOf(o.id) + (!protectedFlow() && p.fresh && id > 1 ? '-' + id : '')
    const a: Attempt = { id, at: time, key, source, amount, server }
    if (o.id === focus) attempts.push(a)
    metrics.requests++
    const emit = (stage: string, msg: string, meta?: Partial<Entry>) =>
      event(o, stage, msg, id, meta)
    emit('Checkout', source)
    let answered = false
    const dropped = sale && id === 1 && chosen(o.id, 37, p.loss)
    const crashed = sale && id === 1 && o.id % 127 === 5
    const slow = sale && id === 1 && o.id % 53 === 7
    const reusable = () => {
      metrics.reused++
      answered = true
      emit('API', 'Saved result returned')
    }
    const lost = () => {
      answered = true
      metrics.conflicts++
      emit('API', 'Conflict · amount does not match order')
    }
    const started = time
    schedule(time + p.timeout, () => {
      if (answered || o.receipt >= 0) return
      emit('Checkout', 'Timed out · outcome unknown')
      if (retry < p.retries && (source === 'Pay' || source === 'Automatic retry'))
        schedule(time + p.delay, () => {
          if (o.receipt < 0 && o.manual < started) submit(o, 'Automatic retry', retry + 1, amount)
        })
    })
    schedule(time + 100, () => {
      if (fault(o, 'Drop request', 110)) {
        emit('Network', 'Request lost before API')
        return
      }
      emit('API', 'Server ' + String.fromCharCode(65 + server))
      const guardOn = guard !== undefined && time > guard
      if ((protectedFlow() || durable || cache || local || useProvider()) && amount !== price) {
        lost()
        return
      }
      if (guardOn && o.payments.length) {
        reconcile(o)
        reusable()
        return
      }
      if (protectedFlow() && o.receipt >= 0) {
        reusable()
        return
      }
      let c: Claim | undefined
      if (local || cache || durable || protectedFlow()) {
        const k = (local ? 'S' + (server + 1) + '/' : '') + (protectedFlow() ? keyOf(o.id) : key)
        const old = registry.get(k)
        if (cache && time < outage && !protectedFlow()) emit('Registry', 'Cache offline · bypassed')
        else if (old) {
          if (old.a.amount !== amount) {
            lost()
            return
          }
          if (old.state === 'Completed') {
            reusable()
            return
          }
          if (p.wait || protectedFlow()) {
            emit('Registry', 'Joined pending operation', { ref: k, expires: old.expires })
            if (old.state === 'Unknown' && (p.recover || protectedFlow()))
              schedule(time + 200, () => {
                if (!answered && o.receipt < 0 && o.payments.length) {
                  reconcile(o)
                  update(old, 'Completed')
                }
              })
            return
          }
          emit('Registry', 'Busy · forwarded anyway', { ref: k })
        } else {
          if (cache && !protectedFlow() && registry.size >= p.capacity)
            remove(registry.values().next().value!, 'Evicted')
          const expires = durable || protectedFlow() ? -1 : time + p.ttl * 1000
          c = { key: k, server, order: o, a, expires, state: 'Processing' }
          registry.set(k, c)
          o.claims.add(c)
          metrics.peakKeys = Math.max(metrics.peakKeys, registry.size)
          update(c, 'Processing')
          if (expires >= 0) {
            const held = c
            schedule(expires, () => remove(held, 'Expired'))
          }
        }
      }
      emit('Outbox', protectedFlow() ? 'Claim and message saved together' : 'Payment queued')
      let claimed = false
      function deliver() {
        metrics.deliveries++
        emit('Queue', 'Payment message delivered')
        if (protectedFlow() && (claimed || o.receipt >= 0)) {
          emit('Worker', 'Repeated delivery skipped')
          metrics.blocked++
          return
        }
        claimed = true
        metrics.executions++
        emit('Worker', 'Payment started')
        const execution = time
        schedule(time + 100, () => {
          if (
            actions.some(
              (f) =>
                f.order === o.id && f.kind === 'Crash worker' && f.at >= execution && f.at <= time,
            )
          ) {
            emit('Worker', 'Stopped before charge')
            if (c) remove(c, 'Released')
            return
          }
          metrics.calls++
          o.calls++
          const pk = protectedFlow() ? keyOf(o.id) : key
          const prior = provider.get(pk)
          let tx: Transaction
          if (useProvider() && prior && time < prior.expires) {
            if (prior.amount !== amount) {
              lost()
              return
            }
            tx = prior
            metrics.reused++
            emit('Provider', 'Reused ' + tx.ref, { ref: tx.ref })
          } else if (protectedFlow() && o.payments.length) {
            tx = o.payments[0]
            metrics.reused++
            emit('Provider', 'Recovered by order · ' + tx.ref, { ref: tx.ref })
          } else {
            tx = {
              at: time,
              ref: 'CH-' + String(++serial).padStart(4, '0'),
              amount,
              refunded: false,
              attempt: id,
            }
            if (o.payments.length) {
              metrics.duplicates++
              metrics.extra += amount
            }
            metrics.charges++
            metrics.charged += amount
            o.payments.push(tx)
            emit('Provider', 'Debited ' + tx.ref, { ref: tx.ref, delta: amount })
            if (useProvider()) {
              const expires = time + p.ttl * 1000
              provider.set(pk, { ...tx, expires })
              emit('Provider', 'Key saved', { ref: pk, expires })
            }
          }
          const debit = tx
          const sent = time
          schedule(time + 50, () => {
            const crash =
              crashed ||
              actions.some(
                (f) =>
                  f.kind === 'Crash worker' && f.order === o.id && f.at > execution && f.at <= time,
              )
            if (crash || dropped || fault(o, 'Drop response', 60)) {
              emit(
                crash ? 'Worker' : 'Network',
                crash ? 'Worker crashed before recording' : 'Provider reply lost',
              )
              if (c) update(c, 'Unknown')
              if (protectedFlow() || p.recover)
                schedule(time + 300, () => {
                  if (o.receipt < 0) {
                    reconcile(o)
                    if (c) update(c, 'Completed')
                  }
                })
              return
            }
            const delayed = slow || fault(o, 'Delay database write', 300)
            if (delayed) emit('Database', 'Write delayed by 800 ms')
            schedule(time + (delayed ? 800 : 0), () => {
              if (
                delayed &&
                actions.some(
                  (f) =>
                    f.kind === 'Crash worker' && f.order === o.id && f.at > sent && f.at <= time,
                )
              ) {
                if (c) update(c, 'Unknown')
                emit('Worker', 'Worker crashed during write')
                if (protectedFlow() || p.recover)
                  schedule(time + 300, () => {
                    reconcile(o)
                    if (c) update(c, 'Completed')
                  })
                return
              }
              if (c) update(c, 'Completed')
              acknowledge(o, id, debit)
              answered = true
            })
          })
        })
      }
      o.deliver = deliver
      schedule(time + 50, deliver)
      if (
        (sale && id === 1 && o.id % 13 === 2) ||
        (id === 1 &&
          actions.some(
            (f) =>
              f.kind === 'Duplicate message' && f.order === o.id && f.at <= time && f.at >= started,
          ))
      )
        schedule(time + 100, deliver)
    })
  }
  const arrivals = custom
    ? Array.from({ length: 200 }, (_, i) =>
        Array<number>(custom.counts[i % 10]).fill(i * 100),
      ).flat()
    : []
  const orders = Array.from({ length: count }, (_, id): Order => ({
    id,
    start: custom ? arrivals[id] : sale ? Math.floor((id * 3500) / count) * 10 : id * 2000,
    attempts: 0,
    payments: [],
    receipt: -1,
    copies: 0,
    calls: 0,
    manual: -1,
    claims: new Set(),
    seen: new Set(),
  }))
  for (const o of orders) {
    schedule(o.start, () => submit(o, 'Pay'))
    if (sale && chosen(o.id, 73, p.duplicates))
      schedule(o.start + 20, () => submit(o, 'Network repeat'))
    if (sale && o.id % 41 === 4) schedule(o.start + 20000, () => submit(o, 'Late replay'))
  }
  for (const action of actions)
    schedule(action.at, () => {
      const o = orders[action.order]
      event(o, 'Action', action.kind)
      switch (action.kind) {
        case 'Double-click Pay':
        case 'Pay':
          if (method === 1 && o.attempts) event(o, 'Checkout', 'Pay button disabled')
          else submit(o, 'Extra tap')
          break
        case 'Retry':
        case 'Replay request':
        case 'Change amount':
          if (action.kind === 'Retry') o.manual = time
          for (let i = 0; i < (action.count ?? 1); i++)
            submit(o, action.kind, 0, action.kind === 'Change amount' ? 4999 : price)
          break
        case 'Restart API':
          if (local) for (const c of [...registry.values()]) remove(c, 'Restarted')
          break
        case 'Expire key':
          if (!durable && !protectedFlow()) for (const c of slots(o)) remove(c, 'Expired')
          for (const k of provider.keys())
            if (k === keyOf(o.id) || k.startsWith(keyOf(o.id) + '-')) {
              provider.delete(k)
              event(o, 'Provider', 'Expired', 0, { ref: k, expires: time })
            }
          break
        case 'Cache outage':
          outage = time + 1000
          break
        case 'Duplicate message':
          if (o.deliver) o.deliver()
          break
        case 'Duplicate webhook':
          if (o.payments.length) acknowledge(o, o.payments[0].attempt, o.payments[0])
          break
        case 'Reconcile':
        case 'Refund extras':
          reconcile(o, action.kind === 'Refund extras')
          break
      }
    })
  if (guard !== undefined)
    schedule(guard + 10, () => {
      for (const o of orders) if (o.payments.length && o.receipt < 0) reconcile(o)
    })
  for (time = 0; time <= end; time += 10) {
    const work = jobs[time / 10]
    if (!work.length) continue
    for (const fn of work) fn()
    frames.push({ at: time, values: { ...metrics } })
  }
  const latencies = orders
    .filter((o) => o.receipt >= 0)
    .map((o) => o.receipt - o.start)
    .sort((a, b) => a - b)
  const problems = orders.filter(
    (o) => o.payments.length !== 1 || o.copies !== 1 || o.payments[0].amount !== price,
  )
  const unresolved = orders.filter(
    (o) =>
      o.payments.some((tx, i) => (i ? !tx.refunded : tx.amount !== price)) ||
      (o.payments.length && o.receipt < 0) ||
      o.copies > 1,
  ).length
  const missing = count - metrics.completed
  const won =
    !input.free &&
    !custom &&
    metrics.duplicates === 0 &&
    unresolved === 0 &&
    metrics.receipts === metrics.completed &&
    (lesson === 4 ? metrics.completed >= count * 0.99 : !missing) &&
    (lesson !== 1 || metrics.calls === 1) &&
    (lesson !== 2 || metrics.recovered === 1)
  const stats = {
    ...metrics,
    won,
    missing,
    unresolved,
    count,
    p95: latencies[Math.ceil(latencies.length * 0.95) - 1] ?? 0,
  }
  return {
    input,
    focus,
    trace,
    attempts,
    frames,
    stats,
    end,
    start: orders[focus].start,
    problems: problems.map((o) => o.id),
  }
}
export type ChargeRun = ReturnType<typeof simulateCharges>
