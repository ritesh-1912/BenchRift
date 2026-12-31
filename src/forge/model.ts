export const starter = `SELECT o.id, o.amount, c.name
FROM orders AS o
JOIN customers AS c
  ON o.customer_id = c.id
ORDER BY o.id;`
export const solution = starter.replace('JOIN', 'LEFT JOIN')
export const deployed = `const rows = await query(
  "SELECT id, amount, customer_id FROM orders"
)
for (const order of rows) {
  const customer = await query(
    "SELECT name FROM customers WHERE id = ?",
    [order.customer_id]
  )
  order.name = customer[0]?.name ?? null
}
return rows`
// Small, closed SQL exercise. Only render identifiers and operations in the lesson.
export function statement(input: string) {
  const q = input.replace(/\s+/g, ' ').trim().replace(/;$/, '').trim().toLowerCase()
  if (q.length > 1200 || !/^[a-z_.,=*\s]+$/.test(q))
    throw Error(
      'Use one SELECT. Leave out comments, functions, literals and additional statements.',
    )
  const match = q.match(
    /^select\s+(.+?)\s+from\s+orders(?:\s+(?:as\s+)?([oa]))?\s+(?:(left(?:\s+outer)?|inner)\s+)?join\s+customers(?:\s+(?:as\s+)?([cb]))?\s+on\s+([a-z_.]+)\s*=\s*([a-z_.]+)(?:\s+order\s+by\s+([a-z_.]+)(?:\s+(asc|desc))?)?$/,
  )
  if (!match)
    throw Error(
      'Use SELECT … FROM orders o [LEFT or INNER] JOIN customers c ON … = … . Optional ORDER BY. Use o and c as aliases or full table names.',
    )
  const [, fields, orders = 'orders', kind = '', customers = 'customers', l, r, order, dir = ''] =
    match
  const ids = [
    orders + '.id',
    orders + '.amount',
    orders + '.customer_id',
    customers + '.name',
    customers + '.id',
    'amount',
    'name',
    'customer_id',
    'id',
  ]
  const cols = fields.split(',').map((x) => x.trim())
  if (
    cols.length > 6 ||
    cols.some((x) => !ids.includes(x) && x !== '*') ||
    ![l, r, ...(order ? [order] : [])].every((x) => ids.includes(x))
  )
    throw Error(
      'Select fields from orders (id, amount, customer_id) and customers (id, name). Use qualified IDs such as o.id.',
    )
  if (
    ![l, r].includes(customers + '.id') ||
    ![l, r].some((x) =>
      [
        orders + '.id',
        orders + '.customer_id',
        'customer_id',
        orders + '.amount',
        'amount',
      ].includes(x),
    )
  )
    throw Error(
      'Match an order field to the unique customer ID. Check which column links the two tables.',
    )
  return (
    `SELECT ${cols.join(', ')} FROM orders AS ${orders} ${kind} JOIN customers AS ${customers} ON ${l} = ${r}` +
    (order ? ' ORDER BY ' + order + ' ' + dir : '')
  )
}
export type Row = { id: number; amount: number; name: string | null }
export function expected(id: number): Row {
  const key = ((id * 7) % 23) + 1
  return { id, amount: 500 + ((id * 37) % 9000), name: id % 8 === 0 ? null : 'Fan ' + key }
}
export function verify(rows: Row[], size: number) {
  const seen = new Set<number>()
  for (const { id, name, amount } of rows) {
    if (!Number.isInteger(id) || id < 1 || id > size || seen.has(id))
      throw Error('Duplicate or unexpected order ID. Return each order exactly once.')
    seen.add(id)
    const want = expected(id)
    if (amount !== want.amount || name !== want.name)
      throw Error(
        'Order ' +
          id +
          ' should have amount ' +
          want.amount +
          ' and name ' +
          (want.name ?? 'NULL') +
          '. Check the join key.',
      )
  }
  if (seen.size !== size)
    throw Error(
      'Only ' +
        seen.size +
        ' of ' +
        size +
        ' orders returned. Order ' +
        Array.from({ length: size }, (_, i) => i + 1).find((x) => !seen.has(x)) +
        ' is missing. Keep orders even when the customer is absent.',
    )
}
export const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]
export const modes = [
  'Normal',
  'Lunch rush',
  'Viral campaign',
  'Flash sale',
  'Database slowdown',
  'Traffic spike',
]
export function loadTest(mode: number, rps: number, calls: number, size: number) {
  // 8 DB lanes. Model serial round trips and a small per-output-row cost.
  const traffic = rps * [1, 2, 4, 8, 1, 12][mode]
  const latency = calls * (mode === 4 ? 20 : 2) + size * 0.005
  const capacity = Math.floor(8000 / latency)
  return { traffic, latency, capacity, backlog: Math.max(0, traffic - capacity) * 60 }
}
export type Proof = {
  sql: string
  engine: string
  samples: number[][]
  large: number[][]
  timestamp: string
}
export const hints = [
  'Inspect the deployed loop. How many lookups does it make for 32 orders?',
  'A single JOIN can replace the whole loop. Check order 8 in the trace.',
  'An inner join drops unmatched orders. Which side of the join contains every order?',
  'Use LEFT JOIN to preserve all orders and return NULL for missing names.',
]
export function report(
  proof: Proof,
  branch: string,
  mode: number,
  rate: number,
  memo: string,
  lesson: string,
) {
  const load = loadTest(mode, rate, 1, 32)
  return {
    title: 'The 3 AM Deployment',
    branch,
    architecture: 'Orders API → Booking service → DuckDB (orders + customers)',
    deployed,
    ...proof,
    measured: {
      small: '32 orders, median ms, deployed / patch / Maya',
      ms: proof.samples.map(median),
      scale: '10,000 orders, median ms, patch / Maya',
      scaleMs: proof.large.map(median),
      calls: [33, 1, 1],
      checks:
        'Exact IDs, amounts, names, missing customers and duplicates checked on both fixtures for the patch and Maya.',
    },
    simulation: {
      scenario: modes[mode],
      baseRps: rate,
      original: loadTest(mode, rate, 33, 32),
      patch: load,
    },
    tradeoff: memo,
    lesson,
  }
}
