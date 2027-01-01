import { initial, valid, type Plan, type Outcome, type Action } from './model.ts'
import type { Proof } from './migration'
export const quiz = [
  [
    'Which step stops an untested build from shipping?',
    'A required test dependency',
    'A longer retry delay',
    'A failed dependency blocks its downstream stage.',
  ],
  [
    'Why wait after routing the first 1%?',
    'Cold caches prevent all errors',
    'Gather enough representative evidence',
    'A rare fault can be invisible in a short observation.',
  ],
  [
    'Which check admits new traffic?',
    'Readiness',
    'Liveness',
    'Liveness asks if a process should restart.',
  ],
  [
    'Why might rolling back code fail?',
    'Old code is always slower',
    'The previous schema may be gone',
    'Keep the old reader compatible until the rollback window closes.',
  ],
  [
    'What protects orders during termination?',
    'Drain in-flight requests',
    'Kill every instance immediately',
    'Give active work time to finish.',
  ],
  [
    'What should a missing payment cohort do?',
    'Count as a successful test',
    'Block promotion',
    'No samples give no evidence for that group.',
  ],
]
export const fresh = () => ({
  p: initial(),
  time: 325,
  tab: 1,
  proof: null as Proof | null,
  answers: quiz.map(() => -1),
  note: '',
  branches: [] as { p: Plan; time: number }[],
})
export type Book = ReturnType<typeof fresh>
export type Props = {
  b: Book
  r: Outcome
  change: (x: Partial<Book>) => void
  set: (x: Partial<Plan>) => void
  act: (op: Action['op'], value?: number) => void
}
export const key = 'benchrift.delivery.1'
export function read() {
  try {
    const b: Book = JSON.parse(localStorage.getItem(key) ?? 'null')
    const time = (n: number) => Number.isInteger(n) && n >= 0 && n <= 719
    if (
      valid(b.p) &&
      time(b.time) &&
      time(b.tab) &&
      b.tab < 5 &&
      Array.isArray(b.answers) &&
      b.answers.length === 6 &&
      b.answers.every((x) => [-1, 0, 1].includes(x)) &&
      typeof b.note === 'string' &&
      Array.isArray(b.branches) &&
      b.branches.length <= 4 &&
      b.branches.every((x) => valid(x.p) && time(x.time)) &&
      (!b.proof ||
        (time(b.proof.stage) &&
          b.proof.stage < 6 &&
          typeof b.proof.old.log === 'string' &&
          typeof b.proof.next.log === 'string' &&
          typeof b.proof.engine === 'string'))
    )
      return b
  } catch {}
  return fresh()
}
export function download(name: string, body: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([body], { type: 'text/plain;charset=utf-8' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
