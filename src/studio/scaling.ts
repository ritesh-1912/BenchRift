// Time is in 100 ms steps. One server-step costs one tenth of a credit.
export const midnight = 30,
  close = 100
export const policies = {
  fixed: 'Fixed capacity',
  threshold: 'Threshold',
  target: 'Target tracking',
  queue: 'Queue length',
  schedule: 'Scheduled',
}
export type Policy = keyof typeof policies
export type Plan = {
  policy: Policy
  min: number
  max: number
  target: number
  low: number
  high: number
  batch: number
  startup: number
  cooldown: number
  lead: number
  warm: number
  prewarm: boolean
  limit: number
  buffer: number
}
export type Scenario = { rate: number; peak: number; second: number; budget: number }
export type Group = { plan: Plan; scenario: Scenario }
export const sale: Scenario = { rate: 60, peak: 300, second: 240, budget: 56 }
export const base: Plan = {
  policy: 'fixed',
  min: 2,
  max: 8,
  target: 85,
  low: 30,
  high: 80,
  batch: 2,
  startup: 20,
  cooldown: 15,
  lead: 20,
  warm: 6,
  prewarm: false,
  limit: 24,
  buffer: 200,
}
export const scheduled: Plan = { ...base, policy: 'schedule' }
function between(v: number, min: number, max: number) {
  return Number.isInteger(v) && v >= min && v <= max
}
function validPlan(p: Plan) {
  return (
    p &&
    typeof p.policy === 'string' &&
    Object.hasOwn(policies, p.policy) &&
    typeof p.prewarm === 'boolean' &&
    between(p.min, 1, 8) &&
    between(p.max, p.min, 8) &&
    between(p.warm, p.min, p.max) &&
    between(p.target, 40, 100) &&
    between(p.high, 40, 100) &&
    between(p.low, 10, p.high - 1) &&
    between(p.batch, 1, 4) &&
    between(p.startup, 1, 40) &&
    between(p.cooldown, 0, 40) &&
    between(p.lead, 0, 30) &&
    between(p.limit, 1, 100) &&
    between(p.buffer, 0, 500)
  )
}
export function validGroup(value: Group) {
  const s = value?.scenario
  return (
    s &&
    between(s.rate, 10, 1000) &&
    s.rate % 10 === 0 &&
    [s.peak, s.second].every((x) => between(x, 0, 500) && x % 10 === 0) &&
    between(s.budget, 1, 100) &&
    validPlan(value.plan)
  )
}
export type Action = { at: number; plan: Plan; manual?: number }
type Job = {
  id: number
  arrived: number
  server?: number
  start?: number
  end?: number
  outcome?: 'served' | 'expired' | 'limited'
}
type Unit = {
  id: number
  born: number
  ready: number
  stop?: number
  end?: number
  assigned: number
  served: number
}
export type Member = Unit & {
  state: 'Provisioning' | 'Starting' | 'Ready' | 'Busy' | 'Overloaded' | 'Draining'
  load: number
}
type Event = { at: number; title: string; reason: string }
export type Frame = {
  t: number
  demand: number
  ready: number
  starting: number
  capacity: number
  units: Member[]
  plan: Plan
  waiting: number
  arrived: number
  served: number
  missed: number
  limited: number
  cost: number
  decision: string
  reason: string
  desired: number
  idle: number
}
export function trafficAt(t: number, s: Scenario) {
  if (t >= close) return 0
  if (t >= midnight && t < 60) return s.peak
  if (t >= 70 && t < 80) return s.second
  return 80
}
export function clock(t: number) {
  const time = (864000 + t - midnight) % 864000
  return (
    [36000, 600, 10]
      .map((d, i) => String(Math.floor(time / d) % (i ? 60 : 24)).padStart(2, '0'))
      .join(':') +
    '.' +
    (time % 10)
  )
}
export const sec = (t: number) => t / 10 + ' s'

// Desired capacity includes outstanding orders. A scheduled floor keeps those
// orders alive during the quiet seconds before the sale.
function choose(
  p: Plan,
  t: number,
  rate: number,
  demand: number,
  waiting: number,
  active: number,
  online: number,
) {
  const utilization = Math.round((100 * demand) / (rate * Math.max(1, online)))
  let goal = p.min,
    reason = 'Keep ' + p.min + ' servers for the baseline.'
  if (p.policy === 'threshold') {
    const up = utilization > p.high,
      down = utilization < p.low
    goal = active + (up && active === online ? p.batch : down ? -1 : 0)
    reason =
      utilization +
      '% demand on ready capacity. Above ' +
      p.high +
      '% add ' +
      p.batch +
      ', below ' +
      p.low +
      '% remove one.' +
      (up && active > online ? ' An order is already pending.' : '')
  } else if (p.policy === 'target') {
    goal = Math.ceil((demand * 100) / (rate * p.target))
    reason = demand + ' ÷ (' + rate + ' × ' + p.target + '%) rounds up to ' + goal + ' servers.'
  } else if (p.policy === 'queue') {
    goal =
      active +
      (waiting >= p.limit && active === online
        ? p.batch
        : waiting === 0 && demand <= (active - 1) * rate
          ? -1
          : 0)
    reason =
      waiting +
      ' waiting. Add ' +
      p.batch +
      ' at ' +
      p.limit +
      ' if no order is pending. Remove one when the line is clear and fewer servers can cope.'
  }
  const window =
    (p.policy === 'schedule' || (p.prewarm && p.policy !== 'fixed')) &&
    t >= midnight - p.lead &&
    t < 80
  if (window) {
    goal = Math.max(goal, p.warm)
    reason =
      'Scheduled floor of ' +
      p.warm +
      ' until 00:00:05.' +
      (p.policy === 'schedule' ? '' : ' ' + reason)
  }
  if (goal > p.max) reason += ' Capped at ' + p.max + '.'
  if (goal < p.min) reason += ' Minimum ' + p.min + '.'
  return { goal: Math.max(p.min, Math.min(p.max, goal)), reason }
}

export function simulateScaling(group: Group, actions: Action[] = []) {
  if (
    !validGroup(group) ||
    actions.some(
      (a, i) =>
        !between(a.at, 0, close - 1) ||
        (i > 0 && actions[i - 1].at >= a.at) ||
        !validPlan(a.plan) ||
        (a.manual !== undefined && !between(a.manual, 1, 8)),
    )
  )
    throw Error('Invalid scaling setup')
  const s = group.scenario,
    slots = s.rate / 10
  const frames: Frame[] = [],
    jobs: Job[] = [],
    history: Unit[] = [],
    events: Event[] = []
  let plan = group.plan,
    served = 0,
    missed = 0,
    limited = 0,
    peak = 0,
    maximum = 0,
    quiet = 0,
    lastGoal = 0
  let active: Unit[] = [],
    waiting: Job[] = [],
    running: Job[] = []
  const costs = { starting: 0, ready: 0, draining: 0 }
  let spare = 0,
    shortage = 0
  function add(t: number, delay: number) {
    const unit = { id: history.length + 1, born: t, ready: t + delay, assigned: 0, served: 0 }
    history.push(unit)
    active.push(unit)
  }
  for (let i = 0; i < plan.min; i++) add(0, 0)
  // A decision at t sees completed work and the current arrival rate. The
  // next 100 ms of arrivals and charges appear in the following snapshot.
  for (let t = 0; t <= close + 5; t++) {
    const event = (title: string, reason: string) => events.push({ at: t, title, reason })
    const demand = trafficAt(t, s)
    if (t === 0 || trafficAt(t - 1, s) !== demand)
      event(
        t === 0
          ? 'Countdown'
          : t === midnight
            ? 'Midnight rush'
            : t === 70
              ? 'Second wave'
              : t === close
                ? 'Sale closed'
                : 'Traffic eases',
        demand + ' incoming requests/s.',
      )
    for (const j of running)
      if (j.start! + 2 === t) {
        j.end = t
        j.outcome = 'served'
        served++
        history[j.server! - 1].served++
      }
    running = running.filter((j) => !j.outcome)
    const retired = active.filter((u) => u.stop !== undefined && u.assigned === u.served)
    if (retired.length) {
      for (const u of retired) u.end = t
      active = active.filter((u) => u.end === undefined)
      event('Terminated', retired.length + ' removed after finishing assigned work.')
    }
    const online = active.filter((u) => u.ready === t)
    if (t && online.length)
      event('Capacity ready', online.length + ' new servers can now accept traffic.')
    const action = actions.find((a) => a.at === t)
    if (action) {
      if (plan.cooldown !== action.plan.cooldown) quiet = 0
      plan = action.plan
      event('Policy change', policies[plan.policy])
    }
    const pool = active.filter((u) => u.stop === undefined)
    const count = pool.length
    const live = pool.filter((u) => u.ready <= t).length
    let { goal, reason } = choose(plan, t, s.rate, demand, waiting.length, count, live)
    if (action?.manual) {
      goal = action.manual
      reason = 'Manual override to ' + goal + ' servers. The policy resumes on the next step.'
    }
    if (t >= close) {
      goal = count
      reason = 'No more arrivals. Finish remaining work.'
    }
    let decision = 'Hold'
    if (goal >= count || lastGoal !== goal) quiet = 0
    lastGoal = goal
    if (goal > count) {
      const delta = Math.min(goal - count, plan.max - active.length)
      if (delta > 0) {
        for (let i = 0; i < delta; i++) add(t, plan.startup)
        decision = 'Add ' + delta
        reason +=
          ' ' +
          count +
          ' already ordered or ready. New capacity at ' +
          clock(t + plan.startup) +
          '.'
      } else reason += ' Waiting for draining servers to leave.'
    } else if (goal < count) {
      if (quiet < plan.cooldown && !action?.manual && count <= plan.max) {
        reason += ' Wait ' + sec(plan.cooldown - quiet) + ' before scaling in.'
        quiet++
      } else {
        const removing = pool.slice(goal)
        for (const u of removing) u.stop = t
        decision = 'Drain ' + removing.length
        reason += ' Stop assigning work and finish outstanding calls.'
        quiet = 0
      }
    } else if (count > live) reason += ' ' + (count - live) + ' still starting.'
    if (
      decision !== 'Hold' ||
      t === 0 ||
      t === midnight ||
      t === 60 ||
      t === 70 ||
      t === 80 ||
      action
    )
      event(decision, reason)
    const ready = active.filter((u) => u.stop === undefined && u.ready <= t)
    const starting = active.filter((u) => u.stop === undefined && u.ready > t).length
    const capacity = ready.length * s.rate
    maximum = Math.max(maximum, active.length)
    const units = active.map((u): Member => {
      const load = Math.round((100 * running.filter((j) => j.server === u.id).length) / slots)
      const state =
        u.stop !== undefined
          ? 'Draining'
          : u.ready > t
            ? u.born === t
              ? 'Provisioning'
              : 'Starting'
            : waiting.length && load >= 100
              ? 'Overloaded'
              : load >= 80
                ? 'Busy'
                : 'Ready'
      return { ...u, load, state }
    })
    frames.push({
      t,
      demand,
      ready: ready.length,
      starting,
      capacity,
      units,
      plan,
      waiting: waiting.length,
      arrived: jobs.length,
      served,
      missed,
      limited,
      cost: (costs.ready + costs.starting + costs.draining) / 10,
      decision,
      reason,
      desired: goal,
      idle: quiet,
    })
    if (t >= close && !waiting.length && !running.length) break
    costs.ready += ready.length
    costs.starting += starting
    costs.draining += active.length - ready.length - starting
    if (demand > capacity) shortage++
    for (let i = 0; i < demand / 10; i++) {
      const j = { id: jobs.length + 1, arrived: t }
      jobs.push(j)
      waiting.push(j)
    }
    // Each ready server accepts one batch every step. The response arrives
    // two steps later. Waiting for more than three steps would miss 500 ms.
    const accepted = waiting.splice(0, slots * ready.length)
    spare += slots * ready.length - accepted.length
    accepted.forEach((j, i) => {
      const u = ready[i % ready.length]
      u.assigned++
      j.server = u.id
      j.start = t
      running.push(j)
    })
    const before = missed
    let kept = 0
    waiting = waiting.filter((j) => {
      if (t - j.arrived < 3 && kept < plan.buffer) {
        kept++
        return true
      }
      j.end = t + 1
      j.outcome = t - j.arrived >= 3 ? 'expired' : 'limited'
      if (j.outcome === 'limited') limited++
      missed++
      return false
    })
    if (!before && missed)
      events.push({
        at: t + 1,
        title: 'First miss',
        reason: 'The line is full or a reply can no longer meet the deadline.',
      })
    if (!peak && waiting.length)
      events.push({
        at: t + 1,
        title: 'Queue grows',
        reason: 'More shoppers arrived than ready servers could accept.',
      })
    peak = Math.max(peak, waiting.length)
  }
  const last = frames.at(-1)!
  const lost = jobs.filter((j) => !j.outcome).length
  const metrics = {
    arrived: jobs.length,
    served,
    missed,
    limited,
    peak,
    maximum,
    cost: last.cost,
    perThousand: served ? Math.round((last.cost * 10000) / served) / 10 : null,
    final: last.ready,
    spare,
    shortage: shortage / 10,
    lost,
    starting: costs.starting / 10,
    ready: costs.ready / 10,
    draining: costs.draining / 10,
  }
  return { group, actions, frames, events, history, jobs, metrics }
}
export type ScalingRun = ReturnType<typeof simulateScaling>
export function difference(a: ScalingRun, b: ScalingRun) {
  return a.frames.findIndex((f, i) => {
    const g = b.frames[i]
    return (
      !g ||
      f.decision !== g.decision ||
      f.waiting !== g.waiting ||
      f.missed !== g.missed ||
      f.served !== g.served ||
      f.cost !== g.cost ||
      f.units.some(
        (u, k) =>
          u.id !== g.units[k]?.id || u.ready !== g.units[k]?.ready || u.state !== g.units[k]?.state,
      ) ||
      f.units.length !== g.units.length
    )
  })
}
export function milestones(run: ScalingRun) {
  const m = run.metrics
  const launch = run.frames[midnight]
  const labels: string[] = []
  if (
    launch.capacity >= launch.demand &&
    launch.units.some((u) => u.ready === midnight && u.stop === undefined)
  )
    labels.push('Right on Time')
  if (m.draining > 0 && !m.lost) labels.push('No One Left Behind')
  if (
    m.maximum > 2 &&
    run.events.filter((e) => e.title.startsWith('Add ')).length === 1 &&
    m.final === 2
  )
    labels.push('Smooth Operator')
  if (passed(run)) {
    if (m.cost < sale.budget) labels.push('Penny Pincher')
    labels.push('Midnight Architect')
  }
  return labels
}
export function passed(run: ScalingRun) {
  const m = run.metrics
  return (
    Object.keys(sale).every(
      (k) => sale[k as keyof Scenario] === run.group.scenario[k as keyof Scenario],
    ) &&
    m.served >= 0.98 * m.arrived &&
    m.cost <= sale.budget &&
    m.maximum <= 8 &&
    m.final === 2 &&
    !m.lost &&
    run.frames.at(-1)!.units.length === 2
  )
}
