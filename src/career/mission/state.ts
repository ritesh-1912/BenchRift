import { simulate, type HQ } from '../growth/model.ts'
export const titles = [
  'The Invisible Enemy',
  'The Domino Collapse',
  'The Last Available Seat',
  'The Region Goes Dark',
  'The Black Swan',
]
export const goals = [1500000, 2000000, 3000000, 4000000, 5000000]
export const tabs = [
  'Overview',
  'Observatory',
  'Traces',
  'Resilience',
  'Transactions',
  'Regions',
  'War Room',
  'Chaos Lab',
  'Compare',
  'Postmortem',
]
export const faults = [
  'Traffic spike',
  'Cache expiry',
  'Payment delay',
  'Retry storm',
  'Replica lag',
  'Seat race',
  'Regional blackout',
  'Mail outage',
  'Bad release',
  'Server crash',
  'Database outage',
  'Network delay',
]
export const defaults = {
  timeout: 600,
  retries: 5,
  backoff: false,
  jitter: false,
  breaker: false,
  reserve: 0,
  limit: 300,
  pressure: false,
  degrade: false,
  lock: 0,
  expiry: false,
  keys: false,
  outbox: false,
  region: 0,
  sync: false,
  fence: false,
  reconcile: false,
  capacity: 140,
  freeze: false,
  rollback: false,
  alert: 900,
}
export type Policy = typeof defaults
export const bounds = {
  timeout: [200, 4000],
  retries: [0, 6],
  reserve: [0, 50],
  limit: [100, 350],
  lock: [0, 4],
  region: [0, 4],
  capacity: [100, 350],
  alert: [100, 5000],
}
export type Edit = { at: number; d: Policy }
export type Fault = { id: number; at: number; length: number; power: number }
export type Source = {
  quick: boolean
  cost: number
  debt: number
  servers: number
  isolated: boolean
  replica: boolean
  shards: number
}
export type Proof = { query: string; engine: string; ms: number; tail: number; avg: number }
export type Case = {
  edits: Edit[]
  pins: Edit[][]
  evidence: string[]
  answer: number
  seat: string
  team: number[]
  severity: number
  update: string
  sql?: Proof
}
export type Mission = {
  origin: Source
  level: number
  stage: number
  tab: number
  live: Case
  records: Case[]
  mode: number
  custom: Fault[]
  seed: string
  lab: Case
  solved: string[]
  report: string[]
  answers: number[]
  promoted: boolean
}
export function fresh(d: Policy = defaults): Case {
  return {
    edits: [{ at: 0, d: { ...d } }],
    pins: [],
    evidence: [],
    answer: -1,
    seat: 'ABAB',
    team: [-1, -1, -1],
    severity: 0,
    update: '',
  }
}
export function start(h?: HQ): Mission {
  const d = h?.main.d
  const origin = {
    quick: !d,
    cost: 17695,
    debt: 9,
    servers: d?.capacity ?? 11,
    isolated: !!(d && d.extract & 8),
    replica: d?.replica ?? true,
    shards: d?.shards ?? 4,
  }
  if (h) {
    const result = simulate(h.main, h.source)
    origin.cost = result.cost
    origin.debt = result.debt
  }
  return {
    origin,
    level: 0,
    stage: 0,
    tab: 0,
    live: fresh({ ...defaults, breaker: !!d?.breaker, keys: !!d?.contract }),
    records: [],
    mode: 0,
    custom: [],
    seed: 'NX-843921',
    lab: fresh(),
    solved: [],
    report: [],
    answers: [],
    promoted: false,
  }
}
export function validMission(m: Mission) {
  const num = (x: number, max: number, min = 0) => Number.isInteger(x) && x >= min && x <= max
  const str = (x: unknown) => typeof x === 'string'
  const strings = (a: string[]) => Array.isArray(a) && a.every(str)
  function timeline(a: Edit[]) {
    return (
      Array.isArray(a) &&
      a.length > 0 &&
      a.length <= 97 &&
      a.every(
        (v, i) =>
          v?.d &&
          num(v.at, 96) &&
          (i ? v.at > a[i - 1].at : v.at === 0) &&
          Object.keys(defaults).every((k) => {
            if (!Object.hasOwn(bounds, k)) return typeof v.d[k as keyof Policy] === 'boolean'
            const key = k as keyof typeof bounds
            return num(v.d[key], bounds[key][1], bounds[key][0])
          }),
      )
    )
  }
  function incident(c: Case) {
    return (
      !!c &&
      timeline(c.edits) &&
      Array.isArray(c.pins) &&
      c.pins.length <= 2 &&
      c.pins.every(timeline) &&
      strings(c.evidence) &&
      num(c.answer, 11, -1) &&
      str(c.seat) &&
      ['AABB', 'ABAB', 'ABBA', 'BAAB', 'BABA', 'BBAA'].includes(c.seat) &&
      Array.isArray(c.team) &&
      c.team.length === 3 &&
      c.team.every((v) => num(v, 3, -1)) &&
      str(c.update) &&
      num(c.severity, 3) &&
      (!c.sql ||
        (str(c.sql.query) &&
          str(c.sql.engine) &&
          [c.sql.ms, c.sql.avg, c.sql.tail].every(Number.isFinite)))
    )
  }
  return (
    !!m?.origin &&
    [m.origin.debt, m.origin.servers, m.origin.shards, m.origin.cost].every(Number.isFinite) &&
    [m.origin.quick, m.origin.isolated, m.origin.replica, m.promoted].every(
      (x) => typeof x === 'boolean',
    ) &&
    num(m.stage, 5) &&
    num(m.level, 2) &&
    num(m.mode, 2) &&
    num(m.tab, 9) &&
    incident(m.live) &&
    incident(m.lab) &&
    Array.isArray(m.records) &&
    m.records.length === m.stage &&
    m.records.every(incident) &&
    str(m.seed) &&
    strings(m.report) &&
    [0, 5].includes(m.report.length) &&
    strings(m.solved) &&
    Array.isArray(m.answers) &&
    [0, 6].includes(m.answers.length) &&
    m.answers.every((x) => num(x, 2, -1)) &&
    Array.isArray(m.custom) &&
    m.custom.length <= 20 &&
    m.custom.every(
      (f) => f && num(f.id, 11) && num(f.at, 95) && num(f.length, 96, 1) && num(f.power, 100, 1),
    ) &&
    (!m.promoted || m.stage === 5)
  )
}
