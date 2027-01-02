import {
  cities,
  bucket,
  paymentTime,
  eligible,
  steps,
  thresholds,
  preview,
  type Run,
} from './model.ts'
export function simulate(run: Run) {
  const mode = run.mode,
    count = [5, 8, 12][mode],
    total = [100, 500, 2000][mode]
  const regions = cities.slice(0, count).map((name, i) => ({
    name,
    i,
    size: Math.floor(total / count) + Number(i < total % count),
    offline: i >= count - 1 - mode,
    stale: i === 1,
    legacy: i === 2,
    local: i === 0 || (mode > 0 && i === 3) || (mode === 2 && [4, 5, 6].includes(i)),
    emergency: false,
    isolated: false,
    start: Infinity,
    interval: 0,
  }))
  const flags = [100, 50, 25, 10, 0, 5],
    guards = Array<boolean>(10).fill(false),
    cfg = [60, 1, 500, 1, 15, 3000]
  let inspected = false,
    diagnosis = 0,
    traced = false,
    controlled = false,
    kill = false,
    frozen = false,
    poll = false,
    rollback = false,
    verified = false,
    auto = true,
    stress = false
  let customer = 48291,
    target = 0,
    region = 0,
    stage = -1,
    since = 0,
    final = false,
    drill = -1,
    selected = 0,
    node = 0,
    blocked = false
  let message = 'Aisha · Checkout failures spiked at 18:42. No application deployment in six hours.'
  type Region = (typeof regions)[number]
  function delivered(r: Region, t: number) {
    if (!rollback || r.offline || r.stale || r.legacy || t < r.start) return 0
    return r.interval === 0 ? r.size : Math.min(r.size, Math.floor((t - r.start) / r.interval) + 1)
  }
  function sync(t: number) {
    return (
      rollback &&
      regions.every((r) => delivered(r, t) === r.size && !r.local && !r.isolated && !r.emergency)
    )
  }
  function schedule(r: Region, t: number) {
    r.start = t + (poll ? cfg[4] : 2) + r.i
    r.interval = 10 / r.size
  }
  function metrics() {
    const latency = stress ? 920 : 320
    const error = cfg[5] < latency ? 42 : stress ? 2.1 : 0.03
    return {
      latency,
      error,
      unsafe: error > cfg[1] || latency > cfg[2],
      duplicates: stress ? 2 : 0,
    }
  }
  function observe(t: number) {
    if (stage < 0 || blocked || t - since < cfg[0]) return
    const m = metrics()
    if (m.unsafe || m.duplicates) {
      final = false
      blocked = true
      if (auto) {
        stage = -1
        message =
          'Automatic rollback · checkout returned to v42. Repair the candidate before restarting.'
      } else message = 'Release paused · unsafe observation. Stop the canary.'
    } else if (stage === steps.length - 1) {
      final = true
      message = 'Global checkout verified for a full observation window.'
    }
  }
  for (const { op, v, t } of run.actions) {
    if (t > run.t) break
    observe(t)
    const r = regions[v]
    if (['inspect', 'isolate', 'override', 'repair', 'refresh', 'clear'].includes(op) && !r)
      continue
    if (
      stage >= 0 &&
      ![
        'inspect',
        'server',
        'trace',
        'stress',
        'advance',
        'stop',
        'guard',
        'drill',
        'diagnose',
      ].includes(op)
    ) {
      message = 'Stop the canary before editing its baseline.'
      continue
    }
    if (frozen && ['target', 'region', 'flag', 'expose', 'launch'].includes(op)) {
      message = 'Unfreeze configuration to publish changes.'
      continue
    }
    switch (op) {
      case 'server':
        node = Math.min(v, regions[selected].size - 1)
        inspected = true
        break
      case 'inspect':
        node = 0
        selected = v
        inspected = true
        message = r.name + ' · compare the running value with the desired version.'
        break
      case 'diagnose':
        diagnosis ^= 1 << v
        message =
          diagnosis === 7
            ? 'Confirmed · the feature, timeout and global release interact.'
            : 'Select all three causal changes. Leave unrelated edits out.'
        break
      case 'customer':
        if (customer !== v) verified = false
        customer = v
        traced = false
        break
      case 'trace':
        traced = true
        message =
          'Trace recorded for customer ' + customer + '. The same ID keeps its rollout bucket.'
        break
      case 'target':
        target = v
        break
      case 'region':
        if (v <= count) region = v
        break
      case 'flag':
        flags[v] = flags[v] ? 0 : [100, 50, 25, 10, 10, 5][v]
        break
      case 'expose':
        flags[0] = v
        break
      case 'kill':
        kill = !kill
        message = kill
          ? 'Edge kill switch active. Existing checkout serves every region.'
          : 'Emergency switch lifted.'
        break
      case 'freeze':
        frozen = !frozen
        break
      case 'isolate':
        r.isolated = !r.isolated
        verified = false
        break
      case 'override':
        r.emergency = !r.emergency
        verified = false
        break
      case 'poll':
        poll = !poll
        drill = -1
        break
      case 'rollback':
        if (rollback) {
          message = 'v42 already published. Inspect pending clients.'
          break
        }
        rollback = true
        verified = false
        regions.forEach((x) => schedule(x, t))
        message =
          'v42 accepted by the configuration service. Check acknowledgements before declaring recovery.'
        break
      case 'repair':
        if (!r.offline && !r.legacy && !r.stale) break
        r.offline = r.stale = r.legacy = false
        schedule(r, t)
        message = r.name + ' · client repaired. Wait for delivery or force refresh.'
        break
      case 'refresh':
        if (r.offline || r.legacy || !rollback) {
          message = 'Publish v42 and repair the connection or client first.'
          break
        }
        r.stale = false
        r.start = t
        r.interval = 0
        message = r.name + ' acknowledged v42.'
        break
      case 'clear':
        r.local = r.emergency = r.isolated = false
        message = r.name + ' · regional overrides and isolation cleared.'
        break
      case 'verify':
        verified = sync(t) && traced && !kill
        message = verified
          ? 'Every server acknowledged v42. Checkout succeeds across regions.'
          : 'Verify blocked · trace a customer, lift the kill switch and resolve every exception.'
        break
      case 'setting':
        cfg[Math.floor(v / 10)] = thresholds[Math.floor(v / 10)][v % 10]
        drill = -1
        break
      case 'auto':
        auto = !auto
        drill = -1
        break
      case 'guard':
        guards[v] = !guards[v]
        drill = -1
        break
      case 'drill':
        drill = v
        message = 'Isolated safety checks complete. No production flags changed.'
        break
      case 'stress':
        stress = !stress
        since = t
        final = false
        message = stress
          ? 'Slow payment provider injected. Observe a complete window.'
          : 'Normal workload restored.'
        break
      case 'launch':
        if (!verified || !sync(t) || kill || cfg[3] !== 1) {
          message = 'Verify v42, lift emergency controls and set the first public step to 1%.'
          break
        }
        stage = 0
        since = t
        blocked = false
        final = false
        message = 'Employees only · observe before expanding.'
        break
      case 'advance':
        if (
          stage < 0 ||
          blocked ||
          t - since < cfg[0] ||
          metrics().unsafe ||
          metrics().duplicates
        ) {
          message = 'Wait for a clean observation window or restart the release.'
          break
        }
        if (stage < steps.length - 1) {
          stage++
          since = t
          message = 'New cohort active. Observe this window before expanding.'
        }
        break
      case 'stop':
        if (stage < 0) break
        stage = -1
        final = false
        blocked = false
        message = 'Stable v42 restored.'
        break
    }
    if (kill || flags[0] <= 1 || (rollback && sync(t))) controlled = true
  }
  observe(run.t)
  const live = stage >= 0
  // Round cumulative cohorts so uneven regions conserve the global population.
  function allocator() {
    let exact = 0,
      allocated = 0
    return (amount: number) => {
      exact += amount
      const next = Math.round(exact)
      const portion = next - allocated
      allocated = next
      return portion
    }
  }
  const allocateUsers = allocator(),
    allocateFailures = allocator()
  const rows = regions.map((r) => {
    const ack = delivered(r, run.t),
      old = r.size - ack
    const timeout = r.emergency ? 3000 : r.local ? 300 : live ? cfg[5] : old ? 300 : 3000
    const share =
      kill || r.isolated
        ? 0
        : live
          ? stage === 0
            ? 0.001
            : steps[stage] / 100
          : region && region !== r.i + 1
            ? 0
            : (flags[0] / 100) * [1, 0.2, 0.1, 2 / 3, 0.001, 1 / 10000000][target]
    const single = !live && target === 5
    const exposed = single
      ? Number(
          !kill &&
            !r.isolated &&
            (!region || region === r.i + 1) &&
            customer % count === r.i &&
            customer % r.size >= ack &&
            bucket(customer) < flags[0] * 100,
        )
      : allocateUsers(((10000000 * (live ? r.size : old)) / total) * share)
    const failed = r.isolated
      ? allocateFailures(((10000000 * r.size) / total) * 0.12)
      : allocateFailures(
          exposed *
            (live
              ? metrics().error / 100
              : single
                ? Number(paymentTime(customer) > timeout)
                : timeout < 840
                  ? 0.588
                  : 0),
        )
    return {
      ...r,
      ack,
      old,
      timeout,
      exposed,
      failed,
      issue: r.offline
        ? 'Disconnected'
        : r.legacy
          ? 'Old client'
          : r.stale
            ? 'Cached'
            : r.local
              ? 'Override'
              : r.emergency
                ? 'Emergency'
                : r.isolated
                  ? 'Isolated'
                  : old
                    ? 'v43'
                    : 'Synced',
    }
  })
  const drift = rows.reduce((a, r) => a + (r.local || r.emergency ? r.size : r.old), 0)
  const failed = rows.reduce((a, r) => a + r.failed, 0),
    exposed = rows.reduce((a, r) => a + r.exposed, 0)
  const plan = preview(cfg, guards, auto, poll, mode)
  const goals = [
    inspected,
    diagnosis === 7,
    traced,
    controlled || sync(run.t),
    sync(run.t),
    verified && sync(run.t),
    final && sync(run.t),
    drill === 10 && plan.every((x) => x.pass),
  ]
  const score = goals.reduce(
    (n, g, i) => n + (g ? [100, 125, 100, 150, 175, 100, 150, 100][i] : 0),
    0,
  )
  const rank = !goals[5]
    ? 'Engineer in Training'
    : score >= 950
      ? 'Configuration Reliability Architect'
      : score >= 850
        ? 'Senior Reliability Engineer'
        : score >= 700
          ? 'Production Engineer'
          : 'Reliability Engineer'
  return {
    rows,
    total,
    selected,
    node,
    flags,
    diagnosis,
    target,
    region,
    customer,
    traced,
    stage,
    final,
    blocked,
    stress,
    auto,
    guards,
    cfg,
    drill,
    plan,
    verified,
    rollback,
    frozen,
    poll,
    kill,
    drift,
    exposed,
    failed,
    score,
    rank,
    goals,
    message,
    metrics: metrics(),
    elapsed: run.t - since,
    synced: sync(run.t),
  }
}
export type State = ReturnType<typeof simulate>
export function trace(s: State, i: number, id = s.customer) {
  const r = s.rows[i],
    server = id % r.size,
    version = s.stage >= 0 ? 44 : server < r.ack ? 42 : 43
  const targeted =
    version === 44
      ? s.stage === 0
        ? id % 1000 === 0
        : bucket(id) < steps[s.stage] * 100
      : version === 43 &&
        eligible(id, s.target, s.customer) &&
        (!s.region || s.region === i + 1) &&
        bucket(id) < s.flags[0] * 100
  const enabled = targeted && !s.kill && !r.isolated
  const timeout = r.emergency
    ? 3000
    : r.local
      ? 300
      : version === 43
        ? 300
        : version === 44
          ? s.cfg[5]
          : 3000
  const latency = enabled ? (version === 44 ? s.metrics.latency : paymentTime(id)) : 480
  return { version, server, enabled, timeout, latency, success: !enabled || timeout >= latency }
}
