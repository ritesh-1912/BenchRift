import {
  cacheKind,
  controlKind,
  parseProject,
  problems,
  type Graph,
  type Part,
  type Load,
} from './graph.ts'

export const challenges = [
  ['The Perfect Storm', 'Keep checkout safe through six overlapping faults.', 42],
  [
    'Death by a Thousand Cuts',
    'Find the small delays that combine to break the latency target.',
    55,
  ],
  ['The Domino Experiment', 'Stop database errors from feeding a retry storm.', 36],
  ['The Unknown Enemy', 'Use customer traces and metrics to identify the hidden fault.', 43],
  [
    'Black Friday · Survival Mode',
    'Keep 100,000 customers safe across three consecutive seeds.',
    77,
  ],
] as const
export const shields = {
  breaker: 'Circuit breaker',
  budget: 'Retry budget',
  backoff: 'Exponential backoff',
  limit: 'Rate limiting',
  scale: 'Auto scaling',
  replicas: 'Read replicas',
  fallback: 'Cache fallback',
  buffer: 'Message queue',
  dedupe: 'Deduplication',
  failover: 'Automatic failover',
  degrade: 'Graceful degradation',
}
export const notes = {
  breaker: 'Pause database reads for two seconds after too many failures.',
  budget: 'Cap retries against fresh arrivals each second.',
  backoff: 'Wait two then four seconds between attempts.',
  limit: 'Reject excess traffic before it reaches the API.',
  scale: 'Add two API copies after two busy seconds.',
  replicas: 'Send product reads to a second database.',
  fallback: 'Serve a saved product page while the cache is cold.',
  buffer: 'Hold overflow for up to two seconds.',
  dedupe: 'Reuse a payment key across repeated attempts.',
  failover: 'Keep a synchronous standby ready for a region or database outage.',
  degrade: 'Offer a basic catalogue if a dependency fails. Purchases still need checkout.',
}
export type Shield = keyof typeof shields
export const keys = Object.keys(shields) as Shield[]
export const settings = {
  api: [1, 6, 1, 'API copies'],
  db: [50, 1000, 50, 'Database capacity / s'],
  threshold: [5, 100, 5, 'Breaker threshold %'],
  retry: [0, 100, 5, 'Retry allowance %'],
  rate: [100, 3000, 100, 'Admission limit / s'],
  stop: [0, 95, 5, 'Abort below success %'],
  success: [90, 100, 1, 'Success target %'],
  latency: [100, 1500, 50, 'P95 target in ms'],
  recovery: [1, 30, 1, 'Recovery target in s'],
  credits: [200, 1000, 10, 'Credit limit'],
} as const
export type Policy = Record<Shield, boolean> & Record<keyof typeof settings, number>
export function policy(protectedMode = false): Policy {
  return {
    ...Object.fromEntries(keys.map((k) => [k, protectedMode])),
    api: 3,
    db: 400,
    threshold: 30,
    retry: 10,
    rate: 1800,
    stop: 0,
    success: 99,
    latency: 500,
    recovery: 15,
    credits: 650,
  } as Policy
}
export const kinds = [
  'Traffic surge',
  'Cache outage',
  'Slow queries',
  'Network delay',
  'Server crash',
  'Regional outage',
  'Capacity cut',
  'Database outage',
  'Packet loss',
  'Pause consumers',
  'Duplicate delivery',
  'Application errors',
  'Zone outage',
  'Expire entries',
  'Connection exhaustion',
  'Disconnect service',
  'Traffic ramp',
  'Hot traffic',
  'Restart server',
] as const
export type Fault = {
  kind: (typeof kinds)[number]
  target: string
  start: number
  duration: number
  radius: number
  power: number
  on: boolean
}
export type Plan = {
  lesson: number
  seed: number
  p: Policy
  faults: Fault[]
  custom?: { g: Graph; load: Load }
  free?: boolean
  actions: { at: number; p: Policy }[]
}
export const dbKind = (n: Part) => n.kind === 'db' || n.kind === 'sharded'
export const ingress = (k: Fault['kind']) =>
  ['Traffic surge', 'Traffic ramp', 'Hot traffic'].includes(k)
export function allows(k: Fault['kind'], n: Part) {
  if (controlKind(n.kind) || n.kind === 'reply') return false
  if (ingress(k)) return n.kind === 'client'
  if (k === 'Cache outage' || k === 'Expire entries') return cacheKind(n.kind)
  if (k === 'Slow queries' || k === 'Database outage' || k === 'Connection exhaustion')
    return dbKind(n)
  if (k === 'Pause consumers' || k === 'Duplicate delivery')
    return ['queue', 'worker'].includes(n.kind)
  if (['Server crash', 'Zone outage', 'Restart server'].includes(k))
    return ['api', 'worker'].includes(n.kind)
  if (k === 'Capacity cut') return dbKind(n) || ['api', 'worker', 'queue'].includes(n.kind)
  return n.kind !== 'client'
}
export function strength(k: Fault['kind']): [string, number, number, number] | undefined {
  if (k === 'Traffic surge' || k === 'Traffic ramp') return ['Multiplier', 2, 5, 5]
  if (k === 'Slow queries' || k === 'Network delay')
    return ['Extra delay (ms)', 25, 1500, k === 'Slow queries' ? 500 : 250]
  if (k === 'Server crash') return ['Servers offline', 1, 6, 2]
}
export function fault(
  kind: Fault['kind'],
  target: string,
  start: number,
  duration = 20,
  radius = 100,
  power = strength(kind)?.[3] ?? 1,
): Fault {
  return { kind, target, start, duration: Math.min(duration, 120 - start), radius, power, on: true }
}
const component = (id: string, kind: Part['kind'], name: string, rate = 500): Part => ({
  id,
  kind,
  name,
  rate,
  x: 0,
  y: 0,
  buffer: 500,
  hits: 90,
  outage: false,
})
export const store: Graph = {
  name: 'Sneaker sale',
  parts: [
    component('client', 'client', 'Shoppers'),
    component('api', 'api', 'API pool'),
    component('edge', 'gateway', 'Gateway'),
    component('cache', 'cache', 'Price cache'),
    component('orders', 'queue', 'Checkout'),
    component('db', 'db', 'Database', 400),
    component('reply', 'reply', 'Responses'),
  ],
  wires: [
    { from: 'client', to: 'api', port: 'out' },
    { from: 'api', to: 'edge', port: 'out' },
    { from: 'edge', to: 'cache', port: 'catalog' },
    { from: 'edge', to: 'orders', port: 'checkout' },
    { from: 'cache', to: 'reply', port: 'hit' },
    { from: 'cache', to: 'db', port: 'miss' },
    { from: 'orders', to: 'db', port: 'out' },
    { from: 'db', to: 'reply', port: 'out' },
  ],
}
export function chaosPlan(lesson = 0, seed = 42, custom?: Plan['custom']): Plan {
  const g = custom?.g ?? store
  let state = seed
  const roll = (max: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return Math.floor((state / 4294967296) * max)
  }
  roll(100)
  const surge = fault('Traffic surge', 'client', 10, 80)
  let faults = [
    surge,
    fault('Cache outage', 'cache', 20, 70),
    fault('Slow queries', 'db', 30, 62, 100, 300),
    fault('Network delay', 'edge', 40, 54, 70, 230),
    fault('Server crash', 'api', 50, 46),
    fault('Regional outage', 'api', 75, 23),
  ]
  if (lesson === 1)
    faults = [
      surge,
      fault('Expire entries', 'cache', 18, 56, 30),
      fault('Slow queries', 'db', 24, 60, 85, 260),
      fault('Network delay', 'edge', 35, 55, 70, 190),
      fault('Application errors', 'api', 46, 35, 3),
    ]
  if (lesson === 2)
    faults = [
      surge,
      fault('Database outage', 'db', 28, 14),
      fault('Capacity cut', 'db', 42, 20, 65),
    ]
  if (lesson === 3)
    faults = [
      [
        fault('Packet loss', 'edge', 24, 48, 48),
        fault('Cache outage', 'cache', 24, 48),
        fault('Database outage', 'db', 24, 48),
        fault('Server crash', 'api', 24, 48),
        fault('Pause consumers', 'orders', 24, 48),
      ][roll(5)],
      surge,
    ]
  if (lesson === 4)
    faults = [
      surge,
      ...faults
        .slice(1)
        .map((f) => ({ ...f, start: f.start + roll(9) - 4, radius: 80 + roll(21) })),
      fault('Duplicate delivery', 'orders', 32 + roll(23), 20, 30),
      fault('Packet loss', 'edge', 23 + roll(25), 15, 2 + roll(4)),
    ]
  if (custom)
    faults = faults.flatMap((f) => {
      const n = g.parts.find((v) => allows(f.kind, v))
      return n ? [{ ...f, target: n.id }] : []
    })
  const p = policy()
  if (custom) p.api = 1
  return { lesson, seed, faults, p, custom, actions: [] }
}
const int = (v: number, a: number, b: number) => Number.isInteger(v) && v >= a && v <= b
export function validPolicy(p: Policy) {
  return (
    !!p &&
    keys.every((k) => typeof p[k] === 'boolean') &&
    (Object.keys(settings) as (keyof typeof settings)[]).every((k) => {
      const [a, b, s] = settings[k]
      return int(p[k], a, b) && (p[k] - a) % s === 0
    })
  )
}
export function validate(x: Plan) {
  const bad = () => {
    throw Error('Invalid experiment. Check the design, schedule and protection settings.')
  }
  if (
    !x ||
    !int(x.lesson, 0, 4) ||
    !int(x.seed, 1, 999999) ||
    !validPolicy(x.p) ||
    !Array.isArray(x.actions) ||
    x.actions.length > 24 ||
    x.actions.some((a) => !int(a.at, 0, 119) || !validPolicy(a.p)) ||
    !Array.isArray(x.faults) ||
    x.faults.length > 24
  )
    bad()
  if (x.custom) {
    const { load, g } = x.custom
    parseProject(JSON.stringify({ name: 'Chaos', version: 1, graphs: [g], load }))
    if (problems(g).length) bad()
  }
  const g = x.custom?.g ?? store
  for (const f of x.faults) {
    const v = strength(f.kind)
    if (
      !kinds.includes(f.kind) ||
      !g.parts.some((n) => n.id === f.target && allows(f.kind, n)) ||
      !int(f.start, 0, 119) ||
      !int(f.duration, 1, 120 - f.start) ||
      !int(f.radius, 1, 100) ||
      !int(f.power, v?.[1] ?? 1, v?.[2] ?? 1) ||
      typeof f.on !== 'boolean'
    )
      bad()
  }
  return x
}
export const fmt = (n: number) => n.toLocaleString('en-US')
export const clock = (n: number) =>
  [Math.floor(n / 60), n % 60].map((x) => String(x).padStart(2, '0')).join(':')
export const active = (f: Fault, t: number) => f.on && t >= f.start && t < f.start + f.duration
export function imported(json: string) {
  if (json.length > 300000) throw Error('Experiment is too large.')
  const obj = JSON.parse(json)
  if (obj?.model !== 'benchrift-chaos-1') throw Error('Choose an exported Chaos Lab experiment.')
  return { ...validate(obj.input), free: true }
}
