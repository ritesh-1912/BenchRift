import {
  cacheKind,
  controlKind,
  hubKind,
  part,
  problems,
  wire,
  type Graph,
  type Part,
} from '../studio/graph.ts'
import { ordered } from '../studio/engine.ts'
import { reads, type Scenario } from './cases.ts'

export function example(cached = false): Graph {
  const client = part('client', 0, 0, 'Customers'),
    api = part('api', 225, 0, 'API pool'),
    db = part('db', cached ? 670 : 450, cached ? 165 : 0),
    reply = part('reply', cached ? 900 : 675, 0),
    cache = part('cache', 450, 0, 'Read cache')
  api.rate = 1000
  db.rate = 500
  cache.hits = 90
  return {
    name: cached ? 'Cached reads' : 'Direct lookup',
    parts: [client, api, ...(cached ? [cache] : []), db, reply],
    wires: [
      wire(client, api),
      ...(cached
        ? [wire(api, cache), wire(cache, reply, 'hit'), wire(cache, db, 'miss')]
        : [wire(api, db)]),
      wire(db, reply),
    ],
  }
}
export const schemaDefaults = {
  unique: false,
  index: false,
  foreign: true,
  atomic: false,
  expiry: true,
}
export const fleetDefaults = {
  servers: 10,
  shards: 2,
  standby: false,
  guard: false,
  elastic: false,
}
export const protocols = (s: Scenario) => [
  ['GET', '/' + s.entity],
  ['GET', '/' + s.entity + '/{id}'],
  ['POST', '/' + s.action],
  ['POST', '/' + s.final],
  ['GET', '/' + s.action + '/{id}'],
  ['DELETE', '/' + s.action + '/{id}'],
]
export type Endpoint = { method: string; path: string }
export type Setup = {
  graph: Graph
  fleet: typeof fleetDefaults
  schema: typeof schemaDefaults
  dedupe: boolean
  apis: Endpoint[]
}
export function starter(s: Scenario): Setup {
  return {
    graph: example(),
    fleet: { ...fleetDefaults },
    schema: { ...schemaDefaults },
    dedupe: false,
    apis: protocols(s).map(([method, path]) => ({ method, path })),
  }
}
export function estimates(s: Scenario) {
  const r = reads(s)
  return [
    ['Read requests per second', r, s.audience + ' ÷ ' + s.seconds],
    ['Write attempts per second', s.writes, 'Use the write peak from Maya.'],
    ['Read servers at 70% load', Math.ceil(r / 1400), 'Round up ' + r + ' ÷ (2,000 × 0.70)'],
    [
      'Storage per day in GB',
      (s.writes * s.bytes * 86400) / 1e9,
      s.writes + ' × ' + s.bytes + ' bytes × 86,400 ÷ 1 billion',
    ],
    ['Outgoing bandwidth in MB/s', (r * s.kb) / 1000, r + ' × ' + s.kb + ' KB ÷ 1,000'],
    [
      '30-day downtime in minutes',
      Math.round(43200 * (100 - s.uptime) * 100) / 10000,
      '43,200 × (100 − ' + s.uptime + ') ÷ 100',
    ],
    ['Database reads at 90% hits', r * 0.1, r + ' × 0.1'],
    [
      'Queue growth per second',
      Math.max(0, s.writes - 4000),
      'Writes minus 4,000 processed per second, minimum zero.',
    ],
  ] as const
}
export function right(s: Scenario, values: string[], i: number) {
  const n = estimates(s)[i][1]
  return (
    values[i]?.trim() !== '' &&
    Number.isFinite(Number(values[i])) &&
    Math.abs(Number(values[i]) - n) <= n * 0.02
  )
}
export const isDb = (p: Part) => p.kind === 'db' || p.kind === 'sharded'
export function issues(g: Graph) {
  const list = problems(g)
  if (!g.parts.some(isDb)) list.push('Add durable storage for writes.')
  if (!g.parts.some((n) => n.kind === 'api' || n.kind === 'worker'))
    list.push('Add a server to process requests.')
  return list
}
export function contract(d: Setup, i: number) {
  const e = d.apis[i]
  return (
    !!e &&
    e.method === ['GET', 'GET', 'POST', 'POST', 'GET', 'DELETE'][i] &&
    /^\/[a-z0-9_-]+(\/[a-z0-9_-]+)*(\/\{id\})?$/i.test(e.path) &&
    e.path.endsWith('/{id}') === [1, 4, 5].includes(i) &&
    !d.apis.some((a, j) => j !== i && a.method === e.method && a.path === e.path)
  )
}
export const claims = (s: Scenario) => ({
  reads: reads(s),
  writes: s.writes,
  ms: s.ms,
  budget: s.budget,
  recovery: 15,
})
export type Claims = ReturnType<typeof claims>
export const signature = (d: Setup, c: Claims) =>
  JSON.stringify([
    d.graph.parts.map(({ x, y, name, ...n }) => n),
    d.graph.wires,
    d.fleet,
    d.schema,
    d.dedupe,
    d.apis,
    c,
  ])
type Batch = { read: number; write: number; stored: boolean; served: boolean; ms: number }
export function componentCost(n: Part, p: Setup['fleet'], billed = 1) {
  if (controlKind(n.kind)) return 0
  const db = isDb(n),
    cache = cacheKind(n.kind)
  return n.kind === 'api' || n.kind === 'worker'
    ? Math.ceil(p.servers * 5 * billed)
    : db
      ? Math.ceil(p.shards * 35 * billed)
      : cache
        ? 45
        : n.kind === 'client' || n.kind === 'reply'
          ? 0
          : 10
}
export function verify(s: Scenario, d: Setup, c: Claims, test: number) {
  const { graph: g, fleet: p } = d
  const issue = issues(g)[0]
  if (issue) throw Error(issue)
  const surge = test === 1,
    cut = test === 5
  const read = Math.max(c.reads, reads(s)) * (surge ? 5 : 1),
    write = Math.max(c.writes, s.writes)
  const scale = p.elastic && surge ? 5 : 1,
    workers = p.servers * scale,
    billed = 1 + (scale - 1) / 12
  const batches = new Map<string, Batch[]>()
  const rows: {
    name: string
    demand: number
    cap: number | null
    dropped: number
    id: string
    serviceMs: number
  }[] = []
  const times: { ms: number; read: number }[] = []
  let accepted = 0,
    completed = 0,
    badPath = false,
    cost = (p.standby ? 100 : 0) + (p.elastic ? 30 : 0)
  const hitCounts: Record<string, number> = {}
  for (const n of ordered(g)) {
    if (controlKind(n.kind)) continue
    const db = isDb(n),
      cache = cacheKind(n.kind)
    const jobs: Batch[] =
      n.kind === 'client'
        ? [{ read, write, served: false, stored: false, ms: 0 }]
        : (batches.get(n.id) ?? [])
    const demand = jobs.reduce((sum, b) => sum + b.read + b.write, 0)
    const cap = n.outage
      ? 0
      : n.kind === 'api'
        ? workers * n.rate * 2
        : db
          ? p.shards * n.rate * 10 * scale
          : n.kind === 'worker'
            ? workers * n.rate * 10
            : n.kind === 'queue'
              ? n.rate * 100
              : Infinity
    const ratio = demand ? Math.min(1, cap / demand) : 1
    cost += componentCost(n, p, billed)
    const serviceMs =
      (db ? (d.schema.index ? 40 : 180) : cache ? 8 : n.kind === 'api' ? 35 : 10) +
      (cap && Number.isFinite(cap) ? Math.round(60 * Math.min(demand / cap, 1) ** 3) : 0)
    rows.push({
      serviceMs,
      name: n.name,
      id: n.id,
      demand: Math.round(demand),
      cap: cap === Infinity ? null : cap,
      dropped: Math.round(demand * (1 - ratio)),
    })
    const out = g.wires.filter((w) => w.from === n.id && w.port !== 'control')
    for (const job of jobs) {
      const r = job.read * ratio,
        w = job.write * ratio
      const stored = job.stored || db,
        served = job.served || n.kind === 'api' || n.kind === 'worker'
      const ms = job.ms + serviceMs
      if (n.kind === 'reply') {
        if (r && served) {
          completed += r
          times.push({ read: r, ms })
        }
        if (w && stored && served) accepted += w
        if (((w && !stored) || !served) && r + w > 0) badPath = true
        continue
      }
      const hit = cache ? (r * n.hits) / 100 : 0
      if (cache) hitCounts[n.id] = (hitCounts[n.id] ?? 0) + hit
      for (const link of out) {
        const part = hubKind(n.kind) ? 1 / out.length : 1
        const nr =
          (link.port === 'hit'
            ? hit
            : link.port === 'miss'
              ? r - hit
              : link.port === 'checkout'
                ? 0
                : r) * part
        const nw = (link.port === 'catalog' || link.port === 'hit' ? 0 : w) * part
        if (nr + nw === 0) continue
        const batch = { read: nr, write: nw, served, stored, ms }
        const dest = batches.get(link.to) ?? []
        const existing = dest.find((v) => v.served === served && v.stored === stored && v.ms === ms)
        if (existing) {
          existing.read += nr
          existing.write += nw
        } else dest.push(batch)
        batches.set(link.to, dest)
      }
    }
  }
  let p95 = 0,
    count = 0
  for (const b of times.sort((a, b) => a.ms - b.ms)) {
    count += b.read
    p95 = b.ms
    if (count >= completed * 0.95) break
  }
  const collision = submitPair(s, d, false),
    repeat = submitPair(s, d, true)
  const recovery = p.standby ? (p.guard ? 4 + s.delay : 4) : 45
  const missing = test === 4 && p.standby && !p.guard ? s.delay * write : 0
  const budget = Math.min(c.budget, Math.floor(s.budget * (cut ? 0.6 : 1)))
  const failures: string[] = []
  const primary = rows.find((r) => r.dropped > 0)
  if (badPath) failures.push('A route bypasses compute or durable storage.')
  if (completed + 0.0001 < read || accepted + 0.0001 < write)
    failures.push(
      primary ? primary.name + ' is the first stage over capacity.' : 'Check every response path.',
    )
  if (!p95 || p95 > Math.min(c.ms, s.ms)) failures.push('The read latency target is unmet.')
  if (cost > budget) failures.push('The fleet exceeds the available credits.')
  if (!collision.safe)
    failures.push('Two clients can claim the same record or the write contract is invalid.')
  if (!repeat.safe)
    failures.push('A retry can repeat the effect or the confirmation contract is invalid.')
  if (!d.schema.expiry) failures.push('Abandoned holds never expire.')
  if (test === 4 && recovery > Math.min(c.recovery, 15))
    failures.push('Recovery exceeds the target.')
  if (missing) failures.push('The standby is accepting writes before it catches up.')
  return {
    test,
    read,
    write,
    accepted: Math.floor(accepted + 1e-6),
    completed: Math.floor(completed + 1e-6),
    p95,
    cost,
    budget,
    recovery,
    missing,
    collision,
    repeat,
    rows,
    hitCounts,
    failures,
    pass: !failures.length,
    signature: signature(d, c),
  }
}
export type Proof = ReturnType<typeof verify>
export type Ledger = {
  owner: string
  until: number
  confirmed: boolean
  effects: number
  keys: string[]
}
export const fresh = (): Ledger => ({ owner: '', until: 0, confirmed: false, effects: 0, keys: [] })
export function request(
  d: Setup,
  i: number,
  body: unknown,
  header: string,
  now: number,
  ledger: Ledger,
  s: Scenario,
) {
  const obj = body as Record<string, unknown>
  const id = obj?.id,
    customer = obj?.customer
  const respond = (code: number, message: string, next = ledger) => ({
    code,
    message,
    ledger: next,
  })
  if (!contract(d, i)) return respond(400, 'Check method, path and duplicate routes.')
  if (i === 0) return respond(200, s.entity + ' · ' + s.sample)
  if (id !== s.sample) return respond(404, 'Unknown resource ID.')
  const expired = d.schema.expiry && ledger.until <= now && !ledger.confirmed
  if (i === 1 || i === 4)
    return respond(
      200,
      ledger.confirmed
        ? 'Confirmed'
        : expired || !ledger.owner
          ? 'Available'
          : 'Held by ' + ledger.owner,
    )
  if (typeof customer !== 'string' || !customer.trim()) return respond(400, 'Include a customer.')
  if (i === 2) {
    if (ledger.confirmed || (ledger.owner && !expired)) return respond(409, 'Already claimed.')
    return respond(201, 'Held until ' + (now + 300) + 's.', {
      ...fresh(),
      owner: customer,
      until: now + 300,
    })
  }
  if (!ledger.owner || expired) return respond(410, 'No active hold.')
  if (customer !== ledger.owner) return respond(403, 'Another customer owns the hold.')
  if (i === 5)
    return ledger.confirmed
      ? respond(409, 'Already confirmed.')
      : respond(204, 'Released.', fresh())
  if (d.dedupe && !header.trim()) return respond(400, 'Supply a request key.')
  if (d.dedupe && ledger.keys.includes(header)) return respond(200, 'Replayed the original result.')
  if (d.dedupe && ledger.confirmed)
    return respond(409, 'A different request already confirmed this hold.')
  return respond(201, ledger.effects ? 'Repeated effect.' : 'Confirmed.', {
    ...ledger,
    confirmed: true,
    effects: ledger.effects + 1,
    keys: [...ledger.keys, header],
  })
}
// Two simultaneous readers both observe the empty record. Only a guarded
// claim or a storage constraint can reject the second stale write.
export function submitPair(s: Scenario, d: Setup, retry: boolean) {
  if (!contract(d, 2) || (retry && !contract(d, 3))) return { safe: false, count: 0 }
  const body = { id: s.sample, customer: 'Asha' }
  const hold = request(d, 2, body, '', 0, fresh(), s).ledger
  let count = 0
  if (retry) {
    const first = request(d, 3, body, 'OP-1', 1, hold, s)
    const second = request(d, 3, body, 'OP-1', 2, first.ledger, s)
    count = second.ledger.effects
  } else {
    const rival = request(
      d,
      2,
      { ...body, customer: 'Dev' },
      '',
      0,
      d.schema.atomic ? hold : fresh(),
      s,
    )
    count = Number(!!hold.owner) + Number(rival.code === 201 && !(d.schema.unique && hold.owner))
  }
  return { safe: count === 1, count }
}
