import type { Mission } from '../mission/state.ts'
export const names = ['Wanderly', 'Finora', 'Ripple', 'Dash', 'Drift', 'Pulse', 'Orbit', 'NovaCart']
export const industries = [
  'Travel',
  'Banking',
  'Social',
  'Delivery',
  'Rides',
  'Streaming',
  'Messaging',
  'Commerce',
]
export const plans = ['Sandbox', 'Starter', 'Growth', 'Enterprise', 'Custom']
export const caps = [0.1, 2, 15, 50]
export const fees = [0, 2500, 10000, 35000]
export const scopes = ['events:read', 'bookings:create', 'bookings:cancel', 'payments:read']
export function partner(name: string, i: number) {
  return {
    name,
    industry: industries[i] ?? 'Education',
    demand: [20, 30, 50, 40, 35, 30, 25, 20][i] ?? 25,
    pattern: 0,
    users: 250000,
    plan: 3,
    limit: 160,
    price: 45000,
    weight: 10,
    key: i !== 0,
    access: i === 0 ? 0 : i === 1 ? 11 : 3,
    v2: false,
  }
}
export type Partner = ReturnType<typeof partner>
export const policy = {
  published: false,
  isolate: false,
  fair: false,
  share: false,
  capacity: 250,
  reserve: 25,
  queue: false,
  verify: false,
  dedupe: false,
  ordered: false,
  tries: 1,
  delay: 20,
  adapter: false,
  canary: 0,
  breaker: false,
  spread: false,
  shards: false,
}
export type Policy = typeof policy
export function draft() {
  return {
    d: { ...policy },
    partners: names.map(partner),
    proof: [] as number[],
    api: false,
    contracts: '',
    replayed: false,
  }
}
export type Design = ReturnType<typeof draft>
export function start(m?: Mission, cost = 78595) {
  const live = draft(),
    prev = m?.records[4]?.edits.at(-1)?.d
  if (prev)
    Object.assign(live.d, {
      breaker: prev.breaker,
      spread: prev.jitter && prev.backoff,
      dedupe: prev.keys,
      queue: prev.outbox,
    })
  return {
    base: {
      cost,
      quick: !m,
      servers: m?.origin.servers ?? 11,
      debt: m?.origin.debt ?? 9,
      shards: m?.origin.shards ?? 4,
    },
    live,
    history: [] as Design[],
    lab: draft(),
    mode: 0,
    level: 0,
    seed: 1,
    solved: [] as number[],
    answers: [] as number[],
    memo: '',
    promoted: false,
  }
}
export type Platform = ReturnType<typeof start>
export function validPlatform(p: Platform) {
  const int = (n: number, max: number, min = 0) => Number.isInteger(n) && n >= min && n <= max
  const bool = (x: unknown) => typeof x === 'boolean'
  const str = (x: unknown) => typeof x === 'string'
  function valid(a: Design) {
    const d = a?.d
    return (
      !!d &&
      Object.entries(policy).every(([k, v]) => typeof d[k as keyof Policy] === typeof v) &&
      int(d.capacity, 650, 150) &&
      int(d.reserve, 60) &&
      int(d.tries, 6) &&
      int(d.delay, 90, 5) &&
      int(d.canary, 100) &&
      Array.isArray(a.partners) &&
      int(a.partners.length, 12, 8) &&
      a.partners.every(
        (b, i) =>
          b &&
          str(b.name) &&
          b.name.trim() &&
          str(b.industry) &&
          (i >= 8 || b.name === names[i]) &&
          int(b.users, 5000000, 1) &&
          int(b.demand, 250, 1) &&
          int(b.pattern, 2) &&
          int(b.plan, 4) &&
          int(b.limit, 300, 1) &&
          int(b.price, 60000) &&
          int(b.weight, 50, 1) &&
          bool(b.key) &&
          bool(b.v2) &&
          int(b.access, 15),
      ) &&
      bool(a.api) &&
      bool(a.replayed) &&
      str(a.contracts) &&
      Array.isArray(a.proof) &&
      [0, 3].includes(a.proof.length) &&
      a.proof.every((v) => Number.isFinite(v) && v >= 0)
    )
  }
  return (
    !!p?.base &&
    int(p.base.cost, 100000) &&
    int(p.base.servers, 1000) &&
    Number.isFinite(p.base.debt) &&
    int(p.base.shards, 1000) &&
    bool(p.base.quick) &&
    int(p.mode, 2) &&
    int(p.level, 2) &&
    int(p.seed, 99999, 1) &&
    valid(p.live) &&
    valid(p.lab) &&
    Array.isArray(p.history) &&
    p.history.length <= 5 &&
    p.history.every(valid) &&
    Array.isArray(p.solved) &&
    p.solved.every((x) => int(x, 99999, 1)) &&
    Array.isArray(p.answers) &&
    p.answers.length <= 5 &&
    p.answers.every((x) => int(x, 2, -1)) &&
    str(p.memo) &&
    bool(p.promoted) &&
    (!p.promoted || p.history.length === 5)
  )
}
