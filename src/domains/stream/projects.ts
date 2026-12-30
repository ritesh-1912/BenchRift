import {
  official,
  starter,
  invalid,
  valid,
  report,
  practice,
  regions,
  type Brief,
  type Design,
  type Practice,
} from './model.ts'
export const missions = [
  [
    'The First Frame',
    'Which starts faster on a slow connection?',
    'Small first segment',
    'Largest rendition',
    'A segment is a short piece of video. Start within 2 s at P95. Try Hybrid, 2 s segments, 4 s buffer and 8 workers.',
  ],
  [
    'The Buffering Nightmare',
    'The train enters a tunnel. What buys time?',
    'Force 1080p',
    'Adapt the bitrate',
    'Bitrate is the data used each second. Keep stalls below 1% and start all regions by 2 s. Try 10 workers, acceleration and Multi-CDN.',
  ],
  [
    'The Billion-Megabit Problem',
    'Which reduces work at the origin?',
    'Nearby cached copies',
    'Longer viewing sessions',
    'A CDN stores copies near viewers. Target 95% hits and keep the origin within capacity. Enable all six sites and the shield.',
  ],
  [
    'The Spoiled Goal',
    'What can close a gap without skipping the goal?',
    'More startup delay',
    'Catch up gradually',
    'Try catch-up and a 4 s buffer. Keep the three friends within 2 s at the goal and stay within the brief’s P95 delay.',
  ],
  [
    'The Final Whistle',
    'Mumbai fails. How can viewers keep watching?',
    'Switch providers',
    'Retry Mumbai only',
    'Aim for 99% within 8 s of the winner and routing recovery within 15 s. Recheck all missions at the original peak.',
  ],
] as const
export const questions = [
  'Why start with a smaller segment?',
  'How would you spot a quality switch that came too late?',
  'Why can an edge cache save origin traffic without reducing viewer bandwidth?',
  'How would you reduce spoilers without adding stalls?',
  'What would you sacrifice to cut this budget by a fifth?',
]
export type Proof = { key: string; version: string; results: string[]; sql: string }
export type Project = {
  id: string
  name: string
  time: number
  pulse: true
  b: Brief
  d: Design
  p: Practice
  mission: number
  records: (Design | null)[]
  picks: number[]
  history: Design[]
  answers: string[]
  notes: string
  proof?: Proof
}
export const create = (b = official, d = { ...starter, quality: b.quality }): Project => ({
  id: crypto.randomUUID(),
  name: 'Pulse · ' + b.viewers.toLocaleString('en-US') + ' viewers',
  time: Date.now(),
  pulse: true,
  b,
  d,
  p: practice,
  mission: 0,
  picks: Array(5).fill(-1),
  records: Array(5).fill(null),
  answers: Array(5).fill(''),
  history: [],
  notes: '',
})
export const proofKey = (v: Project) => JSON.stringify([v.b, v.d])
export const replace = <T>(arr: T[], i: number, x: T) => arr.map((y, j) => (i === j ? x : y))
export function gate(v: Project, r = report(v.b, v.d)) {
  const m = v.mission
  if (v.picks[m] < 0) return 'Make a prediction first. Either answer is welcome.'
  if (r.why[m]) return r.why[m]
  if (m === 4) {
    if (v.records.slice(0, 4).some((x) => !x)) return 'Record the four earlier missions first.'
    if (r.pass !== 5) return r.why.find(Boolean)!
    if (v.proof?.key !== proofKey(v)) return 'Run SQL analytics for this design first.'
  }
  return ''
}
const prefix = 'benchrift.pulse.1.'
function clean(v: Project) {
  const five = (a: unknown[]) => Array.isArray(a) && a.length === 5
  const number = (n: number, max: number) => Number.isInteger(n) && n >= 0 && n <= max
  const p = v.p
  return (
    v.pulse === true &&
    typeof v.name === 'string' &&
    typeof v.id === 'string' &&
    Number.isFinite(v.time) &&
    !invalid(v.b) &&
    valid(v.d) &&
    number(v.mission, 4) &&
    five(v.picks) &&
    v.picks.every((n) => number(n + 1, 2)) &&
    five(v.records) &&
    v.records.every((d) => d === null || valid(d)) &&
    five(v.answers) &&
    v.answers.every((a) => typeof a === 'string') &&
    typeof v.notes === 'string' &&
    Array.isArray(v.history) &&
    v.history.length <= 50 &&
    v.history.every(valid) &&
    number(p.speed, 200) &&
    number(p.outage + 1, regions.length) &&
    number(p.cut, 299) &&
    ['None', 'Miss', 'Drop', 'Delay'].includes(p.fault) &&
    typeof p.slow === 'boolean' &&
    typeof p.miss === 'boolean' &&
    (!v.proof ||
      (typeof v.proof.key === 'string' &&
        typeof v.proof.version === 'string' &&
        typeof v.proof.sql === 'string' &&
        Array.isArray(v.proof.results) &&
        v.proof.results.every((x) => typeof x === 'string')))
  )
}
export type Props = { v: Project; update: (patch: Partial<Project>) => void }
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
