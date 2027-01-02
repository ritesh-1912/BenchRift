import {
  allocate,
  openingRoute,
  cases,
  choices,
  defaults,
  environment,
  evidence,
  game,
  isolated,
  metrics,
  names,
  protectedPolicy,
  safe,
  type Run,
} from './model.ts'
export function simulate(run: Run) {
  let p = [...defaults],
    route = openingRoute,
    from = [3200, 600, 200],
    roll = -30,
    fb = Array(8).fill(0) as number[]
  let injection = -1,
    attached = false,
    found = false,
    batch = false,
    damage = 0,
    test = -1
  let phase = 0,
    since = 0,
    bad = 0,
    cursor = 0
  const checked = cases.map(() => false),
    done = cases.map(() => false)
  let message =
    'Priya · Customers see charges but no confirmation. Investigate checkout before retrying.'
  let env = environment(0, run.mode, -1),
    m = metrics(p, env, from, false, fb)
  const history: number[] = []
  for (let t = 0; t <= run.t; t++) {
    while (run.actions[cursor]?.t === t) {
      const { op, v } = run.actions[cursor++]
      const i = Math.floor(v / 10),
        j = v % 5
      if (['inject', 'policy', 'preset', 'route', 'fallback'].includes(op)) test = -1
      switch (op) {
        case 'attach':
          attached = true
          message = 'Complaint attached · PAY-84921 timed out after authorization.'
          break
        case 'inspect':
          found ||= v === 0
          message =
            names[v] +
            (v === 0
              ? ' · responses lost and latency elevated during the incident.'
              : ' · compare latency with PayNova.')
          break
        case 'inject':
          injection = v - 1
          message = v ? names[v - 1] + ' unavailable.' : 'Extra fault cleared.'
          break
        case 'query':
        case 'hook': {
          const ready = op === 'query' || t >= (j === 2 ? 60 + 30 * run.mode : 20)
          if (ready) checked[j] = true
          message = ready
            ? evidence[j]
            : 'Callback still in flight. Query provider status or advance time.'
          break
        }
        case 'retry':
          if (v < 5) message = 'Original PayNova key recognized · no additional capture.'
          else if (done[j]) message = 'Already reconciled. Retry blocked.'
          else {
            damage++
            message =
              'New provider cannot see the original key. Duplicate exposure recorded. Undo to recover.'
          }
          break
        case 'resolve':
          if (!checked[j]) message = 'Obtain independent provider evidence first.'
          else if (Math.floor(v / 5) !== [0, 1, 0, 0, 2][j])
            message = 'Ledger mismatch. Action blocked.'
          else {
            done[j] = true
            message =
              j === 4
                ? 'Refund remains pending under settlement tracking.'
                : 'Ledger reconciled · original operation preserved.'
          }
          break
        case 'batch':
          batch = done.every(Boolean) && !damage
          message = batch
            ? 'Opening ledger reconciled. One tracked refund remains pending.'
            : 'Resolve all five exceptions without unsafe retries first.'
          break
        case 'policy':
          p[i] = choices[i][v % 10]
          message = 'Policy updated. Watch the breaker window.'
          break
        case 'preset':
          p = [...protectedPolicy]
          message = 'Guardrails applied. Watch for the breaker to open.'
          break
        case 'route':
          from = [...m.load]
          route = v
          roll = t
          message =
            'New attempts shift over 30 seconds. Existing payments stay with their provider.'
          break
        case 'fallback':
          fb[Math.floor(v / 3)] = v % 3
          message = 'Storefront policy updated.'
          break
        case 'game':
          test = v
          message =
            v === 10
              ? 'Ten scenarios complete. Check held traffic and payment integrity.'
              : 'Scenario replay ready.'
          break
      }
    }
    env = environment(t, run.mode, injection)
    if (phase === 0) {
      bad = env.error * 100 >= p[5] ? bad + 1 : 0
      if (bad >= p[6] && bad * env.demand >= p[7]) {
        phase = 1
        since = t
        bad = 0
      }
    } else if (phase === 1 && t - since >= p[8]) {
      phase = 2
      since = t
    } else if (phase === 2 && t - since >= p[9]) {
      phase = env.error > 0.2 ? 1 : 0
      since = t
    }
    const fraction = Math.min(1, (t - roll) / 30)
    const target = allocate(route, env, phase !== 0)
    // Scale the old allocation down if a demand spike ends during rollout.
    const scale = Math.min(1, env.demand / Math.max(1, from[0] + from[1] + from[2]))
    const weights = target.map((x, i) =>
      Math.floor(from[i] * scale * (1 - fraction) + x * fraction),
    )
    m = metrics(p, env, weights, phase !== 0, fb)
    if (t % 10 === 0) history.push(m.rate)
  }
  const tests = test >= 0 ? game(p, route, fb) : []
  const routed =
    run.t - roll >= 30 &&
    roll >= 0 &&
    m.rate >= 98 &&
    m.p95 < 2000 &&
    m.fee <= 2.2 &&
    !m.overloaded &&
    !m.unsupported
  const goals = [
    attached,
    found,
    checked.every(Boolean),
    safe(p),
    isolated(p) && phase !== 0,
    routed,
    batch && fb.every(Boolean) && fb[0] === 1 && !damage,
    test === 10 && tests.every((x) => x.pass) && !damage,
  ]
  const score = goals.reduce(
    (s, g, i) => s + (g ? [75, 100, 150, 125, 125, 175, 150, 100][i] : 0),
    0,
  )
  return {
    m,
    p,
    env,
    phase,
    since,
    fb,
    route,
    remaining: Math.max(0, roll + 30 - run.t),
    checked,
    done,
    batch,
    damage,
    tests,
    test,
    message,
    history,
    goals,
    score,
    injection,
    pending: batch ? 1 : 12840 - done.slice(0, 4).filter(Boolean).length,
  }
}
