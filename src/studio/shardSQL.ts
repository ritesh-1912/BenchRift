import { localDatabase } from '../benchmark/engine'
export async function measureShards(
  rows: number,
  plan: string,
  sync: boolean,
  signal: AbortSignal,
  progress: (s: string) => void,
) {
  if (![10000, 100000, 1000000].includes(rows)) throw Error('Select a supported catalog.')
  return localDatabase(signal, async (db) => {
    const conn = await db.connect()
    const version = await db.getVersion()
    const measure = async (sql: string) => {
      signal.throwIfAborted()
      const start = performance.now()
      const data = await conn.query(sql)
      return { ms: performance.now() - start, data, sql }
    }
    progress('Generating customer rows…')
    const layout =
      plan === 'Region'
        ? 'CASE WHEN city=0 THEN 0 WHEN city=1 THEN 1 ELSE 2 END'
        : plan === 'Hash'
          ? 'hash(id)%3'
          : 'floor((id-1)*3/' + rows + ')'
    const generated = await measure(
      'CREATE TABLE customers AS SELECT *, (' +
        layout +
        ')::INT AS owner FROM (SELECT i::INT AS id, CASE WHEN i%10<4 THEN 0 WHEN i%10<7 THEN 1 WHEN i%10<9 THEN 2 ELSE 3 END AS city, 17 AS revision FROM range(1,' +
        (rows + 1) +
        ') t(i))',
    )
    const counts: number[] = []
    for (let n = 0; n < 3; n++) {
      await measure('CREATE TABLE shard_' + n + ' AS SELECT * FROM customers WHERE owner=' + n)
      counts.push(Number((await measure('SELECT count(*) AS n FROM shard_' + n)).data.get(0)?.n))
    }
    if (counts.reduce((a, b) => a + b, 0) !== rows) throw Error('Partition counts do not match.')
    const owner = Number(
      (await measure('SELECT owner FROM customers WHERE id=1042')).data.get(0)?.owner,
    )
    const table = 'shard_' + owner
    const union =
      '(SELECT * FROM shard_0 UNION ALL SELECT * FROM shard_1 UNION ALL SELECT * FROM shard_2)'
    const queries = ['customers', table, union].map(
      (name) => 'SELECT id, city, revision FROM ' + name + ' WHERE id=1042',
    )
    const samples: number[][] = [[], [], []]
    progress('Timing the same lookup on three paths…')
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 3; j++) {
        const index = (i + j) % 3
        const { ms, data } = await measure(queries[index])
        const row = data.get(0)
        if (data.numRows !== 1 || row?.id !== 1042 || row.revision !== 17 || row.city !== 0)
          throw Error('Unexpected lookup result.')
        if (i) samples[index].push(ms)
      }
    const profile = await measure('EXPLAIN ANALYZE ' + queries[1])
    const report = await measure(
      'SELECT city,count(*) AS customers FROM ' + union + ' GROUP BY city ORDER BY city',
    )
    if (
      report.data.numRows !== 4 ||
      [0.4, 0.3, 0.2, 0.1].some(
        (share, i) => Number(report.data.get(i)?.customers) !== rows * share,
      )
    )
      throw Error('Regional totals disagree.')
    progress('Copying the source and checking every row…')
    const dest = 'new_shard'
    const copy = await measure('CREATE TABLE ' + dest + ' AS SELECT * FROM ' + table)
    const write = await measure('UPDATE ' + table + ' SET revision=18 WHERE id=1042')
    const verify =
      'WITH missing AS (SELECT * FROM ' +
      table +
      ' EXCEPT ALL SELECT * FROM ' +
      dest +
      '), extra AS (SELECT * FROM ' +
      dest +
      ' EXCEPT ALL SELECT * FROM ' +
      table +
      ') SELECT (SELECT count(*) FROM missing) AS missing, (SELECT count(*) FROM extra) AS extra'
    const mismatch = async () => {
      const check = await measure(verify)
      const row = check.data.get(0)
      return { missing: Number(row?.missing), extra: Number(row?.extra), ms: check.ms }
    }
    const before = await mismatch()
    const repair = sync
      ? await measure(
          'UPDATE ' +
            dest +
            ' SET revision=src.revision FROM ' +
            table +
            ' src WHERE new_shard.id=src.id AND src.id=1042',
        )
      : null
    const after = sync ? await mismatch() : before
    if (before.missing !== 1 || before.extra !== 1 || (sync && (after.missing || after.extra)))
      throw Error('The verification fixture produced an unexpected result.')
    await conn.close()
    return {
      version,
      rows,
      plan,
      sync,
      owner,
      counts,
      setup: generated.ms,
      sql: [
        generated.sql,
        ...queries,
        report.sql,
        copy.sql,
        write.sql,
        verify,
        ...(repair ? [repair.sql] : []),
      ],
      samples,
      profile: String(profile.data.get(0)?.explain_value),
      report: report.ms,
      copy: copy.ms,
      repair: repair?.ms,
      before,
      after,
    }
  })
}
