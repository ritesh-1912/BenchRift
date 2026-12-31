import {
  bit,
  count,
  regions,
  markets,
  locales,
  settings,
  plan,
  type Design,
  type Origin,
  type RunPlan,
  type Fault,
  type Atlas,
} from './state.ts'
export const stamp = (i: number) =>
  String(Math.floor(i / 12)).padStart(2, '0') + ':' + String((i * 5) % 60).padStart(2, '0')
export const n = (x: number) => Math.round(x).toLocaleString('en-US')
export const prices = [249900, 3990, 2799, 2999, 16990, 4590]
export const currency = (i: number, minor = prices[i]) =>
  new Intl.NumberFormat(locales[i], { style: 'currency', currency: markets[i] }).format(minor / 100)
export const instant = Date.UTC(2027, 5, 18, 18, 30)
export const writers = [
  'Independent copies',
  'Single writer',
  'Synchronous pair',
  'Majority quorum',
  'Regional inventory',
]
export const finale: Fault[] = [
  [0, 9, 0, 15],
  [1, 18, 2, 24],
  [2, 27, 3, 12],
  [3, 36, 3, 36],
  [4, 48, 2, 24],
  [5, 60, 1, 48],
  [6, 72, 4, 36],
  [7, 84, 0, 48],
  [8, 96, 1, 1],
  [9, 108, 5, 24],
  [10, 120, 0, 12],
].map(([id, at, region, length]) => ({ id, at, region, length }))
export function schedule(stage: number) {
  return finale.filter(
    (x) =>
      stage === 4 ||
      (stage === 1 && [1, 6].includes(x.id)) ||
      (stage === 3 && [4, 5, 8].includes(x.id)),
  )
}
export const last = (a: RunPlan) => a.edits[a.edits.length - 1].d
export function edit(a: RunPlan, at: number, d: Design): RunPlan {
  return { ...a, edits: [...a.edits.filter((e) => e.at < at), { at, d }] }
}
export function duel(d: Design, split = d.partition) {
  const overlap = split || d.delay < d.lag
  const conflict = !d.writer && overlap
  const wait = d.writer === 2 && split
  const first = wait ? 'Pending quorum' : 'Confirmed'
  const second = wait
    ? 'Pending quorum'
    : conflict
      ? 'Confirmed'
      : d.writer === 4
        ? 'No local allocation'
        : split && d.writer === 1
          ? 'Writer unreachable'
          : 'Rejected · already sold'
  return {
    conflict,
    wait,
    first,
    second,
    log: [
      [0, 'Mei reads H12 · available'],
      [d.delay, 'Olivia reads H12 · ' + (overlap ? 'available' : 'sold')],
      [10, 'Singapore · ' + first],
      [10 + d.delay, 'Virginia · ' + second],
      [
        split ? Infinity : d.lag + 10,
        split ? 'Network link unavailable' : 'Copy arrives in Virginia',
      ],
    ].sort((a, b) => Number(a[0]) - Number(b[0])),
  }
}
export const stores = [
  'Primary',
  'Read replica',
  'Cache',
  'Search index',
  'Analytics',
  'Application logs',
  'Backup',
]
export function violations(d: Design) {
  return (
    stores.filter((_, j) => !bit(d.local, j) && !(j === 5 && d.redact)).length +
    Number(d.retention > 30)
  )
}
export const sqlKey = (d: Design) => [d.edges, d.ttl, d.refresh, d.purge, d.shield].join('-')
// The same synthetic stream drives the SQL fixture and the edge preview.
export function edge(d: Design, i: number) {
  const hit = bit(d.edges, i) ? Math.min(95, 50 + Math.floor(d.ttl / 10) + (d.refresh ? 10 : 0)) : 0
  const stale = hit > 0 && d.ttl > 30 && !bit(d.purge, i) && !d.refresh
  return { hit, stale }
}
export function bill(o: Origin, d: Design) {
  const fleet = d.fleet.reduce((s, x) => s + x, 0)
  return {
    'Inherited platform': o.cost,
    'Regional compute': fleet * 31000,
    Databases: count(d.replicas) * 22000,
    'Edge network': count(d.edges) * 13000 + Number(d.shield) * 11000,
    Transfer: Math.round(280000 - regions.reduce((s, _, i) => s + edge(d, i).hit * 320, 0)),
    Replication: [0, 20000, 95000, 70000, 45000][d.writer] + count(d.replicas) * 6500,
    Observability: d.monitor ? 42000 : 15000,
    Standby: count(d.standby) * 17000,
  }
}
export const lead = (from: Design, d: Design) =>
  d.fleet.reduce(
    (s, v, i) => s + Math.max(0, v - from.fleet[i]) * 3 + (v && !from.fleet[i] ? 4 : 0),
    0,
  ) +
  count(d.edges & ~from.edges) * 2 +
  count(d.replicas & ~from.replicas) * 3 +
  count(d.standby & ~from.standby) * 2
export function timeline(a: Atlas) {
  return [...a.history, ...(a.history.length < 5 ? [a.live] : [])].reduce(
    (sum, run, i) =>
      sum +
      8 +
      run.edits.reduce(
        (v, e, j) => v + lead(j ? run.edits[j - 1].d : i ? last(a.history[i - 1]) : settings, e.d),
        0,
      ),
    0,
  )
}
// Round trips in ms for the fictional network.
export const hops = [
  [0, 76, 170, 264, 320, 190],
  [76, 0, 152, 220, 292, 94],
  [170, 152, 0, 90, 180, 251],
  [264, 220, 90, 0, 126, 215],
  [320, 292, 180, 126, 0, 309],
  [190, 94, 251, 215, 309, 0],
]
export function simulate(o: Origin, a: RunPlan, events: Fault[]) {
  let total = 0,
    errors = 0,
    p95 = 0,
    worst = 0,
    stale = 0,
    duplicates = 0,
    charges = 0,
    lost = 0,
    rto = 0,
    peak = 0,
    idx = 0,
    issues = 0,
    cost = 0,
    pending = 0
  const ages = regions.map(() => 0),
    outages = regions.map(() => 0),
    queues = regions.map(() => 0)
  const maxes = regions.map(() => 0)
  const paid = a.edits.map((e) => Object.values(bill(o, e.d)).reduce((s, x) => s + x, 0))
  const frames = Array.from({ length: 145 }, (_, i) => {
    if (a.edits[idx + 1]?.at === i) idx++
    const d = a.edits[idx].d,
      active = events.filter((e) => i >= e.at && i < e.at + e.length)
    const has = (id: number, j?: number) =>
      active.some((e) => e.id === id && (j === undefined || e.region === j))

    const rows = regions.map((_, j) => {
      const demand = has(10)
        ? [550, 400, 425, 500, 325, 300][j]
        : [160, 110, 130, 150, 80, 70][j] * (has(0, j) ? 3 : has(2, j) ? 2 : 1)
      const partnerExcess = has(2, j) ? Math.max(0, 150 - o.quotas[2]) : 0
      const fail = has(7, j) || has(15, j)
      ages[j] = fail ? ages[j] + 5 : 0
      const validTarget = d.fleet.some((x, k) => k !== j && x > 0 && !has(15, k))
      const redirect =
        fail &&
        validTarget &&
        d.route !== 0 &&
        d.reroute &&
        bit(d.standby, j) &&
        ages[j] > (d.monitor ? 20 : 65)
      const route =
        d.route === 0 || (has(11, j) && !d.monitor)
          ? 0
          : !redirect && d.fleet[j]
            ? j
            : (regions
                .map((_, k) => k)
                .filter((k) => d.fleet[k] && !has(15, k) && k !== j)
                .sort((x, y) =>
                  d.route === 2
                    ? d.fleet[y] - d.fleet[x] || hops[j][x] - hops[j][y]
                    : hops[j][x] - hops[j][y],
                )[0] ?? 0)
      const standby = fail && !redirect && bit(d.standby, j) && d.reroute && ages[j] <= 30
      // Standby capacity is isolated from the destination's ordinary pool.
      const pool = redirect ? 6 + j : route
      const { hit, stale: old } = edge(d, j)
      const surge = has(1, j) && !d.shield
      const pressure = (demand + partnerExcess) * (1 - hit / 200) * (surge ? 2 : 1)
      return {
        demand,
        route,
        redirect,
        standby,
        pool,
        pressure,
        old: old && (has(6, j) || has(1, j)),
        hit,
      }
    })
    const sums = Array(12).fill(0)
    for (const x of rows) sums[x.pool] += x.pressure
    let failures = 0,
      batch = 0
    const sites = rows.map((x, j) => {
      const k = x.route
      const capacity = x.redirect ? 520 : d.fleet[k] * 280 * (has(15, k) ? 0 : has(7, k) ? 0.4 : 1)
      const busy = sums[x.pool] / Math.max(capacity, 1)
      const retry = has(3, j) && !d.pay,
        broken = has(9, j) && (!d.rollback || !o.compatible),
        expired = has(4, j) && !d.fence
      const fail = Math.min(
        x.demand,
        Math.round(
          x.demand *
            Math.max(
              x.standby ? 0 : busy > 1 ? 1 - 1 / busy : 0,
              retry ? 0.2 : 0,
              broken ? 0.4 : 0,
            ),
        ),
      )
      const ms = Math.round(
        40 +
          o.debt +
          Math.min(450, (x.standby ? 0.7 : busy) * 45) +
          hops[j][k] +
          (!bit(d.replicas, k) ? hops[k][0] * 0.85 : 0) +
          (retry ? 540 : 0) +
          (expired ? 340 : 0) +
          (x.standby ? 38 : 0) +
          (has(5, j) && !d.fence ? 300 : 0) +
          (d.writer === 2 ? 55 : d.writer === 3 ? 12 : 0),
      )
      if (i < 144) {
        outages[j] = (has(7, j) || has(15, j)) && !x.redirect ? outages[j] + 5 : 0
        rto = Math.max(rto, outages[j])
        if (x.standby) queues[j] += (x.demand - fail) * 5000
        else
          queues[j] = Math.max(
            0,
            queues[j] -
              Math.floor((5000 * Math.max(0, capacity - sums[x.pool]) * x.pressure) / sums[x.pool]),
          )
        failures += fail
        batch += x.demand
        maxes[j] = Math.max(maxes[j], ms)
        if (x.old) stale += x.demand * 5000
        if (has(3, j) && !d.keys) charges += 5
        if ((has(15, j) || has(7, j)) && !d.fence) lost += 5
        if (has(12, j) && violations(d)) issues++
        if (has(11, j) && !d.monitor) issues++
        if ((has(13, j) && !d.money) || (has(14, j) && !d.utc)) issues++
      }
      return { ...x, busy, ms, fail, pending: queues[j] }
    })
    // Weighted 95th percentile across regional representative response times.
    let weight = 0
    const tail =
      [...sites].sort((x, y) => x.ms - y.ms).find((x) => (weight += x.demand) >= batch * 0.95)
        ?.ms ?? 0
    if (i < 144) {
      if (has(8) && duel(d, has(5) || d.partition).conflict) duplicates++
      if (has(8) && duel(d, has(5) || d.partition).wait) failures += 1
      total += batch * 5000
      errors += failures * 5000
      peak = Math.max(peak, batch)
      p95 = Math.max(p95, tail)
      worst = Math.max(...maxes)
      cost = Math.max(cost, paid[idx])
    }
    return {
      i,
      d,
      active,
      sites,
      tail,
      load: sites.reduce((s, x) => s + x.demand, 0),
      failures,
      errors,
      duplicates,
    }
  })
  pending = queues.reduce((s, v) => s + v, 0)
  const success = 100 * (1 - (errors + pending) / total)
  const satisfaction = Math.max(
    0,
    100 -
      Math.ceil(
        (100 - success) * 3 + p95 / 100 + (duplicates + lost + stale + charges + issues ? 10 : 0),
      ),
  )
  return {
    frames,
    pending,
    total,
    errors,
    p95,
    maxes,
    worst,
    stale,
    duplicates,
    charges,
    lost,
    rto,
    peak,
    issues,
    cost,
    success,
    satisfaction,
  }
}
export type Result = ReturnType<typeof simulate>
export function gates(a: Atlas, r: Result) {
  const i = a.history.length,
    c = a.live,
    d = last(c)
  // Reserve time for required work so a release cannot strand the next one.
  const remaining = Math.max(0, 4 - i) * 8 + (6 - count(d.standby)) * 2 + (6 - count(d.edges)) * 2
  const list: [string, boolean, number][] = [
    [
      'Route locally in six markets',
      d.route !== 0 && d.fleet.every(Boolean) && d.replicas === 63,
      1,
    ],
    ['Meet the regional latency target', r.worst < (i === 4 ? 300 : 200), 1],
    [
      '180 days including ' + remaining + ' reserved · 1.5M credits',
      timeline(a) + remaining <= 180 && r.cost <= 1500000,
      7,
    ],
  ]
  if (i >= 1)
    list.push(
      [
        'Keep edge prices fresh',
        d.edges === 63 &&
          d.shield &&
          d.verify &&
          !r.stale &&
          regions.every((_, j) => !edge(d, j).stale),
        2,
      ],
      ['Measure this cache policy with SQL', c.proof?.hash === sqlKey(d), 2],
    )
  if (i >= 2)
    list.push(['Localize restricted copies and test deletion', !violations(d) && d.erase, 3])
  if (i >= 3)
    list.push([
      'Step through H12 with one winner',
      c.duel && !!d.writer && !duel(d, true).wait && !r.duplicates && d.fence,
      4,
    ])
  if (i === 4)
    list.push(
      [
        'Protect currency, refunds and UTC launch',
        d.money && d.utc && d.translate && d.pay && d.keys && !r.charges,
        6,
      ],
      [
        'Keep all six regions ready for failover',
        d.standby === 63 && d.reroute && d.monitor && r.rto < 60 && !r.lost && !r.pending,
        1,
      ],
      ['Roll back the faulty release', d.rollback, 8],
      [
        '99.99% success · global P95 <200 ms · 95% happy',
        r.success >= 99.99 && r.p95 < 200 && r.satisfaction >= 95,
        0,
      ],
    )
  return list
}
export function advance(a: Atlas) {
  const i = a.history.length
  if (i >= 5 || a.mode || !gates(a, simulate(a.origin, a.live, schedule(i))).every((x) => x[1]))
    return a
  return {
    ...a,
    history: [...a.history, a.live],
    live: { ...plan(last(a.live)), proof: a.live.proof, duel: a.live.duel },
  }
}
export const cases = [
  'The Invisible Ocean',
  'Yesterday’s Ticket',
  'The Wandering Record',
  'The Impossible Refund',
  'The Silent Continent',
]
export function mystery(seed: number) {
  const id = seed % 5,
    region = (seed * 7) % 6
  const d: Design = {
    ...settings,
    fleet: [2, 2, 2, 2, 2, 2],
    replicas: 63,
    edges: 63,
    standby: 63,
    route: 1,
    refresh: true,
    shield: true,
    verify: true,
    local: 127,
    retention: 30,
    erase: true,
    writer: 3,
    fence: true,
    money: true,
    utc: true,
    pay: true,
    reroute: true,
    monitor: true,
    keys: true,
    translate: true,
    rollback: true,
  }
  if (id === 0) d.monitor = false
  if (id === 1) d.refresh = false
  if (id === 2) d.local = 63
  if (id === 3) d.money = false
  if (id === 4) d.reroute = false
  return {
    id,
    run: plan(d),
    events: [
      {
        id: [11, 6, 12, 13, 15][id],
        at: 12 + (seed % 48),
        region: id === 0 && region === 0 ? 3 : region,
        length: 36,
      },
    ],
  }
}
