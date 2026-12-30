import { localDatabase } from '../../benchmark/engine'
import { sqlPair } from '../../studio/sqlPair'

export async function runRace(atomic: boolean, signal: AbortSignal) {
  return localDatabase(signal, async (db) => {
    const { a, b, version, steps, query, check } = await sqlPair(db, signal)
    await query(a, 'One phone left', 'CREATE TABLE inventory AS SELECT 1 AS units')
    for (const c of [a, b])
      check(await query(c, 'Read before either buyer pays', 'SELECT units FROM inventory'), '1')
    const statement =
      'UPDATE inventory SET units = units - 1' +
      (atomic ? ' WHERE units > 0' : '') +
      ' RETURNING units'
    check(await query(a, 'First claim', statement), '0')
    const result = await query(b, 'Second claim', statement)
    check(result, atomic ? '0 rows' : '-1')
    const remaining = Number(await query(a, 'Remaining stock', 'SELECT units FROM inventory'))
    check(String(remaining), atomic ? '0' : '-1')
    return { version, atomic, remaining, steps }
  })
}
export type Proof = Awaited<ReturnType<typeof runRace>>
