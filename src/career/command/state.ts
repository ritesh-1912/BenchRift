export const missions = [
  'The Capacity Ceiling',
  'The Billion Record Problem',
  'The Cost of Success',
  'The Organization That Broke Itself',
  'The Hundred Millionth Customer',
]
export const crews = [
  'Search',
  'Booking',
  'Payments',
  'Data',
  'Infrastructure',
  'Reliability',
  'Partners',
  'Experience',
]
export const events = [
  'Registration opens',
  'Demand exceeds forecast',
  'Viral campaign',
  'European edge expiry',
  'Hot inventory shard',
  'Receipt backlog',
  'Payment delay',
  'Retry wave',
  'Partner burst',
  'Incompatible release',
  'Region disconnected',
  'Replica lag',
  'Inventory split',
  'Monitoring gaps',
  'Budget review',
  'Final ticket release',
  'Waiting room surge',
  'Stale region returns',
  'Reconciliation',
  'Anaya arrives',
  'Final evaluation',
]
export const journey = [
  'Account created',
  'Authenticated',
  'Festival discovered',
  'Waiting room cleared',
  'Seat H12 reserved',
  'Payment authorized',
  'Booking committed',
  'Confirmation delivered',
  'Partners updated',
  'Ticket received',
]
export const defaults = {
  servers: 140,
  burst: 400,
  elastic: false,
  cache: 72,
  shards: 4,
  replicas: 3,
  archive: 0,
  salt: false,
  reserved: false,
  logs: 90,
  backup: true,
  workers: 10,
  queue: false,
  breaker: false,
  keys: false,
  quota: false,
  guard: false,
  standby: false,
  fence: false,
  observe: false,
  rollback: false,
  waiting: false,
  reconcile: false,
  owners: false,
  contracts: false,
  pipeline: false,
  oncall: false,
  cleanup: 0,
  team: [18, 24, 20, 16, 18, 12, 14, 18],
}
export type Design = typeof defaults
export const standard = {
  customers: 100,
  peak: 10000,
  regions: 6,
  budget: 2000000,
  severity: 2,
  seed: 2048,
  partners: 8,
  staff: 140,
  policy: true,
}
export type Scenario = typeof standard
export type Plan = { at: number; d: Design }[]
export const plan = (d: Design = defaults): Plan => [{ at: 0, d }]
export const last = (p: Plan) => p[p.length - 1].d
export const model = { active: 30, sessions: 3, calls: 40, multiplier: 20, target: 70 }
export type Forecast = typeof model
export type Proof = { ms: number[]; rows: number; total: number; engine: string }
export type Origin = {
  quick: boolean
  cost: number
  debt: number
  pools: number
  desk: string[]
  fleets: number[]
  sources: boolean[]
  partners: string[]
  allowance: number
}
export function start(origin: Origin) {
  return {
    origin,
    live: plan({ ...defaults, servers: Math.max(140, origin.pools * 12) }),
    history: [] as Plan[],
    forecast: model,
    estimate: '',
    proof: undefined as Proof | undefined,
    rollbackTest: false,
    pins: [] as Plan[],
    step: 0,
    mode: 0,
    lab: plan(),
    scenario: standard,
    answers: [] as number[],
    name: '',
    memo: '',
    promoted: false,
    won: false,
  }
}
export type Command = ReturnType<typeof start>
const int = (v: number, max: number, min = 0) => Number.isInteger(v) && v >= min && v <= max
export function validScenario(s: Scenario) {
  return (
    !!s &&
    int(s.customers, 1000, 50) &&
    int(s.peak, 30000, 500) &&
    int(s.regions, 6, 1) &&
    int(s.budget, 5000000, 500000) &&
    int(s.severity, 4) &&
    int(s.seed, 99999, 1) &&
    int(s.partners, 8) &&
    int(s.staff, 200, 60) &&
    typeof s.policy === 'boolean'
  )
}
function design(d: Design) {
  return (
    !!d &&
    Object.entries(defaults).every(
      ([k, v]) => typeof v !== 'boolean' || typeof d[k as keyof Design] === 'boolean',
    ) &&
    int(d.servers, 2000, 1) &&
    int(d.burst, 5000) &&
    int(d.cache, 98) &&
    int(d.shards, 64, 1) &&
    int(d.replicas, 6, 1) &&
    int(d.archive, 90) &&
    int(d.logs, 180, 1) &&
    int(d.workers, 100, 1) &&
    int(d.cleanup, 12) &&
    Array.isArray(d.team) &&
    d.team.length === 8 &&
    d.team.every((x) => int(x, 200))
  )
}
function run(p: Plan) {
  return (
    Array.isArray(p) &&
    int(p.length, 240, 1) &&
    p.every((x, i) => x && int(x.at, 239) && (!i ? x.at === 0 : x.at > p[i - 1].at) && design(x.d))
  )
}
export function validCommand(a: Command) {
  const o = a?.origin,
    f = a?.forecast
  return (
    !!o &&
    int(o.cost, 1500000, 1) &&
    int(o.pools, 18, 1) &&
    Number.isFinite(o.debt) &&
    Number.isFinite(o.allowance) &&
    typeof o.quick === 'boolean' &&
    [o.desk, o.partners].every((x) => Array.isArray(x) && x.every((t) => typeof t === 'string')) &&
    o.desk.length === 7 &&
    o.partners.length === 8 &&
    Array.isArray(o.fleets) &&
    o.fleets.length === 7 &&
    o.fleets.every(Number.isFinite) &&
    Array.isArray(o.sources) &&
    o.sources.length === 7 &&
    o.sources.every((x) => typeof x === 'boolean') &&
    !!f &&
    int(f.active, 100, 1) &&
    int(f.sessions, 10, 1) &&
    int(f.calls, 100, 1) &&
    int(f.multiplier, 50, 1) &&
    int(f.target, 95, 30) &&
    run(a.live) &&
    run(a.lab) &&
    Array.isArray(a.history) &&
    a.history.length <= 5 &&
    a.history.every(run) &&
    validScenario(a.scenario) &&
    int(a.step, 10) &&
    int(a.mode, 1) &&
    Array.isArray(a.answers) &&
    a.answers.length <= 5 &&
    a.answers.every((v) => int(v, 2, -1)) &&
    [a.name, a.memo, a.estimate].every((x) => typeof x === 'string') &&
    [a.promoted, a.rollbackTest, a.won].every((x) => typeof x === 'boolean') &&
    (!a.promoted || a.history.length === 5) &&
    (!a.mode || a.promoted) &&
    Array.isArray(a.pins) &&
    a.pins.length <= 3 &&
    a.pins.every(run) &&
    (!a.proof ||
      (typeof a.proof.engine === 'string' &&
        int(a.proof.total, 1e10) &&
        int(a.proof.rows, 1e6, 1) &&
        Array.isArray(a.proof.ms) &&
        a.proof.ms.length === 3 &&
        a.proof.ms.every(Number.isFinite)))
  )
}
