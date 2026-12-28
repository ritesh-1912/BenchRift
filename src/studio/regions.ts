import {
  architectures,
  city,
  end,
  options,
  validRegional,
  type RegionPlan,
  type RegionAction,
} from './regionPlan.ts'
type Site = {
  down: boolean
  cut: boolean
  frozen: boolean
  fenced: boolean
  broken: boolean
  throttle: boolean
  zone: boolean
  crash: boolean
  overload: boolean
  scaled: boolean
  ready: boolean
  partial?: { batch: number; count: number }
  log: Set<number>
  records: number
  copied: number
}
export type Batch = { at: number; first: number; size: number; origin: number }
export type Incident = { at: number; site: number; label: string }
const ticks = (v: number) => Number.isInteger(v) && v >= 0 && v <= end
export function simulateRegions(input: RegionPlan) {
  const { lesson, p, guard, custom } = input
  if (
    !validRegional(p) ||
    !Number.isInteger(lesson) ||
    lesson < 0 ||
    lesson > 4 ||
    p.sites.length !== (lesson === 4 ? 6 : 4) ||
    (guard !== undefined && !ticks(guard)) ||
    input.actions.length > 32 ||
    input.actions.some(
      (f) =>
        !ticks(f.at) || !options.includes(f.kind) || !p.sites[f.site] || !Number.isInteger(f.site),
    ) ||
    (custom &&
      (custom.counts.length !== 10 ||
        custom.counts.some((n) => !Number.isInteger(n) || n < 0) ||
        !custom.counts.some(Boolean) ||
        custom.counts.reduce((x, y) => x + y, 0) > 500))
  )
    throw Error('Check region settings, traffic and failure times.')
  const mode = architectures.indexOf(p.architecture),
    n = p.sites.length
  const sites: Site[] = p.sites.map((_, i) => ({
    down: false,
    cut: false,
    frozen: false,
    fenced: i !== 0,
    broken: false,
    throttle: false,
    zone: false,
    crash: false,
    overload: false,
    scaled: false,
    ready: !i || mode === 5,
    log: new Set<number>(),
    records: 0,
    copied: 0,
  }))
  const batches: Batch[] = [],
    events: Incident[] = []
  const frames: ReturnType<typeof snapshot>[] = []
  let ramp = -100,
    oldRoute = 0
  let t = 0,
    writer = 0,
    split = -1,
    manualRoute = -1,
    paused = false,
    backup = -1,
    backupBroken = false,
    canReturn = p.returnHome
  let transfer: { target: number; due: number; safe: boolean; home: boolean } | undefined
  let confirmed = 0,
    people = 0,
    browsed = 0,
    served = 0,
    wanted = 0,
    dropped = 0,
    duplicates = 0,
    conflicts = 0,
    unresolved = 0,
    refunds = 0,
    replayed = 0,
    asha = -1
  let maxGap = 0,
    maxMissing = 0,
    peakCredits = 0,
    splitTicks = 0,
    outAt = -1,
    longest = 0,
    downtime = 0,
    latency = 0,
    failbacks = 0,
    failovers = 0,
    pendingRetry = 0
  const windows: { from: number; to: number; recovered: boolean }[] = []
  const log = (site: number, label: string) => events.push({ at: t, site, label })
  const protect = () => p.safe || (guard !== undefined && t > guard)
  const auto = () => p.auto || (guard !== undefined && t > guard)
  const connected = (i: number) => !sites[i].down && !sites[i].cut && (mode !== 0 || !i)
  const majority = () =>
    mode === 0 ? connected(0) : sites.filter((_, i) => connected(i)).length >= Math.floor(n / 2) + 1
  const cap = (i: number) => {
    const r = sites[i],
      cfg = p.sites[i]
    if (r.down || (mode === 0 && i > 0)) return 0
    const base =
      Math.max(0, (cfg.zones - Number(r.zone)) * cfg.servers - Number(r.crash)) * cfg.rate
    const factor = r.scaled ? 1.5 : r.ready ? 1 : mode === 3 ? 0.25 : mode === 4 ? 1 : 0
    return Math.floor((base * factor * (r.overload ? 0.25 : 1)) / 10)
  }
  const healthy = (i: number) => connected(i) && !sites[i].broken
  const credits = () =>
    p.sites.reduce((v, c, i) => {
      const r = sites[i]
      if (i && mode === 0) return v
      const cost = r.scaled ? 8 : r.ready || mode >= 4 ? 5 : mode === 3 ? 3 : 0
      return (
        v +
        cost * c.servers * c.zones +
        (mode === 1 && i && !r.ready ? 3 : 25 + 8 * Math.ceil(c.bandwidth / 500))
      )
    }, 0)
  const copy = (i: number, k: number) => {
    const r = sites[i]
    if (r.log.has(k)) return
    r.log.add(k)
    r.records += batches[k].size
    r.copied += batches[k].size
  }
  function gap(i: number) {
    const r = sites[i]
    if (r.records === confirmed) return 0
    const first = batches.findIndex((_, j) => !r.log.has(j))
    return first < 0 ? 0 : 1 + batches.at(-1)!.at - batches[first].at
  }
  const backupCount = () => (backup < 0 ? 0 : batches[backup].first + batches[backup].size)
  function restore(i: number) {
    if (backup < 0) {
      log(i, 'No backup available')
      return
    }
    for (let k = 0; k <= backup; k++) copy(i, k)
    log(i, 'Restored snapshot · ' + backupCount() + ' orders')
  }
  const pulling = new Set<number>()
  // Only surviving copies or the last independent snapshot can supply a missing batch.
  function replicate(i: number, repair: boolean) {
    const r = sites[i],
      cfg = p.sites[i]
    if (
      !healthy(i) ||
      (!repair && (r.frozen || mode < 2 || i === writer)) ||
      r.records === confirmed
    )
      return
    let allowance = Math.max(1, Math.floor((cfg.bandwidth * (r.throttle ? 0.1 : 1)) / 10))
    for (let k = 0; k < batches.length && allowance > 0; k++) {
      if (r.log.has(k)) continue
      const b = batches[k]
      if (!repair && b.at + cfg.delay > t) break
      const source = repair
        ? sites.some((s, j) => j !== i && healthy(j) && s.log.has(k)) || k <= backup
        : healthy(writer) && sites[writer].log.has(k)
      if (!source) continue
      if (r.partial?.batch !== k) r.partial = { batch: k, count: 0 }
      const moved = Math.min(allowance, b.size - r.partial.count)
      r.partial.count += moved
      allowance -= moved
      if (r.partial.count < b.size) break

      r.partial = undefined
      copy(i, k)
    }
  }
  function promote(i: number, safe: boolean) {
    if (!healthy(i) || !cap(i) || sites[i].broken) return false
    if (safe && (sites[i].records !== confirmed || !majority())) return false
    if (i === writer) {
      sites[i].fenced = false
      return true
    }
    const old = writer,
      missing = confirmed - sites[i].records
    maxGap = Math.max(maxGap, gap(i))
    maxMissing = Math.max(maxMissing, missing)
    if (!safe && sites[old].cut && !sites[old].down && !sites[old].fenced) {
      split = old
      log(old, 'Two writers · both sides can sell H12')
    } else {
      sites[old].fenced = true
      split = -1
    }
    writer = i
    sites[i].fenced = false
    sites[i].ready = true
    if (i === 0) {
      failbacks++
      if (safe) {
        ramp = t
        oldRoute = old
        log(i, 'Gradual return · 10 seconds')
      }
    } else failovers++
    log(i, 'Promoted ' + city(i) + ' · ' + missing + ' missing at switch')
    return true
  }
  function begin(i: number, safe: boolean, home = false, instant = false) {
    if (!connected(i)) {
      log(i, 'Target unreachable')
      return
    }
    const wait = instant || sites[i].ready ? 0 : [0, 180, 100, 50, 20, 0][mode]
    transfer = { target: i, due: t + wait, safe, home }
    if (mode === 1 && !sites[i].ready) restore(i)
    log(
      i,
      (home ? 'Failback' : 'Promotion') + ' started · ' + (safe ? 'verify copies' : 'fast switch'),
    )
  }
  function apply({ site: i, kind }: RegionAction) {
    const r = sites[i]
    log(i, kind)
    switch (kind) {
      case 'Regional blackout':
        r.down = true
        break
      case 'Double blackout':
        r.down = true
        sites[(i + 1) % n].down = true
        break
      case 'Network partition':
        r.cut = true
        break
      case 'Server crash':
        r.crash = true
        break
      case 'Zone outage':
        r.zone = true
        break
      case 'Freeze replication':
        r.frozen = true
        break
      case 'Throttle replication':
        r.throttle = true
        break
      case 'Corrupt database':
        r.records = 0
        r.log.clear()
        r.broken = true
        r.partial = undefined
        break
      case 'Break backups':
        backupBroken = true
        break
      case 'Misroute DNS':
        manualRoute = i
        break
      case 'Overload standby':
        r.overload = true
        break
      case 'Split-brain':
        if (i !== writer && healthy(i)) {
          split = i
          r.fenced = false
        }
        break
      case 'Premature failback':
        if (guard !== undefined && t > guard) break
        begin(0, false, true, true)
        break
      case 'Restore region':
        Object.assign(r, {
          down: false,
          cut: false,
          frozen: false,
          throttle: false,
          zone: false,
          crash: false,
          overload: false,
        })
        if (i === writer) backupBroken = false
        if (manualRoute === i) manualRoute = -1
        break
      case 'Fence writes':
        r.fenced = true
        if (split === i) split = -1
        break
      case 'Promote now':
        begin(i, false, false, true)
        break
      case 'Promote safely':
        begin(i, true)
        break
      case 'Sync missing records':
        r.frozen = false
        r.broken = false
        pulling.add(i)
        break
      case 'Restore backup':
        if (backup >= 0) {
          r.broken = false
          restore(i)
        } else log(i, 'No backup available')
        break
      case 'Scale up':
        r.ready = true
        r.scaled = true
        break
      case 'Redirect traffic':
        manualRoute = i
        break
      case 'Browse only':
        paused = true
        break
      case 'Resume checkout':
        paused = false
        manualRoute = -1
        break
      case 'Reconcile payments':
        refunds = duplicates
        break
      case 'Start failback':
        canReturn = true
        begin(0, true, true)
        break
      case 'Abort failback':
        canReturn = false
        if (transfer?.home) transfer = undefined
        break
      case 'Resolve conflict':
        if (split >= 0) sites[split].fenced = true
        split = -1
        unresolved = 0
        break
    }
  }
  const known = p.sites.map(() => true),
    badSince = p.sites.map(() => -1)
  let lastRoute = 0,
    routeChanged = -10000,
    priorRoute = 0
  const dist = (a: number, b: number) =>
    a === b
      ? 15
      : Math.round(
          30 + Math.abs([73, 104, 9, -77, -47, 151][a] - [73, 104, 9, -77, -47, 151][b]) * 0.85,
        )
  const demand = Array.from({ length: end }, (_, i) =>
    custom
      ? custom.counts[i % 10]
      : Math.floor(((i + 1) * p.people) / end) - Math.floor((i * p.people) / end),
  )
  let load = sites.map(() => 0),
    sent = sites.map(() => 0),
    paths = sites.map(() => sites.map(() => 0))
  function snapshot() {
    const masks = new Uint8Array(batches.length)
    let stranded = 0,
      lost = 0,
      risk = 0
    for (let k = 0; k < batches.length; k++) {
      let online = 0
      for (let i = 0; i < n; i++)
        if (sites[i].log.has(k)) {
          masks[k] |= 1 << i
          if (healthy(i)) online++
        }
      if (k > backup && online < 2) risk += batches[k].size
      if (!online && k > backup) {
        if (masks[k]) stranded += batches[k].size
        else lost += batches[k].size
      }
    }
    return {
      t,
      writer,
      split,
      paused,
      masks,
      confirmed,
      served,
      browsed,
      people,
      wanted,
      dropped,
      duplicates,
      refunds,
      conflicts,
      unresolved,
      stranded,
      lost,
      risk,
      maxGap,
      maxMissing,
      credits: credits(),
      lastRoute,
      backup: backupCount(),
      transfer: transfer ? { ...transfer } : undefined,
      down: outAt < 0 ? 0 : t - outAt,
      unavailable: outAt >= 0,
      longest: Math.max(longest, outAt < 0 ? 0 : t - outAt),
      paths,
      sites: sites.map((s, i) => ({
        records: s.records,
        lag: gap(i),
        down: s.down,
        cut: s.cut,
        broken: s.broken,
        fenced: s.fenced,
        ready: s.ready,
        frozen: s.frozen,
        throttle: s.throttle,
        overload: s.overload,
        known: known[i],
        zone: s.zone,
        crash: s.crash,
        scaled: s.scaled,
        cap: cap(i),
        load: load[i],
        sent: sent[i],
        copied: s.copied,
      })),
    }
  }
  for (t = 0; t <= end; t++) {
    for (const s of sites) s.copied = 0
    for (const a of input.actions) if (a.at === t) apply(a)
    const safe = protect()
    if (guard !== undefined && t === guard + 1) {
      log(writer, 'Guard enabled · verify before switching')
      if (transfer) transfer.safe = true
      pulling.add(writer)
      canReturn = true
    }
    for (let i = 0; i < n; i++) {
      const good = healthy(i) && (!sites[i].ready || cap(i) > 0)
      if (good) {
        badSince[i] = -1
        known[i] = true
      } else {
        if (badSince[i] < 0) badSince[i] = t
        if (known[i] && t - badSince[i] >= p.checks * 10) {
          known[i] = false
          log(i, 'Health check failed')
        }
      }
    }
    if (safe && sites[writer].cut) sites[writer].fenced = true
    if (safe && split >= 0) {
      sites[split].fenced = true
      split = -1
      log(writer, 'Competing writer fenced')
    }
    if (transfer && !connected(transfer.target)) {
      log(transfer.target, 'Recovery interrupted')
      transfer = undefined
    }
    if (auto() && !transfer && !known[writer] && mode > 0) {
      const candidate = sites.findIndex((_, i) => i !== writer && healthy(i))
      if (candidate >= 0) begin(candidate, safe)
    }
    if (auto() && canReturn && !transfer && writer !== 0 && healthy(0) && t >= 600)
      begin(0, true, true)
    for (let i = 0; i < n; i++) {
      const repair = pulling.has(i) || !!(transfer?.target === i && transfer.safe)
      replicate(i, repair)
      if (pulling.has(i) && sites[i].records === confirmed) pulling.delete(i)
    }
    if (transfer && t >= transfer.due) {
      const i = transfer.target
      sites[i].ready = true
      if (promote(i, transfer.safe)) transfer = undefined
    }
    const r = sites[writer]
    if (
      safe &&
      r.fenced &&
      healthy(writer) &&
      majority() &&
      r.records === confirmed &&
      !transfer &&
      auto() &&
      input.actions.some((a) => a.at === t && a.site === writer && a.kind === 'Restore region')
    )
      r.fenced = false
    if (
      mode > 0 &&
      !backupBroken &&
      healthy(writer) &&
      t % (p.backup * 10) === 0 &&
      confirmed &&
      r.records === confirmed
    )
      backup = batches.length - 1
    const partner = sites.findIndex(
      (s, i) => i !== writer && mode >= 2 && healthy(i) && !s.frozen && s.records === confirmed,
    )
    const canWrite =
      !paused &&
      healthy(writer) &&
      cap(writer) > 0 &&
      !r.fenced &&
      (!safe || (majority() && r.records === confirmed)) &&
      (!p.sync || partner !== -1)
    const primary = manualRoute >= 0 ? manualRoute : writer
    if (lastRoute !== primary) {
      priorRoute = lastRoute
      lastRoute = primary
      routeChanged = t
    }
    load = sites.map(() => 0)
    sent = sites.map(() => 0)
    paths = sites.map(() => sites.map(() => 0))
    const total = demand[t] ?? 0,
      orders = Math.floor((people + total) / 4) - Math.floor(people / 4)
    const retry = lesson === 4 && t >= 250 && t < 700
    const available = sites
      .map((s, i) => i)
      .filter((i) => known[i] && cap(i) > 0 && (sites[i].ready || p.degrade || i === primary))
    const capacity = sites.map((s, i) => cap(i))
    function route(source: number, j: number) {
      if (manualRoute >= 0) return manualRoute
      if (
        writer === 0 &&
        t - ramp < 100 &&
        healthy(oldRoute) &&
        j % 100 >= 10 + Math.floor((t - ramp) * 0.9) &&
        load[oldRoute] < capacity[oldRoute]
      )
        return oldRoute
      if (
        t - routeChanged < p.ttl * 10 &&
        (j * 13 + t) % Math.max(1, p.ttl * 10) >= t - routeChanged
      )
        return priorRoute
      if (!available.length) return primary
      const candidates = available.filter((i) => load[i] < capacity[i])
      const pool = candidates.length ? candidates : available
      if (p.route === 'Weighted') {
        let pick =
          (j * 37 + t * 13) %
          Math.max(
            1,
            pool.reduce((a, i) => a + p.sites[i].weight, 0),
          )
        return pool.find((i) => (pick -= p.sites[i].weight) < 0) ?? primary
      }
      const score = (i: number) => {
        const delay = dist(source, i) + p.sites[i].delay * 10
        switch (p.route) {
          case 'Geographical':
            return dist(source, i)
          case 'Latency':
            return delay
          case 'Capacity-aware':
            return load[i] / capacity[i]
          case 'Data-aware':
            return confirmed - sites[i].records + (i === writer ? 0 : 0.5)
          case 'Health-aware':
            return i === primary ? 0 : 1
          default:
            return delay + (200 * load[i]) / capacity[i] + (sites[i].records < confirmed ? 25 : 0)
        }
      }
      return pool.reduce((a, b) => (score(a) <= score(b) ? a : b))
    }
    let accepted = 0
    for (let j = 0; j < total; j++) {
      const buy = j < orders,
        src = (people + j) % n
      const i = route(src, people + j)
      paths[src][i]++
      sent[i]++
      if (!buy) browsed++
      if (!healthy(i) || load[i] >= capacity[i] || (!buy && !p.degrade && !canWrite)) continue
      load[i]++
      if (!buy) {
        served++
        latency += dist(src, i) + p.sites[i].delay * 10
      } else if (canWrite && accepted < capacity[writer]) accepted++
    }
    people += total
    wanted += orders
    const outage =
      !canWrite || !healthy(primary) || !capacity[primary] || (orders > 0 && accepted === 0)
    if (t < end && outage) {
      if (outAt < 0) {
        outAt = t
        log(writer, 'Checkout interrupted')
      }
      downtime++
    } else if (outAt >= 0 && t < end) {
      longest = Math.max(longest, t - outAt)
      windows.push({ from: outAt, to: t, recovered: true })
      log(writer, 'Checkout resumed')
      outAt = -1
    }
    if (retry) pendingRetry += orders - accepted
    if (pendingRetry && canWrite && accepted > 0) {
      const taken = Math.min(pendingRetry, Math.max(0, capacity[writer] - accepted))
      pendingRetry -= taken
      accepted += taken
      replayed += taken
    }
    if (accepted) {
      const k = batches.length
      batches.push({ first: confirmed, at: t, size: accepted, origin: writer })
      if (asha < 0 && t >= 240) {
        asha = confirmed
        log(writer, 'Asha confirmed · BR-1042')
      }
      confirmed += accepted
      copy(writer, k)
      if (p.sync) copy(partner, k)
      // In the sale each additional group of 100 confirmations loses one receipt
      // response. That customer retries against the current regional payment API.
      if (lesson === 4) {
        const repeated = Math.floor(confirmed / 100) - Math.floor((confirmed - accepted) / 100)
        if (!p.dedupe && !(guard !== undefined && t > guard)) duplicates += repeated
      }
    }
    if (split >= 0 && !sites[split].down && !sites[split].fenced && accepted) {
      if (!splitTicks) {
        conflicts++
        unresolved++
        log(split, 'Conflicting confirmation · H12')
      }
      splitTicks++
    }
    dropped = wanted - confirmed
    peakCredits = Math.max(peakCredits, credits())
    frames.push(snapshot())
  }
  if (outAt >= 0) {
    longest = Math.max(longest, end - outAt)
    windows.push({ from: outAt, to: end, recovered: false })
  }
  const final = frames[end],
    availability = (100 * served) / Math.max(1, browsed)
  const safeFinish =
    final.lost === 0 &&
    !final.stranded &&
    !final.unavailable &&
    final.sites[writer].records === confirmed &&
    !conflicts &&
    !duplicates &&
    !maxMissing
  const won =
    !input.free &&
    !custom &&
    safeFinish &&
    failovers > 0 &&
    longest <= Math.min(p.rto, 15) * 10 &&
    maxGap <= p.rpo * 10 &&
    peakCredits <= Math.min(p.budget, 650) &&
    (lesson !== 3 || (failbacks > 0 && writer === 0)) &&
    (lesson !== 4 || (failovers >= 2 && availability >= 99 && dropped === 0))
  const stats = {
    won,
    availability,
    confirmed,
    people,
    browsed,
    served,
    wanted,
    dropped,
    replayed,
    duplicates,
    refunds,
    conflicts,
    unresolved,
    failovers,
    failbacks,
    writer,
    longest,
    downtime,
    maxGap,
    maxMissing,
    lost: final.lost,
    stranded: final.stranded,
    peakCredits,
    latency: Math.round(latency / Math.max(1, served)),
    recovered: outAt < 0,
  }
  return { input, frames, batches, asha, events, stats, windows }
}
export type RegionResult = ReturnType<typeof simulateRegions>
export type Frame = RegionResult['frames'][number]
