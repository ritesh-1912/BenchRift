import { sqlPair } from './sqlPair'
import { localDatabase } from '../benchmark/engine'
export async function measureBooking(first: 'Asha' | 'Dev', signal: AbortSignal) {
  return localDatabase(signal, async (db) => {
    const { a, b, version, steps, query, check } = await sqlPair(db, signal)
    const second = first === 'Asha' ? 'Dev' : 'Asha'
    await query(
      a,
      'Create seats',
      'CREATE TABLE seats (id VARCHAR PRIMARY KEY, holder VARCHAR, rev INT)',
    )
    await query(a, 'Add seats', "INSERT INTO seats VALUES ('H12', NULL, 17), ('H11', NULL, 17)")
    const read = "SELECT COALESCE(holder,'Available'), rev FROM seats WHERE id='H12'"
    check(await query(a, 'First read', read), 'Available · 17')
    check(await query(b, 'Second read', read), 'Available · 17')
    const claim = (who: string, condition: string) =>
      "UPDATE seats SET holder='" +
      who +
      "', rev=rev+1 WHERE id='H12' AND " +
      condition +
      ' RETURNING holder, rev'
    check(
      await query(a, 'Conditional reservation', claim(first, 'holder IS NULL')),
      first + ' · 18',
    )
    check(await query(b, 'Repeat reservation', claim(second, 'holder IS NULL')), '0 rows')
    check(await query(b, 'Stale version', claim(second, 'rev=17')), '0 rows')
    await query(
      a,
      'Create tickets',
      'CREATE TABLE tickets (concert INT, seat VARCHAR, customer VARCHAR, UNIQUE(concert,seat))',
    )
    await query(a, 'Issue ticket', "INSERT INTO tickets VALUES (1,'H12','" + first + "')")
    const conflict = await query(
      b,
      'Second ticket',
      "INSERT INTO tickets VALUES (1,'H12','" + second + "')",
      /duplicate key|unique constraint/i,
    )
    if (!/duplicate key|unique constraint/i.test(conflict)) throw Error('Duplicate ticket accepted')
    await query(a, 'Start transaction', 'BEGIN TRANSACTION')
    await query(a, 'Provisional hold', "UPDATE seats SET holder='Temporary' WHERE id='H11'")
    const overlap = await query(
      b,
      'Concurrent write',
      "UPDATE seats SET holder='Second' WHERE id='H11'",
      /conflict/i,
    )
    if (!/conflict/i.test(overlap)) throw Error('Expected a concurrent update conflict')
    await query(a, 'Undo provisional hold', 'ROLLBACK')
    check(
      await query(
        b,
        'Check release',
        "SELECT COALESCE(holder,'Available') FROM seats WHERE id='H11'",
      ),
      'Available',
    )
    check(await query(b, 'Final ticket', 'SELECT customer FROM tickets'), first)
    await a.close()
    await b.close()
    return { first, second, version, steps }
  })
}
