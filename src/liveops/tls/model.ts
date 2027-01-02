export const regions = ['Mumbai', 'Singapore', 'Frankfurt']
export const edges = regions.flatMap((r) => [r + ' A', r + ' B'])
export const host = 'checkout.nexa.example'
export const modes = ['Guided', 'Independent', 'Nightmare']
export const faults = [
  'Normal',
  'DNS outage',
  'Worker stopped',
  'CA offline',
  'Old zone',
  'Partial rollout',
  'Broken chain',
  'Monitor offline',
  'Clock drift',
]
export const bundles = [
  'Renewed',
  'Missing intermediate',
  'Wrong key',
  'Wrong SNI',
  'Untrusted root',
]
export const ops = [
  'trace',
  'inspect',
  'lookup',
  'diagnose',
  'zone',
  'method',
  'publish',
  'issue',
  'stage',
  'activate',
  'probe',
  'ttl',
  'route',
  'policy',
  'forecast',
  'notify',
] as const
export type Op = (typeof ops)[number]
export type Action = { t: number; op: Op; v: number }
export type Run = { mode: number; t: number; events: Action[] }
export const initial: Run = { mode: 0, t: 140, events: [] }
export const defaults = [0, 7, 3, 1, 1, 1, 0, 0, 0]
export const limits = [60, 14, 6, 1, 1, 6, 1, 1, 1]
export function parse(raw: string): Run {
  if (raw.length > 50000) throw Error()
  const { mode, t, events } = JSON.parse(raw)
  const valid = (x: number, max: number) => Number.isInteger(x) && x >= 0 && x <= max
  let last = 0
  if (!valid(mode, 2) || !valid(t, 900) || !Array.isArray(events) || events.length > 500)
    throw Error()
  return {
    mode,
    t,
    events: events.map(({ t, op, v }: Action) => {
      if (
        !valid(t, 900) ||
        t < last ||
        !ops.includes(op) ||
        !valid(
          v,
          op === 'policy'
            ? limits.length * 100 - 1
            : ({
                stage: 29,
                route: 11,
                ttl: 300,
                activate: 5,
                probe: 2,
                forecast: 8,
                zone: 1,
                method: 1,
              }[op as string] ?? 0),
        ) ||
        (op === 'policy' && (v % 100 > limits[Math.floor(v / 100)] || v === 100 || v === 500))
      )
        throw Error()
      last = t
      return { t, op, v }
    }),
  }
}
export function matches(pattern: string, name: string) {
  const p = pattern.toLowerCase().split('.'),
    n = name.toLowerCase().split('.')
  return (
    n.length === p.length && n.every((s, i) => !!s && (s === p[i] || (i === 0 && p[i] === '*')))
  )
}
export function status(bundle: number, t: number, offset = 0) {
  if (bundle === -1) return t + offset >= 120 ? 'Expired' : 'Trusted'
  if (bundle > 0) return bundles[bundle]
  return t + offset < 0 ? 'Not yet valid' : 'Trusted'
}
export function forecast(p: number[], fault: number) {
  const [window, frequency, retries, backoff, jitter, batch, verify, monitor, alert] = p
  const lead = window || 30
  let expiry = 90,
    next = Math.ceil((90 - lead) / frequency) * frequency,
    attempts = 0,
    cycles = 0,
    failures = 0,
    down = 0,
    alerts = 0,
    bad = false,
    retry = 0
  const log: string[] = []
  for (let day = 1; day <= 365; day++) {
    const hit = day >= 90 - lead && day < 90 - lead + 12
    if (day >= next) {
      const issue = hit && [1, 2, 3, 4].includes(fault)
      const broken = hit && [5, 6, 8].includes(fault)
      if (!(hit && fault === 2)) attempts++
      if (issue || broken) {
        failures++
        if (broken) bad = !verify || batch > 1
        if (monitor && alert) alerts++
        log.push(
          'Day ' +
            day +
            ' · ' +
            faults[fault] +
            (broken ? (bad ? ' · exposed' : ' · canary rejected') : ''),
        )
        retry++
        next =
          day +
          (retry <= retries
            ? (backoff ? 2 ** (retry - 1) : 1) + (jitter ? retry % 2 : 0)
            : Math.max(1, frequency))
        if (retry > retries) retry = 0
      } else {
        cycles++
        expiry = day + 90
        next = day + Math.ceil((90 - lead) / Math.max(1, frequency)) * Math.max(1, frequency)
        retry = 0
        bad = false
        log.push('Day ' + day + ' · fleet renewed')
      }
    }
    if (hit && fault === 7 && day === 90 - lead)
      log.push('Day ' + day + ' · monitoring blind for 12 days')
    if (day >= expiry || bad) down++
  }
  return {
    attempts,
    cycles,
    failures,
    down,
    alerts,
    log,
    pass:
      !down &&
      !!verify &&
      !!monitor &&
      !!alert &&
      fault !== 7 &&
      batch === 1 &&
      !!backoff &&
      !!jitter &&
      retries >= 2 &&
      lead >= 14 &&
      frequency <= 3,
  }
}
export function simulate(run: Run) {
  const active = [-1, -1, -1, -1, 0, 0],
    staged = edges.map(() => -1),
    probes = [false, false, false],
    routes = [0, 1, 2],
    cache = [0, 0, 1, 1, 2, 2],
    until = [180, 240, 180, 240, 180, 240],
    policy = [...defaults]
  let update = '',
    validated = false,
    ttl = 60,
    zone = 0,
    method = 0,
    ready = -1,
    issued = false,
    message = 'Checkout reports are arriving. Compare a fresh connection with an open one.',
    tested = -1,
    stable = -1
  const seen = new Set<Op>()
  let cursor = 0,
    success = 0,
    secure = 0,
    loads = [0, 0, 0]
  function invalidate() {
    probes.fill(false)
    stable = -1
  }
  for (let t = 0; t <= run.t; t++) {
    for (let i = 0; i < 6; i++)
      if (until[i] <= t) {
        const target = routes[Math.floor(i / 2)]
        if (cache[i] !== target) invalidate()
        cache[i] = target
        until[i] = t + Math.max(1, ttl)
      }
    while (run.events[cursor]?.t === t) {
      const { op, v } = run.events[cursor++]
      const i = Math.floor(v / 100)
      message = 'Recorded · ' + op
      switch (op) {
        case 'method':
          validated = false
          method = v
          ready = -1
          break
        case 'zone':
          validated = false
          zone = v
          ready = -1
          break
        case 'publish':
          ready = method ? t + 5 : zone ? t + (run.mode === 2 ? 60 : 20) : -1
          message =
            ready < 0
              ? 'TXT written to retired zone. Public lookup is empty.'
              : 'Proof visible at T+' + ready
          break
        case 'issue':
          if (ready < 0 || t < ready) {
            message = 'Proof unavailable. Check publication and wait for visibility.'
            continue
          }
          validated = true
          issued = true
          message = 'New certificate stored. Edges still need activation.'
          break
        case 'stage':
          if (!issued && run.mode !== 0) {
            message = 'Issue a certificate first.'
            continue
          }
          staged[Math.floor(v / 5)] = v % 5
          message = 'Staged · ' + bundles[v % 5]
          break
        case 'activate':
          if (staged[v] < 0 || staged[v] === 2) {
            message = 'Activation blocked. Stage a matching key and certificate.'
            continue
          }
          active[v] = staged[v]
          invalidate()
          message = edges[v] + ' activated · ' + status(active[v], t)
          break
        case 'probe':
          probes[v] =
            active.slice(v * 2, v * 2 + 2).every((x) => status(x, t) === 'Trusted') &&
            cache.slice(v * 2, v * 2 + 2).every((x) => x === v) &&
            routes[v] === v
          message =
            regions[v] + (probes[v] ? ' · both endpoints passed' : ' · check both edges and DNS')
          break
        case 'ttl':
          ttl = v
          break
        case 'route':
          routes[Math.floor(v / 4)] = v % 4
          invalidate()
          break
        case 'policy':
          policy[i] = v % 100
          tested = -1
          break
        case 'forecast':
          tested = v
          break
        case 'notify': {
          const expired = active.filter((x) => status(x, t) !== 'Trusted').length
          update =
            'T+' +
            t +
            ' · ' +
            (6 - expired) +
            '/6 trusted endpoints · ' +
            probes.filter(Boolean).length +
            '/3 regions verified · ' +
            (seen.has('diagnose') ? 'Renewal failure confirmed' : 'Cause under investigation')
          message = 'Team update posted locally'
          break
        }
        case 'diagnose':
          if (t < 120 || !['lookup', 'inspect', 'trace'].every((x) => seen.has(x as Op))) {
            message = 'Collect journey, certificate and DNS evidence after expiry.'
            continue
          }
          message = 'Confirmed · renewal used the retired zone.'
          break
        case 'trace':
        case 'inspect':
          if (t < 120) continue
      }
      seen.add(op)
    }
    if (t === 120) invalidate()
    loads = [0, 0, 0]
    secure = 0
    cache.forEach((target, k) => {
      if (target === 3) return
      const weight = [200, 200, 142, 142, 158, 158][k]
      if (status(active[2 * target + (k % 2)], t) === 'Trusted') {
        loads[target] += weight
        secure += weight
      }
    })
    success = loads.reduce((s, n) => s + Math.min(n, 450), 0)
    if (success !== 1000 || !probes.every(Boolean)) stable = -1
    else if (stable < 0) stable = t
  }
  const observed = stable < 0 ? 0 : run.t - stable
  const auto = validated && issued && (zone === 1 || method === 1) && ready >= 0 && ready <= run.t
  const year = tested >= 0 ? forecast(policy, tested) : null
  const goals = [
    seen.has('trace'),
    seen.has('inspect'),
    seen.has('lookup'),
    seen.has('diagnose'),
    auto,
    active.every((x) => x === 0) && observed >= 30,
    !!year?.pass && tested > 0,
    !!policy[6] && !!policy[7] && !!policy[8] && seen.has('notify'),
  ]
  const score =
    goals.reduce((s, g, i) => s + (g ? [100, 150, 100, 100, 0, 100, 0, 100][i] : 0), 0) +
    (active.every((x) => x === 0) && success === 1000 ? 200 : 0) +
    (goals[4] && goals[6] ? 150 : 0)
  return {
    active,
    staged,
    probes,
    routes,
    cache,
    until,
    policy,
    ttl,
    zone,
    method,
    ready,
    issued,
    message,
    year,
    tested,
    update,
    observed,
    loads,
    success,
    secure,
    goals,
    score,
  }
}
