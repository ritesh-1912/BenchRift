import {
  cases,
  defaults,
  options,
  throughput,
  plan,
  inflow,
  steps,
  shadowRates,
  rehearsal,
  journeys,
  type Run,
} from './model.ts'
// Positions count acknowledged operations. Only the follower can trail the writer.
export function simulate(run: Run) {
  const cfg = [...defaults],
    safety = [true, true, true, true],
    automatic = [true, true, true, true]
  const failed = new Set(run.mode ? [3, 6] : [3]),
    inspected = new Set<number>(),
    fixed = cases.map(() => false),
    checks = new Set<number>()
  let incoming = 144000
  let missing = 11000,
    position = 144000,
    applied = 0,
    checkpoint = 0,
    fault = 0,
    shadow = 0,
    samples = 0,
    traffic = 0,
    route = 0,
    schema = 0,
    legacy = true,
    reverse = false,
    backup = false,
    writer = false,
    fenced = -1,
    buffer = 0,
    acceptedAfter = 0,
    regression = -1,
    promoted = -1,
    rolled = false,
    rto = -1,
    patched = false,
    verified = false,
    drill = -1,
    customer = '',
    cursor = 0,
    latency = 0
  let message =
    'Aisha · The copy looks finished, but customers report missing orders. Inspect partition 04.'
  const history: number[] = []
  const healthy = () => !failed.size && !fault && !missing && applied === position
  const clean = () =>
    healthy() && fixed.every(Boolean) && checks.size === 6 && safety.every(Boolean)
  const compatible = () => schema === 2 && !legacy
  const canPromote = () =>
    !writer &&
    clean() &&
    compatible() &&
    traffic === 100 &&
    samples >= 750 &&
    backup &&
    reverse &&
    latency <= 250 &&
    (!rolled || patched)
  const canReturn = () => writer && reverse && backup && verified && clean() && compatible()
  function invalidate() {
    verified = false
    checks.clear()
    samples = 0
    drill = -1
  }
  function flush() {
    position += buffer
    if (writer) acceptedAfter += buffer
    buffer = 0
    fenced = -1
  }
  for (let t = 0; t <= run.t; t++) {
    const writes = inflow(t, run.mode)
    if (t) {
      incoming += writes
      if (fenced >= 0) {
        buffer += writes
        if (t - fenced >= 5) {
          flush()
          message = 'Fence timed out. Buffered operations returned to the current writer.'
        }
      } else {
        position += writes
        if (writer) acceptedAfter += writes
      }
      if (writer && !rolled && t - promoted === 10) {
        regression = t
        verified = false
        message = 'Query regression · destination reads slowed. Recover within 60 seconds.'
        if (run.mode === 2) failed.add(3)
      }
      const stopped = fault === 2 || fault === 8 || fault === 6 || (writer && !reverse)
      const rate = stopped
        ? 0
        : Math.max(0, throughput(cfg) - failed.size * 600 - (fault === 1 ? 1500 : 0))
      if (!stopped && !failed.size) missing = Math.max(0, missing - cfg[0] * 500)
      const floor = failed.size ? Math.max(0, position - Math.ceil(position * 0.125)) : position
      applied = Math.max(applied, Math.min(floor, applied + rate))
      if (t % cfg[3] === 0 && safety[3]) checkpoint = applied
      if (position !== applied) verified = false
      if (!writer && clean() && shadow && schema === 2) samples += 150 * shadow
      if (
        !writer &&
        traffic &&
        ((automatic[0] && (failed.size || fault === 1)) ||
          (automatic[1] && position - applied > 3000) ||
          (automatic[2] && !fixed.every(Boolean)))
      ) {
        traffic = 0
        message = 'Read guard returned customers to source. Repair and validate again.'
      }
    }
    latency = regression >= 0 ? 820 : plan(cfg, 2, shadow).latency
    while (run.actions[cursor]?.t === t) {
      const { op, v } = run.actions[cursor++],
        i = Math.floor(v / 10)
      if (fenced >= 0 && !['rollback', 'promote', 'release'].includes(op)) {
        message = 'Finish or release the fence first.'
        continue
      }
      switch (op) {
        case 'inspect':
          inspected.add(v)
          message = failed.has(v)
            ? 'Partition stopped. Restart the worker in Data Movement.'
            : 'Partition responding.'
          break
        case 'restart':
          failed.delete(v)
          message = 'Worker resumed from the durable partition cursor.'
          break
        case 'setting':
          cfg[i] = options[i][v % 10]
          latency = regression >= 0 ? 820 : plan(cfg, 2, shadow).latency
          drill = -1
          message = 'Capacity updated. Watch backlog and latency.'
          break
        case 'guard':
          safety[v] = !safety[v]
          invalidate()
          message = 'Pipeline changed. Repeat verification.'
          break
        case 'fault':
          fault = v
          invalidate()
          if (v === 7) applied = safety[3] ? checkpoint : 0
          if (v === 8) {
            applied = checkpoint = 0
            missing = 55000000
          }
          if (v === 3 && !safety[1]) fixed[1] = false
          if (v === 4 && !safety[0]) fixed[4] = false
          if (v === 5 && !safety[2]) fixed[3] = false
          if (v === 6) fixed[2] = false
          message =
            v === 8
              ? 'Log expired. A fresh copy exceeds this shift. Undo or rewind to recover.'
              : v
                ? 'Fault injected. Inspect the gap and clear the fault before validation.'
                : 'Fault cleared. Allow replication to catch up.'
          break
        case 'repair':
          fixed[v] = true
          invalidate()
          message = cases[v][4] + ' applied. Validate again at a common checkpoint.'
          break
        case 'validate':
        case 'audit':
          if (!healthy()) {
            message = 'Wait for a complete snapshot and matching positions.'
            break
          }
          for (const k of op === 'audit' ? [0, 1, 2, 3, 4, 5] : [v]) {
            // Orders 41 and 71 cancel in the count only while both defects remain.
            if (k === 0 && fixed[0] !== fixed[3]) continue
            // Payment 41 also loses its parent until the missing order is restored.
            if (k === 4 && !fixed[0]) continue
            if (cases.every((c, n) => c[5] !== k || fixed[n])) checks.add(k)
          }
          message = clean()
            ? 'Six checks passed at the same checkpoint.'
            : 'Inspect outstanding field differences or disabled protections.'
          break
        case 'schema':
          if (writer || traffic || v !== schema + 1 || v === 3) {
            message = 'Keep the old schema through the rollback window.'
            break
          }
          schema = v
          samples = 0
          message =
            v === 1
              ? 'Old and new columns coexist.'
              : 'Backfill complete. Ambiguous addresses marked for review.'
          break
        case 'legacy':
          if (schema !== 2 || writer || traffic) {
            message = 'Backfill before retiring old readers.'
            break
          }
          legacy = !!v
          message = legacy
            ? 'Legacy readers active.'
            : 'Legacy readers retired. Old columns retained for rollback.'
          break
        case 'shadow':
          shadow = shadowRates[v]
          samples = 0
          latency = regression >= 0 ? 820 : plan(cfg, 2, shadow).latency
          message = 'Only the trusted response reaches customers. Advance time to compare.'
          break
        case 'route':
          route = v
          break
        case 'trigger':
          automatic[v] = !automatic[v]
          drill = -1
          break
        case 'advance':
          if (writer || !clean() || !compatible() || samples < 750 || latency > 250) {
            message = 'Need integrity, schema readiness, 750 shadow comparisons and P95 ≤250 ms.'
            break
          }
          traffic =
            route === 2
              ? 100
              : ((route === 1 ? [33, 67, 100] : steps).find((x) => x > traffic) ?? 100)
          message = traffic + '% of reads now use the destination. Writes still use source.'
          break
        case 'reverse':
          reverse = !!v
          verified = false
          drill = -1
          message = reverse
            ? 'Reverse stream armed. Only the follower receives changes.'
            : 'Reverse CDC paused. New writes accumulate on the destination.'
          break
        case 'checkpoint':
          if (!clean()) {
            message = 'Validate an aligned copy before saving the recovery point.'
            break
          }
          backup = true
          checkpoint = position
          message = 'Recovery checkpoint saved at ' + position
          break
        case 'verify':
          verified = writer && clean() && reverse && backup
          message = verified
            ? 'Source verified against destination. Fence and roll back.'
            : 'Catch up reverse replication and verify all six checks first.'
          break
        case 'fence':
          if (!(writer ? canReturn() : canPromote())) {
            message = writer
              ? 'Source must be verified, compatible and caught up.'
              : 'Finish cutover readiness checks first.'
            break
          }
          fenced = t
          message = 'Old writer fenced. Complete transfer within 5s or release the buffer.'
          break
        case 'release':
          flush()
          message = 'Buffered requests returned to current writer.'
          break
        case 'promote':
          if (fenced < 0 || !canPromote()) {
            message = 'Promotion blocked. Check readiness, then fence source.'
            break
          }
          drill = -1
          writer = true
          promoted = t
          acceptedAfter = 0
          verified = false
          checkpoint = position
          flush()
          message = rolled
            ? 'Final promotion complete. Run all rehearsals.'
            : 'Destination owns writes. Observe the first 10 seconds.'
          break
        case 'rollback':
          if (fenced < 0 || !canReturn() || regression < 0) {
            message = 'Rollback blocked. Verify the reverse stream and fence the writer.'
            break
          }
          rto = t - regression
          regression = -1
          writer = false
          rolled = true
          traffic = 0
          samples = 0
          verified = false
          drill = -1
          checkpoint = position
          flush()
          message = 'Source restored. Patch the query and repeat shadow reads.'
          break
        case 'patch':
          if (rolled && !writer) {
            patched = true
            message = 'Query plan repaired. Repeat the read rollout.'
          }
          break
        case 'rehearse':
          drill = v
          message = 'Rehearsal completed in an isolated simulation.'
          break
        case 'read': {
          const id = v % 6,
            policy = Math.floor(v / 6),
            lag = position - applied
          const stale = lag > 0 || !fixed[[0, 4, 2, 3, 1, 7][id]]
          const follower = writer ? 'Source' : 'Destination',
            primary = writer ? 'Destination' : 'Source'
          customer =
            journeys[id] +
            ' · ' +
            (policy === 2 && lag
              ? 'Waiting for checkpoint ' + position
              : policy === 1 || (policy === 3 && stale)
                ? primary + ' · latest version'
                : follower + (stale ? ' · stale or missing record' : ' · current'))
          break
        }
      }
      if (!writer && traffic && automatic[3] && latency > 250) {
        traffic = 0
        message = 'Latency guard returned reads to source.'
      }
    }
    if (t % 5 === 0) history.push(position - applied)
  }
  const tests =
    drill < 0 ? [] : rehearsal(cfg, safety, automatic, reverse, compatible(), rolled, run.mode)
  const goals = [
    inspected.has(3),
    !failed.size && inspected.has(3),
    healthy() && throughput(cfg) > inflow(run.t, run.mode),
    clean(),
    compatible(),
    promoted >= 0 && backup,
    rolled && rto <= 60,
    writer &&
      rolled &&
      patched &&
      clean() &&
      reverse &&
      latency <= 250 &&
      drill === 10 &&
      tests.every((x) => x.pass) &&
      fenced < 0,
  ]
  const score = goals.reduce(
    (n, g, i) => n + (g ? [75, 100, 125, 175, 100, 175, 150, 100][i] : 0),
    0,
  )
  return {
    cfg,
    safety,
    automatic,
    failed,
    missing,
    position,
    applied,
    checkpoint,
    fault,
    shadow,
    samples,
    traffic,
    route,
    schema,
    legacy,
    reverse,
    backup,
    writer,
    fenced,
    buffer,
    acceptedAfter,
    regression,
    promoted,
    rolled,
    rto,
    patched,
    verified,
    checks,
    fixed,
    drill,
    tests,
    customer,
    message,
    history,
    goals,
    score,
    latency,
    lost: incoming - position - buffer,
    gap: position - applied,
    clean: clean(),
    canPromote: canPromote(),
    canReturn: canReturn(),
    writes: inflow(run.t, run.mode),
  }
}
