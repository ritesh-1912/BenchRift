import {
  active,
  chaosPlan,
  dbKind,
  ingress,
  store,
  validate,
  type Plan,
  type Policy,
} from './chaosPlan.ts'
import { cacheKind, controlKind, hubKind } from './graph.ts'
import { arrivals } from './engine.ts'

type Job = { id: number; born: number; retry: number; wait: number; buy: boolean; paid: boolean }
const clamp = (x: number) => Math.max(0, Math.min(1, x))
function percentile(hist: Map<number, number>, count: number) {
  let remaining = Math.ceil(0.95 * count)
  for (const [ms, n] of [...hist].sort((a, b) => a[0] - b[0])) if ((remaining -= n) <= 0) return ms
  return 0
}
// Key draws by customer, attempt and component so removing a fault can't
// reshuffle the random decisions of every subsequent customer.
function draw(id: number, salt: number) {
  let x = Math.imul(id ^ Math.imul(salt, 0x9e3779b1), 0x85ebca6b)
  x = Math.imul(x ^ (x >>> 16), 0xc2b2ae35)
  return ((x ^ (x >>> 16)) >>> 0) % 100
}
const initial = () => ({
  arrived: 0,
  ok: 0,
  failed: 0,
  orders: 0,
  confirmed: 0,
  failedOrders: 0,
  duplicates: 0,
  lost: 0,
  retries: 0,
  attempts: 0,
  fallbacks: 0,
  peak: 0,
})
type Sample = {
  id: number
  buy: boolean
  born: number
  retry: number
  ms: number
  path: string[]
  outcome: string
  reason: string
}
export function simulateChaos(input: Plan) {
  validate(input)
  const { custom, seed } = input,
    g = custom?.g ?? store
  const nodes = g.parts.filter((n) => !controlKind(n.kind))
  const edges = g.wires.filter((w) => w.port !== 'control')
  const client = nodes.find((n) => n.kind === 'client')!
  const next = Object.fromEntries(
    nodes.map((n) => [
      n.id,
      edges.flatMap((w, i) =>
        w.from === n.id ? [{ ...w, i, toNode: nodes.find((v) => v.id === w.to)! }] : [],
      ),
    ]),
  )
  const frames: Frame[] = [],
    events: { at: number; label: string }[] = [],
    totals = initial()
  const calendar = Array.from({ length: 120 }, () => [] as Job[])
  const latency = new Map<number, number>()
  const breakers = new Map<string, number>()
  const pattern = custom ? arrivals(custom.load) : []
  let p = input.p,
    aborted = -1,
    busy = 0,
    warm = 0,
    priorRegion = false,
    unmirrored = 0,
    lastActive = -1
  const demand = (t: number, multiplier: number) => {
    if (custom) return Math.min(2500, Math.round(pattern[t % 10] * 10 * multiplier))
    // 40 ordinary seconds and 80 seconds at five times normal demand.
    const base = (s: number) => s + Math.min(80, Math.max(0, s - 10)) * 4
    const start = base(t)
    return Math.floor(((start + multiplier) * 100000) / 440) - Math.floor((start * 100000) / 440)
  }
  function tick(t: number) {
    const event = (label: string) => events.push({ at: t, label })
    for (const a of input.actions)
      if (a.at === t) {
        p = a.p
        event('Protection settings applied')
      }
    const faults = aborted < 0 ? input.faults.filter((f) => active(f, t)) : []
    if (faults.length) lastActive = t
    if (aborted < 0)
      for (const f of input.faults)
        if (f.on) {
          if (f.start === t) event(f.kind + ' started')
          if (f.start + f.duration === t) event(f.kind + ' cleared')
        }
    const region = faults.find((f) => f.kind === 'Regional outage')
    if (region && !priorRegion && unmirrored) {
      totals.lost += unmirrored
      event(unmirrored + ' confirmations lost in the failed region')
    }
    priorRegion = !!region
    unmirrored = 0
    let multiplier = 1
    for (const f of faults)
      if (ingress(f.kind) && f.kind !== 'Hot traffic') {
        const ramp = f.kind === 'Traffic ramp' ? (t - f.start + 1) / f.duration : 1
        multiplier = Math.min(5, multiplier + ((f.power - 1) * ramp * f.radius) / 100)
      }
    const count = demand(t, multiplier)
    if (p.scale && busy >= 2) {
      if (warm <= t) event('Two additional API copies ready')
      warm = t + 12
    }
    const extra = p.scale && warm > t ? 2 : 0
    const credits =
      75 +
      35 * (p.api + extra) +
      Math.ceil(p.db / 5) +
      Number(p.replicas) * 70 +
      Number(p.failover) * 150 +
      Number(p.buffer) * 30 +
      Number(p.fallback) * 20 +
      Number(p.dedupe) * 15
    totals.peak = Math.max(totals.peak, credits)
    const sample: Sample[] = [],
      flow = edges.map(() => 0),
      hist = new Map<number, number>()
    const metrics = Object.fromEntries(
      nodes.map((n, i) => {
        const list = faults.filter((f) => f.target === n.id)
        const api = n.kind === 'api',
          db = dbKind(n)
        const base = api
          ? n.rate * (p.api + extra)
          : db
            ? custom
              ? Math.round((n.rate * p.db) / 400)
              : p.db
            : ['queue', 'worker'].includes(n.kind)
              ? n.rate
              : Infinity
        let cap = base
        for (const f of list) {
          const fraction = f.radius / 100
          if (
            [
              'Capacity cut',
              'Connection exhaustion',
              'Pause consumers',
              'Database outage',
              'Zone outage',
              'Restart server',
            ].includes(f.kind)
          )
            cap *= 1 - fraction * (f.kind === 'Zone outage' ? 0.5 : 1)
          if (f.kind === 'Server crash') cap = Math.max(0, cap - n.rate * f.power * fraction)
          if (f.kind === 'Slow queries') cap /= 1 + (f.power / 160) * fraction
        }
        if (n.outage) cap = 0
        const backup =
          p.failover && ((db && cap === 0) || list.some((f) => f.kind === 'Regional outage'))
        if (backup) cap = base
        const open = p.breaker && (breakers.get(n.id) ?? 0) > t
        const blocked =
          list.some(
            (f) =>
              ['Disconnect service', 'Regional outage', 'Cache outage'].includes(f.kind) &&
              f.radius === 100,
          ) && !backup
        return [
          n.id,
          {
            i,
            base,
            cap: Math.floor(cap),
            open,
            backup,
            blocked,
            list,
            received: 0,
            used: 0,
            reads: 0,
            errors: 0,
            miss: 0,
            hits: 0,
            affected: 0,
            delay: 0,
            wait: 0,
            reason: '',
          },
        ]
      }),
    )
    const jobs = calendar[t],
      retrying = jobs.filter((j) => j.retry > 0 && j.wait === 0).length
    let ok = 0,
      failed = 0,
      retrySlots = p.budget ? Math.floor((count * p.retry) / 100) : Infinity,
      queued = 0,
      fallbacks = 0
    totals.retries += retrying
    for (let j = 0; j < count; j++) {
      const id = t * 5000 + j + 1,
        buy = id % 10 === 0
      jobs.push({ id, born: t, retry: 0, wait: 0, buy, paid: false })
      if (buy) totals.orders++
    }
    totals.arrived += count
    totals.attempts += jobs.length
    for (let j = 0; j < jobs.length; j++) {
      const job = jobs[j],
        { id, buy, retry } = job
      let n = client,
        ms = 20,
        reason = '',
        message = '',
        repeated = false,
        standby = false,
        held = false
      const path: string[] = []
      while (true) {
        const m = metrics[n.id],
          db = dbKind(n),
          cache = cacheKind(n.kind)
        const salt = seed + 31 * m.i + retry * 719
        path.push(n.id)
        m.received++
        ms += n.kind === 'api' ? 30 : db ? 65 : 10
        if (n.kind === 'reply') break
        if (n.kind === 'client' && p.limit && j >= p.rate) reason = 'Admission limit'
        let cold = false,
          delta = 0
        for (const f of m.list) {
          if (draw(id, salt + 13 * f.kind.length) >= f.radius) continue
          switch (f.kind) {
            case 'Cache outage':
            case 'Expire entries':
              cold = true
              break
            case 'Disconnect service':
              reason = 'No connection'
              break
            case 'Regional outage':
              if (!m.backup) reason = 'Region unreachable'
              else standby = true
              break
            case 'Packet loss':
            case 'Application errors':
              reason = 'No reply'
              break
            case 'Duplicate delivery':
              repeated = true
              break
            case 'Network delay':
            case 'Slow queries':
              delta += f.power
              break
          }
        }
        if (m.backup) standby = true
        const readCopy = db && !buy && p.replicas
        if (readCopy) delta = 0
        ms += delta
        m.delay = Math.max(m.delay, delta)
        if (db && !buy && m.open) reason = 'Breaker open'
        if (!reason && (readCopy ? m.reads >= m.base : m.used >= m.cap)) {
          reason = m.cap ? 'Capacity exhausted' : 'Service unavailable'
          if (
            p.buffer &&
            job.wait < 2 &&
            m.wait < Math.min(1000, n.kind === 'queue' ? n.buffer : 500) &&
            t < 119
          ) {
            held = true
            m.wait++
          }
        }
        if (!reason && ms > 1000) {
          if (db && buy) {
            if (job.paid && !p.dedupe) totals.duplicates++
            job.paid = true
          }
          reason = 'Request timed out'
        }
        if (reason) {
          m.errors++
          m.reason = reason
          for (const v of path) metrics[v].affected++
          if (!held && !buy && p.degrade && n.kind !== 'client') {
            message = 'Basic catalogue'
            reason = ''
            ms = 95
          }
          break
        }
        if (readCopy) m.reads++
        else m.used++
        let links = next[n.id]
        if (n.kind === 'gateway')
          links = links.filter((w) => w.port === (buy ? 'checkout' : 'catalog'))
        if (cache) {
          const hot = faults.some((f) => f.kind === 'Hot traffic' && draw(id, salt + 5) < f.radius)
          const hit = !cold && !hot && draw(id, salt + 20) < n.hits
          const saved = !hit && p.fallback && !buy
          if (hit || saved) m.hits++
          else m.miss++
          if (saved) message = 'Saved product page'
          links = links.filter((w) => w.port === (hit || saved ? 'hit' : 'miss'))
        }
        const link = links[hubKind(n.kind) ? (id + retry) % links.length : 0]
        flow[link.i]++
        n = link.toNode
      }
      let outcome = 'Completed'
      if (!reason) {
        ok++
        if (buy) {
          totals.confirmed++
          if (!p.failover && !standby) unmirrored++
          if ((repeated || job.paid) && !p.dedupe) totals.duplicates++
        }
        if (message) {
          fallbacks++
          outcome = message
        }
        ms += (t - job.born) * 1000
        hist.set(ms, (hist.get(ms) ?? 0) + 1)
        latency.set(ms, (latency.get(ms) ?? 0) + 1)
      } else if (held) {
        job.wait++
        calendar[t + 1].push(job)
        queued++
        outcome = 'Queued'
      } else {
        const due = t + (p.backoff ? 2 ** (retry + 1) : 1)
        if (retry < 2 && due < 120 && retrySlots > 0 && reason !== 'Admission limit') {
          job.wait = 0
          job.retry++
          calendar[due].push(job)
          retrySlots--
          outcome = 'Retry scheduled'
        } else {
          failed++
          if (buy) totals.failedOrders++
          outcome = 'Failed'
        }
      }
      if (!sample.some((s) => s.outcome === outcome && s.buy === buy))
        sample.push({ id, born: job.born, retry, buy, ms, path, outcome, reason })
    }
    const prior = frames[t - 1]
    for (const n of nodes) {
      const m = metrics[n.id]
      if (
        p.breaker &&
        dbKind(n) &&
        !m.open &&
        m.errors > 0 &&
        m.errors * 100 >= p.threshold * m.received
      ) {
        breakers.set(n.id, t + 3)
        event(n.name + ' · read circuit opened')
      }
      if (m.errors && !prior?.metrics[n.id].errors) event(n.name + ' · ' + m.reason)
      if (!m.errors && prior?.metrics[n.id].errors) event(n.name + ' · errors cleared')
    }
    busy = nodes.some((n) => n.kind === 'api' && metrics[n.id].received >= n.rate * p.api * 0.7)
      ? busy + 1
      : 0
    if (retrying > count * 0.25 && retrying > 0 && (!prior || prior.retrying <= prior.count * 0.25))
      event('Retry storm · retries exceed 25% of arrivals')
    totals.ok += ok
    totals.failed += failed
    totals.fallbacks += fallbacks
    const pending = totals.arrived - totals.failed - totals.ok
    const success = jobs.length ? (100 * ok) / jobs.length : 100
    if (aborted < 0 && faults.length && p.stop && success < p.stop && t < 119) {
      aborted = t + 1
      event('Safety stop · all faults disabled next second')
    }
    return {
      t,
      metrics,
      flow,
      count,
      ok,
      failed,
      success,
      retrying,
      queued,
      pending,
      credits,
      fallbacks,
      active: faults.length,
      p95: percentile(hist, ok),
      totals: { ...totals },
      sample,
    }
  }
  type Frame = ReturnType<typeof tick>
  for (let t = 0; t < 120; t++) frames.push(tick(t))
  const success = totals.arrived ? (100 * totals.ok) / totals.arrived : 0,
    p95 = percentile(latency, totals.ok)
  const stable = (f: Frame) => f.success >= 99 && f.pending === 0 && f.p95 <= 500
  let recoveredAt = -1
  for (let t = lastActive + 1; t <= 117; t++)
    if (frames.slice(t).every(stable)) {
      recoveredAt = t
      break
    }
  const recovery = recoveredAt < 0 ? null : recoveredAt - lastActive - 1
  const intact = !totals.duplicates && !totals.lost
  const firstError = frames.find((f) => Object.values(f.metrics).some((m) => m.errors > 0))
  const impact = nodes
    .map((n) => ({
      name: n.name,
      errors: frames.reduce((sum, f) => sum + f.metrics[n.id].errors, 0),
    }))
    .sort((a, b) => b.errors - a.errors)
  const points = [
    Math.round((30 * success) / 100),
    intact ? 25 : 0,
    recovery === null ? 0 : Math.round(20 * clamp(15 / Math.max(1, recovery))),
    totals.ok ? Math.round(15 * clamp(500 / Math.max(1, p95))) : 0,
    Math.round(10 * clamp(650 / totals.peak)),
  ]
  const score = points.reduce((a, b) => a + b, 0)
  const fixed = chaosPlan(input.lesson, seed)
  const guided =
    !input.free && !custom && JSON.stringify(fixed.faults) === JSON.stringify(input.faults)
  const safe = intact && recovery !== null && aborted < 0
  const meets =
    safe &&
    success >= p.success &&
    p95 <= p.latency &&
    recovery <= p.recovery &&
    totals.peak <= p.credits
  const won = guided && meets && success >= 99 && p95 <= 500 && recovery <= 15 && totals.peak <= 650
  return {
    input,
    frames,
    events,
    stats: {
      ...totals,
      firstError: firstError?.t ?? null,
      impact,
      success,
      p95,
      points,
      score,
      aborted,
      recoveredAt,
      recovery,
      safe,
      meets,
      won,
      guided,
    },
  }
}
export type ChaosRun = ReturnType<typeof simulateChaos>
export type Moment = ChaosRun['frames'][number]
