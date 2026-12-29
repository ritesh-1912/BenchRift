import { localDatabase } from '../benchmark/engine'
import { sqlPair } from '../studio/sqlPair'
import { cases } from './cases'
import type { Setup } from './design'
import { schemaKey } from './session'

// Identifiers come only from the bundled scenarios. No text entered in the
// interviewer, API tester or design canvas is ever evaluated as SQL.
export async function runSQL(caseId: number, d: Setup, signal: AbortSignal) {
  const s = cases[caseId],
    cfg = d.schema
  return localDatabase(signal, async (db) => {
    const { a, b, query, check, steps, version } = await sqlPair(db, signal)
    const key = s.key,
      table = s.action
    await query(
      a,
      'Create parent',
      'CREATE TABLE resources (ref VARCHAR PRIMARY KEY, holder VARCHAR)',
    )
    await query(
      a,
      'Create claims',
      'CREATE TABLE ' +
        table +
        ' (' +
        key +
        ' VARCHAR' +
        (cfg.unique ? ' UNIQUE' : '') +
        (cfg.foreign ? ' REFERENCES resources(ref)' : '') +
        ', customer VARCHAR, expires_at INT)',
    )
    await query(a, 'Set up example', "INSERT INTO resources VALUES ('" + s.sample + "', NULL)")
    if (cfg.index)
      await query(a, 'Index by customer', 'CREATE INDEX by_customer ON ' + table + '(customer)')
    const read = "SELECT COALESCE(holder,'Open') FROM resources WHERE ref='" + s.sample + "'"
    check(await query(a, 'Asha reads', read), 'Open')
    check(await query(b, 'Dev reads the same record', read), 'Open')
    for (const [i, name] of ['Asha', 'Dev'].entries()) {
      const conn = i ? b : a
      if (cfg.atomic) {
        const result = await query(
          conn,
          name + ' tries a conditional update',
          "UPDATE resources SET holder='" +
            name +
            "' WHERE ref='" +
            s.sample +
            "' AND holder IS NULL RETURNING holder",
        )
        check(result, i ? '0 rows' : name)
        if (i) continue
      }
      const insert = 'INSERT INTO ' + table + " VALUES ('" + s.sample + "', '" + name + "', 300)"
      const result = await query(
        conn,
        'Insert for ' + name,
        insert,
        i && cfg.unique ? /unique|duplicate/i : undefined,
      )
      if (i && cfg.unique && !/unique|duplicate/i.test(result))
        throw Error('The constraint did not reject the second claim.')
    }
    const count = await query(a, 'Count active claims', 'SELECT COUNT(*) FROM ' + table)
    check(count, cfg.atomic || cfg.unique ? '1' : '2')
    if (cfg.expiry) {
      await query(
        a,
        'Release after five minutes',
        'DELETE FROM ' + table + ' WHERE expires_at <= 300',
      )
      if (cfg.atomic) {
        await query(
          a,
          'Clear the expired holder',
          "UPDATE resources SET holder=NULL WHERE ref='" +
            s.sample +
            "' AND NOT EXISTS (SELECT 1 FROM " +
            table +
            ' WHERE ' +
            key +
            '=resources.ref)',
        )
        check(await query(b, 'Verify that the resource reopened', read), 'Open')
      }
    }
    const left = await query(a, 'Claims after expiry', 'SELECT COUNT(*) FROM ' + table)
    check(left, cfg.expiry ? '0' : count)
    await a.close()
    await b.close()
    return {
      count: Number(count),
      label:
        'DuckDB ' +
        version +
        ' · ' +
        count +
        ' active claim' +
        (count === '1' ? '' : 's') +
        ' · ' +
        left +
        ' after five minutes',
      steps,
      key: schemaKey(d),
    }
  })
}
