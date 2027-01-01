import { defaults, valid, type Policy } from './model.ts'
export const tabs = ['Borrow', 'Repair', 'Boundaries', 'Scale', 'Rescue']
export const evidence = ['Query log', 'Request trace', 'Infrastructure', 'Support']
export const cases = [
  [
    'Connection leak',
    '35 ms SQL. No query running on #27.',
    '#27 was borrowed. An exception ended checkout. No return event followed.',
    'Five servers. Active ownership grows after each failed request.',
    'New orders wait even after traffic drops.',
    'Release in finally',
    'A failed request must give the connection back.',
  ],
  [
    'Slow query',
    'One lookup scans 2 million rows in 6.2 s.',
    'The connection returns immediately after SQL.',
    'Database CPU 98%. No connection refusals.',
    'Search slowed down after the catalog import.',
    'Index the lookup',
    'Reduce the work needed for each lookup.',
  ],
  [
    'Provider delay',
    'Both writes complete within 35 ms.',
    'A 9 s external payment call sits between BEGIN and COMMIT.',
    'The provider reports elevated latency.',
    'Only card payments stall.',
    'Move payment outside',
    'Reserve stock briefly, then call the provider with a stable payment key.',
  ],
  [
    'Oversized pools',
    '18 ms per query.',
    'New connections fail during startup.',
    'Twenty replicas each request 50 slots. The application allowance is 190.',
    'Errors started immediately after scaling out.',
    'Cap per-instance pools',
    'Budget for every instance, including new replicas.',
  ],
  [
    'Forgotten transaction',
    'BEGIN appears with no COMMIT or ROLLBACK.',
    'A handler returned a connection after an error with a transaction still open.',
    'Row locks remain after the failed requests.',
    'Repeated orders on one product block.',
    'Roll back before release',
    'Returning a client does not end its transaction.',
  ],
  [
    'Database capacity',
    'Normal execution times.',
    'All admitted requests return their connections.',
    'Demand is 180 slots. A maintenance job reduced the application allowance from 190 to 60.',
    'Requests started failing during a scheduled export.',
    'Pause the competing export',
    'Restore the connection budget before increasing intake.',
  ],
  [
    'Retry storm',
    'The same lookup repeats ten times per order.',
    'Every timeout triggers another attempt immediately.',
    'Attempt rate increased tenfold with unchanged customer traffic.',
    'Customers report duplicate receipts.',
    'Back off and deduplicate',
    'Limit attempts and reuse a stable key for each payment.',
  ],
]
export const quiz = [
  [
    'What does an idle database with a full pool suggest?',
    'More CPU is needed',
    'Clients may be holding slots',
    'Inspect the time between acquisition and release.',
  ],
  [
    'Why can scaling out hurt?',
    'Pools multiply across replicas',
    'Queries become longer by definition',
    'Each replica can open its own pool.',
  ],
  [
    'What distinguishes a leak?',
    'SQL takes two seconds',
    'The owner finishes without a return',
    'Trace ownership through the error path.',
  ],
  [
    'Where should a slow payment call run?',
    'Between short committed transactions',
    'Inside an open write transaction',
    'Durably reserve before contacting the provider.',
  ],
  [
    'At 1,000 requests/s and 50 ms per loan, average occupied slots?',
    '500',
    '50',
    'Multiply 1,000 by 0.05 seconds.',
  ],
  [
    'What if rollback fails?',
    'Discard the broken client',
    'Return it as healthy',
    'Avoid reuse with unknown transaction state.',
  ],
  [
    'Which limits recurring overload?',
    'Immediate unlimited retries',
    'Bounded intake and delayed retries',
    'Keep callers from overwhelming the same resource again.',
  ],
]
export const fresh = () => ({
  p: defaults,
  step: 0,
  mode: 0,
  incident: 0,
  deadline: 0,
  finished: 0,
  seen: [] as number[],
  attempts: [] as number[],
  actions: [] as number[],
  updates: [] as number[],
  compared: false,
  traced: '',
  verified: false,
  ran: false,
  variant: 0,
  answers: quiz.map(() => -1),
  note: '',
  branches: [] as Policy[],
})
export type Book = ReturnType<typeof fresh>
export type Props = { b: Book; change: (x: Partial<Book>) => void }
export const diagnosed = (b: Book) => b.attempts.at(-1) === b.incident
export const mitigated = (b: Book) => diagnosed(b) && b.actions.at(-1) === b.incident
export const command = (b: Book) => b.updates.includes(0) && b.updates.includes(2)
export function restore(b: Book) {
  const int = (v: number, max: number, min = 0) => Number.isInteger(v) && v >= min && v <= max
  const list = (a: number[], max: number) => Array.isArray(a) && a.every((v) => int(v, max))
  try {
    if (
      valid(b.p) &&
      int(b.mode, 2) &&
      int(b.incident, 6) &&
      int(b.variant, 2) &&
      int(b.step, 4) &&
      int(b.deadline, 1e14) &&
      int(b.finished, 1e14) &&
      list(b.seen, 3) &&
      list(b.attempts, 6) &&
      list(b.actions, 6) &&
      list(b.updates, 2) &&
      Array.isArray(b.answers) &&
      b.answers.length === quiz.length &&
      b.answers.every((v) => int(v, 1, -1)) &&
      typeof b.traced === 'string' &&
      typeof b.note === 'string' &&
      Array.isArray(b.branches) &&
      b.branches.length <= 4 &&
      b.branches.every(valid)
    )
      return b
  } catch {
    /* Ignore older or partial local saves. */
  }
  return fresh()
}
export const key = 'benchrift.incident4829.v1'
export function read() {
  try {
    return restore(JSON.parse(localStorage.getItem(key) ?? 'null'))
  } catch {
    return fresh()
  }
}
