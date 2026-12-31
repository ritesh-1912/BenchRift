import { validCommand, type Command } from './command/state.ts'
import { validAtlas, type Atlas } from './atlas/state.ts'
import { validPlatform, type Platform } from './platform/state.ts'
import { validMission, type Mission } from './mission/state.ts'
import { validHQ, type HQ } from './growth/model.ts'
import { validViral, type CareerRun } from './viral/model.ts'
import { validProgress, type Progress } from './first/model.ts'
export const chapters = [
  'The Garage',
  'First Customers',
  'Going Viral',
  'Growing Pains',
  'The Breaking Point',
  'Building an Ecosystem',
  'Going Global',
  'The Hundred Million Club',
]
export const milestones = ['100', '10K', '100K', '1M', '5M', '10M', '50M', '100M']
export const titles = [
  'Your First Day',
  'The First Architecture',
  'The Slow Search',
  'Launch Day',
  'Your First Hundred',
]
export const levels = ['Apprentice', 'Engineer', 'Founder']
export const plans = ['Simple monolith', 'Scalable monolith', 'Microservices']
export const strategies = ['Table scan', 'Index', 'Cache + index']
export const tasks = ['Monitor errors', 'Protect retries', 'Test rollback']
export const debt = ['Blind to errors', 'Duplicate reservations', 'Slow recovery']
export const effort = [2, 3, 4]
export const hires = ['Solo', 'Kabir · Backend', 'Meera · Reliability']
export type Proof = { engine: string; checked: number; ms: number[]; prediction: number }
export type State = {
  stage: number
  day: number
  level: number
  deal: number
  plan: number
  servers: number
  search: number
  proof?: Proof
  hire: number
  done: number[]
  queue: number[]
  users: number
  staged: boolean
  peak: number
  failed: number
  duplicates: number
  recovered: boolean
  note: string
  exam: number[]
  history: string[]
}
export function fresh(): State {
  return {
    stage: 0,
    day: 0,
    level: 0,
    deal: 0,
    plan: 0,
    servers: 1,
    search: 0,
    hire: 0,
    done: [],
    queue: [],
    users: 0,
    staged: false,
    peak: 0,
    failed: 0,
    duplicates: 0,
    recovered: false,
    note: '',
    exam: [],
    history: [],
  }
}
export function metrics(s: State) {
  const cost =
    [120, 280, 850][s.plan] + (s.servers - 1) * 70 + [0, 35, 110][s.search] + [0, 85, 100][s.hire]
  const days = [4, 9, 24][s.plan] + s.servers - 1
  const limit = s.deal ? 30 : 21
  const expected = [100, 140, 180][s.level] + (s.deal ? 0 : 30)
  const demand = s.staged ? Math.ceil(expected * 0.65) : expected
  const capacity = Math.min([90, 180, 400][s.plan] * s.servers, [55, 145, 300][s.search])
  const latency = [390, 115, 65][s.search] + Math.round((45 * demand) / capacity)
  const count = Math.min(100, Math.floor((100 * capacity) / demand))
  const repeats = s.done.includes(1) ? 0 : Math.ceil(count / 10)
  const lost = Math.ceil(count * (s.done.includes(0) ? 0.03 : 0.09))
  const failed = 100 - count + lost
  const recovery = (s.done.includes(2) ? 1 : 4) + (s.done.includes(0) ? 0 : 2) + (repeats ? 2 : 0)
  const sales = s.users * 3
  const burn = cost - sales
  return {
    cost,
    days,
    limit,
    expected,
    demand,
    capacity,
    latency,
    failed,
    repeats,
    recovery,
    sales,
    burn,
    runway: burn > 0 ? Math.floor(1500 / burn) : Infinity,
  }
}
export function duration(s: State, i: number) {
  return Math.max(1, effort[i] - (s.hire === 1 && i === 1 ? 2 : s.hire === 2 && i !== 1 ? 1 : 0))
}
export const checklist = (s: State) => [
  [
    'What sets your current search limit?',
    s.search === 0 ? 'Scanning every row' : s.search === 1 ? 'Indexed lookups' : 'Cache and index',
    'Monthly revenue',
    'Follower count',
  ],
  [
    'How do you prevent duplicate reservations?',
    'Reuse a unique booking key',
    'Retry with a new key',
    'Add another web server',
  ],
  [
    'What did your DuckDB run establish?',
    'Local lookup times',
    'Live customer latency',
    'Guaranteed global capacity',
  ],
]
export function review(s: State) {
  const correct = [s.search, 1, 2]
  return correct.map((v, i) => s.exam[i] === v)
}
export type Action =
  | { kind: 'brief'; deal: number }
  | { kind: 'build'; plan: number; servers: number }
  | { kind: 'query'; search: number; proof: Proof }
  | { kind: 'hire'; hire: number }
  | { kind: 'queue' | 'work'; id: number }
  | { kind: 'rollout' }
  | { kind: 'launch' | 'repair' | 'promote' }
  | { kind: 'level'; level: number }
const index = (n: number, l: number) => Number.isInteger(n) && n >= 0 && n < l
export function validProof(p: Proof) {
  return (
    p &&
    typeof p.engine === 'string' &&
    p.engine.length < 100 &&
    p.checked === 180 &&
    index(p.prediction, 3) &&
    Array.isArray(p.ms) &&
    p.ms.length === 3 &&
    p.ms.every((n) => Number.isFinite(n) && n >= 0)
  )
}
// Only completed actions enter the timeline. The editor uses the same cost and deadline rules.
export function apply(s: State, a: Action): State {
  const n = { ...s }
  let label = ''
  const m = metrics(s)
  switch (a.kind) {
    case 'level':
      if (index(a.level, 3) && s.stage < 4) {
        n.level = a.level
        label = levels[a.level]
      }
      break
    case 'brief':
      if (s.stage === 0 && index(a.deal, 2)) {
        n.deal = a.deal
        n.stage++
        label = a.deal ? 'Negotiated a 30-day pilot' : 'Accepted the 21-day campaign'
      }
      break
    case 'build':
      if (s.stage === 1 && index(a.plan, 3) && index(a.servers - 1, 4)) {
        n.plan = a.plan
        n.servers = a.servers
        n.day += metrics(n).days
        n.stage++
        label = plans[n.plan] + ' · ' + n.servers + ' app instances'
      }
      break
    case 'query':
      if (s.stage === 2 && index(a.search, 3) && validProof(a.proof)) {
        n.proof = a.proof
        n.search = a.search
        n.day += [1, 3, 5][n.search]
        n.stage++
        label = 'Measured 180 lookups · deployed ' + strategies[n.search]
      }
      break
    case 'hire':
      if (s.stage === 3 && !s.hire && index(a.hire - 1, 2)) {
        n.hire = a.hire
        n.day++
        label = 'Hired ' + hires[n.hire]
      }
      break
    case 'queue':
      if (s.stage === 3 && index(a.id, 3) && !s.done.includes(a.id)) {
        n.queue = s.queue.includes(a.id) ? s.queue.filter((i) => i !== a.id) : [...s.queue, a.id]
        label = (n.queue.includes(a.id) ? 'Scheduled ' : 'Deferred ') + tasks[a.id]
      }
      break
    case 'work':
      if (s.stage === 3 && s.queue.includes(a.id)) {
        n.done = [...s.done, a.id]
        n.queue = s.queue.filter((i) => i !== a.id)
        n.day += duration(s, a.id)
        label = 'Finished ' + tasks[a.id]
      }
      break
    case 'rollout':
      if (s.stage === 3) {
        n.staged = !s.staged
        label = n.staged ? 'Split invitations into waves' : 'Invite everyone at once'
      }
      break
    case 'launch':
      if (s.stage === 3) {
        n.day += n.staged ? 3 : 1
        n.peak = m.demand
        n.failed = m.failed
        n.users = 100 - m.failed
        n.duplicates = m.repeats
        n.stage++
        label = 'Launched · ' + n.users + ' registered · ' + n.duplicates + ' repeat bookings'
      }
      break
    case 'repair':
      if (s.stage === 4 && !s.recovered) {
        n.day += m.recovery
        n.users = 100
        n.recovered = true
        label = 'Drained waitlist and reconciled ' + n.duplicates + ' duplicate bookings'
      }
      break
    case 'promote':
      if (s.stage === 4 && s.recovered && review(s).every(Boolean) && s.note.trim().length >= 30) {
        n.stage++
        label = 'Promoted to Software Engineer'
      }
      break
  }
  if (
    !label ||
    metrics(n).cost > 500 ||
    (s.stage < 4 && n.day + (n.stage < 4 ? (n.staged ? 3 : 1) : 0) > metrics(n).limit)
  )
    return s
  return { ...n, history: [...s.history, 'Day ' + Math.max(1, n.day) + ' · ' + label] }
}
export type Branch = {
  name: string
  steps: State[]
  first?: Progress
  viral?: CareerRun
  command?: Command
  atlas?: Atlas
  platform?: Platform
  mission?: Mission
  growth?: HQ
}
export type Career = { version: 1; active: number; branches: Branch[] }
export const begin = (): Career => ({
  version: 1,
  active: 0,
  branches: [{ name: 'Main', steps: [fresh()] }],
})
export function fork(c: Career, i: number): Career {
  const parent = c.branches[c.active]
  if (!index(i, parent.steps.length)) return c
  return {
    ...c,
    active: c.branches.length,
    branches: [
      ...c.branches,
      { name: 'Branch ' + c.branches.length, steps: parent.steps.slice(0, i + 1) },
    ],
  }
}
export function valid(c: Career) {
  const ids = (a: number[]) =>
    Array.isArray(a) && a.length <= 3 && a.every((i) => index(i, 3)) && new Set(a).size === a.length
  return (
    c?.version === 1 &&
    Array.isArray(c.branches) &&
    index(c.active, c.branches.length) &&
    c.branches.every(
      (b) =>
        typeof b.name === 'string' &&
        (b.command === undefined || validCommand(b.command)) &&
        (b.atlas === undefined || validAtlas(b.atlas)) &&
        (b.platform === undefined || validPlatform(b.platform)) &&
        (b.mission === undefined || validMission(b.mission)) &&
        (b.growth === undefined || validHQ(b.growth)) &&
        (b.viral === undefined || validViral(b.viral)) &&
        (b.first === undefined || validProgress(b.first)) &&
        Array.isArray(b.steps) &&
        b.steps.length > 0 &&
        b.steps.every(
          (s) =>
            s &&
            index(s.stage, 6) &&
            index(s.day, 41) &&
            index(s.level, 3) &&
            index(s.deal, 2) &&
            index(s.plan, 3) &&
            Number.isInteger(s.servers) &&
            index(s.servers - 1, 4) &&
            index(s.search, 3) &&
            index(s.hire, 3) &&
            ids(s.done) &&
            ids(s.queue) &&
            [s.users, s.failed, s.duplicates, s.peak].every((v) => index(v, 251)) &&
            typeof s.staged === 'boolean' &&
            typeof s.recovered === 'boolean' &&
            typeof s.note === 'string' &&
            Array.isArray(s.exam) &&
            s.exam.length <= 3 &&
            s.exam.every((v) => index(v, 3) || v === -1) &&
            Array.isArray(s.history) &&
            s.history.every((t) => typeof t === 'string') &&
            (s.proof ? validProof(s.proof) : s.stage < 3) &&
            metrics(s).cost <= 500,
        ),
    )
  )
}
