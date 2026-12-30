import { type Design, type Brief, official, starter, invalid, valid, simulate } from './model.ts'
export const missions = [
  [
    'Find Me a Rider',
    'Which search can skip distant riders safely?',
    'Bound nearby cells',
    'Check one cell only',
    'Choose Grid or Hex. Inspect nearby candidates first, then verify the same nearest rider with SQL.',
  ],
  [
    'The Nearest Rider Trap',
    'Which route accounts for slow roads?',
    'Fewest blocks',
    'Lowest travel time',
    'Select A*, Fastest and Dynamic routing. Compare the congested block from 27 to 28 with a detour.',
  ],
  [
    'Two Orders, One Rider',
    'What should limit a bundle?',
    'Every delivery promise',
    'Only the first stop',
    'Try two orders and six extra minutes. A route must save distance while keeping both meals fresh.',
  ],
  [
    'The Vanishing Rider',
    'How can two workers safely claim one order?',
    'Read, then overwrite',
    'Guard the update',
    'Try 3 GPS workers and a 4 s update interval. Enable Adaptive GPS, Heartbeat, Atomic claim, Stable payment ID and Refund recovery. Run both claims in DuckDB.',
  ],
  [
    'The Dinner Rush',
    'Which number includes rejected orders?',
    'On time / all requests',
    'On time / completed',
    'Try the Balanced plan or tune your own. Run zone analytics on your current design, then verify every mission.',
  ],
] as const
export const questions = [
  'What lets a location search safely stop early?',
  'When would you avoid the closest rider?',
  'When would you split a bundle?',
  'What prevents a delayed GPS update from causing a second assignment?',
  'Would you accept more rejections for lower operating cost? Use your numbers.',
]
export type Proof = {
  key: string
  version: string
  rows: string[]
  ms: number[]
  queries: string[]
}
export type Project = {
  dash: true
  id: string
  name: string
  time: number
  b: Brief
  d: Design
  mission: number
  records: (Design | null)[]
  history: Design[]
  picks: number[]
  proofs: (Proof | null)[]
  answers: string[]
  notes: string
}
export const create = (b = official, d = starter): Project => ({
  dash: true,
  id: crypto.randomUUID(),
  name: 'Dash · ' + b.orders.toLocaleString('en-US') + ' orders',
  time: Date.now(),
  b,
  d,
  mission: 0,
  records: Array(5).fill(null),
  picks: Array(5).fill(-1),
  history: [],
  proofs: [null, null, null],
  answers: Array(5).fill(''),
  notes: '',
})
export const proofKey = (v: Project) => JSON.stringify([v.b, v.d])
export const replace = <T>(a: T[], i: number, x: T) => a.map((e, j) => (i === j ? x : e))
export function gate(v: Project, r = simulate(v.b, v.d)) {
  const m = v.mission
  if (v.picks[m] < 0) return 'Predict an outcome first.'
  if (r.why[m]) return r.why[m]
  if (m === 0 && !v.proofs[0]) return 'Run the rider search in SQL lab.'
  if (m === 3 && !v.proofs[1]) return 'Run the assignment race in SQL lab.'
  if (m === 4) {
    if (r.pass !== 5) return r.why.find(Boolean)!
    if (!v.records.slice(0, 4).every(Boolean) || !v.proofs[0] || !v.proofs[1])
      return 'Record the four earlier missions.'
    if (v.proofs[2]?.key !== proofKey(v)) return 'Run zone analytics for this design in SQL lab.'
  }
  return ''
}
const prefix = 'benchrift.dash.1.'
function clean(v: Project) {
  const five = (a: unknown[]) => Array.isArray(a) && a.length === 5
  return (
    v.dash === true &&
    typeof v.id === 'string' &&
    typeof v.name === 'string' &&
    Number.isFinite(v.time) &&
    !invalid(v.b) &&
    valid(v.d) &&
    Number.isInteger(v.mission) &&
    v.mission >= 0 &&
    v.mission < 5 &&
    five(v.records) &&
    v.records.every((d) => !d || valid(d)) &&
    five(v.picks) &&
    v.picks.every((n) => [-1, 0, 1].includes(n)) &&
    five(v.answers) &&
    v.answers.every((s) => typeof s === 'string') &&
    typeof v.notes === 'string' &&
    Array.isArray(v.history) &&
    v.history.length <= 50 &&
    v.history.every(valid) &&
    Array.isArray(v.proofs) &&
    v.proofs.length === 3 &&
    v.proofs.every(
      (p) =>
        !p ||
        (typeof p.key === 'string' &&
          typeof p.version === 'string' &&
          [p.queries, p.rows].every(
            (a) => Array.isArray(a) && a.every((s) => typeof s === 'string'),
          ) &&
          Array.isArray(p.ms) &&
          p.ms.every(Number.isFinite)),
    )
  )
}
export type Props = {
  v: Project
  update: (patch: Partial<Project>) => void
  go: (tab: string) => void
}
export function save(p: Project) {
  try {
    localStorage.setItem(prefix + p.id, JSON.stringify({ ...p, time: Date.now() }))
    return true
  } catch {
    return false
  }
}
export function recent() {
  const out: Project[] = []
  try {
    for (const k of Object.keys(localStorage))
      if (k.startsWith(prefix)) {
        try {
          const p = JSON.parse(localStorage.getItem(k)!)
          if (k === prefix + p.id && clean(p)) out.push(p)
        } catch {
          /* Skip unreadable local saves. */
        }
      }
  } catch {
    /* Work without storage. */
  }
  return out.sort((a, b) => b.time - a.time)
}
export function erase(id: string) {
  localStorage.removeItem(prefix + id)
}
