import assert from 'node:assert/strict'
import test from 'node:test'
import {
  statement,
  solution,
  starter,
  verify,
  expected,
  loadTest,
  median,
  report,
} from '../src/forge/model.ts'
test('Forge supports editable joins, full table names and optional ordering', () => {
  assert.match(statement(solution), /left JOIN/)
  assert.match(statement(starter), /JOIN customers/)
  assert.match(
    statement(
      'SELECT orders.id, name, amount FROM orders LEFT OUTER JOIN customers ON customers.id=orders.customer_id ORDER BY amount DESC;',
    ),
    /amount desc/,
  )
})
test('Forge limits the editor to the two-table exercise', () => {
  for (const q of [
    '',
    solution + ' SELECT * FROM orders',
    solution.replace('o.amount', 'sum(o.amount)'),
    solution.replace('customers', 'extra'),
    solution.replace('o.customer_id', 'c.id'),
    solution.replace('o.id,', 'o.id AS wrong,'),
    solution.replace('LEFT JOIN', 'CROSS JOIN'),
  ])
    assert.throws(() => statement(q))
})
test('guest orders survive both fixtures and result ordering is immaterial', () => {
  for (const n of [32, 10000]) {
    const rows = Array.from({ length: n }, (_, i) => expected(i + 1))
    assert.equal(rows.filter((r) => r.name === null).length, n / 8)
    verify(rows.reverse(), n)
    assert.throws(
      () =>
        verify(
          rows.filter((r) => r.name),
          n,
        ),
      /Order 8 is missing/,
    )
  }
})
test('duplicated IDs, changed totals and wrong customers fail even at the right row count', () => {
  const a = expected(1),
    b = expected(2)
  assert.throws(() => verify([a, a], 2), /Duplicate/)
  for (const x of [
    { ...b, name: a.name },
    { ...b, amount: a.amount },
  ])
    assert.throws(() => verify([a, x], 2), /Order 2/)
})
test('the flash sale can overwhelm even the single-query patch', () => {
  assert.equal(loadTest(3, 100, 33, 32).backlog, 40800)
  assert.equal(loadTest(3, 100, 1, 32).backlog, 0)
  assert.equal(loadTest(3, 600, 1, 32).backlog, 65820)
  assert.ok(loadTest(4, 100, 1, 32).capacity < loadTest(0, 100, 1, 32).capacity)
})
test('case study keeps samples intact and separates timings from the model', () => {
  const times = [8, 1, 3]
  assert.equal(median(times), 3)
  const proof = {
    samples: [times, times, times],
    large: [times, times],
    engine: 'test',
    sql: solution,
    timestamp: 'now',
  }
  const data = report(proof, 'Patch A', 3, 100, 'trade', 'lesson')
  assert.deepEqual(data.samples[0], [8, 1, 3])
  assert.deepEqual(data.measured.ms, [3, 3, 3])
  assert.equal(data.simulation.patch.traffic, 800)
})
