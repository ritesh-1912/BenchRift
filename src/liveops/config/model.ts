export const modes = ['Guided', 'Independent', 'Nightmare']
export const clock = (t: number) => new Date((67320 + t) * 1000).toISOString().slice(11, 19)
export const num = (v: number) => v.toLocaleString('en-US')
export const cities = [
  'Mumbai',
  'Singapore',
  'London',
  'Frankfurt',
  'Virginia',
  'Tokyo',
  'Sydney',
  'Paris',
  'Toronto',
  'Dublin',
  'Seoul',
  'São Paulo',
]
export const steps = [0, 1, 5, 10, 25, 50, 100]
export const audiences = [
  'Everyone',
  'Premium',
  'New customers',
  'App 6.4+',
  'Employees',
  'Single ID',
]
export const names = [
  'New checkout',
  'Recommendations',
  'Express delivery',
  'Payment optimization',
  'Dynamic pricing',
  'Experimental search',
]
export const thresholds = [
  [30, 60, 90],
  [0.5, 1, 2],
  [300, 500, 800],
  [1, 5, 10],
  [5, 15, 60],
  [300, 1000, 3000],
]
export const controls = [
  'Observation · s',
  'Max errors · %',
  'P95 limit · ms',
  'First public step · %',
  'Poll interval · s',
  'Candidate timeout · ms',
]
export const protections = [
  'Range validation',
  'Rollout cap',
  'Override expiry',
  'Offline fallback',
  'Cache refresh',
  'Flag expiry',
  'Environment check',
  'Dependency check',
  'Rollback cooldown',
  'Peer approval',
]
export const drills = [
  'The Missing Zero',
  'Accidental Global Launch',
  'Forgotten Override',
  'Disconnected Region',
  'Stale Cache',
  'Expired Flag',
  'Wrong Environment',
  'Dependency Trap',
  'Rollback Loop',
  'Global Cascade',
]
const limits = {
  inspect: 11,
  server: 166,
  diagnose: 7,
  target: 5,
  region: 12,
  customer: 100000000,
  expose: 100,
  flag: 5,
  kill: 0,
  freeze: 0,
  isolate: 11,
  override: 11,
  rollback: 0,
  repair: 11,
  refresh: 11,
  clear: 11,
  poll: 0,
  verify: 0,
  setting: 52,
  guard: 9,
  drill: 10,
  launch: 0,
  advance: 0,
  stress: 0,
  auto: 0,
  stop: 0,
  trace: 0,
}
export type Op = keyof typeof limits
export type Run = { mode: number; t: number; actions: { t: number; v: number; op: Op }[] }
export const initial: Run = { mode: 0, t: 0, actions: [] }
export function parse(raw: string): Run {
  if (raw.length > 60000) throw Error()
  const { mode, t, actions } = JSON.parse(raw)
  const valid = (n: number, max: number) => Number.isInteger(n) && n >= 0 && n <= max
  if (!valid(mode, 2) || !valid(t, 1800) || !Array.isArray(actions) || actions.length > 600)
    throw Error()
  let last = 0
  return {
    mode,
    t,
    actions: actions.map(({ op, t, v }: Run['actions'][number]) => {
      if (
        typeof op !== 'string' ||
        !Object.hasOwn(limits, op) ||
        !valid(v, limits[op]) ||
        !valid(t, 1800) ||
        t < last ||
        (op === 'setting' && v % 10 > 2)
      )
        throw Error()
      last = t
      return { op, v, t }
    }),
  }
}
// Repeatable customer buckets, independent of the receiving server.
export const bucket = (id: number) => (Math.imul(id, 2654435761) >>> 0) % 10000
// Keep provider latency separate from rollout assignment.
export const paymentTime = (id: number) =>
  (Math.imul(id, 2246822519) >>> 0) % 10000 < 5880 ? 840 : 240
export function eligible(id: number, audience: number, selected: number) {
  return [true, id % 5 === 1, id % 10 === 2, id % 3 !== 0, id % 1000 === 0, id === selected][
    audience
  ]
}
export function preview(
  cfg: number[],
  guards: boolean[],
  auto: boolean,
  poll: boolean,
  mode: number,
) {
  const [window, errors, p95, first, interval, timeout] = cfg
  const conditions = [
    timeout >= 2000,
    first <= 1,
    window >= 60,
    auto,
    !poll || interval <= 15,
    true,
    true,
    true,
    auto && errors <= 1 && p95 <= 500,
    true,
  ]
  const safe = guards.map((enabled, i) => enabled && conditions[i])
  const tips = [
    'Use a timeout of at least 2,000 ms.',
    'Limit the first public step to 1%.',
    'Observe for at least 60 seconds.',
    'Enable automatic rollback.',
    'Push or poll within 15 seconds.',
    'Expire temporary flags.',
    'Require production scope.',
    'Reject missing prerequisites.',
    'Enable rollback with ≤1% errors and ≤500 ms P95.',
    'Combine all nine controls with peer approval.',
  ]
  return drills.map((name, i) => {
    const pass = i === 9 ? safe.every(Boolean) : safe[i]
    const seconds = (poll ? interval : 5) + mode * 3 + (auto ? window : 300)
    const exposed = pass
      ? 0
      : Math.round(
          ((10000000 * (guards[1] ? first : 100)) / 100) *
            (i === 3 ? (mode + 1) / [5, 8, 12][mode] : 1),
        )
    return { name, pass, exposed, seconds, tip: protections[i] + ' · ' + tips[i] }
  })
}
