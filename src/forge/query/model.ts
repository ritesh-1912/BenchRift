export const sizes = [1000, 10000, 100000, 500000, 1000000]
export const titles = [
  'Death by a thousand queries',
  'The needle in a haystack',
  'Execution plan detective',
  'The infinite scroll trap',
  'Black Friday survival',
]
export const labs = [
  ['N+1', 'Parallel × 8', 'Batch', 'Inner join', 'Left join'],
  ['Table scan', 'Customer index', 'Two indexes'],
  ['Sort all', 'Top ten', 'Count instead'],
  ['Offset', 'Time only', 'Composite cursor'],
]
export const guidance = [
  'Return 1,000 orders, including guest orders. Spend at most five calls. Watch what happens to missing customers.',
  'Find customer 43. Compare the scan with a customer index and check what the optimizer actually used.',
  'Rank the ten biggest spenders by completed order value. Give the database a chance to stop sorting early.',
  'Fetch 20 more orders after a change. Newest time first, then highest ID. Equal timestamps need a tie-breaker.',
  'Run the two-minute sale. Protect payments and explain what your optimization costs.',
]
export const modes = ['Balanced', 'Speed', 'Efficiency', 'Write-heavy', 'Scale', 'Blind']
export const changes = ['Insert', 'Delete', 'Unchanged']
export const stages = [
  'Normal traffic',
  'Sale begins',
  'History surge',
  'Pool pressure',
  'Payment peak',
  'Write burst',
  'Double demand',
  'Recovery',
  'Settled',
]
export const num = (n: number) => n.toLocaleString('en-US')
export type Config = { lab: number; choice: number; size: number; depth: number; mutation: number }
export const config = (
  lab: number,
  choice = 0,
  size = 10000,
  depth = 50,
  mutation = 0,
): Config => ({ lab, choice, size, depth, mutation })
export function valid(c: Config) {
  return (
    !!c &&
    [0, 1, 2, 3].includes(c.lab) &&
    Number.isInteger(c.choice) &&
    !!labs[c.lab][c.choice] &&
    sizes.includes(c.size) &&
    Number.isInteger(c.depth) &&
    c.depth >= 1 &&
    c.depth <= 95 &&
    [0, 1, 2].includes(c.mutation)
  )
}
export function boundary(c: Config) {
  const offset = Math.floor((c.size * c.depth) / 100)
  const id = c.size - offset + 1
  return { offset, id, stamp: Math.floor(id / 7) }
}
export function sql(c: Config) {
  const { lab, choice: i } = c
  if (lab === 0) {
    const first = 'SELECT id, customer_id, amount\nFROM orders ORDER BY id LIMIT 1000'
    if (i < 3)
      return (
        first +
        ';\nSELECT id, name FROM customers\nWHERE id ' +
        (i === 2 ? 'IN (SELECT customer_id FROM orders WHERE id <= 1000)' : '= ?')
      )
    return (
      'SELECT o.id, c.name, o.amount\nFROM orders o\n' +
      (i === 3 ? 'INNER' : 'LEFT') +
      ' JOIN customers c ON o.customer_id = c.id\nORDER BY o.id LIMIT 1000'
    )
  }
  if (lab === 1)
    return (
      (i ? 'CREATE INDEX by_customer ON orders(customer_id);\n' : '') +
      (i === 2 ? 'CREATE INDEX by_amount ON orders(amount);\n' : '') +
      'SELECT id, amount FROM orders\nWHERE customer_id = 43 ORDER BY id'
    )
  if (lab === 2)
    return (
      'SELECT customer_id, ' +
      (i === 2 ? 'COUNT(*)' : 'SUM(amount)') +
      " AS spend\nFROM orders\nWHERE status = 'completed' AND customer_id IS NOT NULL\nGROUP BY customer_id\nORDER BY spend DESC, customer_id" +
      (i ? ' LIMIT 10' : '')
    )
  const { offset, id, stamp } = boundary(c)
  return (
    'SELECT id, stamp FROM orders\n' +
    (i === 2
      ? 'WHERE (stamp, id) < (' + stamp + ', ' + id + ')\n'
      : i
        ? 'WHERE stamp < ' + stamp + '\n'
        : '') +
    'ORDER BY stamp DESC, id DESC\nLIMIT 20' +
    (!i ? ' OFFSET ' + offset : '')
  )
}
export function match(c: Config, text: string) {
  const norm = (s: string) =>
    s
      .trim()
      .replace(/;$/, '')
      .replace(/\s+/g, ' ')
      .replace(/\s*([,=()<>;])\s*/g, '$1')
      .toLowerCase()
  if (norm(sql(c)) === norm(text)) return c.choice
  return labs[c.lab].findIndex((_, choice) => norm(sql({ ...c, choice })) === norm(text))
}
export type NodeInfo = { name: string; rows: string; time: string; depth: number; detail: string }
export type Proof = {
  nodes: NodeInfo[]
  c: Config
  ms: number
  write: number
  setup: number
  plan: string
  rows: string[][]
  total: number
  firstDifference?: { position: number; expected: string; actual: string }
  mismatch: number
  calls: number
  engine: string
  access: string
  hidden: boolean
}
export const passes = (r: Proof) =>
  !r.mismatch &&
  r.hidden &&
  r.calls <= 5 &&
  [r.c.choice >= 2, r.c.choice > 0, r.c.choice === 1, r.c.choice === 2][r.c.lab]
export const baseline = [0, 0, 0, 0]
export const maya = [4, 1, 1, 2]
export function scenario(p: number[], size: number, mode: number, depth: number, mutation: number) {
  return ['QP1', ...p, size, mode, depth, mutation].join('-')
}
export function decode(code: string) {
  if (!/^QP1-\d(-\d){3}-\d+-\d-\d{1,2}-\d$/.test(code.trim())) return null
  const a = code.trim().split('-').slice(1).map(Number),
    p = a.slice(0, 4),
    [, , , , size, mode, depth, mutation] = a
  return modes[mode] && p.every((n, i) => valid(config(i, n, size, depth, mutation)))
    ? { p, size, mode, depth, mutation }
    : null
}
// Each second carries unfinished database work forward in service units.
export function simulate(p: number[], size: number, mode: number) {
  const [fetch, index, rank, page] = p,
    calls = [1001, 1001, 2, 1, 1][fetch]
  const scale = (mode === 4 ? 2 : 1) * Math.max(1, 1 + Math.log10(size / 10000) * 0.35)
  const storage = Math.ceil((size * index * 24) / 1024)
  const cost =
    (calls === 1001 ? 200 : calls * 1.8) +
    (fetch === 2 ? 7 : 12) +
    (index ? 3 * scale : 26 * scale) +
    (rank ? 4 * scale : 24 * scale) +
    (page ? 2 : 32 * scale)
  let backlog = 0,
    peak = 0,
    failures = 0,
    payments = 0,
    recovery = 0
  const correct = fetch !== 3 && rank !== 2 && page === 2
  const frames = Array.from({ length: 121 }, (_, t) => {
    const stage = t < 60 ? Math.floor(t / 10) : t < 90 ? 6 : t < 120 ? 7 : 8
    const demand =
      [20, 60, 95, 110, 125, 135, 180, 20, 20][stage] * (mode === 5 && t >= 65 && t < 80 ? 1.14 : 1)
    const write = (stage === 5 || mode === 3 ? 40 : 8) * (4 + index * 3)
    const capacity = stage === 3 ? 5800 : 7400
    const load = demand * cost + write
    backlog = Math.max(0, backlog + load - capacity)
    const cpu = Math.min(100, Math.ceil((load * 100) / capacity))
    const latency = Math.min(
      12800,
      Math.round(
        38 + (fetch === 0 ? 2500 : fetch === 1 ? 312 : 0) + cost * 2 + (backlog / capacity) * 1000,
      ),
    )
    const connections = Math.min(
      500,
      Math.ceil(((demand * latency) / 1000) * (fetch === 1 ? 8 : 1)),
    )
    const pay = Math.round(demand * 0.25)
    payments += pay
    failures += Math.min(pay, Math.floor((pay * Math.max(0, latency - 300)) / 1000))
    peak = Math.max(peak, latency)
    if (t >= 90 && backlog > 0) recovery = t - 89
    return {
      t,
      stage,
      latency,
      cpu,
      connections,
      backlog: Math.ceil(backlog),
      demand: Math.round(demand),
    }
  })
  const success = (100 * (payments - failures)) / payments
  const p95 = frames.map((x) => x.latency).sort((a, b) => a - b)[114]
  const safe =
    correct && calls <= 5 && p95 < 300 && success >= 99.9 && storage <= 24576 && recovery <= 30
  const score = safe
    ? Math.max(
        1,
        Math.round(
          1000 -
            [
              p95 + index * 28 + calls * 7,
              p95 * 2,
              storage / 30 + calls * 12,
              index * 100 + p95,
              p95 + peak / 2,
              peak + index * 20,
            ][mode],
        ),
      )
    : 0
  return { frames, peak, p95, success, recovery, safe, correct, score, storage, calls }
}
export type Outcome = ReturnType<typeof simulate>
export const interview = [
  [
    'Which repair keeps guest orders?',
    'Left join',
    'Inner join',
    'A left join preserves orders without a matching customer.',
  ],
  [
    'What does an extra index cost?',
    'Nothing',
    'Storage and writes',
    'Each insert may need another index entry.',
  ],
  [
    'How do we confirm the access path?',
    'Read the plan',
    'Count the indexes',
    'DuckDB can choose a scan even with an index.',
  ],
  [
    'Two orders share a timestamp. What else should a cursor store?',
    'Page count',
    'Unique ID',
    'The ID breaks ties consistently.',
  ],
  [
    'What must pass before comparing speed?',
    'Correctness checks',
    'CPU threshold',
    'Fast answers still need the right rows.',
  ],
]
