import { maya, opening, original, settings, valid, type Settings } from './model.ts'
import type { Result } from './batch.ts'
import type { Patch, Tape } from './replay.js'
export const questions = [
  [
    'Why does the older cart request win?',
    'It commits last',
    'It was sent first',
    'Completion order differs from intent order.',
  ],
  [
    'Can one JavaScript thread have a race?',
    'No',
    'Yes, callbacks can interleave',
    'Waiting for I/O lets other work run.',
  ],
  [
    'What does a replay need besides inputs?',
    'A recorded event order',
    'A faster browser',
    'GH1 reuses timings and a fixed rule for ties.',
  ],
  [
    'What prevents a lost like?',
    'A local delay',
    'An atomic increment',
    'Both callers can otherwise read 100.',
  ],
  [
    'Does abort guarantee the server did nothing?',
    'No',
    'Yes',
    'A write can commit before delivery is cancelled.',
  ],
  [
    'Do a million passes prove every schedule safe?',
    'Always',
    'Only the sampled cases passed',
    'Coverage is limited to modeled inputs.',
  ],
]
export const fresh = () => ({
  t: opening,
  origin: opening,
  p: original,
  s: settings,
  k: 0,
  mode: 0,
  step: 0,
  guess: -1,
  answer: questions.map(() => -1),
  note: '',
  branches: [] as Tape[],
  last: null as Result | null,
  small: null as Tape | null,
})
export type Book = ReturnType<typeof fresh>
export type Props = {
  b: Book
  change: (x: Partial<Book>) => void
  load: (t: Tape, fork?: boolean) => void
}
const key = 'benchrift.ghost.GH1'
export function save(b: Book) {
  localStorage.setItem(key, JSON.stringify(b))
}
export function read(): Book {
  try {
    const b: Book = JSON.parse(localStorage.getItem(key) ?? 'null')
    const index = (n: number, max: number) => Number.isInteger(n) && n >= 0 && n <= max
    const safePatch = (p: Patch) =>
      Object.keys(maya).every((k) => typeof p[k as keyof Patch] === 'boolean')
    const safeSettings = (s: Settings) =>
      index(s.seed, 4294967295) &&
      index(s.profile, 5) &&
      index(s.jitter, 1000) &&
      index(s.users, 8) &&
      s.users > 0 &&
      index(s.actions, 12) &&
      s.actions >= 2 &&
      Object.keys(settings).every(
        (k) => typeof s[k as keyof Settings] === typeof settings[k as keyof Settings],
      )
    if (
      valid(b.t) &&
      valid(b.origin) &&
      (!b.small || valid(b.small)) &&
      safePatch(b.p) &&
      safeSettings(b.s) &&
      index(b.mode, 2) &&
      index(b.k, 6) &&
      index(b.step, 4) &&
      index(b.guess + 1, 8) &&
      Array.isArray(b.answer) &&
      b.answer.length === 6 &&
      b.answer.every((n) => index(n + 1, 2)) &&
      typeof b.note === 'string' &&
      Array.isArray(b.branches) &&
      b.branches.length <= 5 &&
      b.branches.every(valid) &&
      (!b.last ||
        (safePatch(b.last.run.p) &&
          safeSettings(b.last.run.s) &&
          b.last.captures.every((x) => valid(x.tape)) &&
          Array.isArray(b.last.counts) &&
          Array.isArray(b.last.failed)))
    )
      return b
  } catch {
    /* Private browsing and malformed saves fall back to a clean session. */
  }
  return fresh()
}
export function download(file: string, text: string) {
  const a = document.createElement('a')
  a.download = file
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1500)
}
