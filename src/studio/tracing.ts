import { simulate, type Incident } from './engine.ts'
import type { Graph, Load } from './graph.ts'
import { enabled } from './instrument.ts'

export const incidents = {
  pool: {
    title: 'The Invisible Bottleneck',
    goal: 'Explain an 8 s checkout. Bring BR-1042 below 1 s and finish the export.',
    hint: 'Compare Inventory with the query inside it. Who else uses the pool?',
    count: 240,
  },
  tail: {
    title: 'The Slowest 1%',
    goal: 'Find the ten outliers and bring the maximum below 1 s.',
    hint: 'Compare the maximum with P99. Inspect a request that takes the old pricing route.',
    count: 1000,
  },
  missing: {
    title: 'The Missing Span',
    goal: 'Account for the hidden 4.2 s and restore a sub-second checkout.',
    hint: 'A downstream lookup lost its parent ID. Look for a disconnected trace.',
    count: 160,
  },
  cascade: {
    title: 'The Butterfly Effect',
    goal: 'Stop retry amplification. Bring P95 below 1 s with no failures.',
    hint: 'Look at the very first slow query and count its retries. Check the next requests.',
    count: 300,
  },
  sale: {
    title: 'Black Friday: Blindspot',
    goal: 'Resolve all three causes · P95 < 500 ms · P99 < 1 s · Errors < 1% · ≤ 100 credits',
    hint: 'Investigate export ownership, repeated queries and the detached pricing calls. Keep at least one example of each.',
    count: 5000,
  },
}
export type Case = keyof typeof incidents
export const causes = {
  hold: 'Export workers retain connections',
  pricing: 'Slow pricing lookup',
  retry: 'Slow queries trigger retries',
  payment: 'Payment is overloaded',
  api: 'Gateway CPU is saturated',
}
export type Cause = keyof typeof causes
export const needed: Record<Case, Cause[]> = {
  pool: ['hold'],
  tail: ['pricing'],
  missing: ['pricing'],
  cascade: ['retry'],
  sale: ['hold', 'retry', 'pricing'],
}
export const strategies = {
  full: 'Full tracing',
  head: 'Head · at entry',
  random: 'Random sample',
  tail: 'Tail · prioritize slow & failed',
  error: 'Errors only',
  slow: 'Slow requests only',
}
export type Lens = {
  detail: boolean
  db: boolean
  pool: boolean
  owners: boolean
  workers: boolean
  logs: boolean
  propagate: boolean
  metrics: boolean
  strategy: keyof typeof strategies
  rate: number
}
export const basic: Lens = {
  detail: true,
  db: false,
  pool: false,
  owners: false,
  workers: false,
  logs: true,
  metrics: true,
  propagate: false,
  strategy: 'full',
  rate: 100,
}
export const full: Lens = {
  ...basic,
  db: true,
  pool: true,
  owners: true,
  workers: true,
  propagate: true,
}
export type Plan = {
  export: 'hold' | 'release' | 'split' | 'cancel' | 'limit'
  size: number
  cpu: boolean
  api: boolean
  timeout: number
  pricing: boolean
  index: boolean
  cap: boolean
}
export const baseline: Plan = {
  export: 'hold',
  size: 10,
  cpu: false,
  api: false,
  timeout: 0,
  pricing: false,
  index: false,
  cap: false,
}
export type Span = {
  key: string
  name: string
  start: number
  end: number
  parent?: string
  kind: 'service' | 'wait' | 'query' | 'pricing' | 'retry'
  critical: boolean
  detail: string
  node?: string
}
export type Trace = {
  id: number
  start: number
  end: number
  error: boolean
  spans: Span[]
  broken: boolean
}
export type Lease = {
  slot: number
  start: number
  queryEnd: number
  end: number
  owner: string
  id?: number
}
export type Run = {
  traces: Trace[]
  leases: Lease[]
  end: number
  exportEnd: number
  plan: Plan
  size: number
  kind: Case | 'custom'
}
export const duration = (r: Trace | Span) => r.end - r.start
export const ms = (v: number) => v.toLocaleString('en-US') + ' ms'
export function percentile(sorted: number[], p: number) {
  return sorted[Math.max(0, Math.ceil((sorted.length * p) / 100) - 1)] ?? 0
}
export function stats(rows: Trace[]) {
  const times = rows.map(duration).sort((a, b) => a - b)
  const errors = rows.filter((r) => r.error).length
  return {
    requests: rows.length,
    errors,
    errorRate: rows.length ? (errors / rows.length) * 100 : 0,
    mean: Math.round(times.reduce((a, b) => a + b, 0) / (times.length || 1)),
    p50: percentile(times, 50),
    p95: percentile(times, 95),
    p99: percentile(times, 99),
    max: times.at(-1) ?? 0,
    slow: times.filter((x) => x >= 1000).length,
  }
}
function span(
  key: string,
  name: string,
  start: number,
  end: number,
  detail: string,
  kind: Span['kind'] = 'service',
  parent = 'root',
  critical = true,
): Span {
  return {
    key,
    name,
    start,
    end,
    detail,
    kind,
    parent: key === 'root' ? undefined : parent,
    critical,
  }
}
// Reserve the first free connection in arrival order. Intervals are half-open:
// a connection released at 2,100 ms is available to a checkout at 2,100 ms.
export function replay(kind: Case, plan = baseline): Run {
  const sale = kind === 'sale',
    storm = kind === 'cascade' || sale
  const exporting = (kind === 'pool' || sale) && plan.export !== 'cancel'
  const leases: Lease[] = [],
    traces: Trace[] = []
  const free = Array<number>(plan.size).fill(0)
  let exportEnd = 0
  const choose = () => free.indexOf(Math.min(...free))
  function reserveExports() {
    const parallel = plan.export === 'limit' ? 2 : 10
    for (let j = 0; j < 10; j++) {
      const start = 1920 + Math.floor(j / parallel) * 7680
      const slot = plan.export === 'split' ? plan.size + j : j % parallel
      const queryEnd = start + 180,
        end = queryEnd + 7500
      if (plan.export !== 'split') free[slot] = plan.export === 'release' ? queryEnd : end
      leases.push({
        slot,
        start,
        queryEnd,
        end: plan.export === 'release' ? queryEnd : end,
        owner: 'Catalog export ' + (j + 1),
      })
      exportEnd = Math.max(end, exportEnd)
    }
  }
  for (let i = 0; i < incidents[kind].count; i++) {
    if (i === 42 && exporting) reserveExports()
    const id = 1000 + i
    const start =
      i < 42
        ? i * (kind === 'missing' ? 40 : 35)
        : 2000 + (i - 42) * (sale ? 10 : kind === 'cascade' ? 18 : 52)
    const gateway = sale ? 50 : 100,
      confirm = sale ? 50 : 200
    const fork = start + gateway
    const pay = fork + (sale ? 120 : 600)
    const outlier = (kind === 'tail' || sale) && i % 100 === 42
    const hidden = kind === 'missing' || (sale && outlier)
    const priceDelay =
      (kind === 'missing' || outlier) && !plan.pricing ? (kind === 'missing' ? 4200 : 5400) : 0
    const spike = storm && i >= 42 && (i - 42) % 8 === 0 && !plan.index
    const slot = choose(),
      available = Math.max(fork, free[slot])
    const timeout = plan.timeout > 0 && available - fork > plan.timeout
    const acquired = timeout ? fork + plan.timeout : available
    const wait = acquired - fork
    const query = timeout
      ? 0
      : Math.round(
          (spike ? (sale ? 600 : 1000) : sale ? 45 : kind === 'missing' ? 400 : 200) *
            (plan.cpu ? 0.75 : 1),
        )
    const repeats = spike && !plan.cap && !timeout ? 2 : 0
    const released = acquired + query * (repeats + 1)
    if (!timeout) {
      free[slot] = released
      leases.push({
        slot,
        start: acquired,
        queryEnd: released,
        end: released,
        owner: 'Checkout BR-' + id,
        id,
      })
    }
    const invEnd = released + (timeout ? 0 : priceDelay + (kind === 'missing' ? 100 : 0))
    const joined = Math.max(pay, invEnd)
    const end = joined + confirm
    const critical = invEnd >= pay
    const spans = [
      span('root', 'Checkout', start, end, 'Total elapsed time. Payment and Inventory overlap.'),
      span(
        'gateway',
        'Gateway',
        start,
        fork,
        plan.api ? 'More API replicas, same work per checkout.' : 'Request admitted and routed.',
      ),
      span(
        'pay',
        'Payment',
        fork,
        pay,
        'Runs in parallel with Inventory.',
        'service',
        'root',
        pay >= invEnd,
      ),
      span(
        'inv',
        'Inventory',
        fork,
        invEnd,
        'Includes any waiting, database work and price checks.',
        'service',
        'root',
        critical,
      ),
    ]
    if (wait)
      spans.push(
        span(
          'wait',
          'Acquire connection',
          fork,
          acquired,
          timeout ? 'Acquisition timed out.' : 'Waiting for a free database connection.',
          'wait',
          'inv',
          critical,
        ),
      )
    if (!timeout) {
      spans.push(
        span(
          'sql',
          'Stock query',
          acquired,
          acquired + query,
          spike
            ? 'A slow scan exceeded the retry threshold.'
            : 'Read the stock row on connection ' + (slot + 1) + '.',
          'query',
          'inv',
          critical,
        ),
      )
      for (let n = 1; n <= repeats; n++)
        spans.push(
          span(
            'retry' + n,
            'Retry ' + n,
            acquired + n * query,
            acquired + (n + 1) * query,
            'The client repeated the scan while holding the connection.',
            'retry',
            'inv',
            critical,
          ),
        )
      if (kind === 'missing')
        spans.push(
          span(
            'format',
            'Prepare price',
            released + priceDelay,
            released + priceDelay + 100,
            'Local inventory processing.',
            'service',
            'inv',
            critical,
          ),
        )
      if (hidden || outlier)
        spans.push(
          span(
            'pricing',
            'Pricing lookup',
            released,
            released + priceDelay,
            priceDelay
              ? 'Legacy pricing made a blocking lookup.'
              : 'Price served from the local cache.',
            'pricing',
            'inv',
            critical,
          ),
        )
    }
    if (kind === 'missing' && !timeout) spans.sort((a, b) => a.start - b.start)
    spans.push(
      span(
        'confirm',
        timeout ? 'Return error' : 'Confirmation',
        joined,
        end,
        'Wait for both parallel operations before replying.',
      ),
    )
    traces.push({ id, start, end, error: timeout, spans, broken: hidden })
  }
  return {
    kind,
    traces,
    leases,
    exportEnd,
    end: Math.max(exportEnd, ...traces.map((r) => r.end)),
    plan,
    size: plan.size + (plan.export === 'split' && exporting ? 10 : 0),
  }
}

export type Custom = { g: Graph; load: Load; target: string; incident?: Incident }
export function studioRun({ g, load, incident }: Custom): Run {
  const run = simulate(g, load, incident)
  const nodes = new Map(g.parts.map((n) => [n.id, n]))
  const traces = run.requests.map((r) => {
    const start = r.arrival * 100,
      end = (r.finish ?? r.dropped ?? run.frames.length - 1) * 100
    const spans = [
      span(
        'root',
        'Request',
        start,
        end,
        'Studio traffic uses 100 ms intervals. Several services can finish in one tick.',
      ),
    ]
    let prev = start
    for (const v of r.visits) {
      const n = nodes.get(v.part)!
      const next = (v.exit ?? r.dropped ?? end / 100) * 100
      spans.push({
        ...span(
          'node:' + v.part,
          n.name,
          prev,
          next,
          'Reached tick ' +
            v.entry +
            '. ' +
            (next === prev
              ? 'Completed in the same tick.'
              : 'Includes time queued at this component.'),
        ),
        node: n.id,
      })
      prev = next
    }
    return { id: r.id, start, end, error: !!r.dropped, spans, broken: false }
  })
  return {
    kind: 'custom',
    traces,
    leases: [],
    size: 0,
    exportEnd: 0,
    end: (run.frames.length - 1) * 100,
    plan: baseline,
  }
}
export function hash(id: number) {
  let x = Math.imul(id ^ 0x9e3779b9, 0x45d9f3b)
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b)
  return ((x ^ (x >>> 16)) >>> 0) % 100
}
export function retain(r: Trace, l: Lens) {
  switch (l.strategy) {
    case 'full':
      return true
    case 'head':
      return hash(r.id) < l.rate
    case 'random':
      return hash(r.id + 733) < l.rate
    case 'tail':
      return r.error || duration(r) >= 1000 || hash(r.id) < l.rate
    case 'error':
      return r.error
    case 'slow':
      return duration(r) >= 1000
  }
}
export function observed(r: Trace, l: Lens, g?: Graph) {
  if (!retain(r, l)) return []
  let connected = true
  return r.spans.filter((s) => {
    if (s.key === 'root') return true
    if (!l.detail) return false
    if (s.node) {
      const m = g?.parts.find((n) => n.id === s.node)?.monitor ?? enabled
      connected = connected && m.context
      return connected && m.traces && hash(r.id) < m.rate
    }
    if (s.kind === 'query' || s.kind === 'retry') return l.db
    if (s.kind === 'wait') return l.pool
    if (s.kind === 'pricing') return !r.broken || l.propagate
    return true
  })
}
export function coverage(run: Run, l: Lens, g?: Graph) {
  let captured = 0,
    slow = 0,
    spans = 0
  const evidence = new Set<Cause>()
  const workers = run.leases.filter((v) => !v.id && v.end > v.queryEnd)
  for (const r of run.traces) {
    const list = observed(r, l, g)
    if (!list.length) continue
    captured++
    if (duration(r) >= 1000) slow++
    spans += list.length
    for (const s of list) {
      if (s.kind === 'pricing' && duration(s)) evidence.add('pricing')
      if (s.kind === 'retry') evidence.add('retry')
      if (
        s.kind === 'wait' &&
        l.owners &&
        l.workers &&
        workers.some((v) => v.end > s.start && v.queryEnd < s.end)
      )
        evidence.add('hold')
    }
  }
  // Teaching units, independent of JavaScript object size or any hosted pricing.
  const bytes = spans * 240 + captured * (l.logs ? 160 : 0)
  return {
    captured,
    spans,
    slow,
    bytes,
    credits:
      Math.ceil(bytes / 20000) + (l.metrics ? 3 : 0) + (l.owners ? 4 : 0) + (l.workers ? 3 : 0),
    evidence: [...evidence],
  }
}
export function occupants(run: Run, t: number) {
  return run.leases.filter((c) => c.start <= t && t < c.end)
}
export function waiting(run: Run, t: number) {
  return run.traces.reduce(
    (n, r) =>
      n +
      Number(
        r.start <= t &&
          t < r.end &&
          r.spans.some((s) => s.kind === 'wait' && s.start <= t && t < s.end),
      ),
    0,
  )
}
export function unaccounted(list: Span[], parent: Span) {
  // Count the union of child intervals so parallel work is never summed twice.
  let cursor = parent.start,
    covered = 0
  for (const s of list.filter((s) => s.parent === parent.key).sort((a, b) => a.start - b.start)) {
    covered += Math.max(0, s.end - Math.max(s.start, cursor))
    cursor = Math.max(cursor, s.end)
  }
  return duration(parent) - covered
}
export function series(run: Run) {
  const step = Math.max(1, Math.ceil(run.end / 48))
  return Array.from({ length: 49 }, (_, i) => {
    const t = Math.min(i * step, run.end)
    const completed = run.traces.filter((r) => r.end > t - 1000 && r.end <= t)
    const p = stats(completed)
    return {
      t,
      p95: p.p95,
      rps: completed.length,
      busy: occupants(run, t).length,
      waiting: waiting(run, t),
      errors: p.errors,
    }
  })
}
export function achieved(kind: Case, run: Run, credits: number) {
  const m = stats(run.traces)
  if (kind === 'sale')
    return (
      m.p95 < 500 &&
      m.p99 < 1000 &&
      m.errorRate < 1 &&
      credits <= 100 &&
      !!run.exportEnd &&
      !run.traces.some((r) =>
        r.spans.some((s) => s.kind === 'retry' || (s.kind === 'pricing' && duration(s) > 0)),
      )
    )
  if (m.errors) return false
  if (kind === 'pool') return duration(run.traces[42]) < 1000 && !!run.exportEnd
  if (kind === 'cascade')
    return m.p95 < 1000 && !run.traces.some((r) => r.spans.some((s) => s.kind === 'retry'))
  return m.max < 1000
}

export type LogRow = {
  id: number
  service: string
  key: string
  at: number
  level: 'INFO' | 'WARN' | 'ERROR'
  text: string
}
export function logs(run: Run, l: Lens, g?: Graph) {
  const result: LogRow[] = []
  if (!l.logs) return result
  for (const r of run.traces) {
    for (const s of observed(r, l, g)) {
      if (s.node && g?.parts.find((n) => n.id === s.node)?.monitor?.logs === false) continue
      const wait = s.kind === 'wait',
        error = r.error && s.key === 'root'
      result.push({
        id: r.id,
        service: s.name,
        key: s.key,
        at: wait ? s.start : s.end,
        level: error
          ? 'ERROR'
          : wait || s.kind === 'retry' || duration(s) >= 1000
            ? 'WARN'
            : 'INFO',
        text: wait
          ? 'No free connection · ' + ms(duration(s)) + ' wait'
          : s.detail + ' · ' + ms(duration(s)),
      })
    }
  }
  return result.sort((a, b) => a.at - b.at)
}
export type Pin = { id: number; at: number; label: string; cause?: Cause }
export function diagnose(pins: Pin[], hypotheses: Cause[], kind: Case, recorded: Cause[]) {
  return (
    needed[kind].length === hypotheses.length &&
    needed[kind].every(
      (k) => hypotheses.includes(k) && recorded.includes(k) && pins.some((p) => p.cause === k),
    )
  )
}
export function pinSpan(r: Trace, s: Span): Pin {
  return {
    id: r.id,
    at: s.start,
    label: s.name + ' · ' + ms(duration(s)) + ' · ' + s.detail,
    cause:
      s.kind === 'pricing' && duration(s) > 0
        ? 'pricing'
        : s.kind === 'retry'
          ? 'retry'
          : undefined,
  }
}
export function leasePin(c: Lease, t: number, id: number): Pin {
  const upload = c.queryEnd <= t && t < c.end && !c.id
  return {
    id,
    at: t,
    label:
      c.owner +
      ' · Connection ' +
      (c.slot + 1) +
      ' held for ' +
      ms(t - c.start) +
      (upload ? ' · Upload in progress after query' : ' · Reading data'),
    cause: upload ? 'hold' : undefined,
  }
}
