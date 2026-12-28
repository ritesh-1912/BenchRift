import { useState, useEffect, type CSSProperties } from 'react'
import {
  Globe2,
  CreditCard,
  Ticket,
  Crown,
  Activity,
  Gauge,
  Workflow,
  Monitor,
  Server,
  Layers3,
  Database,
  Network,
  ListOrdered,
  Cpu,
  Send,
  Trash2,
  GripVertical,
  ArrowRight,
  SlidersHorizontal,
  Unplug,
  ShieldCheck,
  Repeat2,
} from 'lucide-react'
import { useUpdateNodeInternals, Handle, Position, type Node, type NodeProps } from '@xyflow/react'
import {
  voterTarget,
  shardTarget,
  shardControl,
  hubKind,
  routeControl,
  cacheKind,
  controlKind,
  names,
  maxRate,
  kinds,
  ports,
  processing,
  connectionError,
  wireId,
  type Kind,
  type Part,
  type Port,
  type Graph,
  type Wire,
} from './graph'
import type { Stats } from './engine'

const icons = {
  local: Layers3,
  shared: Database,
  shardRouter: Network,
  sharded: Database,
  mover: Cpu,
  cdc: Activity,
  hash: Network,
  pool: Server,
  registry: ListOrdered,
  checker: Activity,
  channel: Send,
  coordinator: ShieldCheck,
  gateway: ShieldCheck,
  limiter: Gauge,
  client: Monitor,
  api: Server,
  cache: Layers3,
  db: Database,
  balance: Network,
  queue: ListOrdered,
  worker: Cpu,
  reply: Send,
}
const colors = {
  local: 'cache',
  shared: 'cache',
  shardRouter: 'blue',
  sharded: 'purple',
  mover: 'scan',
  cdc: 'cache',
  hash: 'purple',
  pool: 'cache',
  registry: 'blue',
  checker: 'scan',
  channel: 'blue',
  coordinator: 'purple',
  gateway: 'purple',
  limiter: 'scan',
  client: 'blue',
  api: 'purple',
  cache: 'cache',
  db: 'scan',
  balance: 'blue',
  queue: 'purple',
  worker: 'scan',
  reply: 'cache',
}
const hints = {
  local:
    'A per-server copy. Open Cache Lab to investigate keys. Ordinary replay uses the hit rate.',
  shared: 'A shared copy across servers. Open Cache Lab to test expiration and refreshes.',
  shardRouter: 'Routes to a cluster. Open Shard Lab to choose how customer groups are placed.',
  sharded: 'A cluster with one total rate in Studio. Open Shard Lab to inspect each shard.',
  mover: 'Connect Control to a shard router or database for checkpointed migration.',
  cdc: 'Connect Control to a shard router or database to start with live change capture.',
  hash: 'Consistent hashing in ordinary replay. Open The Great Reshuffle to test other policies.',
  pool: 'Connect two to six servers. The pool takes turns in ordinary replay.',
  registry: 'Connect to a routing component to start with change notifications.',
  checker: 'Connect to a routing component for 100 ms local health checks.',
  channel: 'Connect Control to a cache. Its Cache Lab starts with event invalidation enabled.',
  coordinator: 'Connect Control to a cache to coordinate refreshes in its Cache Lab.',
  gateway: 'Route catalog and checkout calls separately. Use Traffic Lab to configure protection.',
  limiter: 'Check request allowances before sending work onward. Open Traffic Lab to set a rule.',
  client: 'Starts each request in the traffic pattern.',
  api: 'Handles requests before passing them on.',
  cache: 'A hit returns a saved price. A miss needs a fresh lookup.',
  db: 'Looks up records. Extra requests wait in line.',
  balance: 'Takes turns sending one request to each destination.',
  queue: 'Holds jobs until they can leave. New arrivals beyond the limit are dropped.',
  worker: 'Processes jobs in the order they arrive.',
  reply: 'Counts completed requests.',
}
const tint = (k: Kind) => ({ '--st-color': 'var(--' + colors[k] + ')' }) as CSSProperties
export function Glyph({ kind }: { kind: Kind }) {
  const Icon = icons[kind]
  return (
    <span className="st-glyph" style={tint(kind)}>
      <Icon />
    </span>
  )
}
export const dragType = 'application/x-benchrift'
export function Library({ g, add }: { g: Graph; add: (k: Kind) => void }) {
  return (
    <div className="st-library">
      <h2>Components</h2>
      <div>
        {kinds.map((k) => {
          const used = (k === 'reply' || k === 'client') && g.parts.some((n) => n.kind === k)
          return (
            <button
              key={k}
              disabled={used}
              draggable={!used}
              title={used ? 'Already on this canvas' : hints[k]}
              onDragStart={(e) => {
                e.dataTransfer.setData(dragType, k)
                e.dataTransfer.effectAllowed = 'copy'
              }}
              onClick={() => add(k)}
            >
              <Glyph kind={k} />
              {names[k]}
              <GripVertical />
            </button>
          )
        })}
      </div>
      <p>Drag onto the canvas or a line. Tap to add.</p>
    </div>
  )
}
export type BlockNode = Node<
  {
    n: Part
    member?: import('./routing').RouteFrame['members'][number]
    strategy?: string
    stat?: Stats
    retry?: { count: number; policy: string; limited: boolean }
    incident?: { state: string; fault: string; boost: boolean }
    trace: boolean
    top: boolean
  },
  'block'
>
export function Block({
  data: { n, member, strategy, stat: s, trace, top, incident, retry },
}: NodeProps<BlockNode>) {
  const refresh = useUpdateNodeInternals()
  useEffect(() => {
    refresh(n.id)
  }, [top, n.id, refresh])
  const cache = cacheKind(n.kind)
  const active = incident?.state === 'Active'
  const boosted = incident?.boost && ['Restored', 'Catching up'].includes(incident.state)
  const subtitle = member
    ? (member.actual ? 'Offline' : member.health) + ' · ' + n.rate + '/s'
    : (strategy ??
      (active
        ? incident.fault
        : boosted
          ? n.rate * 2 + ' / sec · 2×'
          : processing(n.kind)
            ? n.rate + ' / sec'
            : cache
              ? n.hits + '% hits'
              : n.kind === 'client'
                ? 'Traffic source'
                : n.kind === 'reply'
                  ? 'Completed'
                  : n.kind === 'hash'
                    ? 'Consistent hashing'
                    : n.kind === 'shardRouter'
                      ? 'Shard directory'
                      : hubKind(n.kind)
                        ? 'Round robin'
                        : controlKind(n.kind)
                          ? shardControl(n.kind)
                            ? 'Migration control'
                            : routeControl(n.kind)
                              ? 'Discovery control'
                              : 'Cache Lab control'
                          : n.protection?.enabled
                            ? n.protection.global + ' / sec'
                            : 'Open'))
  return (
    <div
      className={
        'st-block' +
        (member ? ' rt-member' : '') +
        (trace ? ' traced' : '') +
        (retry && s?.waiting.length ? ' rs-pressure' : '') +
        (active ? ' fl-fault' : incident?.state === 'Catching up' ? ' fl-recovering' : '')
      }
      style={tint(n.kind)}
    >
      {n.kind !== 'client' && !controlKind(n.kind) && (
        <Handle type="target" id="in" position={top ? Position.Top : Position.Left} />
      )}
      <div>
        <Glyph kind={n.kind} />
        <div>
          <strong>{n.name}</strong>
          <small>{n.cluster ? n.cluster.work.replicas + ' replicas · Lab' : subtitle}</small>
        </div>
      </div>
      {member ? (
        <div className="st-stats rt-stats">
          <span>{member.calls} in</span>
          <b className={member.waiting ? 'warn' : ''}>{member.waiting} queued</b>
          <i style={{ width: Math.min(100, (member.served * 1000) / n.rate) + '%' }} />
        </div>
      ) : (
        <div className="st-stats">
          <span>
            {s?.sent ?? 0} {cache ? 'routed' : n.kind === 'reply' ? 'done' : 'sent'}
          </span>
          <b className={s?.offline || s?.waiting.length || s?.dropped ? 'warn' : ''}>
            {incident && s?.waiting.length
              ? s.waiting.length + ' waiting'
              : active
                ? cache
                  ? (s?.hits ?? 0) + ' hits'
                  : 'Paused'
                : s?.offline && !incident
                  ? 'Offline'
                  : s?.waiting.length
                    ? s.waiting.length + ' waiting'
                    : s?.dropped
                      ? s.dropped + ' lost'
                      : cache
                        ? (s?.hits ?? 0) + ' hits'
                        : s?.sent
                          ? 'Active'
                          : 'Ready'}
          </b>
        </div>
      )}
      {retry && (
        <span className={'rs-badge' + (retry.limited ? ' guarded' : '')}>
          {retry.limited ? <ShieldCheck /> : <Repeat2 />}
          {retry.policy} · {retry.count} retries
        </span>
      )}
      {ports(n.kind).map((p) => (
        <Handle
          key={p}
          type="source"
          id={p}
          position={p === 'miss' || p === 'checkout' ? Position.Bottom : Position.Right}
          title={p}
        >
          {(cache || n.kind === 'gateway') && <span>{p}</span>}
        </Handle>
      ))}
    </div>
  )
}
export function NameField({
  name,
  label,
  commit,
}: {
  name: string
  label: string
  commit: (s: string) => void
}) {
  return (
    <input
      key={name}
      maxLength={60}
      aria-label={label}
      defaultValue={name}
      onKeyDown={(e) => {
        if (e.key === 'Escape') e.currentTarget.value = name
        if (['Escape', 'Enter'].includes(e.key)) e.currentTarget.blur()
      }}
      onBlur={(e) => {
        const value = e.target.value.trim() || name
        e.target.value = value
        if (value !== name) commit(value)
      }}
    />
  )
}
export function Range({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  change,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  change: (v: number) => void
}) {
  return (
    <label className="st-range">
      <span>
        {label}
        <b>
          {value}
          {unit}
        </b>
      </span>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => change(e.target.valueAsNumber)}
      />
    </label>
  )
}
type InspectorProps = {
  regionLab?: (id: string) => void
  chargeLab?: (id: string) => void
  bookingLab?: (id: string) => void
  councilLab?: (id: string) => void
  shardLab?: (id: string) => void
  reshuffle?: (id: string) => void
  cacheLab?: (id: string) => void
  trafficLab?: (id: string) => void
  observe?: (id: string) => void
  saga?: (id: string) => void
  broker?: (id: string) => void
  cluster?: (id: string) => void
  scale?: (id: string, source: string) => void
  route?: (id: string) => void
  copyReplica: (group: string, source: string) => void
  protect?: (id: string) => void
  g: Graph
  selected: string
  select: (s: string) => void
  edit: (n: Part) => void
  connect: (w: Wire) => void
  remove: (id: string) => void
  insert: (k: Kind, w: Wire) => void
}
export function Inspector({
  regionLab,
  chargeLab,
  bookingLab,
  councilLab,
  shardLab,
  reshuffle,
  cacheLab,
  trafficLab,
  observe,
  saga,
  broker,
  cluster,
  scale,
  route,
  copyReplica,
  protect,
  g,
  selected,
  select,
  edit,
  connect,
  remove,
  insert,
}: InspectorProps) {
  const n = g.parts.find((p) => p.id === selected)
  const w = g.wires.find((e) => wireId(e) === selected)
  const [copyFrom, setCopyFrom] = useState('')
  const choices = g.wires.filter((e) => e.from === selected)
  const sample = choices.find((e) => e.to === copyFrom)?.to ?? choices[0]?.to
  const [kind, setKind] = useState<Kind>('api')
  const name = (id: string) => g.parts.find((p) => p.id === id)?.name
  function output(n: Part, port: Port) {
    const links = g.wires.filter((e) => e.from === n.id && e.port === port)
    const options = g.parts.filter((p) => !connectionError(g, { from: n.id, to: p.id, port }))
    return (
      <div key={port} className="st-output">
        {links.map((e) => (
          <button key={e.to} title="Edit connection" onClick={() => select(wireId(e))}>
            {port === 'out' ? 'To' : port}
            <ArrowRight />
            {name(e.to)}
          </button>
        ))}
        {(!links.length || hubKind(n.kind)) && (
          <select
            aria-label={'Connect ' + port}
            value=""
            onChange={(e) => connect({ from: n.id, to: e.target.value, port })}
          >
            <option value="" disabled>
              {options.length
                ? port === 'out'
                  ? 'Connect to…'
                  : port + ' to…'
                : 'Add a destination'}
            </option>
            {options.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
      </div>
    )
  }
  return (
    <div className="st-inspector">
      <h2>
        <SlidersHorizontal />
        Inspector
      </h2>
      <select
        aria-label="Inspect component or connection"
        value={n || w ? selected : ''}
        onChange={(e) => select(e.target.value)}
      >
        <option value="">Choose a component</option>
        {g.parts.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
        {g.wires.map((e) => (
          <option key={wireId(e)} value={wireId(e)}>
            {name(e.from)} → {name(e.to)}
          </option>
        ))}
      </select>
      {n ? (
        <>
          <div className="st-name">
            <Glyph kind={n.kind} />
            <NameField
              label="Component name"
              name={n.name}
              commit={(name) => edit({ ...n, name })}
            />
          </div>
          <p>{hints[n.kind]}</p>
          {cacheLab && cacheKind(n.kind) && (
            <>
              <button className="btn" onClick={() => cacheLab(n.id)}>
                <Layers3 />
                Cache Lab
              </button>
              <Range
                label="Lab database capacity"
                unit="/s"
                min={10}
                max={500}
                step={10}
                value={n.rate}
                change={(rate) => edit({ ...n, rate })}
              />
              {n.caching && (
                <small>
                  Lab · {n.caching.eviction} · {n.caching.ttl} ms
                </small>
              )}
            </>
          )}
          {trafficLab && ['gateway', 'limiter'].includes(n.kind) && (
            <>
              <button className="btn" onClick={() => trafficLab(selected)}>
                <Gauge />
                Traffic Lab
              </button>
              <small>
                {n.protection?.enabled ? 'Cap · ' + n.protection.global + '/s' : 'Open gateway'}
              </small>
            </>
          )}
          {(n.kind === 'gateway' || n.kind === 'limiter') && (
            <Range
              label="Lab service capacity"
              unit="/s"
              min={10}
              max={500}
              step={10}
              value={n.rate}
              change={(rate) => edit({ ...n, rate })}
            />
          )}
          {observe && (
            <>
              <button className="btn" onClick={() => observe(selected)}>
                <Activity />
                Trace Lab
              </button>
              {n.monitor && (
                <small>Trace sampling · {n.monitor.traces ? n.monitor.rate : 0}%</small>
              )}
            </>
          )}
          {regionLab && ['api', 'db', 'gateway', 'sharded'].includes(n.kind) && (
            <>
              <button className="btn" onClick={() => regionLab(n.id)}>
                <Globe2 />
                Global Resilience Lab
              </button>
              {n.regional && <small>Regions · {n.regional.architecture}</small>}
            </>
          )}
          {chargeLab && ['worker', 'api'].includes(n.kind) && (
            <>
              <button className="btn" onClick={() => chargeLab(n.id)}>
                <CreditCard />
                Idempotency Lab
              </button>
              {n.payment && <small>Payment · {n.payment.method}</small>}
            </>
          )}
          {saga && ['worker', 'api'].includes(n.kind) && (
            <>
              <button className="btn" onClick={() => saga(selected)}>
                <Workflow />
                Saga Lab
              </button>
              {n.saga && <small>Saved workflow · {n.saga.policy.mode}</small>}
            </>
          )}
          {broker && n.kind === 'queue' && (
            <>
              <button className="btn" onClick={() => broker(selected)}>
                <ListOrdered />
                Event Lab
              </button>
              {n.broker && (
                <p>
                  Saved broker · {n.broker.traffic.orders} orders · {n.broker.policy.workers}{' '}
                  workers per queue
                </p>
              )}
            </>
          )}
          {bookingLab && voterTarget(n.kind) && (
            <>
              <button className="btn" onClick={() => bookingLab(n.id)}>
                <Ticket />
                Concurrency Lab
              </button>
              {n.booking && (
                <p>
                  {n.booking.servers} servers · {n.booking.method}
                </p>
              )}
            </>
          )}
          {councilLab && voterTarget(n.kind) && (
            <>
              <button className="btn" onClick={() => councilLab(n.id)}>
                <Crown />
                Consensus Lab
              </button>
              {n.consensus && (
                <p>
                  {n.consensus.size} voters · {n.consensus.majority ? 'Majority' : 'Local approval'}
                </p>
              )}
            </>
          )}
          {shardLab && shardTarget(n.kind) && (
            <>
              <button className="btn" onClick={() => shardLab(n.id)}>
                <Database />
                Shard Lab
              </button>
              {n.partitioning && (
                <p>
                  {n.partitioning.shards} shards · {n.partitioning.mode}
                </p>
              )}
            </>
          )}
          {cluster && n.kind === 'db' && (
            <>
              <button className="btn" onClick={() => cluster(selected)}>
                <Database />
                Database Cluster
              </button>
              {n.cluster && (
                <p>
                  Consistency Lab · {n.cluster.work.replicas} replicas · {n.cluster.work.stock} in
                  stock
                </p>
              )}
            </>
          )}
          {processing(n.kind) && (
            <>
              <Range
                label="Capacity"
                unit="/s"
                min={10}
                max={maxRate(n.kind)}
                step={10}
                value={n.rate}
                change={(rate) => edit({ ...n, rate })}
              />
              {n.kind === 'queue' && (
                <Range
                  label="Queue limit"
                  min={1}
                  max={500}
                  value={n.buffer}
                  change={(buffer) => edit({ ...n, buffer })}
                />
              )}
              <label className="st-check">
                <input
                  type="checkbox"
                  checked={n.outage}
                  onChange={() => edit({ ...n, outage: !n.outage })}
                />
                Pause from 400 to 700 ms
              </label>
            </>
          )}
          {cacheKind(n.kind) && (
            <Range
              label="Cache hit rate"
              unit="%"
              min={0}
              max={100}
              value={n.hits}
              change={(hits) => edit({ ...n, hits })}
            />
          )}
          {hubKind(n.kind) && sample && (
            <>
              {reshuffle && choices.length <= 6 && (
                <button className="btn" onClick={() => reshuffle(n.id)}>
                  <Workflow />
                  The Great Reshuffle
                </button>
              )}
              {choices.length > 6 && <p>Choose up to six destinations for The Great Reshuffle.</p>}
              {n.distribution && <p>Lab plan · {n.distribution.method}</p>}
            </>
          )}
          {hubKind(n.kind) && sample && (
            <>
              {n.kind === 'balance' && route && (
                <button className="btn primary" onClick={() => route(selected)}>
                  <Network />
                  Automatic failover
                </button>
              )}
              {n.kind === 'balance' && scale && (
                <button className="btn" onClick={() => scale(selected, sample)}>
                  Auto Scaling Group
                </button>
              )}
              {n.scaling && (
                <p>
                  Saved scaling group · {n.scaling.plan.min}–{n.scaling.plan.max} servers ·{' '}
                  {n.scaling.scenario.rate}/s each
                </p>
              )}
              <select
                aria-label="Replica to copy"
                value={sample}
                onChange={(e) => setCopyFrom(e.target.value)}
              >
                {choices.map((e) => (
                  <option key={e.to} value={e.to}>
                    Copy {name(e.to)}
                  </option>
                ))}
              </select>
              <button className="btn" onClick={() => copyReplica(selected, sample)}>
                Add replica
              </button>
            </>
          )}
          {ports(n.kind).map((p) => output(n, p))}
          <button className="st-remove" onClick={() => remove(n.id)}>
            <Trash2 />
            Remove component
          </button>
        </>
      ) : w ? (
        <>
          {protect && processing(g.parts.find((p) => p.id === w.to)!.kind) && (
            <button className="btn" onClick={() => protect(selected)}>
              <ShieldCheck />
              Add circuit breaker
            </button>
          )}
          {w.port !== 'control' && (
            <>
              <p>
                Insert a step on this connection. A new cache sends hits straight to the response.
              </p>
              <select
                aria-label="Insert component"
                value={kind}
                onChange={(e) => setKind(e.target.value as Kind)}
              >
                {kinds
                  .filter((k) => k !== 'reply' && k !== 'client' && !controlKind(k))
                  .map((k) => (
                    <option key={k} value={k}>
                      {names[k]}
                    </option>
                  ))}
              </select>
              <button className="btn" onClick={() => insert(kind, w)}>
                Insert on line
              </button>
            </>
          )}
          <button className="st-remove" onClick={() => remove(selected)}>
            <Unplug />
            Disconnect
          </button>
        </>
      ) : (
        <p>
          Select a component to change how it works. Join an output dot to an input, or choose a
          destination here.
        </p>
      )}
    </div>
  )
}
