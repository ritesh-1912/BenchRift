import { replay, initial, victim, meta } from './locks.ts'
export const fields = {
  ordering: ['Opposite orders', 'Consistent order'],
  isolation: ['Unprotected', 'Read committed + guard', 'Snapshot + guard', 'Serializable'],
  detection: ['Timeout only', 'Wait-for graph'],
  scope: ['Long transaction', 'Short transaction'],
  retry: ['Immediate', 'Fixed', 'Exponential', 'With jitter', 'Deadlock aware'],
}
export const battles = ['Speed', 'Throughput', 'Correctness', 'Efficiency', 'Resilience', 'Blind']
export const phases = [
  'Doors open',
  'Hot seats',
  'Wallet conflicts',
  'Circular waits',
  'Reporting query',
  'Pool pressure',
  'Retries',
  'Retry surge',
  'VIP payments',
  'Disconnect',
  'Traffic falls',
  'Recovery',
  'Assessment',
]
export const original = {
  ordering: 0,
  isolation: 0,
  detection: 0,
  scope: 0,
  retry: 0,
  budget: 3,
  timeout: 500,
  pool: 100,
  guard: false,
  strategy: 0,
}
export type Policy = typeof original
export const maya: Policy = {
  ordering: 1,
  isolation: 1,
  detection: 1,
  scope: 1,
  retry: 3,
  budget: 2,
  timeout: 500,
  pool: 200,
  guard: true,
  strategy: 4,
}
export function validPolicy(p: Policy) {
  const limits = [1, 3, 1, 1, 4, 5, 1000, 500, 1, 5]
  return (
    !!p &&
    Object.keys(original).every((k, i) => {
      const n = p[k as keyof Policy]
      return k === 'guard'
        ? typeof n === 'boolean'
        : Number.isInteger(n) && Number(n) >= 0 && Number(n) <= limits[i]
    }) &&
    p.pool >= 50 &&
    p.timeout >= 100
  )
}
// One tick represents 100 ms. Cohorts share a service cost and retry deadline.
type Job = { n: number; first: number; attempt: number }
export function simulate(p: Policy, mode: number) {
  const queue: Job[][] = Array.from({ length: 1220 }, () => [])
  const group = replay({ ...initial(), ordered: !!p.ordering }).at(-1)!.cycles[0]
  const loser = group ? victim(group, p.strategy) : -1
  const hist = new Map<number, number>()
  let arrivals = 0,
    ok = 0,
    attempts = 0,
    rollbacks = 0,
    deadlocks = 0,
    duplicates = 0,
    double = 0,
    loss = 0,
    starved = 0,
    peak = 0,
    lastPressure = 0,
    unresolved = 0
  const frames = []
  for (let t = 0; t <= 1200; t++) {
    const stage = Math.floor(t / 100)
    let capacity = Math.floor(
      p.pool *
        (p.scope ? 1.35 : 0.55) *
        (stage === 4 ? 0.65 : stage === 5 ? 0.78 : 1) *
        (p.isolation === 3 ? 0.75 : 1),
    )
    const demand =
      [35, 75, 85, 90, 90, 110, 115, 130, 125, 110, 50, 0, 0][stage] +
      (mode === 5 && t >= 665 && t < 810 ? 38 : 0)
    if (demand) {
      queue[t].push({ n: demand, first: t, attempt: 0 })
      arrivals += demand
    }
    let waiting = 0
    for (const job of queue[t]) {
      const { n, first, attempt } = job
      attempts += n
      const failedLink = t === 900 && attempt === 0 ? Math.min(12, n) : 0
      if (failedLink && p.budget > 0 && !p.guard) duplicates += failedLink
      const cycles =
        group && stage >= 3 && stage < 10 && attempt === 0 && t % 5 === 0 ? Math.floor(n / 15) : 0
      deadlocks += cycles
      const held = cycles * (p.detection ? 1 : Math.ceil(p.timeout / 100))
      capacity = Math.max(0, capacity - held)
      const undo = cycles * (p.detection ? 1 : 3)
      const eligible = Math.max(0, n - undo - failedLink)
      const served = Math.min(eligible, capacity)
      capacity -= served
      if (!p.isolation && stage >= 1 && stage < 10 && attempt === 0)
        double += Math.floor(served / 40)
      if (!p.isolation && failedLink) loss += failedLink * 2000
      const wait =
        (t - first) * 100 +
        Math.round((p.scope ? 8 : 65) + (served * 30) / p.pool) +
        (p.isolation === 3 ? 12 : 0)
      hist.set(wait, (hist.get(wait) ?? 0) + served)
      ok += served
      const retry = n - served
      if (!retry) continue
      waiting += retry
      rollbacks += retry - failedLink
      if (retry > undo + failedLink) lastPressure = t
      const delay = [
        1,
        3,
        2 ** (attempt + 1),
        2 ** (attempt + 1) + ((t + first) % 4),
        cycles ? 1 : 4,
      ][p.retry]
      const due = t + Math.max(delay, cycles && !p.detection ? Math.ceil(p.timeout / 100) : 1)
      if (attempt < p.budget && due <= 1200)
        queue[due].push({ n: retry, first, attempt: attempt + 1 })
      else {
        starved += retry
        if (due > 1200) unresolved += cycles
      }
    }
    peak = Math.max(peak, waiting)
    if (t % 10 === 0)
      frames.push({ t: t / 10, arrivals, ok, attempts, rollbacks, waiting, deadlocks, starved })
  }
  let rank = Math.ceil(ok * 0.95),
    p95 = 0
  for (const [ms, n] of [...hist].sort((a, b) => a[0] - b[0])) {
    rank -= n
    if (rank <= 0) {
      p95 = ms
      break
    }
  }
  const success = (100 * ok) / arrivals,
    rate = (100 * rollbacks) / attempts,
    recovery = Math.max(0, (lastPressure - 1000) / 10)
  const safe =
    !loss &&
    !duplicates &&
    !double &&
    !unresolved &&
    !starved &&
    success >= 99.9 &&
    rate < 2 &&
    p95 < 250 &&
    recovery < 30
  const undoCost = loser < 0 ? 0 : deadlocks * meta[loser].work
  const score = safe
    ? Math.max(
        1,
        Math.round(
          1000 -
            [
              p95 * 3,
              peak + rate * 40,
              p95 + duplicates + double,
              rate * 40 + p.pool / 2 + undoCost / 500,
              peak + recovery * 10 + p95,
              rate * 50 + p95 + p.pool / 5,
            ][mode],
        ),
      )
    : 0
  return {
    frames,
    ok,
    arrivals,
    success,
    p95,
    rate,
    recovery,
    rollbacks,
    deadlocks,
    starved,
    double,
    duplicates,
    loss,
    peak,
    attempts,
    unresolved,
    undoCost,
    safe,
    score,
  }
}
export type Sale = ReturnType<typeof simulate>
