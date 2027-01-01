export const end = 360,
  alarm = 16
export const modes = ['Guided', 'Independent', 'Nightmare']
export const tools = [
  'Overview',
  'Metrics',
  'Logs',
  'Traces',
  'Deploys',
  'Database',
  'Terminal',
  'Team',
  'Timeline',
  'Review',
]
export const commands = [
  [
    'Limit retries',
    'ops retries 0',
    'Stop extra attempts to relieve the database. The first attempt may still fail.',
  ],
  [
    'Raise timeout',
    'ops timeout 1200',
    'Give the provider 1.2 seconds to reply. Check its latency first.',
  ],
  [
    'Roll back',
    'kubectl rollout undo deployment/payment-api',
    'Restore the previous timeout and retry policy in 8 seconds.',
  ],
  [
    'Restart payments',
    'kubectl rollout restart deployment/payment-api',
    'All payment pods go offline for 6 seconds. Configuration stays the same.',
  ],
  [
    'Scale checkout',
    'kubectl scale deployment/checkout --replicas=6',
    'Add capacity for web traffic. More workers also hold more connections.',
  ],
  [
    'Open breaker',
    'ops breaker open',
    'Reject purchases immediately to protect downstream services.',
  ],
  ['Close breaker', 'ops breaker close', 'Let purchases through again. Verify payment health.'],
  ['Expand pool', 'ops pool 160', 'Add 60 database slots at an extra running cost.'],
] as const
export const labels = [
  'Acknowledge',
  'Escalate',
  'Ask Nina',
  'Ask Zara',
  'Ask Arjun',
  'Ask Maya',
  'Status update',
  'Inspect trace',
  'Inspect change',
  'Timeout mismatch',
  'CPU overload',
  'Database outage',
  ...commands.map((x) => x[0]),
]
export type Event = { t: number; k: number; msg: string }
export type Plan = { seed: number; mode: number; events: Event[] }
export const fresh = (): Plan => ({ seed: 1050, mode: 0, events: [] })
export function parse(raw: string): Plan | null {
  try {
    if (raw.length > 150000) return null
    const p = JSON.parse(raw)
    if (
      !Number.isInteger(p.seed) ||
      p.seed < 1 ||
      p.seed > 999999 ||
      ![0, 1, 2].includes(p.mode) ||
      !Array.isArray(p.events) ||
      p.events.length > 120
    )
      return null
    let last = alarm
    const events: Event[] = []
    for (const e of p.events) {
      if (
        !Number.isInteger(e.t) ||
        e.t < last ||
        e.t > end ||
        !Number.isInteger(e.k) ||
        !labels[e.k] ||
        typeof e.msg !== 'string' ||
        e.msg.length > 180
      )
        return null
      last = e.t
      events.push({ t: e.t, k: e.k, msg: e.msg })
    }
    return { seed: p.seed, mode: p.mode, events }
  } catch {
    return null
  }
}
export function clock(t: number) {
  return (
    '03:' + String(42 + Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0')
  )
}
export const fmt = (x: number) => x.toLocaleString('en-US')
export function simulate(p: Plan) {
  let seed = p.seed,
    timeout = 800,
    retries = 3,
    down = -1,
    rollback = -1,
    old = false,
    open = false,
    pool = 100,
    n = 3,
    pressure = 0,
    lost = 0,
    cost = 0,
    streak = 0,
    total = 0,
    i = 0
  return Array.from({ length: end + 1 }, (_, t) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    if (t === rollback) {
      timeout = 1500
      retries = 1
      old = true
      rollback = -1
    }
    while (p.events[i]?.t === t) {
      switch (p.events[i++].k - 12) {
        case 0:
          retries = 0
          break
        case 1:
          timeout = 1200
          break
        case 2:
          if (rollback < 0) rollback = t + 8
          break
        case 3:
          down = t + 6
          break
        case 4:
          n = 6
          break
        case 5:
          open = true
          break
        case 6:
          open = false
          break
        case 7:
          pool = 160
          break
      }
    }
    const active = t >= alarm,
      offline = t < down,
      orders = 150 + (seed % 31)
    const provider = active ? (p.mode === 2 ? 1300 : 900) + (p.seed % 7) * 10 : 550
    const slow = provider > timeout
    const affected = Math.round(orders * (0.286 + (seed % 5) / 100 + (p.mode === 2 ? 0.1 : 0)))
    const failed = open || offline ? orders : slow ? affected : 0
    const extra = open || offline ? 0 : failed * retries
    pressure = Math.max(0, Math.min(120, pressure + (extra > 0 ? extra / 80 : -4)))
    const used = Math.min(pool, 32 + 4 * (n - 3) + Math.ceil(pressure))
    const blocked = Math.min(
      orders - failed,
      Math.max(0, Math.ceil(pressure) + 32 + 4 * (n - 3) - pool),
    )
    const errors = failed + blocked
    const latency = open
      ? 5
      : offline
        ? 50
        : Math.min(timeout, provider) * (1 + (slow ? retries : 0)) + 40 + blocked * 12
    const cpu = Math.round(((32 + (seed % 7) + extra / 5) * 3) / n)
    lost += errors
    total += orders
    cost += (n - 3) * 2 + (pool - 100) / 10
    const healthy = active && !errors && !open && !offline && used < pool * 0.85 && rollback < 0
    streak = healthy ? streak + 1 : 0
    return {
      t,
      orders,
      errors,
      failed,
      blocked,
      provider,
      extra,
      used,
      pool,
      latency,
      timeout,
      retries,
      offline,
      open,
      n,
      cpu,
      old,
      rollback,
      lost,
      total,
      cost,
      streak,
      healthy,
      success: 100 * (1 - errors / orders),
      revenue: (orders - errors) * 250,
      rps: 48000 + (seed % 801) + extra,
    }
  })
}
export type Frame = ReturnType<typeof simulate>[number]
export function review(f: Frame, p: Plan) {
  const events = p.events.filter((e) => e.t <= f.t)
  const time = (k: number) => events.find((e) => e.k === k)?.t
  const diagnosis = events.filter((e) => e.k >= 9 && e.k <= 11).at(-1)
  const solved = f.streak >= 20
  const recovery = solved ? f.t - f.streak + 1 - alarm : null
  const marks = [
    ['Detection', time(0) === undefined ? 0 : Math.max(20, 100 - (time(0)! - alarm))],
    [
      'Investigation',
      (time(7) !== undefined ? 50 : 0) +
        (time(8) !== undefined ? 50 : 0) +
        (diagnosis?.k === 9 ? 100 : 0),
    ],
    ['Protection', Math.max(0, 200 - Math.ceil(f.lost / 40))],
    ['Recovery', recovery === null ? 0 : Math.max(50, 250 - recovery)],
    [
      'Communication',
      (events.some((e) => e.k === 6 && e.msg.trim()) ? 100 : 0) +
        (events.some((e) => e.k > 0 && e.k < 6) ? 50 : 0),
    ],
    ['Efficiency', Math.max(0, 100 - Math.ceil(f.cost / 5))],
  ] as const
  return {
    solved,
    recovery,
    marks,
    score: solved ? marks.reduce((a, b) => a + b[1], 0) : 0,
    diagnosis,
    ack: time(0),
    events,
  }
}
export function reason(f: Frame) {
  return f.open
    ? 'Circuit open'
    : f.offline
      ? 'No payment pods'
      : f.failed
        ? 'Payment deadline exceeded'
        : f.blocked
          ? 'Pool wait'
          : 'Payment accepted'
}
export function logs(frames: Frame[], t: number) {
  return frames
    .slice(Math.max(0, t - 119), t + 1)
    .reverse()
    .flatMap((f) => [
      {
        service: 'Checkout',
        level: f.errors ? 'ERROR' : 'INFO',
        text: reason(f) + ' · ' + f.errors + ' failed of ' + f.orders,
        f,
      },
      {
        service: 'Payments',
        level: f.failed ? 'WARN' : 'INFO',
        text:
          f.open || f.offline
            ? reason(f)
            : 'Provider ' +
              f.provider +
              ' ms · limit ' +
              f.timeout +
              ' ms · ' +
              f.extra +
              ' retries/s',
        f,
      },
      {
        service: 'Database',
        level: f.used >= f.pool * 0.85 ? 'WARN' : 'INFO',
        text: f.used + '/' + f.pool + ' busy · ' + f.blocked + ' rejected',
        f,
      },
    ])
}
