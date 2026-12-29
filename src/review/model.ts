import { cacheKind, controlKind, type Graph } from '../studio/graph.ts'
import { cases, fmt } from '../interviews/cases.ts'
import {
  example,
  starter,
  verify,
  isDb,
  issues,
  componentCost,
  type Setup,
  type Proof,
} from '../interviews/design.ts'

export type { Setup }
export const defaults = {
  budget: 600,
  reads: 100000,
  writes: 5000,
  hits: 85,
  ms: 300,
  recovery: 15,
}
export type Goals = typeof defaults
export const limits: Record<keyof Goals, [string, number, number]> = {
  budget: ['Steady credits', 1, 10000],
  reads: ['Peak reads/s', 100, 1000000],
  writes: ['Write attempts/s', 1, 100000],
  hits: ['Stress hit rate (%)', 0, 100],
  ms: ['Read P95 (ms)', 1, 5000],
  recovery: ['Recovery (s)', 1, 60],
}
export function original(graph = example(true)): Setup {
  const d = starter(cases[0])
  return {
    ...d,
    graph,
    fleet: { servers: 75, shards: 3, elastic: true, standby: true, guard: true },
    schema: { ...d.schema, unique: true, index: true },
    dedupe: true,
  }
}
export function harden(d: Setup): Setup {
  return {
    ...d,
    dedupe: true,
    schema: { ...d.schema, unique: d.schema.unique || !d.schema.atomic, index: true, expiry: true },
    fleet: { ...d.fleet, standby: true, guard: true },
  }
}
export const cost = (d: Setup) =>
  d.graph.parts.reduce(
    (n, p) => n + componentCost(p, d.fleet),
    (d.fleet.standby ? 100 : 0) + (d.fleet.elastic ? 30 : 0),
  )
function degrade(g: Graph, rate: number) {
  return {
    ...g,
    parts: g.parts.map((p) => (cacheKind(p.kind) ? { ...p, hits: Math.min(p.hits, rate) } : p)),
  }
}
export function checkGraph(g: Graph) {
  const errors = issues(g)
  if (
    g.parts.filter((p) => p.kind === 'client').length !== 1 ||
    g.parts.filter((p) => p.kind === 'reply').length !== 1
  )
    errors.push('Use one client and one response.')
  return errors
}
// Reuse the Interview Room service rates and latency formula. A separate
// workload object lets a probe run below the original interview's minimum.
export function probe(d: Setup, g: Goals, round = 0) {
  const s = {
    ...cases[0],
    audience: g.reads * 10,
    seconds: 10,
    writes: g.writes,
    ms: g.ms,
    budget: g.budget,
  }
  return verify(s, d, g, round)
}
const capacity = (v: Proof) =>
  v.read === v.completed &&
  v.write === v.accepted &&
  !v.failures.some((f) => f.includes('bypasses'))
const serves = (v: Proof, g: Goals) => capacity(v) && v.p95 > 0 && v.p95 <= g.ms
export function loadLabel(v: Proof) {
  return (
    fmt(v.completed) +
    ' / ' +
    fmt(v.read) +
    ' reads · ' +
    fmt(v.accepted) +
    ' / ' +
    fmt(v.write) +
    ' writes · ' +
    (v.p95 ? v.p95 + ' ms' : 'no reads')
  )
}
export const util = (p: Proof['rows'][number]) =>
  p.cap === null ? 0 : p.cap === 0 ? (p.demand ? Infinity : 0) : p.demand / p.cap
export function hottest(v: Proof) {
  return v.rows.filter((p) => p.cap !== null).sort((a, b) => util(b) - util(a))[0]
}
export type Check = { name: string; ok: boolean; evidence: string }
export function evaluate(d: Setup, g: Goals) {
  const stressed = { ...d, graph: degrade(d.graph, g.hits) }
  const peak = probe(d, g, 4),
    cold = probe(stressed, g),
    spike = probe(d, g, 1),
    combined = probe(stressed, g, 1)
  const normal = probe(d, { ...g, reads: Math.ceil(g.reads / 2), writes: Math.ceil(g.writes / 2) })
  const offline = probe(
    {
      ...d,
      graph: {
        ...d.graph,
        parts: d.graph.parts.map((p) => (isDb(p) ? { ...p, outage: true } : p)),
      },
    },
    g,
  )
  const safe = peak.collision.safe && peak.repeat.safe && d.schema.expiry
  const region = peak.recovery <= g.recovery && !peak.missing && d.fleet.standby && d.fleet.guard
  const list: Check[] = [
    { name: 'Half load', ok: serves(normal, g), evidence: loadLabel(normal) },
    { name: 'Opening peak', ok: serves(peak, g), evidence: loadLabel(peak) },
    { name: 'Cache at ' + g.hits + '% or lower', ok: serves(cold, g), evidence: loadLabel(cold) },
    {
      name: 'Fivefold read spike',
      ok: serves(spike, g),
      evidence: loadLabel(spike) + ' · ' + spike.cost + ' total credits with burst',
    },
    {
      name: 'Storage outage · fail closed',
      ok: offline.accepted === 0 && peak.accepted === peak.write,
      evidence:
        fmt(offline.accepted) +
        ' writes acknowledged with storage offline. Safe behavior is zero. ' +
        fmt(offline.completed) +
        ' reads served.',
    },
    {
      name: 'H12 reservation',
      ok: peak.collision.safe && d.schema.expiry,
      evidence:
        peak.collision.count + ' active claims · expiry ' + (d.schema.expiry ? 'on' : 'off'),
    },
    {
      name: 'Payment retry',
      ok: peak.repeat.safe,
      evidence:
        peak.repeat.count + ' effects for one repeated key. Zero indicates a broken contract.',
    },
    {
      name: 'Region switch',
      ok: region,
      evidence:
        peak.recovery +
        ' s to recover · ' +
        fmt(peak.missing) +
        ' writes exposed. Requires a verified standby.',
    },
    {
      name: 'Steady budget',
      ok: peak.cost <= g.budget,
      evidence: peak.cost + ' / ' + g.budget + ' credits before temporary bursts.',
    },
    {
      name: 'Cold cache + spike',
      ok: serves(combined, g),
      evidence: loadLabel(combined) + ' · ' + combined.cost + ' total credits with burst',
    },
  ]
  return {
    peak,
    cold,
    spike,
    combined,
    offline,
    normal,
    list,
    safe,
    region,
    pass: list.every((v) => v.ok),
  }
}
export type Finding = {
  compute: boolean
  title: string
  severity: 'Critical' | 'High' | 'Warning' | 'Advisory'
  source: 'Detected' | 'Reproduced' | 'Advisory'
  detail: string
  fix: string
  id: string
  topic: 'load' | 'seat' | 'retry' | 'cache' | 'region'
  test: number
}
export function review(d: Setup, g: Goals) {
  const r = evaluate(d, g),
    { peak, cold, list } = r
  const db = d.graph.parts.find(isDb)!,
    api = d.graph.parts.find((p) => p.kind === 'api' || p.kind === 'worker')!
  const findings: Finding[] = []
  function add(
    title: string,
    severity: Finding['severity'],
    detail: string,
    fix: string,
    id: string,
    topic: Finding['topic'],
    test: number,
    source: Finding['source'] = 'Reproduced',
  ) {
    const node = d.graph.parts.find((n) => n.id === id)
    const compute = node?.kind === 'api' || node?.kind === 'worker'
    findings.push({ title, severity, detail, fix, id, topic, test, source, compute })
  }
  if (!list[5].ok)
    add(
      'Seat ownership is unsafe',
      'Critical',
      list[5].evidence,
      'Guard claims, enable expiry and check the Hold route. Confirm the result in DuckDB.',
      db.id,
      'seat',
      5,
    )
  if (!list[6].ok)
    add(
      'Payment retry is unsafe',
      'Critical',
      list[6].evidence,
      'Reuse the first confirmation. Check both Hold and Confirm routes.',
      api.id,
      'retry',
      6,
    )
  if (!r.region)
    add(
      'Recovery gap',
      'Critical',
      list[7].evidence,
      'Keep a standby and wait for it to catch up. Allow time for the replication gap.',
      db.id,
      'region',
      7,
    )
  if (peak.failures.some((f) => f.includes('bypasses')) || r.offline.accepted > 0)
    add(
      'Request path bypass',
      'Critical',
      'A route skips compute or storage. ' + list[4].evidence,
      'Process each request and route every write through durable storage.',
      db.id,
      'seat',
      4,
    )
  for (const [i, v] of [
    [1, peak],
    [2, cold],
    [3, r.spike],
    [9, r.combined],
    [0, r.normal],
  ] as const) {
    if (list[i].ok) continue
    const hot = hottest(v)
    const bottleneck = hot && util(hot) > 1
    const title = bottleneck
      ? hot.name + ' overloaded'
      : !capacity(v)
        ? 'Incomplete request path'
        : 'Latency over target'
    if (findings.some((f) => f.title === title)) continue
    add(
      title,
      'High',
      list[i].name +
        ' · ' +
        (bottleneck
          ? fmt(hot.demand) + ' requests/s reach a service rated for ' + fmt(hot.cap!) + '/s. '
          : '') +
        loadLabel(v),
      !capacity(v) && !bottleneck
        ? 'Check every path to the response.'
        : bottleneck
          ? 'Increase capacity at this step or reduce its incoming work.'
          : 'Index lookups and inspect service time on the slow path.',
      hot?.id ?? db.id,
      i === 2 || i === 9 ? 'cache' : 'load',
      i,
    )
  }
  if (!list[8].ok)
    add(
      'Over budget by ' + (peak.cost - g.budget) + ' credits',
      'Warning',
      'The steady fleet costs ' + peak.cost + ' credits. Your limit is ' + g.budget + '.',
      'Move spare API capacity to storage. Retest the slower design before accepting.',
      api.id,
      'load',
      8,
      'Detected',
    )
  const hot = hottest(peak)
  if (hot && util(hot) >= 0.9 && util(hot) <= 1)
    add(
      'Little room for growth',
      'Warning',
      hot.name + ' uses ' + fmt(util(hot) * 100) + '% of its capacity at peak.',
      'Check the first failing traffic level. Spare capacity absorbs surprises.',
      hot.id,
      'load',
      1,
      'Detected',
    )
  const count = d.graph.parts.filter((p) => !controlKind(p.kind)).length
  if (count > 6)
    add(
      'Review extra hops',
      'Advisory',
      count + ' data path components. Extra services can increase cost and latency.',
      'Try a simpler fork and check for lost protections.',
      api.id,
      'load',
      1,
      'Advisory',
    )
  add(
    'Trace coverage unknown',
    'Advisory',
    'This model measures service demand but cannot establish which spans your application records.',
    'Open Trace Lab to investigate service timing. This category is unscored.',
    api.id,
    'load',
    1,
    'Advisory',
  )
  const categories: [string, number, number | null, string][] = [
    [
      'Performance',
      20,
      10 * Number(list[0].ok) + 10 * Number(list[1].ok),
      '10 each for half and peak load within the latency limit.',
    ],
    [
      'Scalability',
      15,
      [2, 3, 9].filter((i) => list[i].ok).length * 5,
      '5 each for cache pressure, a read spike and both together.',
    ],
    [
      'Reliability',
      20,
      10 * Number(r.region) + 10 * Number(list[4].ok),
      '10 each for recovery and rejecting writes during a storage outage.',
    ],
    [
      'Data correctness',
      20,
      10 * Number(list[5].ok) + 10 * Number(list[6].ok),
      '10 each for exclusive expiring holds and protected retries.',
    ],
    [
      'Cost efficiency',
      15,
      list[8].ok ? 15 : 0,
      '15 if the steady fleet fits the selected budget.',
    ],
    ['Observability', 5, null, 'Tracing is outside this model. No credit awarded or deducted.'],
    [
      'Design simplicity',
      5,
      Math.max(0, 5 - Math.max(0, count - 6)),
      'Proxy only. Subtract one per data path component beyond six.',
    ],
  ]
  const points = categories.reduce((a, c) => a + (c[2] ?? 0), 0)
  return {
    ...r,
    findings,
    categories,
    points,
    critical: findings.some((f) => f.severity === 'Critical'),
  }
}
// A sampled envelope, not a claim about untested loads. Keep writes constant.
export function breaking(d: Setup, g: Goals) {
  const samples = []
  for (let i = 1; i <= 40; i++) {
    const v = probe(d, { ...g, reads: Math.round((g.reads * i) / 20) })
    const hot = hottest(v)
    samples.push({
      reads: v.read,
      ok: serves(v, g),
      ms: v.p95,
      reason: capacity(v)
        ? 'Latency target'
        : hot && util(hot) > 1
          ? hot.name
          : 'Incomplete request path',
    })
  }
  return samples
}
export type Report = ReturnType<typeof review>
