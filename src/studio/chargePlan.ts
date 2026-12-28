export const lessons = [
  [
    'The Double Charge',
    'Complete one purchase with one debit and one receipt.',
    500,
    'The provider took payment but the reply disappeared. Is a retry a new purchase?',
  ],
  [
    'The Identical Twins',
    'Handle two simultaneous attempts with just one provider call.',
    100,
    'Both servers see the same order. Who gets to claim it?',
  ],
  [
    'The Forgotten Payment',
    'Recover a charge after a worker crash without charging again.',
    300,
    'The worker died after money moved. Check the provider before deciding what to do.',
  ],
  [
    'The Ghost Retry',
    'Stop a late replay and let a second genuine purchase through.',
    44900,
    'The short-lived key expired. The second order has the same amount but a different identity.',
  ],
  [
    'Black Friday · The ₹25 Million Rush',
    'Complete at least 99% with no duplicate debits, missing receipts or unresolved charges.',
    1000,
    'Check repeated deliveries, lost replies and crashes. Which layer can still take money twice?',
  ],
] as const
export const strategies = [
  'No protection',
  'Disable Pay',
  'In-memory registry',
  'Shared cache',
  'Database uniqueness',
  'Provider keys',
  'End-to-end',
] as const
export const notes = [
  'Every delivery can take money again.',
  'Block extra button taps. Network retries and queue deliveries can still repeat.',
  'Each server remembers its own keys until expiry or restart.',
  'Servers share temporary claims. The cache can expire, evict keys or go offline.',
  'Claim the operation in a durable row. A second worker can still repeat an external payment.',
  'The provider recognizes the same key until expiry. Workers can still run more than once.',
  'Save the claim and outbox together, check each delivery, reuse provider keys and recover uncertain payments.',
]
export const disruptions = [
  'Double-click Pay',
  'Drop request',
  'Drop response',
  'Crash worker',
  'Restart API',
  'Expire key',
  'Duplicate message',
  'Delay database write',
  'Cache outage',
  'Change amount',
  'Duplicate webhook',
  'Replay request',
] as const
export const limits = {
  servers: [1, 8, 1],
  ttl: [1, 90, 1],
  capacity: [1, 10000, 1],
  timeout: [300, 1500, 50],
  delay: [50, 1000, 50],
  retries: [0, 4, 1],
  buyers: [1000, 10000, 1000],
  duplicates: [0, 60, 5],
  loss: [0, 50, 5],
}
export type PaymentRules = Record<keyof typeof limits, number> & {
  method: (typeof strategies)[number]
  provider: boolean
  wait: boolean
  fresh: boolean
  recover: boolean
}
export type Intervention = {
  at: number
  kind: (typeof disruptions)[number] | 'Reconcile' | 'Refund extras' | 'Pay' | 'Retry'
  order: number
  count?: number
}
export type PaymentPlan = {
  lesson: number
  p: PaymentRules
  actions: Intervention[]
  guard?: number
  free?: boolean
  custom?: { name: string; counts: number[] }
}
export const bulk = (m: PaymentPlan) => !!m.custom || m.lesson === 4
export const duration = (m: PaymentPlan) => (bulk(m) || m.lesson === 3 ? 60000 : 10000)
export const price = 2499
export const money = (v: number) => '₹' + v.toLocaleString('en-IN')
export const ms = (t: number) => t.toLocaleString('en-US') + ' ms'
export const keyOf = (id: number) => 'PAY-' + (1042 + id)
export const orderName = (id: number) => 'BR-' + (1042 + id)
export const validPayment = (p: PaymentRules) =>
  !!p &&
  strategies.includes(p.method) &&
  [p.wait, p.fresh, p.recover, p.provider].every((x) => typeof x === 'boolean') &&
  Object.entries(limits).every(([k, [a, b, s]]) => {
    const v = p[k as keyof typeof limits]
    return Number.isInteger(v) && v >= a && v <= b && (v - a) % s === 0
  })
export function paymentPlan(lesson = 0, preset = 0): PaymentPlan {
  const method = strategies[preset === 2 ? 6 : preset ? 2 : lesson === 3 ? 3 : 0]
  const p: PaymentRules = {
    method,
    servers: lesson === 4 ? 5 : 2,
    ttl: 30,
    capacity: 1000,
    timeout: 500,
    delay: 200,
    retries: 1,
    buyers: 10000,
    duplicates: 20,
    loss: 10,
    provider: false,
    wait: true,
    fresh: false,
    recover: false,
  }
  const actions: Intervention[] = [
    { at: 300, kind: 'Drop response', order: 0 },
    { at: 0, kind: 'Double-click Pay', order: 0 },
    { at: 270, kind: 'Crash worker', order: 0 },
    { at: 45000, kind: 'Replay request', order: 0 },
  ]
  return { lesson, p, actions: lesson === 4 ? [] : [actions[lesson]] }
}
