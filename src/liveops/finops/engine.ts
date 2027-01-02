import {
  annual,
  balanced,
  choices,
  guards,
  opening,
  price,
  resources,
  groups,
  sum,
} from './cost.ts'
export const modes = ['Guided', 'Independent', 'Nightmare']
export const clock = (t: number) => new Date((32400 + t) * 1000).toISOString().slice(11, 19)
const limits = {
  alert: 0,
  trace: 5,
  inspect: 247,
  assign: 991,
  tag: 0,
  edit: 129,
  template: 0,
  test: 1,
  apply: 0,
  xray: 5,
  defend: 2,
  rule: 9,
  policy: 0,
  budget: 2,
  threshold: 299,
  year: 0,
}
export type Op = keyof typeof limits
export type Action = { op: Op; t: number; v: number }
export type Run = { mode: number; t: number; actions: Action[] }
export const initial: Run = { mode: 0, t: 0, actions: [] }
const valid = (n: number, max: number) => Number.isInteger(n) && n >= 0 && n <= max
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
        (op === 'edit' && v % 10 >= choices[Math.floor(v / 10)].length)
      )
        throw Error()
      last = t
      return { op, t, v }
    }),
  }
}
export function simulate(run: Run) {
  let p = [...opening],
    draft = [...opening],
    rules = guards.map(() => 0),
    budget = 300000
  const thresholds = [60, 85, 100],
    owners = resources.map((r) => (run.mode === 2 && r.i % 7 === 0 ? -1 : r.team))
  const traced = new Set<number>(),
    inspected = new Set<number>(),
    tests = new Set<number>()
  let alert = false,
    applied = -1,
    year = false,
    defense = -1,
    viewed = false,
    damage = false,
    last = 0,
    accrued = 0
  let message = 'Meera · Traffic rose 4.2%. Why is the projected bill 24 times higher?'
  const changes = [{ t: 0, total: 4800000 }]
  // During a canary the old and new cohorts share the monthly bill.
  function blend(share: number) {
    const current = price(p, run.mode)
    if (!share) return current
    const target = price(draft, run.mode)
    const parts = current.parts.map((v, i) => Math.round(v + (target.parts[i] - v) * share))
    return { ...current, parts, total: sum(parts) }
  }
  function advance(t: number) {
    if (applied >= 0) {
      for (const [offset, share] of [
        [10, 0.1],
        [20, 0.5],
      ]) {
        const at = applied + offset
        if (at <= last || at > t) continue
        accrued += (at - last) * changes.at(-1)!.total
        last = at
        changes.push({ t: at, total: blend(share).total })
      }
    }
    if (applied >= 0 && applied + 30 <= t) {
      const end = applied + 30
      accrued += (end - last) * changes.at(-1)!.total
      last = end
      p = [...draft]
      applied = -1
      const live = price(p, run.mode)
      changes.push({ t: end, total: live.total })
      damage ||= !!(p[2] || p[3] === 4 || p[4] === 3 || p[11] === 3)
      message = live.safe
        ? 'Rollout complete. Verify unit costs and defend the plan.'
        : 'Rollout complete with risk. Review Optimize or rewind.'
    }
  }
  for (const { op, t, v } of run.actions) {
    if (t > run.t) break
    advance(t)
    const i = Math.floor(v / 10)
    switch (op) {
      case 'alert':
        alert = true
        message = 'Anomaly acknowledged. Compare the six spending increases.'
        break
      case 'trace':
        traced.add(v)
        message = groups[v] + ' evidence attached.'
        break
      case 'inspect':
        inspected.add(v)
        message = 'Inspecting ' + resources[v].id
        break
      case 'assign':
        owners[Math.floor(v / 4)] = v % 4
        message = 'Owner assigned.'
        break
      case 'tag':
        resources.forEach((r, k) => {
          if (owners[k] < 0) owners[k] = [0, 1, 1, 2, 3, 2][r.group]
        })
        message = 'Missing tags filled from the service directory.'
        break
      case 'template':
      case 'edit':
        if (applied >= 0) {
          message = 'Wait for the rollout to finish.'
          break
        }
        if (op === 'template') draft = [...balanced]
        else draft[i] = v % 10
        tests.clear()
        message = 'Preview only. Run peak and interruption tests before rollout.'
        break
      case 'test':
        tests.add(v)
        message =
          (v ? 'Interruption' : 'Peak') +
          ' test · ' +
          (price(draft, run.mode, !!v).safe ? 'passed' : 'unsafe configuration')
        break
      case 'apply':
        if (applied >= 0) break
        if (!tests.size) {
          message = 'Run a load test first.'
          break
        }
        if (2 ** (draft[6] + 1) > [4, 8, 12, 16, 32][draft[7]]) {
          message = 'Minimum exceeds maximum. Adjust fleet size.'
          break
        }
        applied = t
        year = false
        defense = -1
        viewed = false
        message = 'Canary started. 10%, 50% and 100% at ten-second intervals.'
        break
      case 'xray':
        viewed = applied < 0
        message = 'Compared ' + groups[v] + ' with the opening architecture.'
        break
      case 'defend':
        defense = applied < 0 ? v : -1
        message = [
          'Meera · Cheap, but the recovery target is no longer protected.',
          'Maya · Explain how peak tests and a standby protect orders.',
          'Meera · I’ll check the live budget and both stress tests.',
        ][v]
        break
      case 'rule':
        rules[v] = 1 - rules[v]
        year = false
        break
      case 'policy':
        rules = [...guards]
        year = false
        message = 'Owner alerts and safe controls enabled.'
        break
      case 'budget':
        budget = [250000, 275000, 300000][v]
        year = false
        defense = -1
        break
      case 'threshold': {
        const k = Math.floor(v / 100),
          n = (v % 100) + 1
        if (n > (thresholds[k - 1] ?? 0) && n < (thresholds[k + 1] ?? 101)) {
          thresholds[k] = n
          year = false
        } else message = 'Keep warning below critical and critical below emergency.'
        break
      }
      case 'year':
        year = true
        message = '365 days replayed. Select any month to inspect its spending.'
        break
    }
  }
  advance(run.t)
  const live = blend(
      applied < 0 ? 0 : run.t - applied >= 20 ? 0.5 : run.t - applied >= 10 ? 0.1 : 0,
    ),
    preview = price(draft, run.mode),
    interrupted = price(draft, run.mode, true)
  const remaining = applied < 0 ? 0 : applied + 30 - run.t
  const unowned = owners.filter((x) => x < 0).length
  const complete =
    tests.size === 2 &&
    live.safe &&
    interrupted.safe &&
    !remaining &&
    !damage &&
    p.every((x, i) => x === draft[i])
  const forecast = year && !remaining ? annual(p, rules, budget, thresholds, run.mode) : null
  const goals = [
    alert,
    traced.size === 6,
    inspected.size > 0 && !unowned,
    p[0] >= 2 && p[4] === 2 && !damage,
    complete && p[11] === 2 && p[12] === 2,
    viewed && live.total <= budget && p[3] >= 2 && live.safe,
    complete && defense === 2 && live.total <= budget,
    !!forecast?.pass && !damage,
  ]
  const score = sum(goals.map((x, i) => (x ? [75, 125, 100, 125, 150, 150, 125, 150][i] : 0)))
  const delay = run.mode * 60
  const billed = changes.filter((x) => x.t <= Math.max(0, run.t - delay)).at(-1)!.total
  const spent = 320000 + (accrued + (run.t - last) * live.total) / 2592000
  return {
    live,
    preview,
    interrupted,
    remaining,
    p,
    draft,
    tests,
    owners,
    unowned,
    damage,
    rules,
    thresholds,
    forecast,
    goals,
    score,
    budget,
    message,
    spent,
    billed,
    delay,
    traced,
    defense,
    changes,
  }
}
