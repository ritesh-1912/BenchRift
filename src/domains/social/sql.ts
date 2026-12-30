import { localDatabase } from '../../benchmark/engine'
import { sqlPair } from '../../studio/sqlPair'
import { proofKey, type Proof } from './projects'
export function experiment(i: number, signal: AbortSignal): Promise<Proof> {
  return localDatabase(signal, async (db) => {
    const { a, b, query, check, version, steps } = await sqlPair(db, signal)
    const rows: string[] = []
    if (i === 1) {
      await query(
        a,
        'Schema',
        'CREATE TABLE reactions (viewer INT, post_id INT, PRIMARY KEY(viewer, post_id))',
      )
      for (const conn of [a, b])
        await query(conn, 'Like', 'INSERT INTO reactions VALUES (101,482) ON CONFLICT DO NOTHING')
      check(await query(a, 'Reconcile', 'SELECT count(*) FROM reactions'), '1')
      rows.push('Two submissions · one stored like for account 101.')
    } else {
      await query(
        a,
        'Fixture',
        'CREATE TABLE posts AS SELECT * FROM (VALUES (482,1,5,120),(481,2,120,1200000),(480,4,30,8000),(479,7,10,500000)) AS p(id,author,age_min,likes)',
      )
      if (i === 0) {
        await query(
          a,
          'Follow',
          'CREATE TABLE follows AS SELECT * FROM (VALUES (101,1),(101,2),(102,7)) AS f(viewer,author)',
        )
        const result = await query(
          a,
          'Feed',
          'SELECT id FROM posts JOIN follows USING(author) WHERE viewer=101 ORDER BY age_min LIMIT 2',
        )
        check(result, '482, 481')
        rows.push('Account 101 follows authors 1 and 2. Newest first · ' + result)
      } else if (i === 2) {
        const top = await query(
          a,
          'Trend',
          'SELECT id FROM posts ORDER BY likes / (age_min+1.0) DESC, id LIMIT 3',
        )
        check(top, '479, 481, 480')
        rows.push(
          'Likes per minute, highest first · ' + top,
          'A newer post outranks the most liked post.',
        )
      } else {
        await query(a, 'Stale feed', 'CREATE TABLE cached AS SELECT id FROM posts WHERE id=482')
        await query(
          a,
          'Visibility',
          'ALTER TABLE posts ADD COLUMN restricted BOOLEAN DEFAULT false',
        )
        const sql = 'SELECT c.id FROM cached c JOIN posts p ON p.id=c.id WHERE NOT p.restricted'
        check(await query(b, 'Public', sql), '482')
        await query(a, 'Revoke', 'UPDATE posts SET restricted=true WHERE id=482')
        check(await query(b, 'Private', sql), '0 rows')
        await query(a, 'Delete', 'DELETE FROM posts WHERE id=482')
        check(await query(b, 'Deleted', sql), '0 rows')
        check(await query(b, 'Cached', 'SELECT id FROM cached'), '482')
        rows.push(
          'Reference 482 remains cached. A non-follower sees zero rows after restriction and after deletion.',
        )
      }
    }
    return {
      key: proofKey(i),
      version,
      rows,
      ms: steps.map((x) => x.ms),
      queries: steps.map((x) => x.sql),
    }
  })
}
