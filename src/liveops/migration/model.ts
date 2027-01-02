import { price, balanced } from '../finops/cost.ts'
export const modes = ['Guided', 'Independent', 'Nightmare']
export const clock = (t: number) => new Date((84600 + t) * 1000).toISOString().slice(11, 19)
export const num = (v: number) => v.toLocaleString('en-US')
export const methods = [
  'Row counts',
  'Key sets',
  'Field values',
  'Totals',
  'Relationships',
  'Business rules',
]
export const cases = [
  ['Missing order', 'Order 41', 'Present', 'Missing', 'Replay missing key', 1],
  ['Duplicate customer', 'Customer 51', 'One row', 'Two rows', 'Deduplicate by ID', 0],
  ['₹49.99 payment', 'Payment 61', '499900 paise', '4999 paise', 'Keep integer paise', 3],
  ['Forgotten deletion', 'Order 71', 'Deleted', 'Present', 'Replay tombstone', 1],
  ['Old address', 'Customer 81', 'Mumbai · v3', 'Delhi · v2', 'Keep newest version', 2],
  ['Orphan payment', 'Payment 91', 'Order 91', 'Order 90001', 'Relink verified order', 4],
  ['Midnight timestamp', 'Order 101', '00:00 UTC', '05:30 UTC', 'Normalize to UTC', 2],
  [
    'Half transaction',
    'Payment 111',
    'Paid + confirmed',
    'Paid + pending',
    'Replay transaction',
    5,
  ],
] as const
export const strategies = ['Stop and copy', 'Dual writes', 'Change data capture']
export const settings = [
  'Workers',
  'Batch size',
  'Retry limit',
  'Checkpoint (s)',
  'Copy MB/s',
  'Rollback hours',
]
export const options = [
  [2, 4, 6, 8, 12, 16],
  [100, 500, 2000],
  [0, 1, 3, 5],
  [1, 5, 15, 60],
  [150, 300, 450, 600],
  [1, 6, 24, 48],
]
export const defaults = [4, 500, 3, 5, 450, 24]
export const guards = [
  'Transaction order',
  'Deduplication',
  'Deletion events',
  'Persistent checkpoints',
]
export const faults = [
  'Healthy',
  'Worker crash',
  'Network divide',
  'Duplicate batch',
  'Out of order',
  'Lost delete',
  'Corrupt batch',
  'Checkpoint lost',
  'Log expired',
]
export const steps = [0, 1, 5, 10, 25, 50, 100]
export const shadowRates = [0, 5, 20, 50, 100]
export const routes = ['Progressive', 'By region', 'Immediate']
export const triggers = ['Errors', 'Lag', 'Mismatch', 'High latency']
export const journeys = [
  'Place order',
  'Update address',
  'Complete payment',
  'Cancel order',
  'Order history',
  'Request refund',
]
export const consistency = ['Eventual', 'Read from writer', 'Wait for checkpoint', 'Version-aware']
export const drills = [
  'Broken worker',
  'Lost checkpoint',
  'Duplicate stream',
  'Missing delete',
  'Schema surprise',
  'Slow destination',
  'Network divide',
  'False success',
  'Failed rollback',
  'Midnight disaster',
]
export const initial: Run = { mode: 0, t: 0, actions: [] }
const limits = {
  inspect: 7,
  restart: 7,
  setting: 55,
  guard: 3,
  fault: 8,
  repair: 7,
  validate: 5,
  audit: 0,
  schema: 3,
  legacy: 1,
  shadow: 4,
  route: 2,
  advance: 0,
  trigger: 3,
  reverse: 1,
  checkpoint: 0,
  fence: 0,
  promote: 0,
  verify: 0,
  rollback: 0,
  patch: 0,
  rehearse: 10,
  read: 23,
  release: 0,
}
export type Op = keyof typeof limits
export type Action = { op: Op; v: number; t: number }
export type Run = { t: number; mode: number; actions: Action[] }
const valid = (n: number, top: number) => Number.isInteger(n) && n >= 0 && n <= top
export function parse(raw: string): Run {
  if (raw.length > 60000) throw Error()
  const { t, mode, actions } = JSON.parse(raw)
  if (!valid(t, 1800) || !valid(mode, 2) || !Array.isArray(actions) || actions.length > 600)
    throw Error()
  let last = 0
  return {
    t,
    mode,
    actions: actions.map(({ op, t, v }: Action) => {
      if (
        typeof op !== 'string' ||
        !Object.hasOwn(limits, op) ||
        !valid(t, 1800) ||
        last > t ||
        !valid(v, limits[op]) ||
        (op === 'setting' && v % 10 >= options[Math.floor(v / 10)].length)
      )
        throw Error()
      last = t
      return { op, t, v }
    }),
  }
}
export const throughput = (cfg: number[]) => Math.floor(cfg[0] * 750 * Math.min(1.25, cfg[1] / 500))
const standbyMonthly = price(balanced).parts[5]
export function plan(cfg: number[], strategy: number, shadow: number) {
  const [workers, batch, , , bandwidth, hours] = cfg
  const seconds = Math.ceil(680000 / Math.min(bandwidth, workers * 80))
  const cpu = Math.round(30 + workers * 3 + bandwidth / 40 + shadow / 5)
  const cost = Math.round(
    (standbyMonthly * hours) / 720 +
      seconds * (workers * 0.45 + bandwidth * 0.006 + strategy * 0.25) +
      batch * 0.04,
  )
  return {
    seconds,
    cpu,
    cost,
    downtime: strategy === 0 ? seconds : 0,
    partial: strategy === 1 ? Math.round(seconds * 3000 * 0.001) : 0,
    latency: Math.round(95 + cpu + Math.max(0, cpu - 80) * 8 + (strategy === 1 ? 130 : 0)),
  }
}
export const inflow = (t: number, mode: number) => 3000 + (t % 90 >= 60 ? mode * 900 : 0)
export function rehearsal(
  cfg: number[],
  safety: boolean[],
  automatic: boolean[],
  reverse: boolean,
  ready: boolean,
  rolled: boolean,
  mode: number,
) {
  const capacity = throughput(cfg),
    load = 3000 + mode * 900
  const checks: [boolean, string][] = [
    [cfg[2] >= 1 && capacity > load, 'Retry the worker with spare throughput.'],
    [safety[3] && cfg[3] <= 15, 'Persist a checkpoint every 15 seconds or less.'],
    [safety[1], 'Deduplicate retried events.'],
    [safety[2], 'Keep deletion events.'],
    [ready, 'Backfill and retire legacy readers.'],
    [
      automatic[3] && plan(cfg, 2, 20).latency <= 250,
      'Protect the P95 threshold and leave CPU headroom.',
    ],
    [automatic[1] && cfg[2] >= 3, 'Guard lag and allow three retries.'],
    [automatic[2] && safety[0], 'Validate transaction order and guard mismatches.'],
    [reverse && rolled && cfg[5] >= 6, 'Keep reverse CDC for six hours and demonstrate rollback.'],
    [
      automatic.every(Boolean) && safety.every(Boolean) && capacity >= 6000 && rolled && ready,
      'Enable all safeguards and prove a rollback at ≥6,000 events/s.',
    ],
  ]
  // Replay each outage against a fresh queue for one simulated minute.
  const pauses = [3, 0, 0, 0, 0, 0, 6, 0, 5, 8]
  return drills.map((name, i) => {
    let gap = i === 1 ? cfg[3] * load : 0
    let peak = gap
    for (let second = 1; second <= 60; second++) {
      gap = Math.max(0, gap + load - (second <= pauses[i] ? 0 : capacity))
      peak = Math.max(peak, gap)
    }
    return { name, pass: checks[i][0] && !gap, lesson: checks[i][1], peak, gap }
  })
}
