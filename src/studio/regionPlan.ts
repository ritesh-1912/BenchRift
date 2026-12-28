export const cities = [
  ['Mumbai', 'BOM', 72.88, 19.08],
  ['Singapore', 'SIN', 103.85, 1.29],
  ['Frankfurt', 'FRA', 8.68, 50.11],
  ['Virginia', 'IAD', -77.49, 38.98],
  ['São Paulo', 'GRU', -46.63, -23.55],
  ['Sydney', 'SYD', 151.21, -33.87],
] as const
export const city = (i: number) => cities[i][0]
export const time = (v: number) => (v / 10).toFixed(1) + ' s'
export const fmt = (v: number) => v.toLocaleString('en-US')
export const end = 900
export const architectures = [
  'Single region',
  'Backup and restore',
  'Pilot light',
  'Warm standby',
  'Hot standby',
  'Active-active',
] as const
export const descriptions = [
  'Only Mumbai runs. Wait for it to return after a blackout.',
  'Start from a periodic snapshot. Restoring a site takes 18 seconds.',
  'A replica stays online. Starting the rest of the site takes 10 seconds.',
  'A smaller service stays ready. Scaling it up takes 5 seconds.',
  'Full standby capacity is ready in 2 seconds.',
  'All sites serve traffic. One elected database accepts checkout writes.',
]
export const routes = [
  'Geographical',
  'Latency',
  'Weighted',
  'Health-aware',
  'Capacity-aware',
  'Data-aware',
  'Hybrid',
] as const
export const lessons = [
  [
    'The Continental Blackout',
    'Restore checkout in 15 s with every confirmed order intact.',
    300,
    'Mumbai is unreachable. Inspect Singapore before promoting it. Frankfurt may have the missing orders.',
  ],
  [
    'The Missing Continent',
    'Recover H12 before reopening checkout. Leave no gap at promotion.',
    280,
    'Singapore stopped copying at 18 s. Open the Order passport to find another copy of BR-1042.',
  ],
  [
    'The Divided World',
    'Keep one writer during a partition and prevent conflicting bookings.',
    270,
    'Mumbai is alive but isolated. A disconnected writer must lose permission before the other side starts selling.',
  ],
  [
    'The Dangerous Comeback',
    'Return writes to Mumbai only after it has caught up.',
    590,
    'Mumbai is about to return with old data. Compare its records with the current writer before switching back.',
  ],
  [
    'Black Friday · The Global Meltdown',
    'Survive two blackouts within 15 s each, serve 99% of browsing and stay within 650 credits.',
    300,
    'Singapore fails next. Leave headroom for a second move and check the backup copies.',
  ],
] as const
export const faults = [
  'Server crash',
  'Zone outage',
  'Regional blackout',
  'Network partition',
  'Freeze replication',
  'Throttle replication',
  'Corrupt database',
  'Break backups',
  'Misroute DNS',
  'Overload standby',
  'Split-brain',
  'Premature failback',
  'Restore region',
  'Double blackout',
] as const
export const remedies = [
  'Fence writes',
  'Promote now',
  'Promote safely',
  'Sync missing records',
  'Restore backup',
  'Scale up',
  'Redirect traffic',
  'Browse only',
  'Resume checkout',
  'Reconcile payments',
  'Start failback',
  'Abort failback',
  'Resolve conflict',
] as const
export const options = [...faults, ...remedies] as const
export type RegionAction = { at: number; site: number; kind: (typeof options)[number] }
export const bounds = {
  checks: [1, 8, 1],
  ttl: [0, 15, 1],
  backup: [2, 30, 1],
  rto: [5, 40, 1],
  rpo: [0, 15, 1],
  budget: [100, 1000, 10],
  people: [1000, 100000, 1000],
}
export const localBounds = {
  zones: [1, 3, 1],
  servers: [1, 8, 1],
  rate: [100, 500, 50],
  delay: [1, 12, 1],
  bandwidth: [50, 1000, 50],
  weight: [0, 100, 5],
}
type Region = Record<keyof typeof localBounds, number>
export type RegionalPolicy = Record<keyof typeof bounds, number> & {
  architecture: (typeof architectures)[number]
  route: (typeof routes)[number]
  sites: Region[]
  sync: boolean
  auto: boolean
  safe: boolean
  returnHome: boolean
  dedupe: boolean
  degrade: boolean
}
export type RegionPlan = {
  lesson: number
  p: RegionalPolicy
  actions: RegionAction[]
  guard?: number
  free?: boolean
  custom?: { name: string; counts: number[] }
  drill?: number
}
function bounded(value: object, spec: Record<string, number[]>) {
  const obj = value as Record<string, number>
  return (
    !!obj &&
    Object.entries(spec).every(
      ([k, [lo, hi, step]]) =>
        Number.isInteger(obj[k]) && obj[k] >= lo && obj[k] <= hi && (obj[k] - lo) % step === 0,
    )
  )
}
export function validRegional(p: RegionalPolicy) {
  return (
    !!p &&
    architectures.includes(p.architecture) &&
    routes.includes(p.route) &&
    [p.auto, p.safe, p.sync, p.returnHome, p.dedupe, p.degrade].every(
      (x) => typeof x === 'boolean',
    ) &&
    bounded(p, bounds) &&
    Array.isArray(p.sites) &&
    [4, 6].includes(p.sites.length) &&
    p.sites.every((r) => bounded(r, localBounds))
  )
}
export function regionalPlan(lesson = 0, level = 0): RegionPlan {
  const safe = level === 2,
    finale = lesson === 4,
    home = lesson === 3
  const p: RegionalPolicy = {
    architecture: finale && safe ? 'Active-active' : level === 1 ? 'Hot standby' : 'Warm standby',
    route: safe ? 'Hybrid' : level ? 'Capacity-aware' : 'Geographical',
    checks: 3,
    ttl: safe ? 0 : 4,
    backup: 10,
    rto: 15,
    rpo: 0,
    budget: 650,
    people: finale ? 100000 : 4000,
    sync: safe || home,
    safe: safe || (home && level === 0),
    auto: lesson > 0 || level > 0,
    returnHome: home || safe,
    dedupe: safe,
    degrade: safe,
    sites: Array.from({ length: finale ? 6 : 4 }, (_, i) => ({
      zones: 3,
      servers: finale ? 4 : 2,
      rate: 150,
      delay: [1, 4, 1, 2, 3, 5][i],
      bandwidth: finale ? 800 : 200,
      weight: i === 0 ? 50 : 10,
    })),
  }
  const make = (at: number, site: number, kind: RegionAction['kind']) => ({ at, site, kind })
  const actions = [
    make(180, 1, 'Freeze replication'),
    make(250, 0, lesson === 2 ? 'Network partition' : 'Regional blackout'),
    make(600, 0, 'Restore region'),
    make(620, 1, 'Restore region'),
  ]
  if (home && !level) actions.push(make(601, 0, 'Premature failback'))
  if (finale)
    actions.push(
      make(370, 2, 'Throttle replication'),
      make(480, 1, 'Regional blackout'),
      make(700, 1, 'Restore region'),
    )
  return { lesson, p, actions: actions.filter((f) => !finale || f.at !== 620) }
}
