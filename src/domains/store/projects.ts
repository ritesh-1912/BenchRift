import {
  type Design,
  type Brief,
  type Frame,
  official,
  starter,
  guided,
  valid,
  invalid,
  verify,
  clock,
  fmt,
} from './model.ts'
import type { Proof } from './sql'
export const nodes = [
  'Customers',
  'CDN',
  'Gateway',
  'Catalog',
  'Cart',
  'Checkout',
  'Inventory',
  'Payment',
  'Orders',
  'Queue',
  'Delivery',
  'Database',
]
export type Step = { node: number; label: string; ms: number }
export type Receipt = {
  id: number
  finish: string
  time: number
  steps: Step[]
  state: 'Failed' | 'Uncertain' | 'Confirmed' | 'Refunded' | 'Cancelled'
  charges: number
  refunds: number
  protected: boolean
  held: boolean
  queued: boolean
}
export function buy(id: number, finish: string, r: Frame, d: Design): Receipt {
  const steps: Step[] = []
  function trace(node: number, label: string, ms = 0) {
    steps.push({ node, label, ms })
  }
  trace(0, 'Opened the sale at ' + clock(r.t))
  trace(1, d.cdn ? 'Edge copy available' : 'Forwarded to origin', 8)
  trace(2, 'Gateway routed the request', 12)
  trace(3, r.cached ? 'Product cache hit' : 'Catalog lookup', r.page)
  const o: Receipt = {
    id,
    finish,
    time: r.t,
    steps,
    state: 'Failed',
    charges: 0,
    refunds: 0,
    protected: d.key,
    held: false,
    queued: d.queue,
  }
  if (r.t >= 150 || !r.remaining) {
    trace(6, r.t >= 150 ? 'Sale closed' : 'Sold out')
    return o
  }
  if (r.rejected) {
    trace(3, 'This shopper hit a busy server')
    return o
  }
  trace(4, 'Cart submitted', 20)
  trace(5, 'Checkout started')
  if (r.offline) {
    trace(11, 'Writer unavailable')
    return o
  }
  if (r.laneDemand > r.laneCap && !r.confirmed) {
    trace(5, 'No payment lane available')
    return o
  }
  if (r.race && !d.atomic) {
    trace(6, 'Two buyers claimed this unit. Stop before charging.')
    return o
  }
  if (d.queue && d.backpressure && !d.outbox && r.pending >= d.buffer) {
    trace(9, 'Queue full. Try again later.')
    return o
  }
  trace(6, d.reserve ? 'One unit reserved' : 'Stock checked without a hold', 100)
  o.held = d.reserve
  trace(7, 'Bank accepted the payment', 600)
  o.charges = 1
  if (r.slow) {
    trace(7, 'Confirmation lost', d.breaker ? 120 : 2200)
    if (!d.recover) {
      o.state = 'Uncertain'
      return o
    }
    trace(7, 'Reconciled using the bank receipt')
    if (!d.reserve) {
      o.refunds = 1
      o.state = 'Refunded'
      trace(6, 'Hold missing. Payment refunded.')
      return o
    }
  }
  return confirm(o)
}
function confirm(o: Receipt): Receipt {
  const steps = [
    ...o.steps,
    { node: 8, label: 'Order confirmed', ms: 150 },
    {
      node: o.queued ? 9 : 10,
      label: o.queued
        ? 'Delivery requested in background'
        : 'Email, invoice and shipping requested',
      ms: o.queued ? 0 : 2000,
    },
  ]
  return { ...o, steps, held: false, state: 'Confirmed' }
}
export function action(
  o: Receipt,
  op: 'Retry payment' | 'Reconcile' | 'Cancel order' | 'Request refund',
): Receipt {
  const next = { ...o, steps: [...o.steps] }
  if (o.state === 'Uncertain' && op === 'Retry payment') {
    if (!o.protected) next.charges++
    next.steps.push({
      node: 7,
      label: o.protected ? 'Existing charge reused' : 'Duplicate charge created',
      ms: 600,
    })
    return confirm(next)
  }
  if (o.state === 'Uncertain' && op === 'Reconcile') {
    next.steps.push({ node: 7, label: 'Bank receipt found', ms: 150 })
    if (o.held) return confirm(next)
    return {
      ...next,
      state: 'Refunded',
      refunds: o.charges,
      steps: [...next.steps, { node: 6, label: 'No reservation. Returned the payment.', ms: 50 }],
    }
  }
  if (
    (o.state === 'Confirmed' || o.state === 'Uncertain') &&
    (op === 'Cancel order' || op === 'Request refund')
  ) {
    next.state = op === 'Cancel order' ? 'Cancelled' : 'Refunded'
    next.refunds = o.charges
    next.held = false
    next.steps.push(
      { node: 7, label: 'All charges returned', ms: 80 },
      { node: 6, label: 'Stock released', ms: 30 },
    )
    return next
  }
  return o
}
export type Version = { name: string; design: Design }
export type Project = {
  id: string
  name: string
  time: number
  brief: Brief
  design: Design
  mission: number
  picks: number[]
  records: (Design | null)[]
  history: Version[]
  notes: string[]
  answers: string[]
  proof?: Proof
  receipts: Receipt[]
  cart: string
  seq: number
}
export const title = 'The Black Friday Meltdown'
export function create(brief = official, design = starter): Project {
  return {
    id: crypto.randomUUID(),
    name: guided(brief) ? title : 'NovaCart · ' + fmt(brief.checkouts) + ' checkouts/s',
    time: Date.now(),
    brief,
    design,
    mission: 0,
    picks: Array(5).fill(-1),
    records: Array(5).fill(null),
    history: [],
    notes: Array(5).fill(''),
    answers: Array(5).fill(''),
    receipts: [],
    cart: '',
    seq: 48290,
  }
}
export type Props = { p: Project; update: (v: Partial<Project>) => void }
export function gate(p: Project) {
  const i = p.mission
  if (p.picks[i] < 0) return 'Make a prediction first. You can learn from either choice.'
  const tests = verify(p.brief, p.design)
  if (!tests[i].ok) return tests[i].reason + '.'
  if ((i === 1 || i === 4) && (!p.proof?.atomic || p.proof.remaining !== 0))
    return 'Run the atomic SQL race in Impossible Inventory.'
  if (i === 4) {
    if (p.records.slice(0, 4).some((r) => !r)) return 'Record the four earlier missions first.'
    if (tests.some((t) => !t.ok)) return 'Restore the earlier checks before defending this design.'
  }
  return ''
}
const prefix = 'benchrift.store.1.'
export function save(p: Project) {
  try {
    localStorage.setItem(prefix + p.id, JSON.stringify({ ...p, time: Date.now() }))
    return true
  } catch {
    return false
  }
}
function clean(p: Project) {
  const str = (x: unknown) => typeof x === 'string' && x.length <= 2000
  const five = <T>(l: T[], fn: (v: T) => boolean) =>
    Array.isArray(l) && l.length === 5 && l.every(fn)
  return (
    /^[a-z0-9-]{1,60}$/i.test(p.id) &&
    str(p.name) &&
    Number.isFinite(p.time) &&
    !invalid(p.brief) &&
    valid(p.design) &&
    Number.isInteger(p.mission) &&
    p.mission >= 0 &&
    p.mission < 5 &&
    five(p.picks, (v) => [-1, 0, 1].includes(v)) &&
    five(p.records, (v) => v === null || valid(v)) &&
    five(p.notes, str) &&
    five(p.answers, str) &&
    str(p.cart) &&
    Number.isSafeInteger(p.seq) &&
    Array.isArray(p.history) &&
    p.history.length <= 50 &&
    p.history.every((v) => str(v.name) && valid(v.design)) &&
    Array.isArray(p.receipts) &&
    p.receipts.length <= 30 &&
    p.receipts.every(
      (o) =>
        Number.isSafeInteger(o.id) &&
        str(o.finish) &&
        str(o.state) &&
        Number.isFinite(o.charges) &&
        Number.isFinite(o.refunds) &&
        Array.isArray(o.steps) &&
        o.steps.every((s) => str(s.label) && Number.isFinite(s.ms) && !!nodes[s.node]),
    ) &&
    (!p.proof ||
      (p.proof.atomic === p.design.atomic &&
        str(p.proof.version) &&
        Number.isFinite(p.proof.remaining) &&
        Array.isArray(p.proof.steps) &&
        p.proof.steps.every((s) => [s.connection, s.label, s.sql, s.result].every(str))))
  )
}
export function recent() {
  const list: Project[] = []
  try {
    for (const k of Object.keys(localStorage))
      if (k.startsWith(prefix)) {
        try {
          const p = JSON.parse(localStorage.getItem(k)!)
          if (k === prefix + p.id && clean(p)) list.push(p)
        } catch {
          /* Ignore damaged entries. */
        }
      }
  } catch {
    /* Session only. */
  }
  return list.sort((a, b) => b.time - a.time)
}
export function erase(id: string) {
  localStorage.removeItem(prefix + id)
}
export function replace<T>(items: T[], i: number, v: T) {
  return items.map((x, j) => (i === j ? v : x))
}
