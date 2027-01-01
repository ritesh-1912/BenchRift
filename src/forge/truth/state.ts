import { original, metrics, trace, codeKey, type Design, type Action } from './model.ts'
import { festival, missions } from './festival.ts'
export type Evidence = {
  engine: string
  databaseMs: number
  cacheMs: number
  hits: number
  refused: number
  correct: number
  changed: number
  key: string
  late: number
  ttl: number
}
export const questions = [
  [
    'Why can deleting a ticket copy fail?',
    'An earlier request can restore an old reply.',
    'Deletion updates every reader automatically.',
    'Keep a minimum accepted version after deletion.',
  ],
  [
    'When should the consumer acknowledge an event?',
    'Before applying it.',
    'After successfully applying or safely deduplicating it.',
    'An early acknowledgement can hide a failed delivery.',
  ],
  [
    'Which data can tolerate brief staleness here?',
    'Festival description.',
    'Final admission decision.',
    'Verify critical actions against authoritative state.',
  ],
  [
    'What protects two gates from using one ticket twice?',
    'A longer TTL.',
    'An atomic check and admission record.',
    'Only one operation can consume a valid ticket.',
  ],
  [
    'Why track valid admissions too?',
    'Rejecting everyone would hide safety failures.',
    'High hit rates guarantee availability.',
    'Safety and access both matter.',
  ],
]
export type Fork = { d: Design; action: Action }
export const fresh = () => ({
  d: original,
  level: 0,
  proof: null as Evidence | null,
  fork: null as Fork | null,
  history: [] as string[],
  answers: [-1, -1, -1, -1, -1],
  notes: '',
  finished: false,
  ran: false,
})
export type Book = ReturnType<typeof fresh>
const int = (n: number, a: number, z: number) => Number.isInteger(n) && n >= a && n <= z
const flags = (a: number[], max: number) =>
  Array.isArray(a) && new Set(a).size === a.length && a.every((i) => int(i, 0, max))
export function valid(d: Design) {
  return (
    !!d &&
    Object.keys(d).length === Object.keys(original).length &&
    Array.isArray(d.code) &&
    d.code.length === 3 &&
    d.code.every((x) => typeof x === 'string' && x.length <= 240) &&
    [d.atomic, d.verify, d.own].every((x) => typeof x === 'boolean') &&
    int(d.delivery, 45, 200) &&
    int(d.late, 15, 180) &&
    int(d.ttl, 10, 2000) &&
    int(d.banner, 0, 300) &&
    int(d.traffic, 50, 200) &&
    int(d.offline, 0, 3) &&
    flags(d.guards, 4) &&
    flags(d.faults, 6)
  )
}
export const scenario = (d: Design) => 'CT1.' + btoa(encodeURIComponent(JSON.stringify(d)))
export function decode(s: string): Design {
  try {
    if (s.startsWith('CT1.') && s.length < 15000) {
      const d = JSON.parse(decodeURIComponent(atob(s.slice(4))))
      if (valid(d)) return d
    }
  } catch {}
  throw Error('Invalid CT1 scenario. Paste a complete code.')
}
export function verified(b: Book) {
  const p = b.proof
  return (
    !!p &&
    p.key === codeKey(b.d) &&
    p.ttl === b.d.ttl &&
    p.late === b.d.late &&
    p.correct === 10000 &&
    p.refused === 10000 &&
    p.hits === 10000 &&
    p.changed === 1 &&
    typeof p.engine === 'string' &&
    [p.databaseMs, p.cacheMs].every((x) => Number.isFinite(x) && x >= 0)
  )
}
export function eligible(b: Book) {
  return (
    b.ran &&
    !!b.fork &&
    verified(b) &&
    missions(b.d).every(Boolean) &&
    b.answers.every((a, i) => a === i % 2) &&
    b.notes.trim().length >= 40
  )
}
export function safe(b: Book): Book {
  if (
    !b ||
    !valid(b.d) ||
    !int(b.level, 0, 4) ||
    typeof b.notes !== 'string' ||
    typeof b.ran !== 'boolean' ||
    !Array.isArray(b.answers) ||
    b.answers.length !== 5 ||
    !b.answers.every((x) => int(x, -1, 1)) ||
    !Array.isArray(b.history) ||
    b.history.length > 40 ||
    !b.history.every((x) => typeof x === 'string')
  )
    return fresh()
  const fork = b.fork
  if (
    fork &&
    (!valid(fork.d) ||
      !int(fork.action?.kind, 0, 2) ||
      !trace(fork.d).some((e) => e.id === fork.action.at))
  )
    return fresh()
  return {
    ...b,
    proof: verified(b) ? b.proof : null,
    finished: b.finished === true && b.level === 4 && eligible(b),
  }
}
export function openDB() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('benchrift-truth-v1', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('lab')
    req.onsuccess = () => resolve(req.result)
    req.onerror = req.onblocked = () => reject()
  })
}
export function read(db: IDBDatabase) {
  return new Promise<Book>((resolve, reject) => {
    const req = db.transaction('lab').objectStore('lab').get('incident')
    req.onsuccess = () => resolve(safe(req.result))
    req.onerror = () => reject()
  })
}
export function evidence(b: Book) {
  const r = trace(b.d)
  return {
    ...b,
    scenario: scenario(b.d),
    timeline: r,
    ticketMetrics: metrics(r),
    forkReplay: b.fork ? trace(b.fork.d, b.fork.action) : null,
    baseline: festival(original)[180],
    outcome: festival(b.d)[180],
    assessment: questions.map((q, i) => [q[0], q[b.answers[i] + 1], q[3]]),
  }
}
