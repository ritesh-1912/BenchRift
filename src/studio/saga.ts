import { EventQueue } from './events.ts'

export const scenarios = {
  phantom: {
    title: 'The Phantom Refund',
    goal: 'Return ₹4,999 once. Check the payment record before trusting the receipt.',
    pause: 'Refund service crashed',
  },
  double: {
    title: 'The Double Refund',
    goal: 'The refund went through, but the reply disappeared. Prevent a second payout.',
    pause: 'No confirmation',
  },
  forgotten: {
    title: 'The Forgotten Transaction',
    goal: 'Keep progress through a coordinator crash and finish the order.',
    pause: 'Coordinator crashed',
  },
  broken: {
    title: 'The Broken Chain',
    goal: 'Shipping failed. Release the reservation and return the payment.',
    pause: 'No confirmation',
  },
  friday: {
    title: 'Black Friday: The Reckoning',
    goal: 'Settle all 500 orders within 60 seconds. Leave no extra payments, refunds or stranded stock.',
    pause: '',
  },
}
export type Scenario = keyof typeof scenarios
export type Step =
  'Order' | 'Payment' | 'Inventory' | 'Shipping' | 'Cancel' | 'Refund' | 'Release' | 'Coordinator'
export type Policy = {
  mode: 'Orchestration' | 'Choreography'
  durable: boolean
  safe: boolean
  verify: boolean
  outbox: boolean
  honest: boolean
  limit: number
  delay: number
  backoff: boolean
  stockFirst: boolean
  shipping: boolean
  release: boolean
  refund: boolean
  refundFirst: boolean
}
export type Setup = { scenario: Scenario; seed: number; policy: Policy }
export const unsafe: Policy = {
  mode: 'Orchestration',
  durable: false,
  safe: false,
  verify: false,
  outbox: false,
  honest: false,
  limit: 1,
  delay: 500,
  backoff: false,
  stockFirst: false,
  shipping: true,
  release: true,
  refund: true,
  refundFirst: false,
}
export const protectedPlan: Policy = {
  ...unsafe,
  durable: true,
  safe: true,
  verify: true,
  outbox: true,
  honest: true,
  limit: 3,
  backoff: true,
}
export const initialSaga: Setup = { scenario: 'phantom', seed: 42, policy: unsafe }
export function preset(scenario: Scenario): Setup {
  return {
    ...initialSaga,
    scenario,
    policy: scenario === 'broken' ? { ...unsafe, limit: 0 } : unsafe,
  }
}
export const price = 499900,
  firstOrder = 1042,
  deadline = 60000
export const faults = {
  fail: 'Fail next operation',
  drop: 'Drop confirmation',
  delay: 'Delay response',
  duplicate: 'Duplicate request',
}
export type Fault = keyof typeof faults
export const operations = {
  scan: 'Run reconciliation',
  fix: 'Recover eligible orders',
  retry: 'Retry step',
  restart: 'Restart service',
  review: 'Escalate for review',
  close: 'Mark complete',
  crash: 'Crash coordinator',
}
export type Action =
  | { at: number; type: 'policy'; policy: Policy }
  | { at: number; id: number; type: keyof typeof operations }
  | { at: number; id: number; type: 'inject'; step: Step; fault: Fault }
const int = (x: number, lo: number, hi: number) => Number.isInteger(x) && x >= lo && x <= hi
export function validPolicy(p: Policy) {
  return (
    !!p &&
    (p.mode === 'Orchestration' || p.mode === 'Choreography') &&
    int(p.limit, 0, 5) &&
    int(p.delay, 100, 2000) &&
    Object.entries(unsafe).every(
      ([k, v]) => typeof v !== 'boolean' || typeof p[k as keyof Policy] === 'boolean',
    )
  )
}
export function validSaga(s: Setup) {
  return (
    !!s &&
    typeof s.scenario === 'string' &&
    Object.hasOwn(scenarios, s.scenario) &&
    int(s.seed, 1, 9999) &&
    validPolicy(s.policy)
  )
}
export function path(p: Policy): Step[] {
  return [
    'Order',
    ...(p.stockFirst ? (['Inventory', 'Payment'] as const) : (['Payment', 'Inventory'] as const)),
    ...(p.shipping ? (['Shipping'] as const) : []),
  ]
}
export type Status =
  | 'Waiting'
  | 'Running'
  | 'Recovering'
  | 'Uncertain'
  | 'Offline'
  | 'Stalled'
  | 'Review'
  | 'Closed'
  | 'Fulfilled'
  | 'Cancelled'
export type RecordState = {
  id: number
  step: Step
  next?: Step
  status: Status
  charges: number
  refunds: number
  reserved: boolean
  shipped: boolean
  cancelled: boolean
  receipt: string
  attempt: number
  down: boolean
  checked: boolean
  failed?: Step
  fault?: string
  due: number
}
export type Entry = {
  at: number
  title: string
  why: string
  state: RecordState
  personal: boolean
}
export function blank(id: number): RecordState {
  return {
    id,
    step: 'Order',
    status: 'Waiting',
    charges: 0,
    refunds: 0,
    reserved: false,
    shipped: false,
    cancelled: false,
    receipt: 'Waiting',
    attempt: 0,
    down: false,
    checked: false,
    due: 0,
  }
}
export function balance(s: RecordState) {
  const due = s.cancelled ? s.charges : 0
  const excess = Math.max(0, s.refunds - due)
  const owed = Math.max(0, due - s.refunds)
  const duplicate = Math.max(0, s.charges - 1)
  const stock = s.cancelled && s.reserved
  const credited = s.refunds > 0
  const mismatch = (s.receipt === 'Refunded') !== credited
  const done = s.status === 'Fulfilled' || s.status === 'Cancelled'
  return {
    owed,
    excess,
    duplicate,
    stock,
    mismatch,
    ok: done && !owed && !excess && !duplicate && !stock && !mismatch && !s.down,
  }
}
export function totals(states: RecordState[]) {
  let charged = 0,
    refunded = 0,
    owed = 0,
    excess = 0,
    duplicates = 0,
    stock = 0,
    mismatch = 0,
    open = 0,
    fulfilled = 0,
    cancelled = 0
  for (const s of states) {
    const b = balance(s)
    charged += s.charges
    refunded += s.refunds
    owed += b.owed
    excess += b.excess
    duplicates += b.duplicate
    stock += Number(b.stock)
    mismatch += Number(b.mismatch)
    open += Number(!b.ok)
    fulfilled += Number(s.status === 'Fulfilled')
    cancelled += Number(s.cancelled)
  }
  return {
    orders: states.length,
    charged: charged * price,
    refunded: refunded * price,
    owed: owed * price,
    excess: excess * price,
    duplicates,
    stock,
    mismatch,
    open,
    fulfilled,
    cancelled,
  }
}
// Faults are tied to an order, so changing the workflow cannot change the random draw.
function incident(scenario: Scenario, seed: number, index: number) {
  if (scenario !== 'friday') return scenario
  let x = (seed + index * 7919) | 0
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b)
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b)
  const n = ((x ^ (x >>> 16)) >>> 0) % 100
  return n < 8
    ? 'phantom'
    : n < 15
      ? 'double'
      : n < 21
        ? 'forgotten'
        : n < 28
          ? 'broken'
          : n < 36
            ? 'timeout'
            : n < 43
              ? 'duplicate'
              : n < 49
                ? 'gap'
                : n < 58
                  ? 'shortage'
                  : 'normal'
}

export function simulateSaga(setup: Setup, actions: Action[] = []) {
  if (!validSaga(setup) || actions.length > 100) throw Error('Invalid Saga configuration')
  const count = setup.scenario === 'friday' ? 500 : 1
  const q = new EventQueue(),
    events: Entry[] = []
  // Service state is isolated by order. Only immutable event snapshots are
  // exposed to the playhead, so viewing history cannot affect the simulation.
  const states = Array.from({ length: count }, (_, i) => blank(i + firstOrder))
  let policy = setup.policy
  function schedule(time: number, fn: () => void, priority = 1) {
    if (time <= deadline) q.at(time, priority, fn)
  }
  let attempts = 0,
    prevented = 0,
    checks = 0
  const handlers = states.map((s, i) => {
    const incidentType = incident(setup.scenario, setup.seed, i)
    const start = i * 80
    let generation = 0,
      offlineVersion = 0,
      checkpoint = false,
      stored = false
    let failedRelease = false,
      refundCrash = false
    let pending: Step = 'Order',
      resume: () => void = () => {}
    const injected = new Map<Step, Fault>()
    const completed = new Set<Step>()
    const isFinal = () => s.status === 'Fulfilled' || s.status === 'Cancelled'
    const note = (title: string, why: string, personal = false) =>
      events.push({ at: q.now, title, why, state: { ...s }, personal })
    function timer(delay: number, fn: () => void) {
      // Invalidate timers when a manual intervention replaces an old attempt.
      const token = ++generation
      s.due = q.now + delay
      schedule(s.due, () => {
        if (token === generation) {
          s.due = 0
          fn()
        }
      })
    }
    function interrupt() {
      generation++
      s.due = 0
    }
    function offline(delay: number) {
      const token = ++offlineVersion
      s.down = true
      schedule(q.now + delay, () => {
        if (token === offlineVersion) restart()
      })
    }
    function restart() {
      if (!s.down) return
      offlineVersion++
      s.down = false
      note(
        'Service online',
        'The service is available again. Check the records before repeating work.',
      )
      if (s.status === 'Offline') {
        if (!stored) {
          s.status = 'Stalled'
          note(
            'Progress missing',
            'No saved checkpoint. Reconcile the service records to rebuild the workflow.',
          )
        } else {
          note('Checkpoint loaded', 'The saved next step survived the crash.')
          resume()
        }
      }
    }
    function crash() {
      if (isFinal() || s.down || !['Running', 'Recovering', 'Uncertain'].includes(s.status)) return
      if (policy.mode === 'Choreography') return
      stored = checkpoint
      interrupt()
      s.status = 'Offline'
      offline(600)
      note(
        'Coordinator crashed',
        stored
          ? 'The last checkpoint is safe. Restart in 600 ms.'
          : 'The next step existed only in memory. Restart in 600 ms.',
      )
    }
    function finish(status: 'Fulfilled' | 'Cancelled') {
      interrupt()
      s.status = status
      s.next = undefined
      s.receipt = status === 'Fulfilled' ? 'Order confirmed' : s.refunds ? 'Refunded' : 'Cancelled'
      note(
        status,
        status === 'Fulfilled'
          ? 'The order is complete. Stock belongs to this sale.'
          : 'No remaining compensation. The order is closed.',
      )
    }
    function reconcile() {
      s.checked = true
      checks++
      const b = balance(s)
      note(
        'Records checked',
        b.excess || b.duplicate
          ? 'Extra money moved. Escalate for review.'
          : b.owed
            ? 'The store still owes the customer a refund.'
            : s.refunds
              ? 'The payment ledger confirms a refund. Do not pay again.'
              : b.stock
                ? 'The warehouse still holds a reservation.'
                : 'Compared the order, warehouse and payment records.',
      )
    }
    function advance() {
      if (s.cancelled) {
        const undo: Step[] = policy.refundFirst ? ['Refund', 'Release'] : ['Release', 'Refund']
        const next = undo.find((k) => (k === 'Refund' ? s.charges > s.refunds : s.reserved))
        // A second charge needs a different payment reference. Replaying the
        // original refund key forever cannot resolve it.
        if (next === 'Refund' && s.refunds > 0 && balance(s).duplicate) {
          s.status = 'Review'
          note(
            'Review required',
            'A duplicate charge remains. Review the extra payment separately.',
          )
          return
        }
        if (!next) {
          finish('Cancelled')
          return
        }
        if ((next === 'Refund' && !policy.refund) || (next === 'Release' && !policy.release)) {
          s.status = 'Stalled'
          s.step = next
          pending = next
          note('Compensation disabled', 'Enable ' + next + ' and reconcile the outstanding work.')
          return
        }
        begin(next, 150)
      } else if (s.failed) {
        begin('Cancel', 150)
      } else {
        const next = path(policy).find((k) => !completed.has(k))
        if (!next) finish('Fulfilled')
        else begin(next, next === 'Order' ? 100 : 200)
      }
    }
    function begin(step: Step, delay: number) {
      pending = step
      s.next = step
      s.attempt = 0
      s.status = s.failed ? 'Recovering' : 'Running'
      // A later policy change cannot retroactively save a lost command.
      checkpoint = policy.durable && policy.mode === 'Orchestration'
      resume = () => begin(step, delay)
      const bus = policy.mode === 'Choreography'
      const travel = bus && step !== 'Order' ? 50 : 0
      if (travel) {
        timer(travel, () => {
          timer(delay, () => attempt(step))
          note('Event received', step + ' consumed the event and started its local transaction.')
        })
      } else timer(delay, () => attempt(step))
      if (step !== 'Order') {
        note(
          bus ? 'Event published' : 'Command sent',
          bus
            ? s.step + ' emitted an event. ' + step + ' will handle it after a 50 ms broker hop.'
            : 'The coordinator requested ' + step + '.',
        )
      }
    }
    function decline(step: Step, why: string) {
      s.failed = step
      s.receipt = 'Cancelling'
      s.status = 'Recovering'
      note(step + ' failed', why)
      advance()
    }
    function uncertain(why: string) {
      s.status = 'Uncertain'
      note('No confirmation', why)
      if (policy.verify) {
        reconcile()
        if (completed.has(pending)) {
          note(
            'Result recovered',
            'The original operation is recorded. Continue without repeating it.',
          )
          advance()
          return
        }
      }
      if (s.attempt > policy.limit) {
        s.status = 'Stalled'
        note('Retry limit reached', 'Inspect the records and recover manually.')
        return
      }
      const wait = policy.delay * (policy.backoff ? 2 ** (s.attempt - 1) : 1)
      resume = () => attempt(pending)
      timer(wait, resume)
      note('Retry scheduled', 'Wait ' + wait + ' ms before the next attempt.')
    }
    function apply(step: Step) {
      if (completed.has(step) && policy.safe) {
        prevented++
        note('Repeat prevented', 'Reused the saved result for BR-' + s.id + ' / ' + step + '.')
        return
      }
      completed.add(step)
      switch (step) {
        case 'Order':
          s.receipt = 'Order received'
          break
        case 'Payment':
          s.charges++
          s.receipt = 'Paid'
          break
        case 'Inventory':
          s.reserved = true
          break
        case 'Shipping':
          s.shipped = true
          break
        case 'Cancel':
          s.cancelled = true
          s.receipt = s.charges ? 'Refund pending' : 'Cancelled'
          break
        case 'Release':
          s.reserved = false
          break
        case 'Refund':
          s.refunds++
          break
      }
      note(
        (
          {
            Order: 'Order saved',
            Payment: 'Payment captured',
            Inventory: 'Stock reserved',
            Shipping: 'Shipment scheduled',
            Cancel: 'Order cancelled',
            Release: 'Stock released',
            Refund: 'Refund posted',
            Coordinator: 'Coordinator',
          } as const
        )[step],
        step === 'Payment' || step === 'Refund'
          ? 'The payment ledger recorded ₹4,999 for ' + step + '.'
          : 'The service committed its own change.',
      )
    }
    function attempt(step: Step) {
      pending = step
      s.step = step
      s.next = undefined
      s.checked = false
      s.attempt++
      attempts++
      s.status = s.failed ? 'Recovering' : 'Running'
      resume = () => attempt(step)
      if (s.down) {
        uncertain('The service is still offline.')
        return
      }
      const fault = injected.get(step)
      injected.delete(step)
      s.fault = [...injected].map(([k, v]) => k + ' · ' + faults[v]).join(', ') || undefined
      const first = s.attempt === 1
      const outage = step === 'Refund' && incidentType === 'phantom' && !refundCrash
      const missing = step === 'Refund' && incidentType === 'double' && first
      const delayed = step === 'Payment' && incidentType === 'timeout' && first
      const repeated = step === 'Payment' && incidentType === 'duplicate' && first
      const awaitCredit = policy.honest
      if (step === 'Refund') {
        if (!awaitCredit) s.receipt = 'Refunded'
        note(
          'Refund requested',
          policy.honest
            ? 'Show pending until the payment ledger confirms the credit.'
            : 'Unsafe shortcut. The receipt says refunded before the money moves.',
        )
      }
      const commit = () => {
        if (outage) {
          refundCrash = true
          offline(700)
          note(
            'Refund service crashed',
            'The crash happened before the credit was saved. Restart in 700 ms.',
          )
          if (!awaitCredit) {
            s.status = 'Closed'
            note('False success', 'The receipt says refunded. The ledger shows no credit.')
            return
          }
          uncertain('The store cannot confirm the refund.')
          return
        }
        if (
          fault === 'fail' ||
          (step === 'Release' && incidentType === 'broken' && !failedRelease)
        ) {
          if (step === 'Release') failedRelease = true
          if (completed.has(step)) {
            uncertain('The retry failed. The first outcome still needs checking.')
            return
          }
          if (['Refund', 'Release', 'Cancel'].includes(step)) {
            uncertain('The corrective operation failed before committing.')
            return
          }
          decline(step, 'Injected service failure. Undo completed work.')
          return
        }
        if (step === 'Inventory' && ['phantom', 'double', 'shortage'].includes(incidentType)) {
          decline(step, 'The last pair has sold. No stock was reserved.')
          return
        }
        if (step === 'Shipping' && incidentType === 'broken') {
          decline(
            step,
            'Shipping failed before dispatch. Release the reservation and refund the customer.',
          )
          return
        }
        apply(step)
        if (fault === 'duplicate' || repeated) {
          note('Duplicate request', 'A second copy reached the service.')
          apply(step)
        }
        if (step === 'Payment' && incidentType === 'gap' && first) {
          if (!policy.outbox) {
            s.status = 'Stalled'
            note(
              'Event lost',
              'The publisher crashed between saving payment and sending its result.',
            )
            return
          }
          note('Outbox replay', 'The saved event survived the publisher crash.')
        }
        if (fault === 'drop' || missing) {
          uncertain('The operation committed but the acknowledgement was lost.')
          return
        }
        if (fault === 'delay' || delayed) {
          const token = generation
          schedule(q.now + 850, () => {
            if (generation !== token + 1 || pending !== step || s.status !== 'Uncertain') return
            interrupt()
            note('Late reply', 'The response arrived before the retry.')
            advance()
          })
          uncertain('The service exceeded its reply deadline. The reply will arrive 850 ms late.')
          return
        }
        advance()
      }
      if (step === 'Refund') {
        resume = () => attempt(step)
        timer(100, commit)
        note('Awaiting credit', 'The payment service needs 100 ms to record this refund.')
      } else commit()
    }
    function recover() {
      if (!s.checked) reconcile()
      if (s.down) {
        note('Waiting for restart', 'Restart the service before recovering this order.')
        return
      }
      const b = balance(s)
      if (b.excess || b.duplicate) {
        interrupt()
        s.status = 'Review'
        note('Review required', 'An extra entry was posted. Do not issue another payment.')
        return
      }
      if (b.ok || s.status === 'Running' || s.status === 'Recovering' || s.status === 'Waiting')
        return
      interrupt()
      s.status = 'Recovering'
      s.receipt = s.cancelled && s.charges ? 'Refund pending' : s.receipt
      note('Recovery started', 'Continue from committed records. Skip steps already present.')
      advance()
    }
    schedule(start, () => {
      s.status = 'Running'
      begin('Order', 100)
      note('Checkout started', 'A customer orders one pair of sneakers.')
    })
    if (incidentType === 'forgotten') schedule(start + 400, crash, 0)
    return (action: Action) => {
      if (action.type === 'policy') {
        note(
          'Policy changed',
          'New settings apply to future decisions. Existing timers keep their deadlines.',
          true,
        )
        return
      }
      if (action.type === 'inject') {
        injected.set(action.step, action.fault)
        s.fault = action.step + ' · ' + faults[action.fault]
        note('Fault armed', s.fault, true)
        return
      }
      note(operations[action.type], 'Operator action on BR-' + s.id + '.', true)
      switch (action.type) {
        case 'scan':
          reconcile()
          break
        case 'fix':
          recover()
          break
        case 'restart':
          restart()
          break
        case 'crash':
          crash()
          break
        case 'review':
        case 'close':
          interrupt()
          s.status = action.type === 'close' ? 'Closed' : 'Review'
          s.receipt = action.type === 'close' ? 'Refunded' : 'Under review'
          note(
            s.status,
            action.type === 'close'
              ? 'Closing the ticket cannot change the ledger.'
              : 'Automatic work stopped for human review.',
          )
          break
        case 'retry':
          if (!s.down && !isFinal()) {
            interrupt()
            attempt(pending)
          }
      }
    }
  })
  for (const [i, a] of actions.entries()) {
    if (
      !int(a.at, -1, deadline) ||
      (i > 0 && a.at < actions[i - 1].at) ||
      (a.type === 'policy' && !validPolicy(a.policy)) ||
      (a.type === 'inject' &&
        (!Object.hasOwn(faults, a.fault) ||
          !['Order', 'Payment', 'Inventory', 'Shipping', 'Cancel', 'Release', 'Refund'].includes(
            a.step,
          ))) ||
      (a.type !== 'inject' && a.type !== 'policy' && !Object.hasOwn(operations, a.type)) ||
      (a.type !== 'policy' && (!int(a.id, firstOrder, firstOrder + count - 1) || a.at < 0))
    )
      throw Error('Invalid intervention')
    if (a.type === 'policy' && a.at === -1) {
      policy = a.policy
      continue
    }
    schedule(
      a.at,
      () => {
        if (a.type === 'policy') policy = a.policy
        if (a.type === 'policy' || a.type === 'scan' || a.type === 'fix') {
          for (let j = 0; j < count; j++) if (states[j].status !== 'Waiting') handlers[j](a)
        } else handlers[a.id - firstOrder](a)
      },
      8,
    )
  }
  q.run()
  const last = events.at(-1)?.at ?? 0
  const end = states.some((s) => s.due > deadline) ? deadline : Math.min(deadline, last + 300)
  return {
    setup,
    actions,
    events,
    metrics: { ...totals(states), attempts, checks, prevented, last },
    end,
  }
}
export type SagaRun = ReturnType<typeof simulateSaga>
export function snapshot(run: SagaRun, time: number) {
  const rows = new Map<number, RecordState>()
  for (const event of run.events) {
    if (event.at > time) break
    rows.set(event.state.id, event.state)
  }
  return [...rows.values()]
}
export function diff(a: SagaRun, b: SagaRun) {
  const x = a.events.filter((e) => !e.personal),
    y = b.events.filter((e) => !e.personal)
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const l = x[i],
      r = y[i]
    if (
      !l ||
      !r ||
      l.at !== r.at ||
      l.title !== r.title ||
      l.why !== r.why ||
      l.state.id !== r.state.id
    )
      return Math.min(l?.at ?? Infinity, r?.at ?? Infinity)
  }
  return -1
}

export function passed(run: SagaRun) {
  const m = run.metrics
  if (m.open || m.last > deadline) return false
  switch (run.setup.scenario) {
    case 'phantom':
    case 'double':
      return m.cancelled === 1 && m.refunded === price && m.charged === price
    case 'forgotten':
      return m.fulfilled === 1 && m.charged === price && run.events.at(-1)?.state.shipped
    case 'broken':
      return (
        m.cancelled === 1 &&
        m.refunded === price &&
        run.events.some((e) => e.title === 'Stock released')
      )
    case 'friday':
      return (
        m.orders === 500 &&
        m.cancelled > 0 &&
        m.fulfilled > 0 &&
        run.events.some((e) => e.title === 'Shipping failed')
      )
  }
}
