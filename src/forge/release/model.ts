import { pipeline, preset, validPipe } from './pipeline.ts'
export const strategies = ['Recreate', 'Rolling', 'Blue-green', 'Canary']
export const faults = [
  'Healthy',
  'UPI timeout',
  'Memory leak',
  'Pool exhaustion',
  'Missing configuration',
  'Schema mismatch',
  'Slow startup',
  'Stale prices',
  'Retry storm',
  'Invalid discount',
  'Delayed telemetry',
  'Nightmare',
]
export const cohorts = [
  'India · Android · UPI',
  'US · Desktop · Card',
  'Europe · iOS · Wallet',
  'India · iOS · Card',
  'Europe · Desktop · Card',
]
export const weights = [25, 25, 20, 10, 20]
export const features = ['Checkout UI', 'Discounts', 'Payments', 'Recommendations', 'Fraud checks']
export const stages = [
  'Stable baseline',
  'Candidate available',
  'Rollout window',
  'Campaign begins',
  'Cold starts',
  'Payment peak',
  'Connection pressure',
  'Marketing deadline',
  'Instance crash',
  'Delayed telemetry',
  'Traffic doubles',
  'Recovery',
]
export const num = (x: number) => x.toLocaleString('en-US')
export const clock = (t: number) =>
  String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0')
export const ops = [
  'deploy',
  'pause',
  'promote',
  'rollback',
  'hotfix',
  'expand',
  'contract',
  'canary',
  'disable',
  'ack',
  'update',
  'resume',
] as const
export type Action = { t: number; op: (typeof ops)[number]; value: number }
export function initial() {
  return {
    pipe: preset(),
    seed: 847291,
    mode: 0,
    fault: 1,
    strategy: 3,
    n: 10,
    batch: 2,
    surge: 2,
    unavailable: 1,
    startup: 15,
    drain: true,
    ready: true,
    split: 10,
    cohort: cohorts.map(() => true),
    flags: [100, 100, 100, 0, 0],
    target: -1,
    delay: 5,
    schema: 1,
    auto: false,
    guard: 0,
    window: 60,
    min: 10000,
    error: 0.5,
    latency: 250,
    cpu: 80,
    relative: 20,
    lag: 0,
    repair: false,
    slo: 99.95,
    actions: [] as Action[],
  }
}
export type Plan = ReturnType<typeof initial>
export const limits = {
  seed: [1, 999999],
  mode: [0, 2],
  fault: [0, 11],
  strategy: [0, 3],
  n: [4, 20],
  batch: [1, 5],
  surge: [0, 5],
  unavailable: [0, 3],
  startup: [5, 60],
  split: [1, 100],
  target: [-1, 4],
  delay: [0, 30],
  schema: [0, 2],
  guard: [0, 3],
  window: [10, 120],
  min: [100, 20000],
  error: [0, 5],
  latency: [100, 600],
  cpu: [40, 100],
  relative: [5, 200],
  lag: [0, 60],
  slo: [99, 100],
}
export function valid(p: Plan) {
  const inside = (x: number, l: number, h: number) => Number.isInteger(x) && x >= l && x <= h
  return (
    !!p &&
    Object.entries(limits).every(([k, [l, h]]) => {
      const x = p[k as keyof typeof limits]
      return (
        typeof x === 'number' &&
        x >= l &&
        x <= h &&
        (['error', 'slo'].includes(k) || Number.isInteger(x))
      )
    }) &&
    [p.ready, p.drain, p.auto, p.repair].every((x) => typeof x === 'boolean') &&
    Array.isArray(p.cohort) &&
    p.cohort.length === 5 &&
    p.cohort.every((x) => typeof x === 'boolean') &&
    Array.isArray(p.flags) &&
    p.flags.length === 5 &&
    p.flags.every((x) => inside(x, 0, 100)) &&
    validPipe(p.pipe) &&
    Array.isArray(p.actions) &&
    p.actions.length <= 100 &&
    p.actions.every(
      (a) =>
        a &&
        inside(a.t, 0, 719) &&
        ops.includes(a.op) &&
        inside(a.value, 0, 100) &&
        (a.op !== 'disable' || a.value <= 4),
    )
  )
}
export function encode(p: Plan) {
  return 'BRD1-' + btoa(JSON.stringify(p))
}
export function decode(s: string): Plan | null {
  try {
    if (s.length > 48000) return null
    const p = JSON.parse(s.startsWith('BRD1-') ? atob(s.slice(5)) : s)
    return valid(p)
      ? JSON.parse(
          JSON.stringify(p, Object.keys({ ...initial(), ...preset(), t: 1, op: 1, value: 1 })),
        )
      : null
  } catch {
    return null
  }
}
export const detection = (percent: number, count: number) =>
  -Math.expm1(count * Math.log1p(-percent / 100)) * 100
export function mentor(p: Plan): Plan {
  return {
    ...initial(),
    seed: p.seed,
    mode: p.mode,
    fault: p.fault,
    split: 5,
    min: 2000,
    window: 45,
    auto: true,
    guard: 2,
    repair: true,
    flags: [100, 0, 0, 0, 0],
    actions: [
      { t: 60, op: 'ack', value: 0 },
      { t: 100, op: 'hotfix', value: 0 },
      { t: 400, op: 'update', value: 0 },
    ],
  }
}
export function scenario(p: Plan) {
  return p.mode === 2 ? 11 : p.mode === 1 ? 1 + ((p.seed * 17 + 3) % 10) : p.fault
}
function demand(seed: number) {
  let total = 0
  const cumulative = Array.from({ length: 720 }, (_, t) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    total +=
      [60, 70, 80, 100, 100, 110, 115, 120, 125, 130, 260, 140][Math.floor(t / 60)] + (seed % 11)
    return total
  })
  return cumulative.map(
    (x, i) => Math.floor((x * 1e6) / total) - Math.floor(((cumulative[i - 1] ?? 0) * 1e6) / total),
  )
}
export function simulate(p: Plan) {
  const pipe = pipeline(p.pipe),
    traffic = demand(p.seed),
    fault = scenario(p),
    night = fault === 11
  const has = (i: number) => fault === i || (night && [1, 3, 5, 10].includes(i))
  const log: { t: number; text: string }[] = [],
    frames: Frame[] = [],
    hist = new Map<number, number>()
  const budget = Math.round((1e6 * (100 - p.slo)) / 100),
    eligible = weights.reduce((n, x, i) => n + (p.cohort[i] ? x : 0), 0)
  let deployed = -1,
    changed = -1,
    split = 0,
    paused = false,
    hot = false,
    patchAt = -1,
    schema = p.schema,
    flags = p.flags.slice(),
    pending: { at: number; i: number }[] = []
  let attempts = 0,
    failed = 0,
    exposed = 0,
    lost = 0,
    duplicates = 0,
    wrong = 0,
    unhealthy = 0,
    recovery = 0,
    downtime = 0,
    peak = 0,
    releaseAt = -1,
    ack = false,
    update = false,
    instanceSeconds = 0
  let sample = 0,
    bad = 0,
    worst = 0,
    high = 0,
    previous = 0
  const seen = cohorts.map(() => 0)
  for (let t = 0; t < 720; t++) {
    const note = (text: string) => log.push({ t, text })
    if (t % 60 === 0) note(stages[t / 60])
    function reset() {
      sample = bad = worst = high = 0
      changed = t
      seen.fill(0)
    }
    function deploy() {
      if (t < 60 || !pipe.ready) {
        note('Deploy blocked · ' + (t < 60 ? 'candidate due at 01:00' : 'pipeline incomplete'))
        return
      }
      deployed = t
      paused = false
      split = p.strategy === 3 ? p.split : 0
      reset()
      if (has(5) && !hot) schema = 2
      note('Started ' + (hot ? 'v2.4.1' : 'v2.4.0') + ' · ' + strategies[p.strategy])
    }
    function rollback() {
      deployed = -1
      split = 0
      paused = true
      reset()
      note(schema === 2 ? 'Rollback failed · legacy column missing' : 'Traffic returned to v2.3.0')
      if (p.repair && patchAt < 0 && !hot) patchAt = t + 20
    }
    function promote() {
      split = [1, 5, 10, 25, 50, 100].find((x) => x > split) ?? 100
      reset()
      note('Canary target ' + split + '%')
    }
    if (
      t === 120 &&
      !p.actions.some(
        (a) => a.t >= 60 && a.t <= 120 && ['deploy', 'rollback', 'pause', 'hotfix'].includes(a.op),
      )
    )
      deploy()
    if (patchAt === t) {
      hot = true
      patchAt = -1
      schema = 1
      note('Hotfix ready · compatible schema restored')
      deploy()
    }
    for (const x of pending.filter((x) => x.at === t)) {
      flags[x.i] = 0
      note(features[x.i] + ' off')
    }
    pending = pending.filter((x) => x.at > t)
    const lag = Math.max(p.lag, has(10) && !hot ? 30 : t >= 540 && t < 600 ? 10 : 0)
    const observed = frames[t - 1 - lag]
    const fresh = observed && observed.changed === changed && observed.deployed === deployed
    const danger =
      fresh &&
      (observed.badRate > p.error ||
        observed.worst > p.latency ||
        observed.worst > 120 * (1 + p.relative / 100) ||
        observed.high > p.cpu ||
        observed.critical ||
        observed.stuck)
    const enough =
      fresh &&
      observed.sample >= p.min &&
      observed.t -
        Math.max(changed, deployed + (p.ready ? p.startup + (!hot && has(6) ? 60 : 0) : 0)) +
        1 >=
        p.window &&
      observed.coverage === 5
    const promoteSafe = () => {
      if (deployed < 0 || paused || changed === t || p.strategy !== 3 || !enough || danger) {
        note('Promotion blocked · inspect samples, coverage and health')
        return
      }
      promote()
    }
    if (deployed >= 0 && !paused && danger && p.guard) {
      if (p.guard === 1) {
        paused = true
        note('Guard paused promotion')
      }
      if (p.guard === 2) rollback()
      if (p.guard === 3) {
        paused = true
        pending.push({ at: t + Math.max(1, p.delay), i: has(9) ? 1 : has(7) ? 0 : 2 })
        note('Guard requested flag shutdown')
      }
    } else if (
      p.auto &&
      deployed >= 0 &&
      !paused &&
      p.strategy === 3 &&
      split < 100 &&
      enough &&
      !danger
    )
      promote()
    for (const a of p.actions.filter((x) => x.t === t)) {
      switch (a.op) {
        case 'deploy':
          deploy()
          break
        case 'pause':
          paused = true
          note('Operator paused rollout')
          break
        case 'resume':
          paused = false
          reset()
          note('Resumed observation')
          break
        case 'promote':
          promoteSafe()
          break
        case 'rollback':
          rollback()
          break
        case 'hotfix':
          if (t >= 60) {
            patchAt = t + 20
            note('Building v2.4.1 · 20 s')
          } else note('Candidate unavailable')
          break
        case 'expand':
          schema = 1
          note('Compatibility restored')
          break
        case 'contract':
          schema = 2
          note('Legacy column removed')
          break
        case 'canary':
          if (deployed >= 0 && p.strategy === 3) {
            split = a.value
            reset()
            note('Manual override · ' + split + '%')
          } else note('Requires active canary')
          break
        case 'disable':
          if (p.delay === 0) flags[a.value] = 0
          else pending.push({ at: t + p.delay, i: a.value })
          note(features[a.value] + ' kill switch requested')
          break
        case 'ack':
          ack = true
          note('Team · impact acknowledged')
          break
        case 'update':
          update = ack
          note(ack ? 'Team · mitigation and recheck shared' : 'Acknowledge impact first')
          break
      }
    }
    const live = deployed >= 0,
      age = t - deployed
    const startup = p.startup + (!hot && has(6) ? 60 : 0)
    const boot = live && (age < startup || (!hot && has(4)))
    const stuck = live && age >= startup && !hot && has(4)
    const ready = live && (!boot || !p.ready)
    const canary = p.strategy === 3,
      rolling = p.strategy === 1
    const width = Math.min(p.batch, p.surge + p.unavailable, p.n)
    if (live && !canary && !paused && ready) {
      if (!rolling) split = 100
      else if ((age - (p.ready ? startup : 0)) % startup === 0)
        split = Math.min(100, Math.round(((Math.round((split * p.n) / 100) + width) * 100) / p.n))
    }
    const target = live && ready ? split : 0
    const draining = Math.ceil((Math.abs(target - previous) * p.n) / 25)
    if (draining) {
      if (!p.drain) lost += draining
      note(draining + ' in-flight orders ' + (p.drain ? 'drained' : 'interrupted'))
    }
    previous = target
    let newCount = live
      ? canary
        ? Math.max(1, Math.ceil((p.n * split) / 100))
        : rolling
          ? Math.min(p.n, Math.round((target * p.n) / 100) + Math.min(width, p.surge))
          : p.n
      : 0
    const oldCount = live
      ? p.strategy === 0
        ? 0
        : rolling
          ? Math.max(
              0,
              p.n -
                Math.round((target * p.n) / 100) -
                (target < 100 ? Math.min(width, p.unavailable) : 0),
            )
          : p.n
      : p.n
    if (rolling) newCount = Math.min(newCount, p.n + p.surge - oldCount)
    const crashed = t >= 480 && t < 500 && newCount > 0
    const available = Math.max(0, newCount - (crashed ? 1 : 0))
    const n = traffic[t],
      pct = canary && target < 100 ? (target * eligible) / 100 : target
    const sent = Math.round((n * pct) / 100),
      stable = n - sent
    // Cumulative rounding ensures every candidate request belongs to exactly one audience.
    let weight = 0,
      assigned = 0
    const audience = weights.map((w, j) => {
      if (!sent || (canary && target < 100 && !p.cohort[j])) return 0
      weight += w
      const end = Math.round((sent * weight) / (canary && target < 100 ? eligible : 100))
      const share = end - assigned
      assigned = end
      seen[j] += share
      return share
    })
    const upi = audience[0]
    const flag = (i: number) => flags[i] / 100
    const payment = flag(2) * (p.target <= 0 ? 1 : 0)
    const featureShare = (i: number) =>
      flag(i) *
      (p.target < 0
        ? 1
        : !canary || target === 100 || p.cohort[p.target]
          ? weights[p.target] / Math.max(1, canary && target < 100 ? eligible : 100)
          : 0)
    const released = sent > 0 && !hot
    const leak = released && has(2) && age > 90,
      pool = released && has(3) && t >= 360,
      storm = released && has(8) && t >= 270
    const latency = sent
      ? boot || !available
        ? 2000
        : pool
          ? 840
          : leak
            ? 480
            : storm
              ? 560
              : has(10) && released && age > 60
                ? 390
                : Math.round(
                    112 + featureShare(3) * 24 + featureShare(4) * 18 + featureShare(0) * 4,
                  )
      : 0
    const cpu = sent
      ? Math.min(100, Math.round(15 + sent / Math.max(1, available) / 5 + (leak || storm ? 65 : 0)))
      : 0
    const stableBad = schema === 2 ? stable : Math.max(0, stable - oldCount * 420)
    let vBad = boot || schema === 0 ? sent : Math.max(0, sent - available * 420)
    if (released && has(1) && t >= 300) vBad += Math.ceil(upi * payment * 0.3)
    if (pool || storm || leak) vBad += Math.ceil(sent * 0.05)
    vBad = Math.min(sent, vBad)
    const invalid =
      released && (has(7) || has(9)) && age >= 50
        ? Math.ceil(sent * featureShare(has(9) ? 1 : 0) * 0.01)
        : 0
    const dup = storm ? Math.ceil(sent * featureShare(2) * 0.001) : 0
    const errors = stableBad + vBad
    const critical = !!(invalid || dup)
    const outage = errors > 0 || critical || latency > 250
    unhealthy = outage ? unhealthy + 1 : 0
    recovery = Math.max(recovery, unhealthy)
    if (errors === n) downtime++
    failed += errors
    wrong += invalid
    duplicates += dup
    attempts += n
    exposed += sent
    sample += sent
    bad += vBad
    worst = Math.max(worst, latency)
    high = Math.max(high, cpu)
    const badRate = sample ? (bad * 100) / sample : 0
    const coverage = seen.filter((x) => x > 0).length
    if (outage && unhealthy === 1)
      note(
        stableBad
          ? 'Stable unavailable · check capacity and schema'
          : critical
            ? 'Order audit mismatch'
            : pool
              ? 'Pool saturated'
              : leak
                ? 'Heap pressure'
                : storm
                  ? 'Retry surge'
                  : boot
                    ? 'Readiness failed'
                    : vBad && upi && has(1)
                      ? 'UPI timeout'
                      : 'Candidate degraded',
      )
    if (target === 100 && !outage && live) {
      if (releaseAt < 0) releaseAt = t
    } else releaseAt = -1
    instanceSeconds += newCount + oldCount
    peak = Math.max(peak, oldCount + newCount)
    const add = (ms: number, q: number) => hist.set(ms, (hist.get(ms) ?? 0) + q)
    add(120, stable - stableBad)
    add(latency, sent - vBad)
    add(2000, errors)
    frames.push({
      t,
      n,
      live,
      age,
      hot,
      boot,
      stuck,
      crashed,
      oldCount,
      newCount,
      target,
      split,
      sent,
      stable,
      upi,
      errors,
      vBad,
      stableBad,
      latency,
      cpu,
      badRate,
      sample,
      high,
      worst,
      coverage,
      seen: seen.slice(),
      changed,
      deployed,
      paused,
      schema,
      flags: flags.slice(),
      lag,
      critical,
      failed,
      attempts,
      wrong,
      duplicates,
      lost,
      exposed,
      releaseAt,
      windowReady: !!enough,
      blocked: !!danger,
    })
  }
  let accum = 0,
    p95 = 0
  for (const [ms, q] of [...hist].sort((a, b) => a[0] - b[0])) {
    accum += q
    p95 = ms
    if (accum >= 950000) break
  }
  const cost = Math.ceil(instanceSeconds / 24 + pipe.compute / 10)
  const checks = [
    ['Pipeline verified', pipe.ready],
    ['Healthy full release for 60 s', releaseAt >= 0 && releaseAt <= 660],
    ['≤500 failures and within budget', failed <= Math.min(500, budget)],
    ['No duplicate, lost or incorrect orders', !duplicates && !lost && !wrong],
    ['p95 below 250 ms', p95 < 250],
    ['Recovery under 60 s', recovery < 60],
    ['≤750 credits', cost <= 750],
  ] as const
  const safe = checks.every((x) => x[1])
  const scores = [
    pipe.quality,
    !lost && !wrong && !duplicates ? 200 : 0,
    Math.max(0, 200 - Math.ceil(failed / 5)),
    Math.max(0, 150 - recovery * 3),
    Math.max(0, 100 - Math.floor(cost / 10)),
    !lost && !wrong && !duplicates ? 150 : 0,
    ack && update ? 50 : ack ? 20 : 0,
  ]
  return {
    frames,
    log,
    checks,
    safe,
    scores,
    score: safe ? scores.reduce((a, b) => a + b) : 0,
    failed,
    p95,
    wrong,
    lost,
    duplicates,
    budget,
    exposed,
    cost,
    recovery,
    downtime,
    peak,
    releaseAt,
  }
}
export type Frame = {
  t: number
  n: number
  live: boolean
  age: number
  hot: boolean
  boot: boolean
  stuck: boolean
  crashed: boolean
  oldCount: number
  newCount: number
  target: number
  split: number
  sent: number
  stable: number
  upi: number
  errors: number
  vBad: number
  stableBad: number
  latency: number
  cpu: number
  badRate: number
  sample: number
  high: number
  worst: number
  coverage: number
  seen: number[]
  changed: number
  deployed: number
  paused: boolean
  schema: number
  flags: number[]
  lag: number
  critical: boolean
  failed: number
  attempts: number
  wrong: number
  duplicates: number
  lost: number
  exposed: number
  releaseAt: number
  windowReady: boolean
  blocked: boolean
}
export type Outcome = ReturnType<typeof simulate>
