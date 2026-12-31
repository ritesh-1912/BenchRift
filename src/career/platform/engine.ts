import { caps, fees, type Design, type Partner, type Platform, draft } from './state.ts'
export const missions = [
  'The Open Door',
  'The Noisy Neighbor',
  'The Missing Notification',
  'The Breaking Change',
  'The Platform Launch',
]
export const events = [
  'Launch',
  'Three partners join',
  'Ripple triples',
  'Quota burst',
  'Webhook offline',
  'Legacy client',
  'Slow payment',
  'Retry wave',
  'Hot shard',
  'Ticket drop',
  'Review',
]
export const times = [0, 45, 90, 135, 180, 225, 270, 315, 360, 420, 480]
export const stamp = (t: number) =>
  String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0')
export const n = (v: number) => Math.round(v).toLocaleString('en-US')
export const cap = (p: Partner) => caps[p.plan] ?? p.limit
export const fee = (p: Partner) => fees[p.plan] ?? p.price
export const signature = (a: Design) =>
  JSON.stringify([a.d.adapter, a.d.canary, a.partners.map((p) => p.v2)])
export function compatible(a: Design, i: number) {
  return a.d.canary === 0 || a.d.adapter || a.partners[i].v2 || [0, 3, 5].includes(i)
}
export const allowed = (p: Partner, i: number) =>
  p.key &&
  (p.access & (i === 1 ? 11 : 3)) === (i === 1 ? 11 : 3) &&
  !(p.access & (i === 1 ? 4 : 12))
export function request(
  a: Design,
  i: number,
  op: number,
  key: string,
  body: string,
  taken: boolean,
  load = 0,
) {
  const p = a.partners[i],
    d = a.d
  if (!d.published) return [503, 'Publish the gateway first']
  if (!p.key || key !== 'demo-' + i) return [401, 'Use the active demo key']
  if (!(p.access & (1 << op))) return [403, 'Scope missing']
  if (load > cap(p) * 1000) return [429, 'Plan quota exceeded']
  if (!compatible(a, i)) return [409, 'Legacy price field missing']
  if (op === 1 || op === 2) {
    try {
      const b = JSON.parse(body)
      if (b?.event !== 42 || b?.seat !== 'H12') throw Error()
    } catch {
      return [400, 'Expected event 42 and seat H12']
    }
    if (taken === (op === 1)) return [409, taken ? 'Already reserved' : 'No reservation']
  }
  return [
    op === 1 ? 201 : 200,
    JSON.stringify(
      {
        event: 42,
        partner: p.name,
        ...(op === 1
          ? { confirmed: 'H12' }
          : op === 2
            ? { released: 'H12' }
            : op === 3
              ? { paid: taken }
              : { seats: taken ? 283 : 284 }),
        ...(d.canary === 100 && (!d.adapter || p.v2)
          ? { amount: 249900, currency: 'INR' }
          : { price: 2499 }),
      },
      null,
      2,
    ),
  ]
}
// Model 100,000 receipts with the same retry schedule. The destination is down for 90 seconds.
export function delivery(a: Design, offline = true, paused = false) {
  const { d } = a
  const attempts = [0]
  if (d.queue) for (let i = 0; i < d.tries; i++) attempts.push(attempts[i] + d.delay * 2 ** i)
  const auto = attempts.find((t) => t >= 90)
  const at = paused ? Infinity : !offline ? 0 : (auto ?? (d.queue && a.replayed ? 120 : Infinity))
  const lost = Number(!Number.isFinite(at)) * 100000
  return {
    unverified: d.verify ? 0 : 100,
    attempts: attempts.filter((t) => t <= (auto ?? Infinity)),
    at,
    lost,
    timely: at <= 300 ? 100 : 0,
    duplicates: !lost && !d.dedupe ? 1000 : 0,
    stale: !lost && !d.ordered ? 500 : 0,
  }
}
// Weighted sharing redistributes a small tenant's unused capacity.
function allocate(load: number[], weights: number[], pool: number, share: boolean) {
  const result = load.map(() => 0)
  for (let k = 0; k < (share ? load.length : 1) && pool > 1e-7; k++) {
    const w = load.map((v, i) => (v - result[i] > 1e-7 ? weights[i] : 0))
    const sum = w.reduce((x, y) => x + y, 0)
    if (!sum) break
    const left = pool
    w.forEach((v, i) => {
      const x = Math.min(load[i] - result[i], (left * v) / sum)
      result[i] += x
      pool -= x
    })
  }
  return result
}
export function simulate(base: Platform['base'], a: Design, stage: number) {
  const { d } = a,
    all = a.partners.slice(0, [1, 3, 5, 8][stage] ?? a.partners.length)
  const hooks = delivery(a)
  let eligible = 0,
    failed = 0,
    rejected = 0,
    peak = 0,
    p95 = 0
  const frames = Array.from({ length: 97 }, (_, tick) => {
    const t = tick * 5,
      final = stage >= 4
    const active = final && t < 45 ? all.slice(0, 5) : all
    const native = stage === 0 ? 40 : stage === 1 ? 50 : 100
    const loads = active.map(
      (p, i) =>
        p.demand *
          (i === 2 && t >= 90 ? 3 : 1) *
          (p.pattern === 1 && t >= 360 ? 2 : p.pattern === 2 && t < 180 ? 2 : 1) +
        (final && i === 0 && t >= 135 && t < 180 ? 30 : 0) +
        (final && i === 5 && t >= 420 ? 50 : 0),
    )
    const demand = native + loads.reduce((u, v) => u + v, 0)
    const needs = loads.map((v, i) => Math.min(v, cap(active[i])))
    const quota = loads.map((v, i) => v - needs[i])
    const usable = native + needs.reduce((u, v) => u + v, 0)
    const penalty = final
      ? (t >= 270 && t < 360 && !d.breaker ? 0.35 : 0) +
        (t >= 315 && t < 420 && !d.spread ? 0.3 : 0) +
        (t >= 360 && !d.shards ? 0.35 : 0)
      : 0
    const pool = d.capacity * (1 - penalty)
    const home = d.fair
      ? Math.min(native, (pool * d.reserve) / 100)
      : Math.min(native, Math.max(0, pool - usable + native))
    const served = allocate(
      needs,
      d.fair ? active.map((p) => p.weight) : needs,
      Math.max(0, pool - (d.share ? home : d.fair ? (pool * d.reserve) / 100 : home)),
      d.share,
    )
    const rows = active.map((p, i) => {
      const ok =
        d.published && allowed(p, i)
          ? served[i] * (stage >= 3 && t >= 225 && !compatible(a, i) ? 1 - d.canary / 100 : 1)
          : 0
      return { load: loads[i], blocked: quota[i], ok, errors: Math.max(0, needs[i] - ok) }
    })
    const errors = Math.max(0, usable - home - rows.reduce((u, v) => u + v.ok, 0))
    const latency = Math.round(
      55 +
        base.debt +
        Math.max(0, 12 - base.servers) * 3 +
        (110 * usable) / Math.max(pool, 1) +
        errors * 3,
    )
    if (t < 480) {
      eligible += usable * 5000
      failed += errors * 5000
      rejected += (demand - usable) * 5000
      p95 = Math.max(p95, latency)
      peak = Math.max(peak, demand)
    }
    const pending = stage >= 2 && t >= 180 && t < 180 + hooks.at ? 100000 : 0
    return { t, demand, rows, home, native, errors, latency, pool, pending }
  })
  failed = Math.round(failed)
  rejected = Math.round(rejected)
  const success = 100 * (1 - failed / eligible),
    coverage = 100 * (1 - rejected / (eligible + rejected))
  const cost =
    base.cost +
    100 * d.capacity +
    Number(d.isolate) * 6000 +
    Number(d.queue) * 5000 +
    Number(d.adapter) * 4000 +
    Number(d.shards) * Math.max(3000, 12000 - 1000 * base.shards) +
    Number(d.fair) * 2500
  const revenue = all.reduce((s, p) => s + fee(p), 0)
  const satisfaction = Math.max(
    0,
    Math.floor(
      100 -
        (100 - success) * 2 -
        (100 - coverage) -
        (stage >= 2 && hooks.lost ? 20 : 0) -
        all.reduce((s, p) => s + Math.max(0, fee(p) - 45000) / 3000, 0),
    ),
  )
  const penalties = (100 - satisfaction) * 1000,
    support = all.length * 2400,
    profit = revenue - cost - penalties - support
  return {
    frames,
    hooks,
    success,
    coverage,
    eligible,
    failed: Math.round(failed),
    rejected: Math.round(rejected),
    cost,
    peak,
    p95,
    revenue,
    support,
    penalties,
    profit,
    satisfaction,
  }
}
export type Run = ReturnType<typeof simulate>
export function checks(a: Design, i: number, r: Run) {
  const { d, partners: p } = a
  const list: [string, boolean, number][] = [
    ['Publish and create a Wanderly booking', d.published && a.api && allowed(p[0], 0), 2],
  ]
  if (i >= 1)
    list.push(
      ['Verify isolated data in DuckDB', d.isolate && a.proof.length === 3, 4],
      ['Protect login and share spare capacity', d.fair && d.share && d.reserve >= 20, 3],
      ['Serve ≥99% of incoming traffic within quotas', r.coverage >= 99, 3],
    )
  if (i >= 2)
    list.push(
      [
        'Verify, order and deduplicate queued events',
        d.verify && d.queue && d.ordered && d.dedupe,
        5,
      ],
      [
        'Deliver within five minutes',
        r.hooks.timely >= 99.9 && !r.hooks.duplicates && !r.hooks.stale && !r.hooks.unverified,
        5,
      ],
    )
  if (i >= 3)
    list.push([
      'Test all eight contracts at 100% v2',
      d.canary === 100 && a.contracts === signature(a) && p.every((_, j) => compatible(a, j)),
      6,
    ])
  if (i >= 4)
    list.push(
      ['Guard payments, retries and shards', d.breaker && d.spread && d.shards, 3],
      ['Keep peak P95 below 250 ms', r.p95 < 250, 3],
      ['Satisfy ≥90% and earn a profit', r.satisfaction >= 90 && r.profit > 0, 7],
    )
  if (i >= 1) list.push(['Meet 99.95% eligible success', r.success >= 99.95, 3])
  list.push(['Stay within 200,000 credits', r.cost <= 200000, 7])
  return list
}
export function close(p: Platform) {
  const i = p.history.length
  if (p.mode || i >= 5 || !checks(p.live, i, simulate(p.base, p.live, i)).every((x) => x[1]))
    return p
  return { ...p, history: [...p.history, p.live] }
}
export function incident(seed: number) {
  const a = draft()
  Object.assign(a.d, {
    published: true,
    isolate: true,
    fair: true,
    share: true,
    capacity: 550,
    queue: true,
    verify: true,
    dedupe: true,
    ordered: true,
    tries: 4,
    adapter: true,
    canary: 100,
    breaker: true,
    spread: true,
    shards: true,
  })
  Object.assign(a.partners[0], { key: true, access: 3 })
  a.partners[2].plan = 4
  a.partners[5].plan = 4
  switch (seed % 5) {
    case 0:
      a.d.adapter = false
      break
    case 1:
      a.partners[2].plan = 2
      break
    case 2:
      a.d.queue = false
      break
    case 3:
      a.d.shards = false
      break
    case 4:
      a.d.reserve = 4
  }
  return a
}
