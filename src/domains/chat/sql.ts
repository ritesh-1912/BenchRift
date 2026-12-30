import { localDatabase } from '../../benchmark/engine'
import { sqlPair } from '../../studio/sqlPair'
// Fixed messages only. Never insert chat text into SQL.
export async function testHistory(signal: AbortSignal) {
  return localDatabase(signal, async (db) => {
    const { a, b, version, steps, query, check } = await sqlPair(db, signal)
    await query(
      a,
      'Store once per ID',
      'CREATE TABLE messages (id VARCHAR PRIMARY KEY, room INTEGER, seq INTEGER, body VARCHAR)',
    )
    await query(
      a,
      'Sender writes history',
      "INSERT INTO messages VALUES ('a',1,42,'Ready'),('c',1,44,'Year'),('b',1,43,'New'),('d',2,45,'Other room')",
    )
    await query(
      a,
      'Retry the same ID',
      "INSERT INTO messages VALUES ('b',1,43,'New') ON CONFLICT DO NOTHING",
    )
    const count = await query(b, 'Count copies', "SELECT COUNT(*) FROM messages WHERE id='b'")
    check(count, '1')
    const rows = await query(
      b,
      'Resume after 42',
      'SELECT seq, body FROM messages WHERE room=1 AND seq>42 ORDER BY seq',
    )
    check(rows, '43 · New, 44 · Year')
    return { count, rows, version, steps }
  })
}
export type Proof = Awaited<ReturnType<typeof testHistory>>
