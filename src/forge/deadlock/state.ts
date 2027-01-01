import { initial, encode, decode, replay, seat, type Puzzle } from './locks.ts'
import { original, validPolicy, type Sale } from './sale.ts'
import type { Proof } from './wallet'
export const questions = [
  [
    'Why roll back both wallet changes?',
    'Keep money conserved',
    'Make SQL faster',
    'A transfer should succeed or fail as one unit.',
  ],
  [
    'What prevents two seat confirmations?',
    'Read twice',
    'Check and claim together',
    'A second reader can see an old value.',
  ],
  [
    'What distinguishes a deadlock?',
    'A circular dependency',
    'A high CPU reading',
    'A blocked chain can still have an owner able to finish.',
  ],
  [
    'Which model protects the doctors’ rule?',
    'Read committed',
    'Serializable',
    'A serial outcome preserves one doctor on duty here.',
  ],
  [
    'What should a victim retry?',
    'The whole transaction',
    'Only its last write',
    'Rollback erased earlier work. Recheck inputs and reuse the payment identity.',
  ],
]
export const fresh = () => ({
  step: 0,
  proof: null as Proof | null,
  seatOrder: [0, 1, 0, 1, 0, 1, 0, 1],
  approach: 0,
  puzzle: initial(),
  aborted: [] as number[],
  diagnosed: false,
  retry: true,
  blind: false,
  seen: [] as number[],
  policy: original,
  mode: 0,
  ran: false,
  answers: questions.map(() => -1),
  note: '',
  fork: null as {
    puzzle: Puzzle
    policy: typeof original
    index: number
    aborted: number[]
    retry: boolean
    diagnosed: boolean
  } | null,
})
export type Book = ReturnType<typeof fresh>
export function badges(b: Book, s: Sale) {
  const end = replay(b.puzzle, b.aborted, b.retry).at(-1)!
  return [
    !!b.proof?.ok,
    b.approach !== 0 && seat(b.seatOrder, b.approach).bookings.length === 1,
    b.diagnosed &&
      end.rows.some((x) => x.attempt === 2) &&
      end.rows.every((x) => x.status === 'Committed'),
    [0, 1, 2, 3].every((i) => b.seen.includes(i)),
    b.ran && s.safe && b.answers.every((x, i) => x === i % 2) && b.note.trim().length >= 40,
  ]
}
export function restore(b: Book) {
  try {
    const valid = (p: Puzzle) => JSON.stringify(decode(encode(p))) === JSON.stringify(p)
    const victims = (list: number[]) =>
      Array.isArray(list) &&
      list.length <= 5 &&
      list.every((i) => Number.isInteger(i) && i >= 0 && i < 5)
    if (
      !victims(b.aborted) ||
      !Number.isInteger(b.approach) ||
      b.approach < 0 ||
      b.approach > 5 ||
      !Number.isInteger(b.mode) ||
      b.mode < 0 ||
      b.mode > 5 ||
      !valid(b.puzzle) ||
      !validPolicy(b.policy) ||
      !Number.isInteger(b.step) ||
      b.step < 0 ||
      b.step > 4 ||
      !Array.isArray(b.seatOrder) ||
      b.seatOrder.length !== 8 ||
      b.seatOrder.filter((x) => x === 1).length !== 4 ||
      b.seatOrder.filter((x) => x === 0).length !== 4 ||
      !Array.isArray(b.seen) ||
      !Array.isArray(b.answers) ||
      b.answers.length !== 5 ||
      typeof b.note !== 'string' ||
      (b.fork &&
        (!victims(b.fork.aborted) ||
          !Number.isInteger(b.fork.index) ||
          b.fork.index < 0 ||
          !valid(b.fork.puzzle) ||
          !validPolicy(b.fork.policy))) ||
      (b.proof &&
        (!Array.isArray(b.proof.events) ||
          !Array.isArray(b.proof.first) ||
          !Array.isArray(b.proof.final)))
    )
      return fresh()
    return b
  } catch {
    return fresh()
  }
}
export function openDB() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('benchrift-midnight-v1', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('runs')
    req.onsuccess = () => resolve(req.result)
    req.onerror = req.onblocked = () => reject()
  })
}
