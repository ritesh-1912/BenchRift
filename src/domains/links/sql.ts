import { localDatabase } from '../../benchmark/engine'
import { sqlPair } from '../../studio/sqlPair'
import { collision, type Design } from './model'

// Fixed fixtures only. Never use a preview destination as SQL.
export async function runRace(d: Design, signal: AbortSignal) {
  return localDatabase(signal, async (db) => {
    const { a, b, version, query, steps, check } = await sqlPair(db, signal)
    await query(
      a,
      'Create mappings',
      'CREATE TABLE mappings(code VARCHAR' + (d.unique ? ' UNIQUE' : '') + ', destination VARCHAR)',
    )
    const count = "SELECT COUNT(*) FROM mappings WHERE code='abc123'"
    for (const conn of [a, b]) check(await query(conn, 'Is the code free?', count), '0')
    await query(a, 'Claim abc123', "INSERT INTO mappings VALUES ('abc123','A')")
    const result = await query(
      b,
      'Try the same code',
      "INSERT INTO mappings VALUES ('abc123','B')",
      d.unique ? /duplicate|unique/i : undefined,
    )
    if (d.unique) {
      if (!/duplicate|unique/i.test(result))
        throw Error('Unique constraint did not reject the second claim.')
      if (d.retry)
        await query(b, 'Retry with a fresh code', "INSERT INTO mappings VALUES ('abc124','B')")
    }
    const want = collision(d)
    check(await query(a, 'Stored destinations', 'SELECT COUNT(*) FROM mappings'), String(want.rows))
    check(
      await query(a, 'Distinct codes', 'SELECT COUNT(DISTINCT code) FROM mappings'),
      String(want.distinct),
    )
    return { version, steps, ...want, unique: d.unique, retry: d.retry }
  })
}
export type Proof = Awaited<ReturnType<typeof runRace>>
