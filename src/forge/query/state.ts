import {
  baseline,
  config,
  decode,
  interview,
  labs,
  passes,
  scenario,
  valid,
  type Proof,
} from './model.ts'
export const fresh = () => ({
  step: 0,
  size: 10000,
  p: baseline,
  depth: 50,
  mutation: 0,
  mode: 0,
  ran: false,
  answers: interview.map(() => -1),
  note: '',
  runs: [] as Proof[],
  fork: '',
})
export type Book = ReturnType<typeof fresh>
export const code = (b: Book) => scenario(b.p, b.size, b.mode, b.depth, b.mutation)
export const current = (b: Book, i: number) => config(i, b.p[i], b.size, b.depth, b.mutation)
export function records(b: Book) {
  return labs.map((_, i) =>
    b.runs.find(
      (r) =>
        r.c.lab === i &&
        r.c.choice === b.p[i] &&
        r.c.size === b.size &&
        (i !== 3 || (r.c.depth === b.depth && r.c.mutation === b.mutation)),
    ),
  )
}
export function verified(b: Book) {
  return records(b).map((r) => !!r && passes(r))
}
export const key = 'benchrift-query-v1'
export function read() {
  try {
    const b = JSON.parse(localStorage.getItem(key) ?? 'null') as Book
    if (
      !decode(code(b)) ||
      ![0, 1, 2, 3, 4].includes(b.step) ||
      typeof b.note !== 'string' ||
      typeof b.fork !== 'string' ||
      typeof b.ran !== 'boolean' ||
      !b.p.every((_, i) => valid(current(b, i))) ||
      b.answers.length !== 5 ||
      !b.answers.every((x) => [-1, 0, 1].includes(x)) ||
      !Array.isArray(b.runs) ||
      !b.runs.every(
        (r) =>
          valid(r.c) && Number.isFinite(r.ms) && Array.isArray(r.nodes) && Array.isArray(r.rows),
      )
    )
      return fresh()
    return b
  } catch {
    return fresh()
  }
}
