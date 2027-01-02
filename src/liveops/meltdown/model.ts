export const names = [
  'PayNova',
  'SwiftPay',
  'LedgerPay',
  'FraudShield',
  'ShipGrid',
  'NotifyCloud',
  'MessageJet',
  'RecommendAI',
]
export const roles = [
  'Primary payments',
  'Backup payments',
  'Cards & UPI only',
  'Fraud assessment',
  'Delivery quotes',
  'Email receipts',
  'SMS updates',
  'Recommendations',
]
export const fees = [1.5, 1.9, 2.4],
  capacity = [3500, 2400, 1600]
export const modes = ['Guided', 'Independent', 'Nightmare']
export const clock = (t: number) => new Date((72000 + t) * 1000).toISOString().slice(11, 19)
export const money = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN')
export const cases = [
  'Lost response',
  'Double charge',
  'Late webhook',
  'Phantom failure',
  'Missing refund',
]
export const evidence = [
  'Bank approved · response lost',
  'Two captures · distinct keys',
  'Captured · delayed callback',
  'Captured · local failure',
  'Refund accepted · settling',
]
export const local = ['Pending', 'Paid once', 'Pending', 'Failed', 'Refund requested']
export const remedies = ['Confirm capture', 'Reverse extra charge', 'Track settlement']
export const controls = [
  'Timeout (ms)',
  'Attempts',
  'Backoff',
  'Jitter',
  'Retry budget (%)',
  'Trip rate (%)',
  'Window (s)',
  'Minimum samples',
  'Cooldown (s)',
  'Probes',
  'Dedicated slots',
  'Queue limit',
  'Deadline (ms)',
]
export const choices = [
  [500, 1500, 3000, 10000, 30000],
  [1, 2, 3, 4],
  [0, 1],
  [0, 1],
  [0, 5, 10, 50, 300],
  [25, 50, 75, 100],
  [5, 10, 30],
  [50, 100, 500],
  [10, 20, 60],
  [1, 5, 10],
  [0, 60, 120, 240],
  [100, 500, 2000, 5000],
  [2000, 5000, 15000, 30000],
]
export const defaults = [30000, 4, 0, 0, 300, 100, 30, 500, 60, 1, 0, 5000, 30000]
export const protectedPolicy = [1500, 2, 1, 1, 10, 50, 5, 100, 20, 5, 120, 500, 5000]
export const strategies = [
  'Manual',
  'Weighted',
  'Lowest latency',
  'Lowest fee',
  'Health-aware',
  'Adaptive',
]
export const fallbacks = [
  'Payments',
  'Fraud checks',
  'Shipping',
  'Email',
  'SMS',
  'Recommendations',
  'Rewards',
  'Invoices',
]
export const options = [
  ['Retry blindly', 'Hold pending', 'Pause'],
  ['Block', 'Secondary check', 'Manual review'],
  ['Block', 'Cached range', 'Conservative ETA'],
  ['Block', 'Queue', 'Secondary'],
  ['Block', 'Queue', 'In-app'],
  ['Block', 'Popular picks', 'Hide'],
  ['Block', 'Defer', 'Queue'],
  ['Block', 'Generate later', 'Pending'],
]
export const scenarios = [
  'Black Friday',
  'Slow Poison',
  'Silent Success',
  'Retry Avalanche',
  'Backup Breakdown',
  'Rate Limit Friday',
  'Delayed Webhook',
  'Regional Isolation',
  'Expensive Recovery',
  'Total Meltdown',
]
export const faults = [
  'Fivefold checkout traffic',
  'Primary latency climbs',
  'Captured responses disappear',
  'Coordinated retries',
  'Backup loses half capacity',
  'Primary returns 429',
  'Callbacks arrive late',
  'Regional backup capacity lost',
  'Lowest fee route unavailable',
  'Primary, fraud and delivery fail',
]
export const initial = { t: 12, mode: 0, actions: [] as Action[] }
export type Run = typeof initial
const max = {
  attach: 0,
  inspect: 7,
  inject: 8,
  query: 4,
  hook: 4,
  resolve: 14,
  retry: 9,
  policy: 129,
  preset: 0,
  route: 61205,
  fallback: 23,
  game: 10,
  batch: 0,
}
export type Op = keyof typeof max
export type Action = { t: number; op: Op; v: number }
const valid = (n: number, m: number) => Number.isInteger(n) && n >= 0 && n <= m
export function parse(raw: string): Run {
  if (raw.length > 60000) throw Error()
  const { t, mode, actions } = JSON.parse(raw)
  if (!valid(t, 900) || !valid(mode, 2) || !Array.isArray(actions) || actions.length > 600)
    throw Error()
  let last = 0
  return {
    t,
    mode,
    actions: actions.map(({ op, t, v }: Action) => {
      if (
        typeof op !== 'string' ||
        !Object.hasOwn(max, op) ||
        !valid(t, 900) ||
        t < last ||
        !valid(v, max[op]) ||
        (op === 'policy' && v % 10 >= choices[Math.floor(v / 10)].length) ||
        (op === 'route' && decodeRoute(v).a + decodeRoute(v).b > 100)
      )
        throw Error()
      last = t
      return { op, t, v }
    }),
  }
}
export function demand(t: number, mode: number) {
  return mode && t % 180 >= 130 ? 4000 + mode * 200 : 4000
}
export function environment(t: number, mode: number, injected: number) {
  const loads = names.map(
    (_, i) => i === injected || (mode > 0 && i === 4) || (mode === 2 && [3, 5].includes(i)),
  )
  const recovered = mode === 2 && t >= 150 && t < 190
  const latency = [recovered ? 180 : 28400, 240, 320, 98, 162, 84, 120, 64].map((v, i) =>
    loads[i] ? 30000 : v,
  )
  return {
    loads,
    latency,
    demand: demand(t, mode),
    caps: capacity.map((n, i) => (loads[i] ? 0 : n)),
    error: loads[0] ? 1 : recovered ? 0 : 0.715,
  }
}
type Env = ReturnType<typeof environment>
// Both sliders include 100, so each share needs 101 distinct values.
export const encodeRoute = (strategy: number, a: number, b: number) =>
  (strategy * 101 + a) * 101 + b
export const decodeRoute = (code: number) => ({
  strategy: Math.floor(code / 10201),
  a: Math.floor(code / 101) % 101,
  b: code % 101,
})
export const openingRoute = encodeRoute(0, 80, 15)
export function allocate(code: number, e: Env, open: boolean) {
  const { strategy, a, b } = decodeRoute(code)
  const w = [a, b, 100 - a - b]
  const live = [0, 1, 2].filter(
    (i) => e.caps[i] && !(i === 0 && (open || (strategy >= 4 && e.error > 0.2))),
  )
  if (strategy === 0) return w.map((x) => Math.round((x * e.demand) / 100))
  if (strategy === 1 || strategy === 4) {
    const total = live.reduce((s, i) => s + w[i], 0)
    return w.map((x, i) => (live.includes(i) && total ? Math.floor((x * e.demand) / total) : 0))
  }
  const order = live.sort((i, j) =>
    strategy === 2 ? e.latency[i] - e.latency[j] : fees[i] - fees[j],
  )
  const out = [0, 0, 0]
  let left = e.demand
  for (const i of order) {
    out[i] = Math.min(left, e.caps[i], i === 2 ? Math.floor(0.8 * e.demand) : Infinity)
    left -= out[i]
  }
  return out
}
export function metrics(p: number[], e: Env, weights: number[], open: boolean, fb: number[]) {
  const [timeout, tries, backoff, jitter, budget, , , , , , slots, queue, deadline] = p
  const wait = Math.min(timeout, deadline)
  const load = weights.map((x, i) => (i === 0 && open ? 0 : x))
  const fail = load[0] * e.error
  const retries = Math.floor(
    Math.min(
      fail * (tries - 1) * (backoff ? 0.68 : 1) * (jitter ? 0.75 : 1),
      (load[0] * budget) / 100,
    ),
  )
  const pool = Math.min(
    100,
    Math.round(14 + ((fail + retries) * wait) / (slots ? slots * 1000 : 3432000)),
  )
  const queued = Math.min(queue, Math.ceil(((fail + retries) * wait) / 1000))
  const overloaded = load.some((x, i) => x > e.caps[i])
  const unsupported = Math.max(0, load[2] - Math.floor(e.demand * 0.8))
  const blocked = e.loads.slice(3).some((down, i) => down && !fb[i + 1]) || fb[0] === 2
  const served = load.map((x, i) =>
    blocked
      ? 0
      : Math.floor(
          Math.min(x, e.caps[i], i === 2 ? Math.floor(e.demand * 0.8) : Infinity) *
            (i === 0 ? 1 - e.error : 1) *
            (wait < [180, 240, 320][i] ? 0 : 1),
        ),
  )
  const ok = served.reduce((a, b) => a + b, 0)
  const fee = served.reduce((s, n, i) => s + n * fees[i], 0) / Math.max(1, ok)
  const p95 = Math.max(
    0,
    ...load.map((x, i) => (x > e.demand * 0.05 ? Math.min(wait, e.latency[i]) : 0)),
  )
  return {
    load,
    served,
    ok,
    rate: (100 * ok) / e.demand,
    fee,
    p95,
    retries,
    pool,
    queued,
    overloaded,
    unsupported,
    blocked,
    fees: (ok * 300 * fee) / 100,
    atRisk: (e.demand - ok) * 300,
    protected: ok * 300,
    amplification: 1 + retries / e.demand,
  }
}
export function safe(p: number[]) {
  return (
    p[0] <= 3000 &&
    p[12] <= 5000 &&
    p[12] >= p[0] &&
    p[1] <= 3 &&
    !!p[2] &&
    !!p[3] &&
    p[4] <= 10 &&
    p[11] <= 500
  )
}
export function isolated(p: number[]) {
  return p[5] <= 50 && p[10] >= 120 && p[9] >= 5
}
export function game(p: number[], route: number, fb: number[]) {
  return scenarios.map((name, i) => {
    const e = environment(90, 0, -1)
    if (i === 0) e.demand *= 5
    if (i === 1) {
      e.latency[0] = 12000
      e.error = 0.6
    }
    if (i === 3) {
      e.error = 0.9
      e.demand = 5600
    }
    if (i === 5) e.caps[0] = 800
    if (i === 8) e.caps[0] = 0
    if ([2, 5, 8, 9].includes(i)) e.error = 1
    if (i === 4) e.caps[1] /= 2
    if (i === 7) e.caps[2] /= 2
    if (i === 9) e.loads[3] = e.loads[4] = true
    if (i === 6) e.loads[5] = true
    const open = p[5] <= e.error * 100 && p[5] < 100
    const m = metrics(p, e, allocate(route, e, open), open, fb)
    const pending = i === 2 ? 640 : i === 6 ? 320 : 0
    const duplicates = fb[0] === 0 ? pending : 0
    const pass =
      safe(p) &&
      isolated(p) &&
      !duplicates &&
      !m.overloaded &&
      !m.blocked &&
      m.ok >= Math.min(e.demand, e.caps[1] + e.caps[2]) * 0.98 &&
      fb.every(Boolean) &&
      decodeRoute(route).strategy === 5
    return { name, ...m, pending, duplicates, pass, held: e.demand - m.ok }
  })
}
