import { type Design, type Brief, official, starter, invalid, valid, simulate } from './model.ts'
export const missions = [
  [
    'The Wrong Driver',
    'Who should collect the passenger on a congested street?',
    'Shortest pickup time',
    'Closest by distance',
    'Compare Nearest and Fastest in Matching. Choose Fastest and Dynamic routing, then verify the pairing in SQL lab.',
  ],
  [
    'The ₹900 Ride',
    'How can you avoid sudden fare jumps?',
    'Instant demand',
    'Smooth the changes',
    'Try Smoothed, a ceiling of 1.5× and a three-minute cooldown. Look at the stadium chart.',
  ],
  [
    'One Car, Two Passengers',
    'Two servers both saw a free driver. What now?',
    'Guard the write',
    'Trust the read',
    'Enable Atomic reservation, Expire abandoned holds and Auto reassign. Run the reservation race in SQL lab.',
  ],
  [
    'The Empty Neighborhood',
    'How do you avoid draining a neighborhood?',
    'Move every car',
    'Reserve local cars',
    'Predict demand, move 50% of idle surplus and reserve 25% of the original fleet. Test Overtime in Architecture.',
  ],
  [
    'The Surge Hour',
    'Which denominator reveals lost bookings?',
    'All requests',
    'Accepted rides',
    'Use Balanced in Plans or meet the targets yourself. Run coverage SQL on your latest design.',
  ],
] as const
export const questions = [
  'Why can delaying a match reduce the combined pickup time?',
  'Who pays when you replace surge with a bonus? Use the fare breakdown.',
  'What prevents a late acceptance after a hold has expired?',
  'Which neighborhood lost the most trips? How would you handle overtime?',
  'How many trips would you trade for cheaper infrastructure? Use Battle results.',
]
export type Proof = {
  key: string
  version: string
  rows: string[]
  ms: number[]
  queries: string[]
}
export type Project = {
  drift: true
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
  drift: true,
  id: crypto.randomUUID(),
  name: 'Drift · ' + b.rides.toLocaleString('en-US') + ' rides',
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
  if (m === 0 && !v.proofs[0]) return 'Run the batch match in SQL lab.'
  if (m === 2 && !v.proofs[1]) return 'Run the reservation race in SQL lab.'
  if (m === 4) {
    if (r.pass !== 5) return r.why.find(Boolean)!
    if (!v.records.slice(0, 4).every(Boolean) || !v.proofs[0] || !v.proofs[1])
      return 'Record the four earlier missions.'
    if (v.proofs[2]?.key !== proofKey(v)) return 'Run coverage for this design in SQL lab.'
  }
  return ''
}
const prefix = 'benchrift.drift.1.'
function clean(v: Project) {
  const five = (a: unknown[]) => Array.isArray(a) && a.length === 5
  return (
    v.drift === true &&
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
