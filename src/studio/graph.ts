import { validRegional, type RegionalPolicy } from './regionPlan.ts'
import { validPayment, type PaymentRules } from './chargePlan.ts'
import { validBooking, type Policy as BookingPolicy } from './bookingPlan.ts'
import { validRules, type Rules } from './council.ts'
import { validShard, type Config as ShardConfig } from './shardPlan.ts'
import { validPlan, type Plan, layout, preset, position } from './placement.ts'
import { validCache, type CachePolicy } from './cachePolicy.ts'
import { validPolicy, type Policy } from './admission.ts'
import { validMonitor, type Monitor } from './instrument.ts'
import { validSaga, type Setup } from './saga.ts'
import { validBroker, type Broker } from './messaging.ts'
import { validCluster, type Cluster } from './consistency.ts'
import { validGroup, type Group } from './scaling.ts'
// Persist only user choices. The renderer and simulation never share mutable state.
export const names = {
  client: 'Client',
  api: 'API server',
  cache: 'Price cache',
  db: 'Database',
  balance: 'Load balancer',
  queue: 'Message queue',
  worker: 'Worker',
  reply: 'Response',
  gateway: 'API gateway',
  limiter: 'Rate limiter',
  local: 'Local cache',
  shared: 'Shared cache',
  channel: 'Invalidation channel',
  coordinator: 'Refresh coordinator',
  shardRouter: 'Shard router',
  sharded: 'Sharded database cluster',
  mover: 'Migration worker',
  cdc: 'Change capture stream',
  hash: 'Consistent hash router',
  pool: 'Server pool',
  registry: 'Service registry',
  checker: 'Health checker',
}
export type Kind = keyof typeof names
export const kinds = Object.keys(names) as Kind[]
export type Part = {
  id: string
  kind: Kind
  name: string
  x: number
  y: number
  rate: number
  hits: number
  buffer: number
  outage: boolean
  regional?: RegionalPolicy
  payment?: PaymentRules
  booking?: BookingPolicy
  consensus?: Rules
  partitioning?: ShardConfig
  distribution?: Plan
  caching?: CachePolicy
  protection?: Policy
  monitor?: Monitor
  saga?: Setup
  broker?: Broker
  cluster?: Cluster
  scaling?: Group
}
export const cacheKind = (k: Kind) => ['cache', 'local', 'shared'].includes(k)
export const hubKind = (k: Kind) => ['balance', 'hash', 'pool'].includes(k)
export const routeControl = (k: Kind) => k === 'registry' || k === 'checker'
export const voterTarget = (k: Kind) => k === 'db' || k === 'sharded'
export const shardTarget = (k: Kind) => k === 'db' || k === 'sharded' || k === 'shardRouter'
export const shardControl = (k: Kind) => k === 'mover' || k === 'cdc'
export const controlKind = (k: Kind) =>
  shardControl(k) || routeControl(k) || k === 'channel' || k === 'coordinator'
export type Port = 'control' | 'out' | 'catalog' | 'checkout' | 'hit' | 'miss'
export type Wire = { from: string; to: string; port: Port }
export type Graph = { name: string; parts: Part[]; wires: Wire[] }
export const traffic = {
  steady: 'Steady',
  burst: 'Late burst',
  ramp: 'Ramp up',
  spike: 'Mid-sale spike',
}
export type Load = { count: number; pattern: keyof typeof traffic }
export type Project = { version: 1; name: string; load: Load; graphs: Graph[] }
export const maxParts = 30,
  maxWires = 100,
  maxGraphs = 6
export const uid = () => crypto.randomUUID()
export const wireId = (w: Wire) => [w.from, w.port, w.to].join(':')
export const maxRate = (k: Kind) => (k === 'api' ? 1000 : 500)
export const processing = (k: Kind) => ['api', 'db', 'queue', 'worker', 'sharded'].includes(k)
export function part(kind: Kind, x: number, y: number, name = names[kind]): Part {
  return {
    id: uid(),
    kind,
    x,
    y,
    name,
    rate: kind === 'sharded' ? 500 : kind === 'db' ? 80 : kind === 'worker' ? 60 : 200,
    hits: 65,
    buffer: 50,
    outage: false,
  }
}
export function wire(a: Part, b: Part, port: Port = 'out'): Wire {
  return { from: a.id, to: b.id, port }
}
export function ports(k: Kind): Port[] {
  return controlKind(k)
    ? ['control']
    : k === 'gateway'
      ? ['catalog', 'checkout']
      : k === 'reply'
        ? []
        : cacheKind(k)
          ? ['hit', 'miss']
          : ['out']
}

export function connectionError(g: Graph, w: Wire) {
  if (g.wires.length >= maxWires) return 'Each design supports up to 100 connections.'
  const a = g.parts.find((n) => n.id === w.from),
    b = g.parts.find((n) => n.id === w.to)
  if (!a || !b) return 'Choose two components on this canvas.'
  if (a === b) return 'A component cannot send a request to itself.'
  if (b.kind === 'client' || !ports(a.kind).includes(w.port))
    return 'Connect an output to an input.'
  if (controlKind(b.kind)) return 'A control component only sends signals.'
  if (w.port === 'control') {
    if (shardControl(a.kind) && !shardTarget(b.kind))
      return 'Connect a migration control to a shard router or database.'
    if (routeControl(a.kind) && !hubKind(b.kind))
      return 'Connect to a router, server pool or load balancer.'
    if (!shardControl(a.kind) && !routeControl(a.kind) && !cacheKind(b.kind))
      return 'Connect a control output to a cache.'
  }
  if (a.kind === 'shardRouter' && !['sharded', 'db'].includes(b.kind))
    return 'Connect the shard router to a database cluster.'
  if (w.port === 'hit' && b.kind !== 'reply')
    return 'A cache hit already has the answer. Connect Hit to a Response.'
  if (w.port === 'miss' && b.kind === 'reply')
    return 'A miss needs a lookup. Connect Miss to a database or server.'
  if (hubKind(a.kind) && !['db', 'sharded', 'api', 'worker'].includes(b.kind))
    return 'Split traffic between servers, workers or databases.'
  if (a.kind === 'client' && b.kind === 'reply')
    return 'Add a processing step between the client and response.'
  const outgoing = g.wires.filter((e) => e.from === a.id && e.port === w.port)
  if (outgoing.some((e) => e.to === b.id)) return 'These ports are already connected.'
  if (['hash', 'pool'].includes(a.kind) && outgoing.length >= 6)
    return 'A routing pool supports up to six servers.'
  if (outgoing.length && !hubKind(a.kind))
    return 'This output is in use. Select the line to insert a component or remove it first.'
  const pending = [b.id],
    seen = new Set<string>()
  while (pending.length) {
    const id = pending.pop()!
    if (id === a.id) return 'This would send requests in a loop. Connect toward a response instead.'
    if (seen.has(id)) continue
    seen.add(id)
    for (const edge of g.wires) if (edge.from === id) pending.push(edge.to)
  }
  return ''
}
export function problems(g: Graph): string[] {
  const list: string[] = []
  if (!g.parts.some((n) => n.kind === 'client')) list.push('Add a Client to send requests.')
  if (!g.parts.some((n) => n.kind === 'reply'))
    list.push('Add a Response to collect finished requests.')
  for (const n of g.parts) {
    if (
      n.kind !== 'client' &&
      !controlKind(n.kind) &&
      !g.wires.some((w) => w.to === n.id && w.port !== 'control')
    )
      list.push(n.name + ' needs an incoming connection.')
    const outputs = g.wires.filter((w) => w.from === n.id)
    for (const port of ports(n.kind))
      if (!outputs.some((w) => w.port === port))
        list.push('Connect ' + n.name + '’s ' + (port === 'out' ? 'output' : port + ' path') + '.')
    if (hubKind(n.kind) && outputs.length === 1)
      list.push('Give ' + n.name + ' a second destination to split traffic.')
  }
  return list
}

export function insert(g: Graph, w: Wire, n: Part): Graph {
  if (w.port === 'control' || controlKind(n.kind))
    throw Error('Connect controls directly to their target.')
  const a = g.parts.find((p) => p.id === w.from)!,
    b = g.parts.find((p) => p.id === w.to)!
  const next = { ...g, parts: [...g.parts, n], wires: g.wires.filter((e) => e !== w) }
  const links = [
    wire(a, n, w.port),
    wire(n, b, n.kind === 'gateway' ? 'catalog' : cacheKind(n.kind) ? 'miss' : 'out'),
  ]
  if (n.kind === 'gateway') links.push(wire(n, b, 'checkout'))
  const reply = g.parts.find((p) => p.kind === 'reply')
  if (cacheKind(n.kind) && reply) links.push(wire(n, reply, 'hit'))
  for (const l of links) {
    const message = connectionError(next, l)
    if (message) throw new Error(message)
    next.wires.push(l)
  }
  return next
}

const integer = (n: number, lo: number, hi: number) => Number.isInteger(n) && n >= lo && n <= hi
const label = (v: string) => typeof v === 'string' && v.length <= 60 && !!v.trim()
export function parseProject(json: string): Project {
  if (json.length > 250000) throw Error('File is too large.')
  const p = JSON.parse(json) as Project
  const fail = () => {
    throw Error('Invalid Benchrift Studio project. Check the version, components and connections.')
  }
  if (
    p?.version !== 1 ||
    !label(p.name) ||
    !integer(p.load?.count, 10, 500) ||
    typeof p.load.pattern !== 'string' ||
    !Object.hasOwn(traffic, p.load.pattern) ||
    !Array.isArray(p.graphs) ||
    !integer(p.graphs.length, 1, maxGraphs)
  )
    fail()
  for (const g of p.graphs) {
    if (
      !label(g.name) ||
      !Array.isArray(g.parts) ||
      g.parts.length > maxParts ||
      !Array.isArray(g.wires) ||
      g.wires.length > maxWires
    )
      fail()
    const ids = new Set<string>()
    for (const n of g.parts) {
      if (
        typeof n.id !== 'string' ||
        !/^[a-zA-Z0-9-]{1,64}$/.test(n.id) ||
        Object.hasOwn(Object.prototype, n.id) ||
        ids.has(n.id) ||
        !kinds.includes(n.kind) ||
        !label(n.name) ||
        ![n.x, n.y].every((v) => Number.isFinite(v) && Math.abs(v) <= 100000) ||
        !integer(n.rate, 10, maxRate(n.kind)) ||
        n.rate % 10 ||
        !integer(n.hits, 0, 100) ||
        !integer(n.buffer, 1, 500) ||
        typeof n.outage !== 'boolean' ||
        (n.regional !== undefined &&
          (!['api', 'db', 'gateway', 'sharded'].includes(n.kind) ||
            !validRegional(n.regional) ||
            n.regional.sites.length !== 4)) ||
        (n.payment !== undefined &&
          (!['api', 'worker'].includes(n.kind) || !validPayment(n.payment))) ||
        (n.booking !== undefined && (!voterTarget(n.kind) || !validBooking(n.booking))) ||
        (n.consensus !== undefined && (!voterTarget(n.kind) || !validRules(n.consensus))) ||
        (n.partitioning !== undefined && (!shardTarget(n.kind) || !validShard(n.partitioning))) ||
        (n.distribution !== undefined && (!hubKind(n.kind) || !validPlan(n.distribution))) ||
        (n.caching !== undefined && (!cacheKind(n.kind) || !validCache(n.caching))) ||
        (n.protection !== undefined &&
          (!['gateway', 'limiter'].includes(n.kind) || !validPolicy(n.protection))) ||
        (n.monitor !== undefined && !validMonitor(n.monitor)) ||
        (n.saga !== undefined && (!['api', 'worker'].includes(n.kind) || !validSaga(n.saga))) ||
        (n.broker !== undefined && (n.kind !== 'queue' || !validBroker(n.broker))) ||
        (n.cluster !== undefined && (n.kind !== 'db' || !validCluster(n.cluster))) ||
        (n.scaling !== undefined && (n.kind !== 'balance' || !validGroup(n.scaling)))
      )
        fail()
      ids.add(n.id)
    }
    for (const k of ['client', 'reply']) if (g.parts.filter((n) => n.kind === k).length > 1) fail()
    const checked: Graph = { ...g, wires: [] }
    for (const w of g.wires) {
      if (connectionError(checked, w)) fail()
      checked.wires.push(w)
    }
  }
  return p
}

// Copy one destination and its downstream connection in a single undoable edit.
export function addReplica(g: Graph, group: string, source: string): Graph {
  const hub = g.parts.find((p) => p.id === group && hubKind(p.kind))
  const sample = g.parts.find((p) => p.id === source)
  if (!hub || !sample || !g.wires.some((w) => w.from === group && w.to === source))
    throw Error('Choose a connected destination to copy.')
  if (g.parts.length >= maxParts) throw Error('This design has reached its component limit.')
  const downstream = g.wires.find((w) => w.from === source)
  const base = sample.name.replace(/\s+\d+$/, '').slice(0, 54)
  let i = 2
  while (g.parts.some((p) => p.name === base + ' ' + i)) i++
  const clone = { ...sample, id: uid(), name: base + ' ' + i, outage: false }
  while (g.parts.some((p) => Math.abs(p.x - clone.x) < 185 && Math.abs(p.y - clone.y) < 125))
    clone.y += 148
  if (clone.y > 100000) throw Error('Move the server closer to the center first.')
  const next = { ...g, parts: [...g.parts, clone], wires: [...g.wires] }
  for (const link of [
    wire(hub, clone),
    ...(downstream ? [{ ...downstream, from: clone.id }] : []),
  ]) {
    const problem = connectionError(next, link)
    if (problem) throw Error(problem)
    next.wires.push(link)
  }
  return next
}

// The ordinary graph has fixed membership. Richer discovery experiments replay
// the arrivals at a chosen hub without changing the rest of the design.
export function staticRoutes(g: Graph) {
  const tables = new Map<string, Int8Array>()
  for (const n of g.parts)
    if (n.kind === 'hash') {
      const count = g.wires.filter((w) => w.from === n.id).length
      const p = n.distribution ?? preset(0, 2)
      tables.set(n.id, layout({ ...p, method: 'Consistent hashing' }, (1 << count) - 1).owners)
    }
  return (id: string, shopper: number) => tables.get(id)![position(shopper) % 10000]
}
