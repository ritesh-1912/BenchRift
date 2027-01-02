export const modes = ['Guided', 'Independent', 'Nightmare']
export const limits = [750, 500, 350]
export const missions = [
  'Frozen dashboard',
  'Missing logs',
  'Perfect traces',
  'Misleading average',
  'Follow the money',
  'Silent alert',
]
export const signals = [
  'Order success %',
  'Unmatched payments',
  'Metric age (s)',
  'CPU %',
  'Probe failures',
]
export const defaults = () => ({
  interval: 5,
  capacity: 400,
  days: 3,
  success: 5,
  errors: 0,
  slow: 10,
  labels: 0,
  probe: 0,
  metrics: false,
  filter: true,
})
export type Policy = ReturnType<typeof defaults>
export const rule = () => ({
  signal: 0,
  threshold: 99,
  seconds: 10,
  missing: true,
  severity: 'Critical',
  team: 'On call',
})
export type Rule = ReturnType<typeof rule>
export type Action = {
  t: number
  name: string
  policy?: Policy
  rule?: Rule
  audit?: { gaps: number; booked: number; returned: number; ids: string[] }
  proof?: number
  diagnosis?: number
}
export type Plan = { seed: number; mode: number; events: Action[] }
export const fresh = (): Plan => ({ seed: 1050, mode: 0, events: [] })
export const stop = 240
export const num = (n: number) => n.toLocaleString('en-US')
export const clock = (t: number) =>
  '09:' + String(16 + Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0')
export function cost(c: Policy) {
  const metrics = Math.ceil(120 / c.interval) + [5, 40, 1400][c.labels]
  const logs = Math.ceil(c.capacity / 10) + c.days * 5 + (c.filter ? 0 : 15)
  const traces = Math.ceil(c.success * 4 + c.errors * 0.55 + c.slow * 0.35)
  const checks = c.probe ? Math.ceil(120 / c.probe) : 0
  return { metrics, logs, traces, checks, total: metrics + logs + traces + checks }
}
export function simulate(plan: Plan) {
  let c = defaults(),
    last = -360,
    reported = 100,
    shownLatency = 82,
    reportedErrors = 0,
    limited = false,
    fixed = false,
    paid = 0,
    missing = 0,
    blocked = 0,
    restored = 0,
    refunded = 0,
    seed = plan.seed,
    streak = 0,
    index = 0,
    probe = -1,
    resolvedThrough = -1
  const deadline = plan.mode === 0 ? 800 : 650 + (plan.seed % 151)
  const response = plan.mode === 0 ? 1200 : 1050 + (plan.seed % 300)
  const frames = []
  for (let t = 0; t <= stop; t++) {
    // The current batch has already been charged when the operator acts.
    const captured = !limited
    const failing = t >= 20 && !fixed
    while (plan.events[index]?.t === t) {
      const a = plan.events[index++]
      if (a.policy) c = a.policy
      if (a.name === 'Pause capture') limited = true
      if (a.name === 'Resume capture') limited = false
      if (a.name === 'Restore deadline') fixed = true
      if (a.name === 'Settle once' && fixed) resolvedThrough = t
    }
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const demand = 280 + (seed % 41)
    const n = captured ? demand : 0
    const bad = failing
      ? Math.floor(n * (0.16 + (seed % 4) / 100 + (plan.mode === 2 ? 0.08 : 0)))
      : 0
    const ok = n - bad
    paid += n
    blocked += demand - n
    missing += bad
    if (resolvedThrough === t) {
      refunded = Math.floor(missing / 5)
      restored = missing - refunded
    }
    const gap = missing - restored - refunded
    const rate = (100 * ok) / demand
    const tail = failing ? 2840 : 132
    const slowOk = ok - Math.floor(ok * 0.97)
    const mean = n ? Math.round((ok * 82 + slowOk * 50 + bad * tail) / n) : 0
    const traffic = plan.mode === 2 && t % 40 < 20 ? 160 : 0
    const series = [3, 24, 100000][c.labels]
    const load = ok + traffic + (c.filter ? 0 : bad) + (series > 1000 ? 900 : 0)
    const delivered = c.filter ? 0 : Math.floor(bad * Math.min(1, c.capacity / Math.max(1, load)))
    const sampled = Math.floor((bad * c.errors) / 100),
      good = Math.floor((ok * c.success) / 100)
    const slow = Math.floor((slowOk * (1 - c.success / 100) * c.slow) / 100)
    const delivery = c.filter ? 0 : Math.min(100, (100 * c.capacity) / Math.max(load, 1))
    if (c.metrics && t % c.interval === 0 && series < 1000) {
      last = t
      reported = rate
      shownLatency = mean
      reportedErrors = bad
    }
    if (!c.probe) probe = -1
    else if (t % c.probe === 0) probe = failing || limited ? 1 : 0
    const age = t - last
    const ready =
      fixed &&
      !limited &&
      !failing &&
      captured &&
      c.metrics &&
      !gap &&
      age <= 15 &&
      delivery >= 99 &&
      c.errors === 100 &&
      probe === 0
    streak = ready ? streak + 1 : 0
    frames.push({
      t,
      c,
      deadline: fixed ? 1600 : deadline,
      response,
      n,
      paid,
      ok,
      bad,
      mean,
      tail,
      rate,
      fixed,
      limited,
      missing,
      gap,
      blocked,
      restored,
      refunded,
      resolvedThrough,
      reported,
      reportedErrors,
      shownLatency,
      age,
      last,
      load,
      delivered,
      delivery,
      sampled,
      good,
      slow,
      series,
      probe,
      streak,
      cpu: 30 + (seed % 8),
    })
  }
  return frames
}
export type Frame = ReturnType<typeof simulate>[number]
export function percentile(f: Frame, q: number) {
  return f.n === 0
    ? 0
    : Math.ceil((f.n * q) / 100) > f.ok
      ? f.tail
      : Math.ceil((f.n * q) / 100) > Math.floor(f.ok * 0.97)
        ? 132
        : 82
}
export function backtest(frames: Frame[], r: Rule) {
  let count = 0,
    first = -1,
    noise = 0,
    pages = 0
  for (const f of frames) {
    const value = [
      f.age > 15 ? null : f.reported,
      f.gap,
      f.age,
      f.cpu,
      f.probe < 0 ? null : f.probe,
    ][r.signal]
    const hit =
      value === null ? r.missing : r.signal === 0 ? value < r.threshold : value > r.threshold
    count = hit ? count + 1 : 0
    if (count === r.seconds) {
      pages++
      // An alert already active before the outage cannot detect its onset.
      if (
        f.t - count + 1 < 20 ||
        value === null ||
        ![0, 1, 4].includes(r.signal) ||
        (!f.bad && !f.limited && !f.gap)
      )
        noise++
      else if (first < 0) first = f.t
    }
  }
  return {
    first,
    pages,
    noise,
    pass: first >= 20 && first <= 50 && !noise && r.team === 'On call' && r.severity === 'Critical',
  }
}
export function assess(p: Plan, t: number, frames = simulate(p)) {
  const f = frames[t],
    events = p.events.filter((e) => e.t <= t)
  const proof = missions.map((_, i) => events.some((e) => e.proof === i))
  const diagnosis = events.filter((e) => e.diagnosis !== undefined).at(-1)?.diagnosis
  const alert = events.filter((e) => e.rule).at(-1)?.rule
  const count = proof.filter(Boolean).length
  const price = cost(f.c).total
  const verified =
    events.some((e) => e.name === 'Verify ledger' && e.t >= f.resolvedThrough) &&
    f.resolvedThrough >= 0 &&
    !f.gap
  const tested = !!alert && backtest(simulate({ ...p, events: [] }), alert).pass
  const marks = [
    ['Customer protection', Math.max(0, 200 - Math.floor((f.missing + f.blocked) / 100))],
    ['Evidence', Math.floor((count * 200) / 6)],
    ['Root cause', diagnosis === 0 ? 150 : 0],
    ['Visibility', f.streak >= 20 ? 150 : 0],
    ['Ledger', verified ? 100 : 0],
    ['Alert', tested ? 100 : 0],
    ['Budget', price <= limits[p.mode] ? 100 : 0],
  ] as const
  return {
    proof,
    count,
    diagnosis,
    alert,
    verified,
    tested,
    price,
    marks,
    events,
    unlocked: count >= 4 && proof[4],
    done:
      count === 6 &&
      diagnosis === 0 &&
      tested &&
      verified &&
      f.streak >= 20 &&
      price <= limits[p.mode],
    score: marks.reduce((s, x) => s + x[1], 0),
  }
}
export function valid(p: Plan) {
  return (
    !!p &&
    Number.isInteger(p.seed) &&
    p.seed >= 1 &&
    p.seed <= 999999 &&
    [0, 1, 2].includes(p.mode) &&
    Array.isArray(p.events) &&
    p.events.length <= 200 &&
    p.events.every((e, i) => {
      const c = e?.policy,
        r = e?.rule
      return (
        e &&
        typeof e.name === 'string' &&
        Number.isInteger(e.t) &&
        e.t >= (p.events[i - 1]?.t ?? 20) &&
        e.t <= stop &&
        (!c ||
          (Object.entries(defaults()).every(([k, v]) => typeof c[k as keyof Policy] === typeof v) &&
            [0, 1, 2].includes(c.labels) &&
            c.interval > 0 &&
            c.capacity > 0 &&
            c.probe >= 0)) &&
        (!r || (signals[r.signal] && Number.isFinite(r.threshold) && r.seconds > 0))
      )
    })
  )
}
