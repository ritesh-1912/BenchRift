import {
  original,
  simulate,
  validProof,
  parse,
  checks,
  type Config,
  type Measurement,
  type Frame,
} from './model.ts'
export const questions = [
  [
    'Why did collection leave old sessions in memory?',
    'A live map still points to them.',
    'The heap limit is too small.',
    'The session map is a root path. Delete its reference on logout.',
  ],
  [
    'Which index needs a compact numeric ID range here?',
    'A Set',
    'A byte array indexed by ID',
    'One slot per possible ID wastes space for sparse keys.',
  ],
  [
    'Does a time limit alone cap the number of entries?',
    'No, a burst can arrive before expiry.',
    'Yes, all entries have an expiry.',
    'Use a hard capacity as well as expiry when memory is limited.',
  ],
  [
    'What must match to remove this resize listener?',
    'Only its function name',
    'The same handler and capture setting',
    'Keep the original function reference and match the event and capture setting.',
  ],
  [
    'What suggests a leak under stable traffic?',
    'A rising memory floor after collection',
    'A single temporary spike',
    'Compare several post-collection snapshots with the same traffic.',
  ],
]
export type Snap = { config: Config; frame: Frame }
export const fresh = () => ({
  config: original,
  level: 0,
  t: 85,
  proof: [] as Measurement[],
  snaps: [] as Snap[],
  answers: Array(5).fill(-1) as number[],
  notes: '',
  passed: false,
})
export type Book = ReturnType<typeof fresh>
const num = (v: number, max: number, min = 0) => Number.isInteger(v) && v >= min && v <= max
export function validConfig(d: Config) {
  return (
    !!d &&
    Array.isArray(d.code) &&
    d.code.length === 2 &&
    d.code.every((c) => typeof c === 'string' && c.length <= 300) &&
    num(d.structure, 4) &&
    num(d.policy, 5) &&
    num(d.limit, 1024, 64) &&
    num(d.ttl, 240, 5) &&
    num(d.traffic, 200, 50) &&
    num(d.repeat, 100, 20) &&
    num(d.logout, 125, 50) &&
    [d.gc, d.restart].every(
      (a) => Array.isArray(a) && a.length <= 288 && a.every((t) => num(t, 288, 1)),
    )
  )
}
export function restore(x: Book): Book {
  if (
    !x ||
    !validConfig(x.config) ||
    !num(x.level, 4) ||
    !num(x.t, 288) ||
    typeof x.notes !== 'string' ||
    typeof x.passed !== 'boolean' ||
    !Array.isArray(x.answers) ||
    x.answers.length !== 5 ||
    !x.answers.every((v) => num(v, 1, -1)) ||
    !Array.isArray(x.proof) ||
    (x.proof.length && !validProof(x.proof)) ||
    !Array.isArray(x.snaps) ||
    x.snaps.length > 6 ||
    !x.snaps.every((s) => validConfig(s?.config) && num(s.frame?.t, 288))
  )
    return fresh()
  const snaps = x.snaps.map((s) => ({ config: s.config, frame: simulate(s.config)[s.frame.t] }))
  return {
    ...x,
    snaps,
    passed: x.passed && x.level === 4 && qualify({ ...x, t: 288, snaps }, simulate(x.config)[288]),
  }
}
export function qualify(b: Book, end: Frame) {
  const d = b.config
  return (
    b.t === 288 &&
    b.snaps.length >= 2 &&
    validProof(b.proof) &&
    d.structure !== 0 &&
    [1, 2, 3, 5].includes(d.policy) &&
    d.code.every((c, i) => parse(c, i)) &&
    checks(d, end).every((x) => x[1]) &&
    b.answers.every((a, i) => a === i % 2) &&
    b.notes.trim().length >= 40
  )
}
const dbName = 'benchrift-forge-memory-v1'
export function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(dbName, 1)
    req.onupgradeneeded = () => req.result.createObjectStore('books')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
    req.onblocked = () => reject()
  })
}
export function read(db: IDBDatabase) {
  return new Promise<Book>((resolve, reject) => {
    const req = db.transaction('books').objectStore('books').get('campaign')
    req.onsuccess = () => resolve(restore(req.result))
    req.onerror = () => reject(req.error)
  })
}
