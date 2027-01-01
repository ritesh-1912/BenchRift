export const resources = ['Wallet', 'Seat A17', 'Coupon', 'Merchant', 'Payment']
export const names = ['Anaya', 'Rohan', 'Isha', 'Dev', 'Mira']
export const tx = (i: number) => 'TX ' + String.fromCharCode(65 + i)
export const strategies = [
  'Youngest',
  'Least work',
  'Low priority',
  'Fewest rows',
  'Weighted',
  'Starvation aware',
]
export const meta = [
  { age: 84, rows: 120, priority: 3, work: 68, aborts: 0 },
  { age: 12, rows: 2, priority: 1, work: 4, aborts: 4 },
  { age: 3, rows: 66, priority: 2, work: 31, aborts: 0 },
  { age: 20, rows: 8, priority: 3, work: 2, aborts: 1 },
  { age: 15, rows: 1, priority: 2, work: 6, aborts: 0 },
]
// Resources 0–4 request exclusive locks. 5–9 request shared locks.
export const shared = (op: number) => op >= 5
export const label = (op: number) => (shared(op) ? 'S' : 'X') + ' · ' + resources[op % 5]
export const compatible = (a: number, b: number) => a % 5 !== b % 5 || (shared(a) && shared(b))
export const ring = (n: number) => Array.from({ length: n }, (_, i) => [i, (i + 1) % n])
export type Puzzle = { ops: number[][]; order: number[]; ordered: boolean }
export const initial = (): Puzzle => ({ ops: ring(3), order: [], ordered: false })
export function encode(p: Puzzle) {
  return ['DL1', p.ops.map((x) => x.join('')).join('.'), p.order.join(''), Number(p.ordered)].join(
    '-',
  )
}
export function decode(s: string): Puzzle | null {
  if (!/^DL1-\d\d(\.\d\d){1,4}-[0-4]{0,30}-[01]$/.test(s.trim())) return null
  const [, rows, list, mode] = s.trim().split('-')
  const ops = rows.split('.').map((x) => x.split('').map(Number)),
    order = list.split('').map(Number)
  if (order.some((x) => x >= ops.length)) return null
  return { ops, order, ordered: mode === '1' }
}
// Tarjan's DFS groups transactions that can reach one another.
export function detect(edges: number[][]) {
  const index = edges.map(() => -1),
    low = index.slice(),
    stack: number[] = [],
    cycles: number[][] = [],
    trace: string[] = []
  let clock = 0
  function visit(i: number) {
    index[i] = low[i] = clock++
    stack.push(i)
    trace.push('Visit ' + tx(i))
    for (const j of edges[i]) {
      if (index[j] < 0) {
        visit(j)
        low[i] = Math.min(low[i], low[j])
      } else if (stack.includes(j)) {
        low[i] = Math.min(low[i], index[j])
        trace.push(tx(i) + ' returns to ' + tx(j))
      }
    }
    if (low[i] === index[i]) {
      const component: number[] = []
      let j
      do {
        j = stack.pop()!
        component.push(j)
      } while (j !== i)
      if (component.length > 1) {
        cycles.push(component.reverse())
        trace.push('Cycle group · ' + component.map(tx).join(', '))
      }
    }
  }
  edges.forEach((_, i) => {
    if (index[i] < 0) visit(i)
  })
  return { cycles, trace }
}
export function victim(ids: number[], strategy: number) {
  function cost(i: number) {
    const { age, rows, priority, work, aborts } = meta[i]
    const weighted = work + priority * 20 + rows / 4
    return [age, work, priority, rows, weighted, weighted + aborts * 30][strategy]
  }
  return ids.slice().sort((a, b) => cost(a) - cost(b))[0]
}
export type Row = {
  held: number[]
  wait: number | null
  status: string
  pc: number
  attempt: number
  log: string[]
}
export function replay(p: Puzzle, victims: number[] = [], retry = true) {
  const ops = p.ops.map((row) =>
    p.ordered
      ? [...new Set(row.map((x) => x % 5))]
          .sort((a, b) => a - b)
          .map((r) => (row.includes(r) ? r : r + 5))
      : row,
  )
  const rows: Row[] = ops.map(() => ({
    held: [],
    wait: null,
    status: 'Running',
    pc: 0,
    attempt: 1,
    log: ['0 ms · BEGIN'],
  }))
  const blockers = (i: number, op: number) =>
    rows.flatMap((r, j) => (j !== i && r.held.some((h) => !compatible(op, h)) ? [j] : []))
  const frames = [] as {
    rows: Row[]
    edges: number[][]
    cycles: number[][]
    trace: string[]
    event: string
    time: number
  }[]
  function record(i: number, msg: string) {
    const time = frames.length * 10
    if (i >= 0) rows[i].log.push(time + ' ms · ' + msg)
    const edges = rows.map((r, j) => (r.wait === null ? [] : blockers(j, r.wait)))
    frames.push({
      rows: rows.map((r) => ({ ...r, held: r.held.slice(), log: r.log.slice() })),
      edges,
      ...detect(edges),
      event: (i < 0 ? '' : tx(i) + ' · ') + msg,
      time,
    })
  }
  record(-1, 'Transactions begin')
  function step(i: number) {
    const r = rows[i]
    if (r.status === 'Committed' || r.status === 'Aborted') return false
    const op = ops[i][r.pc]
    if (op === undefined) {
      r.status = 'Committed'
      r.held = []
      record(i, 'COMMIT · release locks')
      return true
    }
    const owners = blockers(i, op)
    if (owners.length) {
      if (r.wait !== null) return false
      r.status = 'Waiting'
      r.wait = op
      record(i, 'Wait for ' + label(op))
      return true
    }
    r.wait = null
    r.status = 'Running'
    r.pc++
    if (!r.held.includes(op % 5)) r.held = [...r.held.filter((x) => x % 5 !== op % 5), op]
    record(i, 'Acquire ' + label(op))
    return true
  }
  const pending: number[] = []
  for (const i of p.order) step(i)
  function drain() {
    for (let round = 0; round < 30; round++) {
      let changed = false
      for (let i = 0; i < rows.length; i++) if (step(i)) changed = true
      if (!changed) break
    }
  }
  drain()
  for (const abort of victims) {
    if (!frames.at(-1)!.cycles.some((group) => group.includes(abort))) continue
    const r = rows[abort]
    r.status = 'Aborted'
    r.wait = null
    r.held = []
    pending.push(abort)
    record(abort, 'ROLLBACK · release locks')
    drain()
  }
  if (retry && !frames.at(-1)!.cycles.length) {
    for (const abort of pending) {
      const r = rows[abort]
      r.pc = 0
      r.attempt++
      r.status = 'Running'
      record(abort, 'Retry · BEGIN')
      drain()
    }
  }
  return frames
}
export type Frame = ReturnType<typeof replay>[number]
export const seatStrategies = [
  'Read then write',
  'Pessimistic lock',
  'Version check',
  'Conditional update',
  'Unique seat',
  'Bounded wait',
]
export const seatSteps = ['Read', 'Check', 'Write', 'Commit']
export function seat(order: number[], strategy: number) {
  let available = 1,
    version = 0,
    owner = -1
  const bookings: number[] = [],
    events: string[] = []
  const state = [0, 1].map(() => ({ pc: 0, seen: 0, version: 0, pending: false }))
  function step(i: number) {
    const s = state[i]
    if (s.pc >= 4) return
    const log = (x: string) => events.push(names[i] + ' · ' + x)
    if (owner !== -1 && owner !== i && (strategy === 1 || strategy === 5 || s.pc === 2)) {
      log(strategy === 5 ? 'Wait expired' : 'Waiting for seat')
      if (strategy === 5) s.pc = 4
      return
    }
    if (s.pc === 0) {
      if (strategy === 1 || strategy === 5) owner = i
      s.seen = available
      s.version = version
      log('Read ' + available)
    } else if (s.pc === 1) {
      log(s.seen ? 'Available' : 'Already booked')
    } else if (s.pc === 2) {
      owner = i
      s.pending =
        !!s.seen &&
        [true, true, s.version === version, available > 0, !bookings.length, true][strategy]
      log(s.pending ? 'Stage booking' : 'Reject stale claim')
    } else {
      if (s.pending) {
        available = 0
        version++
        bookings.push(i)
      }
      owner = -1
      log(s.pending ? 'COMMIT' : 'ROLLBACK')
    }
    s.pc++
  }
  order.forEach(step)
  for (let i = 0; i < 8; i++) {
    step(0)
    step(1)
  }
  return { bookings, events, available }
}
export const levels = ['Read uncommitted', 'Read committed', 'Repeatable read', 'Serializable']
export const anomalies = ['Dirty read', 'Changing price', 'Phantom seats', 'Write skew']
export const cases = [
  [
    'Wallet starts at ₹5,000',
    'B stages ₹7,000, then rolls back',
    'A sees ₹7,000 before rollback',
    'A sees ₹5,000 throughout',
  ],
  ['A reads ₹4,999', 'B commits a price of ₹6,999', 'A reads ₹6,999 next', 'A reads ₹4,999 again'],
  ['A finds 100 seats', 'B adds five matching seats', 'A now finds 105', 'A still finds 100'],
  [
    'Two doctors are on duty',
    'Both see a colleague and request leave',
    'Nobody stays on duty',
    'One doctor must stay or retry',
  ],
]
export const exposed = (experiment: number, level: number) => level <= experiment && level < 3

export const modes = ['Shared', 'Exclusive', 'Intention shared', 'Intention exclusive']
export const matrix = [
  [true, false, true, false],
  [false, false, false, false],
  [true, false, true, true],
  [false, false, true, true],
]
