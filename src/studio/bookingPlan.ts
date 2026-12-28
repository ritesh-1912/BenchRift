export const methods = [
  'No protection',
  'Local mutex',
  'Atomic reservation',
  'Row lock',
  'Version check',
  'Timed lock',
  'Protected lease',
] as const
export const descriptions = [
  'Both servers can trust an earlier read and overwrite each other.',
  'Only requests on the same server share a lock. Try changing the server count.',
  'Check availability and hold all requested seats in one database operation.',
  'Lock the requested rows. Competing checkouts wait until release. Long transactions can stall other buyers.',
  'Hold only if the versions read earlier still match. Conflicting updates must stop.',
  'A shared lock expires automatically. A delayed writer may still trust its old permission.',
  'Validate the current lease and token at storage, reject occupied seats and deduplicate payment and ticket requests.',
]
export const cases = [
  [
    'The Double Booking',
    'Issue one ticket for H12 with exactly one charge.',
    'Both servers read version 17. Can either tell that the other is about to write?',
    190,
  ],
  [
    'The Invisible Lock',
    'Keep one valid ticket across multiple app servers.',
    'Two local locks can exist for the same seat. Compare one server with three.',
    190,
  ],
  [
    'The Expired Promise',
    'Reject the stale write after Dev books H12.',
    'Asha’s worker wakes up at 450 ms. Look at the lock owner before letting it write.',
    440,
  ],
  [
    'The Deadlock',
    'Complete a group booking without leaving a wait cycle or a partial reservation.',
    'Both buyers hold one seat and want the other. Try sorting the seats before locking.',
    60,
  ],
  [
    'Black Friday · The Ticket War',
    'Sell at least 900 seats with no excess tickets, duplicate charges or stranded holds.',
    'Inspect the payment retries. Safe seat updates alone cannot deduplicate a repeated charge.',
    500,
  ],
] as const
export const disruptions = [
  'Freeze worker',
  'Crash worker',
  'Slow payment',
  'Payment timeout',
  'Delay write',
  'Expire lock',
  'Disconnect lock client',
  'Lock service outage',
  'Duplicate request',
] as const
export type Fault = { kind: (typeof disruptions)[number]; at: number; worker: number }
export const limits = {
  servers: [1, 8, 1],
  ttl: [100, 1500, 10],
  renew: [0, 500, 10],
  timeout: [0, 1500, 50],
  retry: [0, 3, 1],
  buyers: [1000, 10000, 1000],
  hot: [0, 100, 5],
  duplicates: [0, 30, 5],
}
export type Policy = Record<keyof typeof limits, number> & {
  method: (typeof methods)[number]
  ordered: boolean
  detect: boolean
  dedupe: boolean
}
export function validBooking(p: Policy) {
  return (
    !!p &&
    methods.includes(p.method) &&
    [p.ordered, p.detect, p.dedupe].every((v) => typeof v === 'boolean') &&
    Object.entries(limits).every(([k, [a, b, s]]) => {
      const v = p[k as keyof typeof limits]
      return Number.isInteger(v) && v >= a && v <= b && (v - a) % s === 0
    })
  )
}
export type Timing = { read: number; pay: number; write: number }
export type BookingPlan = {
  lesson: number
  p: Policy
  timing: Timing[]
  reverse: boolean
  extra?: number
  target: number
  faults: Fault[]
  guard?: number
  free?: boolean
  custom?: { name: string; counts: number[] }
}
export const indices = (n: number) => Array.from({ length: n }, (_, i) => i)
export const widths = [12, 12, 12, 12, 12, 12, 14, 14]
export function seat(id: number) {
  const i = id % 100,
    row = i < 72 ? Math.floor(i / 12) : 6 + Math.floor((i - 72) / 14)
  return (
    (id >= 100 ? 'S' + (1 + Math.floor(id / 100)) + ' · ' : '') +
    'ABCDEFGH'[row] +
    (1 + (i < 72 ? i % 12 : (i - 72) % 14))
  )
}
export const person = (i: number) => (i === 0 ? 'Asha' : i === 1 ? 'Dev' : 'Fan ' + (i + 1))
export const workerName = (i: number) => 'Server ' + 'ABCDEFGH'[i]
export function bookingPlan(lesson = 0, level = 0): BookingPlan {
  const advanced = level === 2
  const p: Policy = {
    method: advanced
      ? 'Protected lease'
      : level
        ? lesson === 3
          ? 'Row lock'
          : 'Atomic reservation'
        : methods[[0, 1, 5, 3, 5][lesson]],
    servers: lesson === 4 ? 5 : lesson === 1 ? 3 : 2,
    ttl: lesson === 4 ? 500 : 300,
    renew: 0,
    ordered: !!level,
    detect: advanced,
    dedupe: advanced,
    timeout: lesson === 3 && !level ? 0 : 500,
    retry: advanced ? 1 : 0,
    buyers: 10000,
    hot: 70,
    duplicates: 5,
  }
  const timing =
    lesson === 2
      ? [
          { read: 0, pay: 50, write: 100 },
          { read: 320, pay: 330, write: 350 },
        ]
      : [
          { read: 0, pay: 100, write: 200 },
          { read: lesson === 3 ? 0 : 50, pay: 150, write: 250 },
        ]
  const faults: Fault[] =
    lesson === 2
      ? [{ at: 100, worker: 0, kind: 'Freeze worker' }]
      : lesson === 4
        ? [
            { at: 200, worker: 0, kind: 'Freeze worker' },
            { at: 500, worker: 1, kind: 'Payment timeout' },
            { at: 1000, worker: 2, kind: 'Lock service outage' },
            { at: 1500, worker: 3, kind: 'Slow payment' },
          ]
        : []
  return { p, lesson, reverse: true, timing, target: 97, faults }
}
export const isSale = (m: BookingPlan) => !!m.custom || m.lesson === 4
export const duration = (m: BookingPlan) => (isSale(m) ? 30000 : 5000)
export const ms = (t: number) => (t < 0 ? '–' : t.toLocaleString('en-US') + ' ms')
