export const regions = ['Mumbai', 'Singapore', 'Frankfurt', 'Virginia', 'São Paulo', 'Sydney']
export const points = [
  [72.88, 19.08],
  [103.82, 1.35],
  [8.68, 50.11],
  [-77.49, 39.04],
  [-46.63, -23.55],
  [151.21, -33.87],
]
export const zones = [
  'Asia/Kolkata',
  'Asia/Singapore',
  'Europe/Berlin',
  'America/New_York',
  'America/Sao_Paulo',
  'Australia/Sydney',
]
export const markets = ['INR', 'SGD', 'EUR', 'USD', 'BRL', 'AUD']
export const locales = ['en-IN', 'en-SG', 'de-DE', 'en-US', 'pt-BR', 'en-AU']
export const people = ['Aarav', 'Mei', 'Emma', 'Olivia', 'Lucas', 'Noah']
export const missions = [
  'The Other Side of the World',
  'A Thousand Copies',
  'The Border Problem',
  'Two Continents, One Ticket',
  'The World Comes Online',
]
export const targets = [10, 15, 22, 30, 40, 50]
export const faults = [
  'Demand surge',
  'Cache expiry',
  'Partner promotion',
  'Provider timeout',
  'Replica lag',
  'Network partition',
  'Old price',
  'Capacity loss',
  'Seat race',
  'API regression',
  'Ticket drop',
  'Stale DNS',
  'Misplaced backup',
  'Refund drift',
  'Local midnight',
  'Region offline',
]
export const settings = {
  fleet: [2, 0, 0, 0, 0, 0],
  replicas: 1,
  edges: 0,
  standby: 0,
  route: 0,
  ttl: 360,
  purge: 0,
  refresh: false,
  shield: false,
  verify: false,
  local: 0,
  redact: false,
  retention: 90,
  erase: false,
  writer: 0,
  lag: 180,
  delay: 25,
  partition: false,
  money: false,
  utc: false,
  translate: false,
  pay: false,
  reroute: false,
  rollback: false,
  fence: false,
  keys: false,
  monitor: false,
}
export type Design = typeof settings
export type Change = { at: number; d: Design }
export type Fault = { id: number; at: number; region: number; length: number }
export type Proof = { rows: number; hits: number; stale: number; ms: number; hash: string }
export type RunPlan = { edits: Change[]; proof?: Proof; duel: boolean }
export type Origin = {
  cost: number
  quick: boolean
  quotas: number[]
  partners: string[]
  debt: number
  compatible: boolean
  receipts: boolean
}
export function plan(d: Design = settings): RunPlan {
  return { edits: [{ at: 0, d }], duel: false }
}
export function start(
  origin: Origin = {
    cost: 159095,
    quick: true,
    quotas: [50, 50, 160, 50, 50, 160, 50, 50],
    partners: ['Wanderly', 'Finora', 'Ripple', 'Dash', 'Drift', 'Pulse', 'Orbit', 'NovaCart'],
    debt: 9,
    compatible: true,
    receipts: true,
  },
  keys = false,
  pay = false,
) {
  return {
    origin,
    history: [] as RunPlan[],
    live: plan({ ...settings, keys, pay }),
    lab: plan(),
    mode: 0,
    level: 0,
    events: [] as Fault[],
    seed: 1,
    solved: [] as number[],
    memo: '',
    answers: [] as number[],
    promoted: false,
  }
}
export type Atlas = ReturnType<typeof start>
export const bit = (mask: number, i: number) => !!(mask & (1 << i))
export const count = (mask: number) => regions.filter((_, i) => bit(mask, i)).length
export function validAtlas(a: Atlas) {
  const int = (x: number, max: number, min = 0) => Number.isInteger(x) && x >= min && x <= max
  function design(d: Design) {
    return (
      !!d &&
      Array.isArray(d.fleet) &&
      d.fleet.length === 6 &&
      d.fleet.every((x, i) => int(x, 3, i ? 0 : 1)) &&
      Object.entries(settings).every(
        ([k, v]) => typeof v !== 'boolean' || typeof d[k as keyof Design] === 'boolean',
      ) &&
      [d.replicas, d.edges, d.purge, d.standby].every((x) => int(x, 63)) &&
      int(d.local, 127) &&
      int(d.writer, 4) &&
      int(d.route, 2) &&
      int(d.ttl, 600, 5) &&
      int(d.delay, 500) &&
      int(d.lag, 600) &&
      int(d.retention, 180, 1)
    )
  }
  function run(c: RunPlan) {
    return (
      !!c &&
      Array.isArray(c.edits) &&
      int(c.edits.length, 145, 1) &&
      c.edits.every(
        (e, j) =>
          e && int(e.at, 144) && (!j ? e.at === 0 : e.at > c.edits[j - 1].at) && design(e.d),
      ) &&
      typeof c.duel === 'boolean' &&
      (!c.proof ||
        (typeof c.proof.hash === 'string' &&
          [c.proof.rows, c.proof.hits, c.proof.stale, c.proof.ms].every(Number.isFinite)))
    )
  }
  const o = a?.origin
  return (
    !!o &&
    int(o.cost, 200000) &&
    Number.isFinite(o.debt) &&
    [o.quick, o.compatible, o.receipts, a.promoted].every((x) => typeof x === 'boolean') &&
    Array.isArray(o.quotas) &&
    o.quotas.length === 8 &&
    o.quotas.every((v) => Number.isFinite(v) && v > 0) &&
    Array.isArray(o.partners) &&
    o.partners.length === 8 &&
    o.partners.every((v) => typeof v === 'string') &&
    int(a.level, 2) &&
    int(a.mode, 2) &&
    int(a.seed, 99999, 1) &&
    run(a.live) &&
    run(a.lab) &&
    Array.isArray(a.history) &&
    a.history.length <= 5 &&
    a.history.every(run) &&
    (!a.promoted || a.history.length === 5) &&
    Array.isArray(a.events) &&
    a.events.length <= 24 &&
    a.events.every(
      (e) =>
        e &&
        int(e.id, faults.length - 1) &&
        int(e.at, 143) &&
        int(e.region, 5) &&
        int(e.length, 144, 1),
    ) &&
    Array.isArray(a.answers) &&
    a.answers.length <= 7 &&
    a.answers.every((x) => int(x, 2, -1)) &&
    typeof a.memo === 'string' &&
    Array.isArray(a.solved) &&
    a.solved.every((x) => int(x, 99999, 1))
  )
}
