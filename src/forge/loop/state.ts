import { validSettings } from './work.ts'
import { decode, encode, presets, defaultFlow, trace, schedule, starvation } from './runtime.ts'
import { initial, valid, type Sale, type Policy } from './sale.ts'
import type { Proof } from './bench'
export const questions = [
  [
    'Which runs first after this script?',
    'Promise reaction',
    'Zero-delay timer',
    'The browser drains microtasks before picking another task.',
  ],
  [
    'Does Promise.all cancel remaining requests on rejection?',
    'Yes',
    'No',
    'Cancellation needs separate support from the operation.',
  ],
  [
    'How can tasks wait behind a queue of length one?',
    'Every microtask adds another',
    'Timers interrupt callbacks',
    'The queue never finishes draining.',
  ],
  [
    'Where does a heavy loop inside an async function run?',
    'A new worker',
    'The calling thread',
    'An async function still needs to yield or delegate CPU work.',
  ],
  [
    'What protects checkout during a surge?',
    'Bounded intake',
    'Unlimited retries',
    'Bound the queue and reserve time for critical tasks.',
  ],
]
export const fresh = () => ({
  step: 0,
  ops: presets[3],
  prediction: [] as string[],
  observed: null as { output: string[]; times: number[]; verified: number } | null,
  flow: defaultFlow,
  repair: 0,
  slice: 8,
  diagnosis: -1,
  proof: null as Proof | null,
  p: initial,
  mode: 0,
  ran: false,
  note: '',
  answers: questions.map(() => -1),
  fork: null as { p: Policy; ops: number[]; index: number } | null,
})
export type Book = ReturnType<typeof fresh>
export type Props = { b: Book; change: (x: Partial<Book>) => void }
export function badges(b: Book, s: Sale) {
  const a = schedule(b.flow)
  return [
    b.observed?.verified === 8 &&
      b.observed.output.join('') === b.prediction.join('') &&
      trace(b.ops).at(-1)!.output.join('') === b.prediction.join('') &&
      b.ops.includes(1) &&
      b.ops.some((k) => [2, 3, 4, 5, 7].includes(k)),
    a.complete && b.flow.fail === 3 && a.time <= 1000 && [2, 5].includes(b.flow.strategy),
    b.diagnosis === 1 &&
      !starvation(b.repair, b.slice).blocked &&
      starvation(b.repair, b.slice).input <= 16,
    !!b.proof?.ok,
    b.ran && s.safe && b.note.trim().length >= 40 && b.answers.every((x, i) => x === i % 2),
  ]
}
export function restore(b: Book) {
  try {
    const safeOps = (x: number[]) =>
      Array.isArray(x) &&
      x.every((k) => Number.isInteger(k) && k >= 0 && k <= 8) &&
      !!decode(encode(x))
    const range = (n: number, max: number, min = 0) => Number.isInteger(n) && n <= max && n >= min
    if (
      !safeOps(b.ops) ||
      !valid(b.p) ||
      !range(b.step, 4) ||
      !range(b.mode, 5) ||
      !range(b.slice, 32, 1) ||
      !range(b.repair, 5) ||
      !range(b.flow.fail, 3, -1) ||
      !range(b.flow.strategy, 5) ||
      !range(b.flow.limit, 4, 1) ||
      !Array.isArray(b.flow.delay) ||
      b.flow.delay.length !== 4 ||
      !b.flow.delay.every((x) => range(x, 1200, 100)) ||
      !range(b.flow.timeout, 1200, 100) ||
      !Array.isArray(b.prediction) ||
      !Array.isArray(b.answers) ||
      b.answers.length !== 5 ||
      typeof b.note !== 'string' ||
      (b.observed && (!Array.isArray(b.observed.output) || !Array.isArray(b.observed.times))) ||
      (b.proof &&
        (!Array.isArray(b.proof.trials) ||
          !validSettings(b.proof.config) ||
          b.proof.trials.length !== 6 ||
          !b.proof.trials.every((t) => Number.isFinite(t.ms) && Array.isArray(t.jobs)))) ||
      (b.fork && (!range(b.fork.index, 99) || !safeOps(b.fork.ops) || !valid(b.fork.p)))
    )
      return fresh()
    return b
  } catch {
    return fresh()
  }
}
export function openDB() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('benchrift-runtime-v1', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('runs')
    req.onsuccess = () => resolve(req.result)
    req.onerror = req.onblocked = () => reject()
  })
}
