import { type Design, type Brief, official, starter, invalid, valid, simulate } from './model.ts'
export const missions = [
  [
    'The Celebrity Problem',
    'How should a ten-million-follower repost reach readers?',
    'Merge it at read time',
    'Push to every inbox',
    'Try Hybrid with a 100,000 cutoff, active followers only, 8 feed workers, batches of 500, 10 read workers, 8 ranking workers and collapsed cache misses. Run feed SQL.',
  ],
  [
    'The Millionth Like',
    'Which approach survives a retried tap?',
    'Increment again',
    'One reaction per account',
    'Try Event-driven with eight shards, durable events, unique reaction IDs and a 40 s lag limit. Run reaction SQL.',
  ],
  [
    'The Invisible Creator',
    'How do you make room for new voices?',
    'Rotate creators',
    'Reward likes alone',
    'Use Hybrid ranking and Rotate creators. The reference test checks Riya’s first five posts. Run trending SQL.',
  ],
  [
    'The Post That Wouldn’t Disappear',
    'When should access stop?',
    'After cache expiry',
    'At revocation',
    'Try Guard + purge and six cleanup workers. Test stale references with privacy SQL.',
  ],
  [
    'The Viral Post',
    'What should you verify before cutting cost?',
    'All nine targets',
    'Only feed speed',
    'Try Intelligent Hybrid in Plans or tune your own settings. Record all four investigations, then verify the scheduled hour.',
  ],
] as const
export const questions = [
  'Why does the celebrity threshold change write volume?',
  'How would you prove a retried like was counted once?',
  'Which creators gained exposure? What did you sacrifice?',
  'Why can cleanup continue after access stops?',
  'Defend a cheaper plan using feed delay, publishing and cleanup time.',
]
export type Proof = {
  key: string
  version: string
  rows: string[]
  ms: number[]
  queries: string[]
}
export type Project = {
  ripple: true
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
  ripple: true,
  id: crypto.randomUUID(),
  name: 'Ripple · ' + b.active.toLocaleString('en-US') + ' active users',
  time: Date.now(),
  b,
  d,
  mission: 0,
  records: Array(5).fill(null),
  picks: Array(5).fill(-1),
  history: [],
  proofs: [null, null, null, null],
  answers: Array(5).fill(''),
  notes: '',
})
export const proofKey = (i: number) => 'ripple-fixture-1-' + i
export const replace = <T>(a: T[], i: number, x: T) => a.map((e, j) => (i === j ? x : e))
export function gate(v: Project, r = simulate(v.b, v.d)) {
  const m = v.mission
  if (v.picks[m] < 0) return 'Predict an outcome first.'
  if (r.why[m]) return r.why[m]
  if (m < 4 && !v.proofs[m])
    return 'Run ' + ['feed', 'reaction', 'trending', 'privacy'][m] + ' SQL in SQL lab.'
  if (m === 4) {
    if (r.pass !== 5) return r.why.find(Boolean)!
    if (!v.records.slice(0, 4).every(Boolean) || !v.proofs.every(Boolean))
      return 'Record all four investigations with SQL evidence.'
  }
  return ''
}
const prefix = 'benchrift.ripple.1.'
function clean(v: Project) {
  const five = (a: unknown[]) => Array.isArray(a) && a.length === 5
  return (
    v.ripple === true &&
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
    v.proofs.length === 4 &&
    v.proofs.every(
      (p, i) =>
        !p ||
        (p.key === proofKey(i) &&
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
