import {
  validShard,
  forecast,
  stream,
  rowMB,
  rounded,
  rowsPerHalf,
  shard,
  slots,
  type Mission,
  type Fault,
} from './shardPlan.ts'
export type Change = {
  id: number
  at: number
  ack: number
  h: number
  customer: number
  version: number
  kind: string
  value: string
  written: number
  copied: number
  duplicate: boolean
}
type Call = {
  at: number
  id: number
  h: number
  write: boolean
  report: boolean
  left: number
  end: number
}
export const duration = 30000
export const asha = 1042
const round95 = (values: number[]) =>
  values.sort((a, b) => a - b)[Math.ceil(values.length * 0.95) - 1] ?? 0
export function migrate(input: Mission) {
  const { p, parts, dest, lesson, faults } = input
  if (
    !validShard(p) ||
    !Number.isInteger(dest) ||
    dest < 0 ||
    dest >= p.shards ||
    new Set(parts).size !== parts.length ||
    parts.some((h) => !Number.isInteger(h) || h < 0 || h >= 200)
  )
    throw Error('Check shard settings.')
  const plan = forecast(input)
  const source = parts.length ? plan.owners[parts[0]] : 0
  if (parts.length && (dest === source || parts.some((h) => plan.owners[h] !== source)))
    throw Error('Select groups from one source and a different destination.')
  const moving = new Set(parts)
  const total = parts.length * rowsPerHalf(p)
  const migrating = total > 0
  const unsafe = p.mode === 'Copy and switch',
    dual = p.mode === 'Dual writes',
    offline = p.mode === 'Pause writes'
  const blocked =
    plan.after.rows.some((v) => v * rowMB > p.storage) ||
    plan.before.rows.some((v) => v * rowMB > p.storage)
  const active = (s: Fault['kind'], t: number, ms: number) =>
    faults.some((a) => a.kind === s && a.at <= t && t < a.at + ms)
  const events: { at: number; label: string }[] = []
  const note = (at: number, label: string) => events.push({ at, label })
  const changes: Change[] = [],
    calls: Call[] = []
  const queue = slots(p.shards).map(() => [] as Call[])
  const versions = new Map<number, number>()
  const seen = new Map<number, Change>()
  const frames: Frame[] = []
  const schedule = stream(input)
  let cursor = 0,
    bytes = 0,
    log = 0,
    errors = 0,
    duplicates = 0,
    conflicts = 0,
    halted = 0,
    lag = 0,
    reportOps = 0,
    paused = 0,
    peak = 0,
    restarts = 0
  let cut = -1,
    clean = -1,
    verified = -1,
    rollback = -1,
    freeze = false,
    interrupted = -1,
    retry = false,
    phase = migrating ? 'Plan' : 'Serving',
    lastLag = 0
  const logQueue: Change[] = []
  const snapshot: Change[] = []
  const advance = (t: number, name: string) => {
    if (name !== phase) {
      phase = name
      note(t, name)
    }
  }
  const stepCopy = (c: Change, t: number) => {
    if (seen.has(c.id)) {
      if (!p.dedupe && !c.duplicate) {
        duplicates++
        c.duplicate = true
      }
      return
    }
    c.copied = t
    seen.set(c.id, { ...c })
  }
  function confirm(r: Call, t: number, n: number) {
    if (!moving.has(r.h)) return
    const special = r.id === asha
    const customer = special ? asha : 1000000 + r.h * rowsPerHalf(p) + (r.id % rowsPerHalf(p))
    const v = (versions.get(customer) ?? 17) + 1
    versions.set(customer, v)
    const kind = special
      ? 'Order'
      : r.id % 11 === 0
        ? 'Delete'
        : r.id % 5 === 0
          ? 'Insert'
          : 'Update'
    const change: Change = {
      id: r.id,
      h: r.h,
      customer,
      at: r.at,
      ack: t,
      version: v,
      kind,
      value: special ? '₹4,999' : kind === 'Delete' ? 'Removed' : 'Revision ' + v,
      written: n,
      copied: -1,
      duplicate: false,
    }
    changes.push(change)
    if (special) note(t, 'Asha · BR-1042 confirmed on ' + shard(n))
    if (t < 1000) snapshot.push(change)
    else if (cut < 0) {
      if (dual) stepCopy(change, t)
      else if (!unsafe && !offline) logQueue.push(change)
    } else if (n === source && rollback < 0) {
      conflicts++
    }
  }
  const pages = rowsPerHalf(p)
  // One step is 100 ms. A copy consumes slots on both machines. Transferred
  // rows are represented by contiguous ranges plus the exact write history.
  for (let t = 0; t <= duration; t += 100) {
    const index = t / 100
    const sourceDown = active('Source outage', t, 1000),
      destDown = active('Destination outage', t, 1000)
    const stopped = active('Worker crash', t, 800) || active('Pause worker', t, 1500)
    for (const fault of faults.filter((a) => a.at === t)) {
      note(t, fault.kind)
      if (fault.kind === 'Worker crash' && cut < 0 && t >= 1000) {
        restarts++
        if (!p.checkpoint) cursor = 0
        note(t, p.checkpoint ? 'Checkpoint kept at ' + cursor + ' rows' : 'Copy restarts from zero')
      }
      if (fault.kind === 'Roll back' && cut >= 0 && rollback < 0) {
        if (clean >= 0 || destDown || sourceDown)
          note(t, 'Rollback blocked · both healthy copies required')
        else {
          // Reconcile the retained copy before restoring ownership.
          for (const c of changes) if (c.written === dest && c.copied < 0) c.copied = t
          rollback = t
          advance(t, 'Rolled back')
        }
      }
    }
    const capacity = slots(p.shards).fill(p.capacity / 10)
    if (sourceDown) capacity[source] = 0
    if (destDown) capacity[dest] = 0
    let copied = 0
    const running = migrating && t >= 1000 && cut < 0 && !blocked
    if (blocked) advance(t, 'Insufficient storage')
    if (running) {
      if (stopped || sourceDown || destDown)
        advance(t, stopped ? 'Worker paused' : 'Waiting for recovery')
      else {
        if (cursor < total) {
          advance(t, 'Copy snapshot')
          const speed = Math.min(p.speed * p.workers, p.bandwidth)
          const allowance = p.adaptive && queue[source].length > p.capacity / 10 ? 0.7 : 1
          const max = Math.floor((speed / 10 / rowMB) * allowance)
          const batch = Math.min(
            max,
            p.workers * p.batch,
            capacity[source] * 100,
            capacity[dest] * 100,
          )
          copied = Math.min(batch, total - cursor)
          cursor += copied
          bytes += copied * rowMB
          const cost = Math.ceil(copied / 100)
          capacity[source] -= cost
          capacity[dest] -= cost
          if (cursor === total) {
            for (const c of snapshot) stepCopy(c, t)
            note(t, 'Initial copy complete')
          }
        }
        if (cursor === total) {
          if (logQueue.length) {
            advance(t, 'Replay changes')
            const budget = Math.min(p.replay / 10, capacity[dest] * 10)
            let done = 0
            while (
              done < budget &&
              logQueue.length &&
              logQueue[0].ack + p.delay <= t &&
              !active('Delay log', t, 1000)
            ) {
              const c = logQueue.shift()!
              stepCopy(c, t)
              done++
              log++
              if (!retry && faults.some((a) => a.kind === 'Duplicate event' && a.at <= t)) {
                retry = true
                stepCopy(c, t)
                note(t, p.dedupe ? 'Duplicate event ignored' : 'Duplicate applied')
              }
            }
            capacity[dest] -= Math.ceil(done / 10)
          }
          // Stop accepting new writes at the old owner before the final catch-up.
          if (!freeze && !unsafe && logQueue.length <= p.threshold) {
            freeze = true
            advance(t, 'Fence writes')
          } else if (unsafe || (freeze && !logQueue.length)) {
            const failed =
              changes.some((c) => {
                const applied = seen.get(c.id)
                return (
                  !applied ||
                  applied.customer !== c.customer ||
                  applied.version !== c.version ||
                  applied.kind !== c.kind ||
                  applied.value !== c.value
                )
              }) || duplicates > 0
            if (p.verify && verified < 0) {
              if (failed) advance(t, 'Verification failed')
              else {
                // Protect a verified snapshot even if the switch itself is delayed.
                freeze = true
                verified = t
                advance(t, 'Verified')
              }
            } else if (
              interrupted < 0 &&
              faults.some((a) => a.kind === 'Interrupt switch' && a.at <= t)
            ) {
              interrupted = t
              advance(t, 'Switch interrupted')
            } else if (interrupted < 0 || t >= interrupted + 500) {
              cut = t
              freeze = false
              advance(t, 'Switched to ' + shard(dest))
            }
          }
        }
      }
    }
    const switched = cut >= 0 && rollback < 0
    if (switched && clean < 0 && t >= cut + p.hold && t > cut) {
      if (verified >= 0 && !conflicts && !duplicates) {
        clean = t
        advance(t, 'Old copy retired')
      } else advance(t, 'Old copy retained')
    }
    const down = running && (offline || freeze || (dual && destDown))
    if (down) paused += 100
    const traffic = slots(p.shards)
    if (t < duration) {
      const series = schedule[index % 10]
      for (let j = 0; j < series.length; j++) {
        const id = calls.length + 2000
        const special =
          t === 1600 && j === 0 && lesson !== 1 && lesson !== 3 && !input.custom && p.writes > 0
        const h = special ? 82 : series[j]
        const report = lesson === 3 && j % 5 === 0
        const write = !report && (special || (id * 37 + index * 7) % 100 < p.writes)
        const stale =
          switched &&
          moving.has(h) &&
          faults.some(
            (a) =>
              a.kind === 'Stale router' &&
              t >= Math.max(cut, a.at) &&
              t < Math.max(cut, a.at) + 600,
          ) &&
          id % 3 === 0
        const target =
          switched && moving.has(h) && (!stale || p.fence || clean >= 0) ? dest : plan.owners[h]
        const targets = report && !p.prune ? capacity.map((_, n) => n) : [target]
        const r: Call = {
          id: special ? asha : id,
          h,
          at: t,
          write,
          report,
          left: targets.length,
          end: -1,
        }
        calls.push(r)
        if (report) reportOps += targets.length
        for (const n of targets) {
          traffic[n]++
          queue[n].push(r)
        }
      }
    }
    // A queued call must respect the current directory even when it arrived
    // before the cut. During a pause reads can pass held writes.
    for (let n = 0; n < p.shards; n++) {
      const q = queue[n]
      let i = 0
      while (i < q.length && capacity[n] > 0) {
        const r = q[i]
        const routed = moving.has(r.h) && r.left === 1 && !r.report
        if (routed && r.write && down) {
          i++
          continue
        }
        if (
          routed &&
          ((switched && n === source && (r.at < cut || p.fence || clean >= 0)) ||
            (rollback >= 0 && n === dest))
        ) {
          queue[switched ? dest : source].push(q.splice(i, 1)[0])
          continue
        }
        if (routed && r.write && dual && running && capacity[dest] <= 0) break
        q.splice(i, 1)
        capacity[n]--
        if (routed && r.write && dual && running) capacity[dest]--
        if (r.write && moving.has(r.h)) confirm(r, t, n)
        if (--r.left === 0) r.end = t + 10
      }
    }
    lag = changes.filter((c) => c.written === source && c.copied < 0 && c.ack >= 1000).length
    if (phase === 'Verification failed' && !errors) {
      errors++
      note(t, 'Mismatch · cutover blocked')
    }
    const waiting = queue.map((q) => q.length)
    peak = Math.max(peak, ...waiting)
    if (lag > 0) lastLag = t
    if (stopped && running) halted += 100
    frames.push({
      at: t,
      phase,
      switched,
      retired: clean >= 0,
      cursor,
      copied,
      traffic,
      waiting,
      lag,
      duplicates,
      conflicts,
      paused,
      bytes: rounded(bytes),
      sourceDown,
      destDown,
    })
  }
  const last = frames.at(-1)!
  const missing = changes.filter((c) => last.switched && c.written === source && c.copied < 0)
  const stale = new Set(missing.map((c) => c.customer)).size
  const reports = calls.filter((r) => r.report)
  const recent = calls.filter((r) => r.at >= duration - 3000)
  const latency = (r: Call) => (r.end < 0 ? duration - r.at + 100 : r.end - r.at)
  const onTime =
    (100 * recent.filter((r) => r.end >= 0 && latency(r) <= 500).length) /
    Math.max(1, recent.length)
  const finalLoad = last.switched ? plan.after.load : plan.before.load
  const maxDemand = (Math.max(...finalLoad) * 100) / p.capacity
  const p95 = round95(reports.map(latency))
  const pending = last.waiting.reduce((sum, n) => sum + n, 0)
  const fanout = reportOps / Math.max(1, reports.length)
  const intact = !missing.length && !duplicates && !conflicts && !blocked
  const complete = last.switched && cut >= 0 && !pending && intact
  const won =
    !input.free &&
    !input.custom &&
    intact &&
    (!migrating || complete) &&
    [
      complete && cut <= 9000 && maxDemand < 90 && onTime >= 99 && parts.some((h) => h === 82),
      !pending && maxDemand < 90 && onTime >= 99,
      complete && verified >= 0 && paused <= 200,
      p95 <= 500 && fanout === 1 && !pending,
      complete && p.fence && verified >= 0 && cut <= 13000 && restarts > 0,
    ][lesson]
  return {
    input,
    plan,
    source,
    events,
    frames,
    changes,
    total,
    stats: {
      won,
      cut,
      clean,
      rollback,
      verified,
      log,
      transferred: rounded(bytes),
      lost: missing.length,
      stale,
      invalid: missing.filter((c) => c.kind === 'Order').length,
      duplicates,
      conflicts,
      paused,
      peak,
      fanout,
      p95,
      overall: round95(calls.filter((r) => r.end >= 0).map(latency)),
      pending,
      onTime: rounded(onTime),
      maxDemand: rounded(maxDemand),
      restarts,
      halted,
      lastLag,
      requests: calls.length,
    },
  }
}
export type Frame = {
  at: number
  phase: string
  switched: boolean
  retired: boolean
  cursor: number
  copied: number
  traffic: number[]
  waiting: number[]
  lag: number
  duplicates: number
  conflicts: number
  paused: number
  bytes: number
  sourceDown: boolean
  destDown: boolean
}
export type Migration = ReturnType<typeof migrate>
