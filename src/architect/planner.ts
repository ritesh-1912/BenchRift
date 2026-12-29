import { defaults, review, checkGraph, type Setup, type Goals } from '../review/model.ts'
import { example, starter, isDb } from '../interviews/design.ts'
import { cases, fmt } from '../interviews/cases.ts'
import { cacheKind, insert, part, type Graph, type Part } from '../studio/graph.ts'

export const fields = {
  users: ['Fans', 1, 100000000],
  seconds: ['Arrival window (s)', 1, 86400],
  seats: ['Available seats', 1, 10000000],
  writes: ['Writes / second', 1, 100000],
  budget: ['Steady credits', 1, 10000],
  ms: ['Read P95 (ms)', 1, 5000],
  recovery: ['Recovery (s)', 1, 60],
  hits: ['Opening cache hits (%)', 0, 100],
} as const
export type Key = keyof typeof fields
export type Brief = Record<Key, number>
export const keys = Object.keys(fields) as Key[]
export const sale: Brief = {
  users: 1000000,
  seconds: 10,
  seats: 20000,
  writes: 5000,
  budget: 600,
  ms: 300,
  recovery: 15,
  hits: 90,
}
export const sample =
  'Build a concert ticket booking service for one million fans arriving in ten seconds. Sell 20,000 seats with 5,000 writes per second, a 300 ms read limit, 15 second recovery and 600 credits.'
export const reads = (b: Brief) => Math.ceil(b.users / b.seconds)
export const goals = (b: Brief): Goals => ({
  ...defaults,
  reads: reads(b),
  writes: b.writes,
  budget: b.budget,
  ms: b.ms,
  recovery: b.recovery,
})
export function invalid(b: Brief) {
  for (const k of keys) {
    const [label, min, max] = fields[k]
    if (!Number.isInteger(b[k]) || b[k] < min || b[k] > max)
      return label + ' must be a whole number between ' + fmt(min) + ' and ' + fmt(max) + '.'
  }
  if (reads(b) < 100 || reads(b) > 1000000)
    return 'This model supports 100 to 1,000,000 reads per second. Adjust fans or the arrival window.'
  if (b.recovery < 12)
    return 'Conflicting goals. Safe regional recovery requires 8 seconds to catch up and 4 to switch. Allow at least 12 seconds.'
  return ''
}
export function parse(text: string) {
  const words: Record<string, string> = {
    one: '1',
    two: '2',
    five: '5',
    ten: '10',
    fifteen: '15',
    sixty: '60',
  }
  const q = text
    .toLowerCase()
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/\b(one|two|five|ten|fifteen|sixty)\b/g, (w) => words[w])
  const found: Partial<Brief> = {}
  const conflicts: Key[] = []
  function match(k: Key, suffix: string, scale = 1) {
    const pattern = new RegExp(
      '(?:^|[^\\w.])(-?\\d+(?:\\.\\d+)?)\\s*(million|thousand|lakh|k|m)?\\s*(?:' + suffix + ')',
      'g',
    )
    for (const [, num, unit] of q.matchAll(pattern)) {
      const value =
        Number(num) *
        (unit === 'million' || unit === 'm' ? 1e6 : unit === 'lakh' ? 1e5 : unit ? 1000 : 1) *
        scale
      if (found[k] !== undefined && found[k] !== value) conflicts.push(k)
      found[k] = value
    }
  }
  match('users', '(?:concurrent |active )?(?:fans?|users?|visitors?|people|customers?)\\b')
  match('seats', '(?:concert )?(?:tickets?|seats?)\\b')
  match('budget', '(?:steady )?credits?\\b')
  match('writes', '(?:write attempts?|writes?|wps)\\b')
  match('ms', '(?:ms|milliseconds?)\\b')
  match('hits', '%\\s*(?:cache|hits?)')
  const recovery = q.match(
    /(?:recover(?:y)?|failover)\D{0,18}(\d+)\s*(?:seconds?|s)\b|\b(\d+)[ -]*(?:s|seconds?)\s*(?:recovery|failover)\b/,
  )
  if (recovery) found.recovery = Number(recovery[1] ?? recovery[2])
  const time = q
    .replace(recovery?.[0] ?? '', '')
    .match(/\b(\d+)\s*(seconds?|secs?|s|minutes?|mins?|hours?|hrs?)\b/)
  if (time) found.seconds = +time[1] * (time[2][0] === 'h' ? 3600 : time[2][0] === 'm' ? 60 : 1)
  const supported = /\b(tickets?|concerts?|seats?|booking|reservations?)\b/.test(q)
  const issue = !supported
    ? 'Architect currently models ticket reservations. Try a concert booking brief.'
    : conflicts.length
      ? 'Conflicting values for ' + fields[conflicts[0]][0] + '. Keep just one in the brief.'
      : ''
  return { found, issue }
}
export type Pattern = 'cache' | 'direct'
export type Step = { name: string; why: string; d: Setup; g: Goals; parent: number }
export function plan(b: Brief, pattern: Pattern = 'cache'): Step[] {
  const reason = invalid(b)
  if (reason) throw Error(reason)
  const g = goals(b),
    a = starter(cases[0])
  a.fleet.servers = 1
  a.fleet.shards = 1
  a.schema.index = true
  const n = Math.min(500, Math.ceil((g.reads + b.writes) / 1400))
  const use = pattern === 'cache'
  const m = Math.max(
    1,
    Math.min(100, Math.ceil(((g.reads * (use ? 100 - b.hits : 100)) / 100 + b.writes) / 5000)),
  )
  const out: Step[] = []
  function add(name: string, why: string, d: Setup) {
    out.push({ name, why, d, g, parent: out.length - 1 })
    return d
  }
  add(
    'First request',
    'A customer asks one API server to read a seat. The server checks storage before replying. Can a single server handle the crowd?',
    a,
  )
  const pool = add(
    'Server pool',
    fmt(g.reads + b.writes) +
      ' requests arrive each second. Each API copy handles 2,000. Start near 70% usage, allowing up to 500 copies. Traffic splits evenly within the pool.',
    { ...a, fleet: { ...a.fleet, servers: n } },
  )
  const graph = use ? example(true) : a.graph
  if (use) {
    for (const p of graph.parts) {
      if (cacheKind(p.kind)) p.hits = b.hits
      else p.id = a.graph.parts.find((v) => v.kind === p.kind)!.id
    }
    const [client, api, c, db, reply] = graph.parts
    graph.wires = [
      { from: client.id, to: api.id, port: 'out' },
      { from: api.id, to: c.id, port: 'out' },
      { from: c.id, to: db.id, port: 'miss' },
      { from: c.id, to: reply.id, port: 'hit' },
      { from: db.id, to: reply.id, port: 'out' },
    ]
  }
  const storage = add(
    use ? 'Read cache' : 'Direct reads',
    (use
      ? 'The cache answers ' + b.hits + '% of reads. Only misses and writes reach storage.'
      : 'Every read and write goes to storage.') +
      ' Each partition handles 5,000 operations per second. Size for opening traffic first.',
    { ...pool, graph, fleet: { ...pool.fleet, shards: m } },
  )
  const safe = add(
    'Booking rules',
    'Give each seat one active claim. Release unpaid holds after five minutes. Reuse a payment receipt when a customer retries.',
    { ...storage, schema: { ...storage.schema, unique: true, expiry: true }, dedupe: true },
  )
  add(
    'Recovery',
    'Wait for a standby to catch up before switching. Allow temporary scaling for spikes. Now test the whole design, including a colder cache.',
    { ...safe, fleet: { ...safe.fleet, guard: true, standby: true, elastic: true } },
  )
  return out
}
export function inspect(d: Setup, g: Goals) {
  const errors = checkGraph(d.graph)
  if (errors.length) return { errors }
  return { errors, r: review(d, g) }
}
export const passes = (d: Setup, g: Goals) => inspect(d, g).r?.list.filter((t) => t.ok).length ?? 0
export function describe(p: Part) {
  if (cacheKind(p.kind))
    return 'Keep a fast copy for browsing. A miss goes to storage. Writes never use the shortcut.'
  if (isDb(p))
    return 'Keep the seat owner after a server restarts. Removing storage leaves no safe place to confirm a booking.'
  if (p.kind === 'api' || p.kind === 'worker')
    return 'Process requests and enforce booking rules. A pool shares the requests among identical copies.'
  if (p.kind === 'client')
    return 'This is the crowd entering the sale. Each fan makes one modeled read during the arrival window.'
  if (p.kind === 'reply')
    return 'Count a request only when it gets an answer. Dropped requests are tracked separately.'
  return 'Inspect traffic entering this step. Specialized Studio incident policies are outside this model.'
}
// Reconnect only the unambiguous cache miss path. Other removals can expose broken paths.
export function remove(d: Setup, p: Part): Setup {
  const before = d.graph.wires.filter((w) => w.to === p.id)
  const after = d.graph.wires.find((w) => w.from === p.id && w.port === 'miss')
  const wires = d.graph.wires.filter((w) => w.from !== p.id && w.to !== p.id)
  if (cacheKind(p.kind) && after) for (const w of before) wires.push({ ...w, to: after.to })
  return { ...d, graph: { ...d.graph, parts: d.graph.parts.filter((n) => n.id !== p.id), wires } }
}
export function withCache(d: Setup, hits = 90) {
  const existing = d.graph.parts.find((p) => cacheKind(p.kind))
  if (existing)
    return {
      ...d,
      graph: { ...d.graph, parts: d.graph.parts.map((p) => (p === existing ? { ...p, hits } : p)) },
    }
  const link = d.graph.wires.find(
    (w) => d.graph.parts.some((p) => isDb(p) && p.id === w.to) && w.port === 'out',
  )
  if (!link) return
  const c = part('cache', 450, 0, 'Read cache')
  c.hits = hits
  const graph = insert(d.graph, link, c)
  const parts = graph.parts.map((p) =>
    p !== c && p.x >= 450 ? { ...p, x: p.x + 225, y: isDb(p) ? 165 : p.y } : p,
  )
  return { ...d, graph: { ...graph, parts } }
}
export type Proposal = { name: string; why: string; d: Setup; g: Goals }
export function request(input: string, d: Setup, g: Goals): Proposal | undefined {
  const q = input.toLowerCase().replaceAll(',', '')
  let next = d,
    target = g
  const count = Number(
    q.match(/\b(\d+)\s*(?:api |database )?(?:servers?|partitions?|shards?|copies)/)?.[1],
  )
  const hit = q.match(/(\d+)\s*%/)
  const cache = d.graph.parts.find((p) => cacheKind(p.kind))
  let why = ''
  if (/double|twice|2x/.test(q) && /traffic|reads|crowd/.test(q)) {
    target = { ...g, reads: g.reads * 2 }
    why = 'Double reads while holding writes and the fleet fixed.'
  } else if (/budget|credits|reduce cost|cut cost/.test(q)) {
    const limit = q.match(/(\d+)\s*credits?/)
    const budget = limit ? +limit[1] : hit ? Math.floor(g.budget * (1 - Number(hit[1]) / 100)) : NaN
    if (!Number.isInteger(budget) || budget < 1 || budget > 10000) return
    target = { ...g, budget }
    why =
      'Test the same design against a revised steady limit. Optimize the fork to look for savings.'
  } else if (/cache/.test(q)) {
    if (/remove|without|disable/.test(q) && cache) {
      next = remove(d, cache)
      why = 'Send cache hits to storage too. Compare the extra database demand.'
    } else if (!/remove|without|disable/.test(q)) {
      const n = hit ? +hit[1] : 90
      if (n > 100) return
      const v = withCache(d, n)
      if (!v) return
      next = v
      why = 'Change the opening hit rate. The cold test still caps hits at ' + g.hits + '%.'
    }
  } else if (/server|copies|shard|partition/.test(q)) {
    const key = /shard|partition/.test(q) ? 'shards' : 'servers'
    const by = count || 1
    const value = /remove|fewer/.test(q)
      ? d.fleet[key] - by
      : /add|another/.test(q)
        ? d.fleet[key] + by
        : count
    if (!Number.isInteger(value) || value < 1 || value > (key === 'servers' ? 500 : 100)) return
    next = { ...d, fleet: { ...d.fleet, [key]: value } }
    why =
      key === 'servers'
        ? 'Test the change in request capacity. Each API copy costs five credits.'
        : 'One partition adds 5,000 operations per second to the standard database and costs 35 credits.'
  } else if (/payment|retry|idempoten/.test(q)) {
    next = { ...d, dedupe: !/disable|remove/.test(q) }
    why = 'Reuse a receipt for a repeated key to avoid a second charge.'
  } else if (/region|standby|failover/.test(q)) {
    const enabled = !/remove|disable/.test(q)
    next = { ...d, fleet: { ...d.fleet, standby: enabled, guard: enabled } }
    why = 'Wait for the standby to catch up before accepting writes.'
  } else if (/seat|booking|unique/.test(q)) {
    next = { ...d, schema: { ...d.schema, unique: !/remove|disable/.test(q) } }
    why = 'A unique rule lets only one active claim use a seat.'
  }
  if (!why || target.reads > 1000000) return
  return { name: input.slice(0, 90), why, d: next, g: target }
}
export function blank(): Setup {
  const graph: Graph = { name: 'My design', parts: [], wires: [] }
  return { ...starter(cases[0]), graph }
}

// A model choice is advisory. Check both routes before recommending any switch.
export function assessPattern(b: Brief, raw: string) {
  const label = raw.trim().toLowerCase()
  if (label !== 'direct' && label !== 'cache') return
  const measure = (pattern: Pattern) => {
    const { d, g } = plan(b, pattern).at(-1)!
    const r = review(d, g)
    return { pattern, cost: r.peak.cost, checks: r.list.filter((t) => t.ok).length }
  }
  const chosen = measure(label),
    other = measure(label === 'cache' ? 'direct' : 'cache')
  const dominated =
    other.cost <= chosen.cost &&
    other.checks >= chosen.checks &&
    (other.cost < chosen.cost || other.checks > chosen.checks)
  const best = dominated ? other : chosen
  return { chosen, other, recommended: best.cost <= b.budget ? best.pattern : undefined }
}
