export const modes = ['Guided', 'Independent', 'Nightmare']
export const budgets = [800, 500, 350]
export const end = 246 // ten-second ticks, through 21:30
export const clock = (t: number) => new Date((74940 + t * 10) * 1000).toISOString().slice(11, 19)
export const gb = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 1 }) + ' GB'
export const num = (n: number) => n.toLocaleString('en-US')
export const names = [
  'Orders',
  'Payments',
  'Indexes',
  'App logs',
  'WAL',
  'Dead pages',
  'Temporary',
  'Backups',
]
export const baseline = [620, 280, 310, 245, 220, 145, 87, 40]
export const summary = [
  '2022 · 110 GB / 2023 · 125 GB / 2024 · 150 GB / 2025 · 135 GB / 2026 · 100 GB. Only the first two partitions meet the retention rule.',
  'Receipts are protected. Pausing capture turns shoppers away but prevents new payment gaps.',
  'Primary key 138 GB · order lookup 100 GB · campaign lookup 72 GB. The last index has no recent scans but supports festival traffic. Rebuild only with scratch space.',
  'Verbose request bodies fill the volume. Keep errors and rotate expired diagnostics.',
  'Write-ahead log. Replica C needs old changes. Catch up before recycling any of its history.',
  'An old report still sees earlier row versions. Cancel it before vacuuming. Reusable space stays inside this file.',
  'A sales report is spilling sorts to disk. Ending the report releases its temporary files.',
  'A local recovery copy. Verify a restore before considering any removal. The incident protects this backup.',
]
// duration in ticks, disk throughput demand, reserved GB and modeled credits
export const jobs = [
  ['Rotate logs', 6, 25, 0, 10],
  ['Cancel report', 2, 5, 0, 0],
  ['Catch up replica', 36, 35, 0, 30],
  ['Vacuum', 18, 30, 0, 10],
  ['Rewrite orders', 60, 65, 480, 60],
  ['Rebuild index', 24, 45, 72, 20],
  ['Copy archive', 51, 40, 0, 40],
  ['Emergency +256 GB', 30, 0, 0, 110],
  ['Standard +1 TB', 90, 0, 0, 180],
  ['Large +2 TB', 144, 0, 0, 280],
] as const
export const commands = [
  ['Keep errors', 'benchrift logs rotate-info'],
  ['Disable logging', 'benchrift logs off'],
  ['Pause checkout', 'benchrift checkout pause'],
  ['Queue orders', 'benchrift checkout queue'],
  ['Resume checkout', 'benchrift checkout resume'],
  ['Reconcile receipts', 'benchrift receipts reconcile'],
  ['Delete required WAL', 'benchrift simulate wal-loss'],
  ['Verify archive', 'benchrift archive verify'],
  ['Release partition', 'benchrift archive release'],
  ['Enable prevention', 'benchrift policy enable'],
  ['Inspect growth', 'benchrift storage audit'],
  ['Inspect WAL', 'benchrift replica status'],
] as const
export type Event = { at: number; op: number; arg: number }
export type Plan = { mode: number; seed: number; events: Event[] }
export const fresh = (): Plan => ({ mode: 0, seed: 1052, events: [] })
export const eventName = (e: Event) => (e.op < 10 ? jobs[e.op][0] : commands[e.op - 10][0])
export function parse(raw: string): Plan | null {
  try {
    if (raw.length > 32000) return null
    const p = JSON.parse(raw)
    if (
      ![0, 1, 2].includes(p.mode) ||
      !Number.isInteger(p.seed) ||
      p.seed < 1 ||
      p.seed > 999999 ||
      !Array.isArray(p.events) ||
      p.events.length > 120
    )
      return null
    let last = 0
    const events: Event[] = []
    for (const { at, op, arg } of p.events) {
      if (
        !Number.isInteger(at) ||
        at < last ||
        at > end ||
        !Number.isInteger(op) ||
        op < 0 ||
        op >= 10 + commands.length ||
        !Number.isInteger(arg) ||
        arg < 0 ||
        arg > 7
      )
        return null
      last = at
      events.push({ at, op, arg })
    }
    return { mode: p.mode, seed: p.seed, events }
  } catch {
    return null
  }
}
export type Task = { op: number; start: number; left: number; arg: number }
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
export const year = (arg: number) => 2022 + (arg % 2)
export const tier = (arg: number) => (arg % 4 < 2 ? 'Warm' : 'Cold')
export const partition = (arg: number) => (arg % 2 ? 125 : 110)
export const rows = (arg: number) => partition(arg) * 20
export function simulate(p: Plan) {
  const sizes = [...baseline]
  sizes[3] += [0, 40, 81][p.mode]
  let cap = 2048,
    log = 0,
    report = true,
    sync = false,
    reusable = 0,
    cost = 0,
    route = 0,
    queue = 0,
    turned = 0,
    gaps = 0,
    paid = 0,
    stored = 0,
    repaired = 0,
    fail = 0,
    damage = false,
    policy = false,
    archive = -1,
    verified = false,
    released = false,
    corrupt = false,
    firstFull = -1,
    stable = 0,
    peakIO = 0,
    seed = p.seed,
    idx = 0
  let tasks: Task[] = []
  const finished = new Set<number>(),
    messages: { t: number; text: string }[] = []
  const frames = []
  const scratch = () => sum(tasks.map((j) => jobs[j.op][3]))
  const free = () => Math.max(0, cap - sum(sizes) - scratch())
  for (let t = 0; t <= end; t++) {
    const note = (text: string) => messages.push({ t, text })
    const sale = t >= 66
    const demandIO = sale ? 48 : 30
    const load = demandIO + sum(tasks.map((j) => jobs[j.op][2]))
    if (t) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const incoming = (sale ? 860 : 420) + (seed % 61)
      const locked = tasks.some((j) => j.op === 4)
      const writes = free() >= 0.15 && !locked && !damage
      if (route === 1) turned += incoming
      else if (!writes && route === 2) {
        const accepted = Math.min(incoming, 12000 - queue)
        queue += accepted
        turned += incoming - accepted
      } else if (!writes) {
        paid += incoming
        gaps += incoming
        fail += incoming
      } else {
        const drain = Math.min(queue, 600)
        queue -= drain
        paid += incoming + drain
        stored += incoming + drain
      }
      const factor = route === 1 || !writes ? 0 : sale ? 1.6 : 1
      const reuse = Math.min(reusable, (0.4 * factor) / 6)
      reusable -= reuse
      sizes[5] -= reuse
      const delta = [
        0.4 * factor,
        0.2 * factor,
        0.1 * factor,
        log === 0 ? 3.8 : 0,
        sync ? 0 : 3.1 * factor,
        0,
        report ? 1.6 : 0,
        0,
      ].map((x) => x / 6)
      const scale = Math.min(1, free() / Math.max(0.000001, sum(delta)))
      delta.forEach((v, i) => (sizes[i] += v * scale))
      if (free() < 0.0001 && firstFull < 0) {
        firstFull = t
        note('Volume exhausted · protect new payments')
      }
      const speed = Math.min(1, 100 / load)
      const done = tasks.filter((j) => (j.left -= jobs[j.op][2] ? speed : 1) <= 0.000001)
      tasks = tasks.filter((j) => j.left > 0.000001)
      for (const j of done) {
        finished.add(j.op)
        switch (j.op) {
          case 0:
            sizes[3] = Math.min(45, sizes[3])
            break
          case 1:
            report = false
            sizes[6] = 0
            break
          case 2:
            sync = true
            sizes[4] = 32
            break
          case 3:
            reusable = sizes[5]
            break
          case 4:
            sizes[5] = 0
            reusable = 0
            break
          case 5:
            sizes[2] -= 24
            break
          case 6:
            archive = j.arg
            verified = false
            corrupt = p.mode === 2 || j.arg >= 4
            break
          default:
            cap += [256, 1024, 2048][j.op - 7]
        }
        note(jobs[j.op][0] + ' complete')
      }
    }
    while (p.events[idx]?.at === t) {
      const { op, arg } = p.events[idx++]
      if (op < 10) {
        const [name, duration, , space, price] = jobs[op]
        const reason =
          finished.has(op) || tasks.some((j) => j.op === op)
            ? 'Already scheduled or finished'
            : (op === 3 || op === 4) && report
              ? 'Cancel the long report first'
              : [3, 4, 5, 6].includes(op) &&
                  tasks.some((j) => [3, 4, 5, 6].includes(j.op) && (op === 4 || j.op === 4))
                ? 'Orders rewrite needs an exclusive lock'
                : op >= 7 &&
                    (tasks.some((j) => j.op >= 7) || [7, 8, 9].some((j) => finished.has(j)))
                  ? 'One expansion per incident'
                  : space > free()
                    ? 'Insufficient scratch space'
                    : cost + price > budgets[p.mode]
                      ? 'Over budget'
                      : ''
        if (reason) {
          note(name + ' blocked · ' + reason)
          continue
        }
        cost += price
        tasks.push({ op, arg, start: t, left: duration + (op >= 7 ? p.mode * 6 : 0) })
        note(name + ' started')
        continue
      }
      let result: string = commands[op - 10][0]
      switch (op) {
        case 10:
          log = 1
          break
        case 11:
          log = 2
          break
        case 12:
        case 13:
        case 14:
          route = (op - 11) % 3
          break
        case 15:
          if (free() < 1 || damage || tasks.some((j) => j.op === 4))
            result = 'Reconciliation blocked · restore writes first'
          else {
            stored += gaps
            repaired += gaps
            gaps = 0
          }
          break
        case 16:
          damage = true
          result = 'Recovery chain broken · rewind before this decision'
          break
        case 17:
          if (archive < 0 || released) result = 'No staged copy'
          else if (arg === 1) {
            corrupt = false
            verified = true
            result = 'Clean copy restored and verified'
          } else if (!corrupt && arg === 0) verified = true
          else result = 'Archive mismatch · source preserved'
          break
        case 18:
          if (!verified || released || archive < 0 || tasks.some((j) => j.op === 4))
            result = 'Release blocked · verify a restore and wait for locks'
          else {
            sizes[0] -= partition(archive)
            released = true
          }
          break
        case 19:
          policy = true
          break
      }
      note(result)
    }
    const growth = [0.4, 0.2, 0.1, log === 0 ? 3.8 : 0, sync ? 0 : 3.1, 0, report ? 1.6 : 0, 0]
    const writable = free() >= 0.15 && !damage && !tasks.some((j) => j.op === 4)
    for (const k of [0, 1, 2, 4]) growth[k] *= route === 1 || !writable ? 0 : sale ? 1.6 : 1
    if (reusable > 0) growth[0] = 0
    const io = demandIO + sum(tasks.map((j) => jobs[j.op][2]))
    peakIO = Math.max(peakIO, io)
    stable = writable && route === 0 && !gaps && !queue ? stable + 1 : 0
    frames.push({
      t,
      cap,
      sizes: [...sizes],
      growth,
      free: free(),
      scratch: scratch(),
      log,
      report,
      sync,
      reusable,
      cost,
      route,
      queue,
      turned,
      gaps,
      paid,
      stored,
      repaired,
      fail,
      damage,
      policy,
      archive,
      verified,
      released,
      corrupt,
      firstFull,
      stable,
      io,
      peakIO,
      latency: Math.round(32 + Math.max(0, io - 70) * 2 + Math.max(0, io - 100) * 5),
      writable,
      tasks: tasks.map((j) => ({ ...j })),
      finished: [...finished],
      notes: messages.length,
    })
  }
  return { frames, messages }
}
export type Frame = ReturnType<typeof simulate>['frames'][number]
export const settings = () => ({ days: 30, daily: 12, archive: 10, season: 20, threshold: 85 })
export function forecast(f: Frame, x: ReturnType<typeof settings>) {
  let used = f.cap - f.free,
    cap = f.cap,
    first = -1,
    extensions = 0
  const base = x.daily + (f.log === 0 ? 24 : 0) + (f.sync ? 0 : 32) + (f.report ? 8 : 0)
  const points = Array.from({ length: x.days + 1 }, (_, i) => {
    if (i) {
      used += base * (i % 7 === 0 ? 1 + x.season / 100 : 1)
      if (f.policy) {
        used -= Math.min(x.archive, x.daily)
        if (used >= (cap * x.threshold) / 100) {
          cap += 256
          extensions++
        }
      }
    }
    if (used >= cap && first < 0) first = i
    return { used, cap }
  })
  return { points, first, extensions }
}
export function review(p: Plan, f: Frame) {
  const events = p.events.filter((e) => e.at <= f.t)
  const checks = [
    [
      'Investigate growth and WAL',
      events.some((e) => e.op === 20) && events.some((e) => e.op === 21),
      100,
    ],
    ['Stop excess growth', f.log === 1 && !f.report && f.sync && !f.damage, 150],
    ['Protect customers', !f.gaps && !f.queue && f.stable >= 6, 150],
    ['Preserve every receipt', f.paid === f.stored && !f.damage && !f.gaps, 200],
    ['Complete maintenance', f.finished.some((x) => [3, 4].includes(x)) && !f.tasks.length, 100],
    ['Verify and release archive', f.verified && f.released, 100],
    ['Keep 15% free within budget', f.free >= 0.15 * f.cap && f.cost <= budgets[p.mode], 100],
    ['Enable lifecycle policy', f.policy, 100],
  ] as const
  const score =
    checks.reduce((s, [, pass, n]) => s + (pass ? n : 0), 0) -
    Math.min(150, Math.ceil((f.turned + f.fail) / 200))
  return { events, checks, score: Math.max(0, score), done: checks.every((x) => x[1]) }
}
