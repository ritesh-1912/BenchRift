import { processing, wireId, type Graph } from './graph.ts'
import type { Attempt } from './retry.ts'

export type Guard = {
  enabled: boolean
  failures: number
  wait: number
  passes: number
  probes: number
  timeout: number
  cached: boolean
}
const balanced: Guard = {
  enabled: true,
  failures: 3,
  wait: 4,
  passes: 2,
  probes: 1,
  timeout: 2,
  cached: false,
}
export const guards = {
  Unprotected: { ...balanced, enabled: false },
  Aggressive: { ...balanced, failures: 2, passes: 1 },
  Balanced: balanced,
  Conservative: { ...balanced, failures: 5, wait: 8, passes: 3 },
}
export type Change = { at: number; rule: Guard; action?: 'open' | 'test' | 'close' }
export type Protection = { edge: string; flash: boolean; rule: Guard; changes: Change[] }
export type State = 'Monitoring' | 'Closed' | 'Open' | 'Half-open'
export type Decision = { tick: number; title: string; detail: string; shopper?: number }
export function protectable(g: Graph) {
  return g.wires.filter((w) => g.parts.some((p) => p.id === w.to && processing(p.kind)))
}
export function canCache(g: Graph, edge: string) {
  return g.wires.some(
    (w) =>
      wireId(w) === edge &&
      w.port === 'miss' &&
      g.parts.some((p) => p.id === w.to && p.kind === 'db'),
  )
}
function valid(p: Guard) {
  return (
    typeof p.enabled === 'boolean' &&
    typeof p.cached === 'boolean' &&
    [p.failures, p.wait, p.passes, p.probes, p.timeout].every(
      (n, i) => Number.isInteger(n) && n >= 1 && n <= [10, 15, 5, 3, 5][i],
    )
  )
}
type Ticket = { epoch: number; limit: number; probe: boolean; ok?: boolean }
// Observe a single connection. Only responses, refusals and timed-out calls
// inform the breaker. The outage calendar is deliberately outside this class.
export class Breaker {
  state: State
  rule: Guard
  events: Decision[] = []
  private epoch = 0
  private until = 0
  private passed = 0
  private streak = 0
  private tickets = new Map<Attempt, Ticket>()
  private totals = { calls: 0, rejected: 0, failed: 0, tests: 0, good: 0, bad: 0 }
  private slots = 0
  readonly plan: Protection
  constructor(g: Graph, plan: Protection, target: string) {
    this.plan = plan
    if (
      !protectable(g).some((w) => wireId(w) === plan.edge && w.to === target) ||
      ![plan.rule, ...plan.changes.map((c) => c.rule)].every(
        (r) => valid(r) && (!r.cached || canCache(g, plan.edge)),
      ) ||
      plan.changes.some(
        (c, i) =>
          !Number.isInteger(c.at) ||
          c.at < 0 ||
          c.at >= 100 ||
          (i > 0 && c.at <= plan.changes[i - 1].at),
      )
    )
      throw Error('Choose a valid connection, recovery policy and intervention time.')
    this.rule = plan.rule
    this.state = plan.rule.enabled ? 'Closed' : 'Monitoring'
  }
  private transition(tick: number, state: State, title: string, detail: string, shopper?: number) {
    this.epoch++
    this.state = state
    this.streak = this.passed = this.slots = 0
    this.events.push({ tick, title, detail, shopper })
    this.until = state === 'Open' ? tick + this.rule.wait : 0
  }
  private open(t: number, reason: string, id?: number) {
    this.transition(t, 'Open', 'Opened', reason + ' Pause for ' + this.rule.wait * 100 + ' ms.', id)
  }
  begin(t: number) {
    const change = this.plan.changes.find((c) => c.at === t)
    if (change) {
      const previous = this.rule
      this.rule = change.rule
      if (change.action === 'open') this.open(t, 'Manual pause.')
      else if (change.action === 'close')
        this.transition(t, 'Closed', 'Closed', 'Manual override after one successful probe.')
      else if (change.action === 'test')
        this.transition(
          t,
          'Half-open',
          'Manual test',
          'The next eligible request will test the connection.',
        )
      else if (!this.rule.enabled)
        this.transition(t, 'Monitoring', 'Protection off', 'All attempts may pass.')
      else if (this.streak >= this.rule.failures)
        this.open(t, 'The recorded failures meet the new threshold.')
      else {
        if (!previous.enabled) this.state = 'Closed'
        if (this.state === 'Open') this.until = t + this.rule.wait
        this.events.push({
          tick: t,
          title: 'Policy changed',
          detail: 'New rules apply to future calls. Existing calls keep their timers.',
        })
      }
    }
    if (this.state === 'Open' && t >= this.until)
      this.transition(t, 'Half-open', 'Testing', 'Cooldown ended. Only test calls may pass.')
  }
  get available() {
    return this.state !== 'Open' && (this.state !== 'Half-open' || this.slots < this.rule.probes)
  }
  admit(a: Attempt, t: number) {
    const probe = this.state === 'Half-open'
    if (!this.available) {
      this.totals.rejected++
      return false
    }
    if (probe) {
      this.slots++
      this.totals.tests++
    }
    this.totals.calls++
    this.tickets.set(a, { epoch: this.epoch, limit: t + this.rule.timeout, probe })
    return true
  }
  answer(a: Attempt, ok: boolean) {
    const ticket = this.tickets.get(a)
    if (ticket) ticket.ok = ok
  }
  // Resolve a complete 100 ms batch. A failed test wins over simultaneous
  // successes. Old calls may finish, but cannot close a newly opened circuit.
  finish(t: number) {
    let success = 0,
      failure = 0
    for (const [a, k] of this.tickets) {
      if (k.ok === undefined && t < k.limit) continue
      this.tickets.delete(a)
      if (!k.ok) this.totals.failed++
      if (k.probe) this.totals[k.ok ? 'good' : 'bad']++
      if (k.epoch !== this.epoch) continue
      if (k.probe) {
        this.slots--
        if (k.ok) {
          this.passed++
          success = a.id
        } else failure = a.id
      } else {
        this.streak = k.ok ? 0 : this.streak + 1
        if (this.streak === this.rule.failures) {
          const reason = this.streak + ' consecutive calls failed or timed out.'
          if (this.state === 'Closed') this.open(t, reason, a.id)
          else
            this.events.push({
              tick: t,
              title: 'Failure threshold',
              detail: reason + ' Monitoring still allows traffic.',
              shopper: a.id,
            })
        }
      }
    }
    if (failure) this.open(t, 'Probe failed.', failure)
    else if (success) {
      const detail = this.passed + ' of ' + this.rule.passes + ' successful checks.'
      if (this.passed >= this.rule.passes)
        this.transition(t, 'Closed', 'Closed', detail + ' Resume normal traffic.', success)
      else
        this.events.push({
          tick: t,
          title: 'Probe passed',
          detail: detail + ' Keep testing.',
          shopper: success,
        })
    }
  }
  snapshot(t: number) {
    return {
      ...this.totals,
      state: this.state,
      remaining: Math.max(0, this.until - t),
      passed: this.passed,
      streak: this.streak,
      rule: this.rule,
    }
  }
}
