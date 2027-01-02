export const modes = ['Guided', 'Independent', 'Nightmare']
export const num = (n: number) => n.toLocaleString('en-US')
export const clock = (offset: number) =>
  new Date((8220 + offset) * 1000).toISOString().slice(11, 19)
export const labels = [
  'Restore workers',
  'Bandwidth · GB/s',
  'Disk · GB',
  'Log speed · ×',
  'Full every · days',
  'Incremental · minutes',
  'Log interval · seconds',
  'Retention · days',
  'Regions',
  'Restore test · days',
  'Immutable copies',
  'Standby',
]
export const options = [
  [2, 4, 8, 16],
  [1, 2, 4, 8],
  [512, 800, 1200],
  [10, 30, 60, 120],
  [1, 7, 30],
  [5, 15, 60, 1440],
  [5, 30, 300, 3600],
  [7, 30, 90, 365],
  [1, 2, 3],
  [1, 7, 30],
  [0, 1],
  [0, 1, 2],
]
export const defaults = [4, 2, 800, 60, 7, 60, 300, 7, 1, 30, 0, 0]
export const protection = [
  'Exclude maintenance writes',
  'Deduplicate by event ID',
  'Restore parent orders first',
  'Confirm refunds against ledger',
  'Fill log gaps from receipts',
]
export const methods = [
  'Order count',
  'Duplicate payments',
  'Financial balance',
  'Orphan payments',
  'Field comparison',
  'Missing refunds',
  'Incomplete transactions',
  'Checkpoint gaps',
]
export const drills = [
  'The Missing Link',
  'Silent Corruption',
  'The Lost Key',
  'The Empty Snapshot',
  'Regional Blackout',
  'The Slow Restore',
  'The Duplicate Replay',
  'The Forgotten Table',
  'The Expired History',
  'Everything Went Wrong',
]
export const limits = {
  contain: 5,
  vault: 29,
  point: 7200,
  setting: 113,
  restore: 0,
  guard: 4,
  replay: 0,
  verify: 0,
  advance: 0,
  abort: 0,
  drill: 10,
  year: 0,
}
export type Op = keyof typeof limits
export type Run = { t: number; mode: number; actions: { t: number; op: Op; v: number }[] }
export const initial: Run = { t: 0, mode: 0, actions: [] }
export function parse(raw: string): Run {
  if (raw.length > 60000) throw Error()
  const { t, mode, actions } = JSON.parse(raw)
  const valid = (v: number, max: number) => Number.isInteger(v) && v >= 0 && v <= max
  if (!valid(t, 1800) || !valid(mode, 2) || !Array.isArray(actions) || actions.length > 600)
    throw Error()
  let last = 0
  return {
    t,
    mode,
    actions: actions.map(({ t, op, v }: Run['actions'][number]) => {
      if (
        typeof op !== 'string' ||
        !Object.hasOwn(limits, op) ||
        !valid(v, limits[op]) ||
        !valid(t, 1800) ||
        t < last ||
        (op === 'setting' && options[Math.floor(v / 10)][v % 10] === undefined)
      )
        throw Error()
      last = t
      return { t, op, v }
    }),
  }
}
// Each entry points to the base required to rebuild it. The second full copy is off-site.
export function vault(mode: number) {
  return Array.from({ length: 30 }, (_, id) => {
    const day = 29 - id
    const full = id % 7 === 0 || id === 26
    const kind = id === 29 ? 'Snapshot' : full ? 'Full' : id === 27 ? 'Differential' : 'Incremental'
    const parent = full || id === 29 ? -1 : id - 1
    const remote = id === 26 || id === 27
    const at = id === 29 ? -30 : id === 27 ? -1020 : -1020 - day * 86400
    const fault =
      id === 23
        ? 'File missing'
        : id === 28
          ? 'Checksum failed'
          : id === 20
            ? 'Key unavailable'
            : mode && id === 16
              ? 'Empty file'
              : mode === 2 && !remote
                ? 'Region offline'
                : ''
    return {
      id,
      kind,
      at,
      remote,
      parent,
      day,
      fault,
      size: id === 29 ? 724 : full ? 680 : id === 27 ? 86 : 24,
    }
  })
}
export function chain(id: number, mode: number) {
  const files = vault(mode),
    path = []
  for (let i = id; i >= 0; i = files[i].parent) path.unshift(files[i])
  return path
}
export function quote(cfg: number[], id: number, mode: number, point: number) {
  const path = chain(id, mode),
    last = path[path.length - 1]
  const size = path.reduce((n, x) => n + x.size, 0)
  const seconds =
    Math.ceil(size / Math.min(cfg[0] * 0.5, cfg[1])) +
    Math.ceil(Math.max(0, point - last.at) / cfg[3])
  const issue =
    path.find((x) => x.fault)?.fault ||
    (last.at > point
      ? 'Backup newer than target'
      : point - last.at > 172800
        ? 'Required log segment expired'
        : cfg[2] < size
          ? 'Insufficient disk'
          : '')
  return {
    path,
    size,
    seconds,
    issue,
    cost: Math.round(seconds * (cfg[0] * 0.4 + cfg[1] * 0.8) + size * (last.remote ? 2 : 0.3)),
  }
}
export function policy(cfg: number[], target: number) {
  const [workers, band, disk, speed, full, inc, log, days, regions, test, locked, standby] = cfg
  const gb = Math.ceil(days * (680 / full + 32 + (1440 / inc) * 0.08) * regions)
  const cost = Math.round(
    gb * 1.8 +
      3000 * regions +
      30000 / test +
      locked * 2000 +
      standby * 32000 +
      band * 800 +
      workers * 200 +
      disk +
      speed * 20,
  )
  const rpo = Math.min(inc * 60, log)
  const seconds = Math.ceil(
    (680 + full * 32) / Math.min(band, workers * 0.5) / [1, 3, 10][standby] + (inc * 60) / speed,
  )
  const checks: [boolean, string][] = [
    [full <= 7 && days >= full * 2, 'Keep two full cycles, at most a week apart.'],
    [test === 1 && !!locked, 'Verify a protected copy daily.'],
    [regions >= 2 && test <= 7, 'Test access to an independent region weekly.'],
    [test <= 7 && days >= 30, 'Keep a month of tested restore points.'],
    [regions > 1 && standby > 0, 'Keep a warm or hot remote standby.'],
    [
      seconds <= target && disk >= 680 + full * 32,
      'Fit the chain on disk and restore inside the deadline.',
    ],
    [rpo <= 30 && inc <= 15, 'Limit log gaps to 30 s and increments to 15 min.'],
    [test === 1, 'Check table coverage every day.'],
    [days >= 30 && log <= 30, 'Keep 30 days of history with frequent logs.'],
  ]
  const tests = drills.map((name, i) => {
    const duration =
      seconds + Math.ceil([1, 0.2, 0.6, 0.4, 0.8, 1, 0.3, 0.1, 0.5, 1.5][i] * seconds)
    const [safe, lesson] = checks[i] ?? [
      checks.every((x) => x[0]),
      'Combine every safeguard with spare recovery capacity.',
    ]
    return { name, lesson, duration, pass: safe && duration <= target && disk >= 680 + full * 32 }
  })
  return { tests, cost, gb, seconds, rpo }
}
export function annual(cfg: number[], target: number) {
  const p = policy(cfg, target)
  let outages = 0,
    passes = 0,
    downtime = 0
  for (let day = 1; day <= 365; day++) {
    if (day % 9) continue
    const drill = p.tests[(day / 9 - 1) % 10]
    outages++
    const duration = Math.ceil(drill.duration * (1 + (day % 7) / 20))
    const pass = drill.pass && duration <= target && p.rpo <= 30
    if (pass) passes++
    downtime += pass ? duration : Math.max(duration, target * 2)
  }
  return { passes, outages, downtime, cost: p.cost * 12 }
}
