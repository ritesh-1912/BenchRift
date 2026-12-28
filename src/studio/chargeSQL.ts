import { localDatabase } from '../benchmark/engine'
import { sqlPair } from './sqlPair'
export async function measureCharge(amount: 2499 | 4999, signal: AbortSignal) {
  return localDatabase(signal, async (db) => {
    const { a, b, version, steps, query, check } = await sqlPair(db, signal)
    const setup = '(op VARCHAR, amount INT, receipt VARCHAR)'
    const row = "VALUES ('PAY-1042',2499,'CH-01')"
    const read = "SELECT count(*) FROM ledger WHERE op='PAY-1042'"
    await query(a, 'Unprotected ledger', 'CREATE TABLE ledger ' + setup)
    check(await query(a, 'Server A sees no payment', read), '0')
    check(await query(b, 'Server B sees no payment', read), '0')
    await query(a, 'First insert', 'INSERT INTO ledger ' + row)
    await query(b, 'Retry inserted again', "INSERT INTO ledger VALUES ('PAY-1042',2499,'CH-02')")
    check(
      await query(
        b,
        'Detect overcharge',
        'SELECT op, SUM(amount)-2499 AS extra FROM ledger GROUP BY op HAVING COUNT(*)>1',
      ),
      'PAY-1042 · 2499',
    )
    await query(
      a,
      'Require unique keys',
      'CREATE TABLE payments (op VARCHAR PRIMARY KEY, amount INT, receipt VARCHAR)',
    )
    const insert = 'INSERT INTO payments ' + row
    check(
      await query(a, 'Atomic claim', insert + ' ON CONFLICT DO NOTHING RETURNING op'),
      'PAY-1042',
    )
    check(
      await query(
        b,
        'Concurrent claimant after commit',
        "INSERT INTO payments VALUES ('PAY-1042'," +
          amount +
          ",'CH-02') ON CONFLICT DO NOTHING RETURNING op",
      ),
      '0 rows',
    )
    check(
      await query(
        b,
        'Validate amount and replay result',
        'SELECT CASE WHEN amount=' +
          amount +
          " THEN receipt ELSE 'Conflict' END AS result FROM payments WHERE op='PAY-1042'",
      ),
      amount === 2499 ? 'CH-01' : 'Conflict',
    )
    await query(a, 'Open a transaction', 'BEGIN TRANSACTION')
    await query(
      a,
      'Provisional update',
      "UPDATE payments SET receipt='Provisional' WHERE op='PAY-1042'",
    )
    const conflict = await query(
      b,
      'Overlapping update',
      "UPDATE payments SET receipt='CH-02' WHERE op='PAY-1042'",
      /conflict/i,
    )
    if (!/conflict/i.test(conflict)) throw Error('Concurrent update unexpectedly accepted')
    await query(a, 'Roll back', 'ROLLBACK')
    check(
      await query(
        b,
        'One durable result',
        'SELECT COUNT(*),SUM(amount),MIN(receipt) FROM payments',
      ),
      '1 · 2499 · CH-01',
    )
    await a.close()
    await b.close()
    return { version, steps, amount }
  })
}
