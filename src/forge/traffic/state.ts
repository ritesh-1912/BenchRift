import { initial, decode, scenario, type Policy, type Frame } from './model.ts'
import { checks, type Result } from './lab.ts'
export const quiz = [
  [
    'Why did the two bursts pass?',
    'Time reset the count',
    'The database scaled',
    'The limit applied separately to each second.',
  ],
  [
    'How should an idle bucket refill?',
    'Without limit',
    'Only to its cap',
    'The cap limits the next burst.',
  ],
  [
    'What prevents two final claims?',
    'Check and spend together',
    'Read the balance twice',
    'An atomic operation leaves no gap between checking and spending.',
  ],
  [
    'Where should excess work wait?',
    'Inside the database',
    'Outside admission',
    'A waiting room limits pressure inside the service.',
  ],
  [
    'What counts as a retry?',
    'Another attempt',
    'Another sale',
    'Keep the original identity to avoid duplicate work.',
  ],
]
export const answers = [0, 1, 0, 1, 0]
export function fresh() {
  return {
    p: initial,
    step: 0,
    flood: false,
    code: [0, 0, 0, 0],
    proof: [] as Result[],
    atomic: false,
    down: false,
    tested: false,
    fork: null as Policy | null,
    ran: false,
    answers: quiz.map(() => -1),
    note: '',
    battle: 0,
  }
}
export type Book = ReturnType<typeof fresh>
export function badges(b: Book, f: Frame) {
  const p = b.p
  return [
    b.flood,
    checks(b.code).every((x) => x.pass) && b.proof.length === 6,
    b.atomic && b.tested && [1, 3, 4].includes(p.route) && p.outage !== 0,
    p.pressure !== 0 && p.reserve && p.shield && p.schedule !== 3,
    b.ran && f.safe && b.answers.every((x, i) => x === answers[i]) && b.note.trim().length >= 12,
  ]
}
export function loadBook(v: Book) {
  try {
    const valid = (p: Policy) =>
      Object.keys(initial).every(
        (k) => typeof p[k as keyof Policy] === typeof initial[k as keyof Policy],
      ) && !!decode(scenario(p))
    if (
      !valid(v.p) ||
      (v.fork && !valid(v.fork)) ||
      ![0, 1, 2, 3, 4].includes(v.step) ||
      v.answers.length !== 5 ||
      !v.answers.every((x) => [-1, 0, 1].includes(x)) ||
      typeof v.note !== 'string' ||
      v.code.length !== 4 ||
      !v.code.every((x, i) => Number.isInteger(x) && x >= 0 && x < (i === 3 ? 2 : 3)) ||
      !Array.isArray(v.proof) ||
      !v.proof.every((x) => Number.isFinite(x.ms) && typeof x.name === 'string') ||
      ![0, 1, 2, 3, 4, 5].includes(v.battle)
    )
      return fresh()
    return v
  } catch {
    return fresh()
  }
}
export function openDB() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('benchrift-rush', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('runs')
    req.onsuccess = () => resolve(req.result)
    req.onerror = req.onblocked = () => reject()
  })
}
export const battles = ['Balanced', 'Speed', 'Fairness', 'Resilience', 'Efficiency', 'Blind']
export function score(f: Frame, mode: number) {
  if (!f.safe) return 0
  const parts = [
    600 - f.finish * 10,
    1000 - f.p95,
    Math.round(f.jain * 1000),
    1000 - Math.floor(f.peak / 20),
    1000 - Math.min(999, Math.floor(f.retries / 1000)),
  ]
  return mode === 0 || mode === 5 ? Math.round(parts.reduce((x, y) => x + y) / 5) : parts[mode]
}
