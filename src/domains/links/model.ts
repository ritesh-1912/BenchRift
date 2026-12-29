// One step represents one second. No loop depends on the size of the catalogue.
export const official = {
  links: 1000000000,
  creates: 1000000,
  visits: 100000000,
  peak: 50000,
  writes: 500,
  budget: 400,
  limit: 100,
}
export type Brief = typeof official
export const fields = {
  links: ['Existing links', 1, 1e12],
  creates: ['New links / day', 1, 1e9],
  visits: ['Redirects / day', 1, 1e11],
  peak: ['Peak redirects / s', 1, 1e6],
  writes: ['Peak creates / s', 1, 1e5],
  budget: ['Steady credits', 1, 10000],
  limit: ['P95 below (ms)', 1, 5000],
} as const
export type Key = keyof Brief
export const keys = Object.keys(fields) as Key[]
export const fmt = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 1 })
export function invalid(b: Brief) {
  for (const k of keys) {
    const [name, min, max] = fields[k]
    if (!Number.isSafeInteger(b[k]) || b[k] < min || b[k] > max)
      return name + ' must be a whole number from ' + fmt(min) + ' to ' + fmt(max) + '.'
  }
  if (b.writes * 86400 < b.creates || b.peak * 86400 < b.visits)
    return 'A peak rate is below its daily average. Raise the peak or reduce daily traffic.'
  return ''
}
export function parse(text: string) {
  const q = text
    .toLowerCase()
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/\bone\b/g, '1')
    .replace(/\bten\b/g, '10')
  const found: Partial<Brief> = {}
  let issue = ''
  function match(k: Key, what: string) {
    const re = new RegExp(
      '(?:^|[^\\w.])(-?\\d+(?:\\.\\d+)?)\\s*(billion|million|thousand|bn|k|m|b)?\\s*(?:' +
        what +
        ')',
      'g',
    )
    for (const [, n, unit] of q.matchAll(re)) {
      const val = +n * (!unit ? 1 : unit.startsWith('b') ? 1e9 : unit.startsWith('m') ? 1e6 : 1000)
      if (found[k] !== undefined && found[k] !== val)
        issue = 'Conflicting ' + fields[k][0].toLowerCase() + ' values. Choose one.'
      found[k] = val
    }
  }
  const per = '\\s*(?:/|per |each |a )\\s*'
  const day = per + 'day\\b',
    sec = per + '(?:s|sec|second)\\b'
  match('links', '(?:existing |stored )?(?:links|urls)\\b(?!' + day + '|' + sec + ')')
  match('visits', '(?:redirects|visits|reads)' + day)
  match('creates', '(?:new links|creates|links|writes)' + day)
  match('peak', '(?:(?:peak )?(?:redirects|visits|reads)(?!' + day + ')|rps\\b)')
  match('writes', '(?:(?:peak )?(?:creates|writes|new links)(?!' + day + ')|wps\\b)')
  match('budget', '(?:steady )?credits?\\b')
  match('limit', '(?:ms|milliseconds?)\\b')
  return { found, issue }
}

export const missions = [
  [
    'First link',
    'Give a billion destinations room to grow.',
    'How many characters do the existing links plus one day of new links need?',
    'Five',
    'Six',
    'Seven',
  ],
  [
    'Viral link',
    'Keep redirects fast when one link gets 80% of traffic.',
    'What reduces repeated reads of the same destination?',
    'Longer codes',
    'A hot cache',
    'More writers',
  ],
  [
    'Expired campaign',
    'Stop a cached destination at its deadline.',
    'A cached campaign ends at second 8. What prevents a stale redirect?',
    'Wait for the TTL',
    'Add servers',
    'Check its deadline',
  ],
  [
    'Duplicate code',
    'Preserve the first link when two writers collide.',
    'Two writers choose the same code. How can both keep a distinct link?',
    'Unique key and retry',
    'Read first',
    'Longer TTL',
  ],
  [
    'Global launch',
    'Survive a primary region outage without losing writes.',
    'The primary goes offline. Which change protects new writes?',
    'More cache',
    'A synchronized standby',
    'Longer codes',
  ],
] as const
export const alphabet = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'
export function code(id: number, width: number) {
  if (!Number.isSafeInteger(id) || id < 0 || id >= 62 ** width) return ''
  let s = ''
  do {
    s = alphabet[id % 62] + s
    id = Math.floor(id / 62)
  } while (id)
  return s.padStart(width, '0')
}
// Compare capacities directly so the first ID above a power of 62 needs a new digit.
export function lengthFor(n: number) {
  let width = 1
  while (62 ** width < n) width++
  return width
}
export type Design = {
  length: number
  servers: number
  readers: number
  cache: boolean
  hits: number
  ttl: number
  deadline: boolean
  unique: boolean
  retry: boolean
  edge: boolean
  standby: boolean
}
export const starter: Design = {
  length: 5,
  servers: 5,
  readers: 0,
  cache: false,
  hits: 90,
  ttl: 30,
  deadline: false,
  unique: false,
  retry: false,
  edge: false,
  standby: false,
}
export const ranges = {
  length: [4, 8],
  servers: [1, 100],
  readers: [0, 100],
  hits: [0, 100],
  ttl: [1, 60],
} as const
export function validDesign(d: Design) {
  return (
    !!d &&
    Object.keys(starter).every((key) => {
      const value = d[key as keyof Design]
      if (!(key in ranges)) return typeof value === 'boolean'
      const [min, max] = ranges[key as keyof typeof ranges]
      return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
    })
  )
}
export const costs = (d: Design) => ({
  api: d.servers * 18,
  storage: 55 + d.readers * 27,
  cache: d.cache ? 35 : 0,
  expiry: d.deadline ? 8 : 0,
  claims: (d.unique ? 8 : 0) + (d.retry ? 4 : 0),
  edge: d.edge ? 40 : 0,
  standby: d.standby ? 65 : 0,
})
export const price = (d: Design) => Object.values(costs(d)).reduce((a, c) => a + c, 0)
export const faults = ['Normal', 'Viral', 'Cache down', 'Storage down', 'Region down'] as const
export type Fault = (typeof faults)[number]
export type Scenario = { mission: number; second: number; growth: number; fault: Fault }
export const scenario = (mission: number): Scenario => ({
  mission,
  second: 10,
  growth: 100,
  fault: 'Normal',
})
export const space = (b: Brief, d: Design) => 62 ** d.length >= b.links + b.creates
export function collision(d: Design) {
  return !d.unique
    ? { rows: 2, distinct: 1, result: 'Two owners for one code' }
    : d.retry
      ? { rows: 2, distinct: 2, result: 'Second writer retries safely' }
      : { rows: 1, distinct: 1, result: 'Second writer rejected' }
}
export function simulate(b: Brief, d: Design, s: Scenario) {
  const { mission, second: t, growth, fault } = s
  const event = t >= 5 && t < 15
  const viral = event && (fault === 'Viral' || mission === 1)
  const outage = event && (fault === 'Region down' || mission === 4)
  const offline = (event && fault === 'Storage down') || (outage && !d.standby)
  const warm = d.cache && !(event && fault === 'Cache down')
  const global = mission === 4 || outage
  const expired = mission === 2 && t >= 8
  // Campaign was cached at t=0. Shorter TTLs refresh on the last live second before expiry.
  const until = Math.floor(7 / d.ttl) * d.ttl + d.ttl
  const stale = expired && warm && d.hits > 0 && !d.deadline && t < until
  const factor =
    ((mission === 0 ? 0.1 : mission === 1 && !viral ? 0.2 : event ? 1 : 0.4) * growth) / 100
  const reads = Math.max(1, Math.round(b.peak * factor)),
    writes = Math.max(1, Math.round(b.writes * factor))
  const incoming = reads + writes,
    cap = d.servers * 12000
  const admitted = Math.min(cap, incoming)
  const writeIn = Math.min(writes, admitted),
    readIn = admitted - writeIn
  const hits = warm ? Math.floor((readIn * d.hits) / 100) : 0,
    miss = readIn - hits
  const full = 62 ** d.length <= b.links
  const writeCap = offline || full ? 0 : 2000,
    writeOK = Math.min(writeIn, writeCap)
  const storage = offline ? 0 : (d.readers + 1) * 10000
  const fetched = Math.min(miss, Math.max(0, storage - writeOK))
  const served = hits + fetched
  const network = global ? (d.edge ? 15 : 100) : 8
  const api = network + 6 + Math.round(14 * (admitted / cap) ** 3)
  const hitMs = api + 3
  const missMs =
    api +
    25 +
    Math.round(30 * ((fetched + writeOK) / Math.max(1, storage)) ** 3) +
    (outage && d.standby ? 7 : 0)
  const p95 = served ? (hits >= served * 0.95 ? hitMs : missMs) : 0
  const bad = collision(d)
  const overloaded =
    incoming > cap
      ? 'API pool'
      : writeIn > writeCap
        ? full
          ? 'Code space'
          : 'Writer'
        : miss > fetched
          ? 'Storage'
          : ''
  const risks: string[] = []
  if (!space(b, d)) risks.push('Code space cannot fit the catalogue and one more day.')
  if (overloaded && !full) risks.push(overloaded + ' drops work. Inspect its capacity.')
  if (p95 >= b.limit) risks.push('Read P95 misses the target. Shorten the route or reduce load.')
  if (stale) risks.push('A cached copy outlives the campaign.')
  if (mission === 3 && t >= 8 && bad.distinct < 2) risks.push(bad.result + '.')
  if (price(d) > b.budget) risks.push('Steady cost is over budget.')
  return {
    reads,
    writes,
    hits,
    miss,
    served,
    writeOK,
    dropped: incoming - served - writeOK,
    incoming,
    cap,
    storage,
    writeCap,
    p95,
    hitMs,
    missMs,
    viral,
    hot: viral ? Math.floor(0.8 * reads) : 0,
    global,
    expired,
    stale,
    until,
    offline,
    outage,
    warm,
    collision: bad,
    risks,
    price: price(d),
    ok: !risks.length,
  }
}
export type Frame = ReturnType<typeof simulate>
export function verify(b: Brief, d: Design) {
  return missions.map((_, i) => {
    const r = simulate(b, d, { ...scenario(i), second: i === 2 ? 8 : 10 })
    return { ok: r.ok, reason: r.risks[0] ?? 'Passed', dropped: r.dropped, p95: r.p95 }
  })
}
export function predict(b: Brief, i: number) {
  return i === 0 ? Number(lengthFor(b.links + b.creates) > 1) : [0, 1, 2, 0, 1][i]
}
export function generate(b: Brief, cache: boolean) {
  const load = b.peak + b.writes
  return {
    ...starter,
    length: Math.max(4, lengthFor(b.links + b.creates)),
    servers: Math.min(100, Math.ceil(load / 12000)),
    readers: Math.min(
      100,
      Math.max(
        0,
        Math.ceil((b.peak - Math.floor(b.peak * (cache ? 0.9 : 0)) + b.writes) / 10000) - 1,
      ),
    ),
    cache,
    deadline: cache,
    unique: true,
    retry: true,
    edge: true,
    standby: true,
  }
}
export function variants(b: Brief) {
  return [true, false].map((cache) => {
    const d = generate(b, cache),
      checks = verify(b, d)
    return { d, checks, price: price(d), pass: checks.filter((t) => t.ok).length }
  })
}
export function winner(a: Frame, b: Frame) {
  if (!a.ok && !b.ok) return 'Neither passes'
  if (a.ok !== b.ok) return (a.ok ? 'A' : 'B') + ' passes'
  if (a.price !== b.price) return (a.price < b.price ? 'A' : 'B') + ' costs less'
  return a.p95 === b.p95 ? 'Tie' : (a.p95 < b.p95 ? 'A' : 'B') + ' is faster'
}
export function destination(value: string) {
  try {
    const u = new URL(value.trim())
    if (
      !['http:', 'https:'].includes(u.protocol) ||
      u.username ||
      u.password ||
      u.href.length > 500
    )
      return
    return u.href
  } catch {
    return
  }
}
