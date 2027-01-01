export const debit =
  'UPDATE wallets SET balance = balance - 2000 WHERE id = 1 AND balance >= 2000 RETURNING id'
export const credit = 'UPDATE wallets SET balance = balance + 2000 WHERE id = 2'
export const receipt = 'INSERT INTO receipts VALUES (4827)'
export const recipe = (atomic: boolean, fail: boolean) =>
  [
    ...(atomic ? ['BEGIN'] : []),
    debit,
    ...(fail ? [] : [credit, receipt]),
    ...(atomic ? [fail ? 'ROLLBACK' : 'COMMIT'] : []),
  ].join(';\n') + ';'
export const claim =
  'UPDATE seats SET remaining = remaining - 1 WHERE id = 17 AND remaining > 0 RETURNING id'
export async function verify(signal: AbortSignal, atomic: boolean, fail: boolean, low: boolean) {
  const { localDatabase } = await import('../../benchmark/engine')
  return localDatabase(signal, async (db) => {
    const conn = await db.connect(),
      engine = await db.getVersion()
    const start = low ? 1000 : 10000
    const q = (s: string) => conn.query(s)
    await q(
      'CREATE TABLE wallets(id INT PRIMARY KEY,balance INT CHECK(balance >= 0)); INSERT INTO wallets VALUES (1,' +
        start +
        '),(2,5000); CREATE TABLE receipts(id INT PRIMARY KEY)',
    )
    const events: string[] = []
    async function transfer(stop: boolean) {
      if ((await q('SELECT * FROM receipts WHERE id=4827')).numRows) {
        events.push('Receipt found · skip duplicate')
        return
      }
      if (atomic) await q('BEGIN')
      if (!(await q(debit)).numRows) {
        if (atomic) await q('ROLLBACK')
        events.push('Insufficient balance · rejected')
        return
      }
      events.push('Debited ₹2,000')
      if (stop) {
        if (atomic) await q('ROLLBACK')
        events.push(atomic ? 'Failure · rolled back' : 'Failure · debit already committed')
        return
      }
      await q(credit)
      await q(receipt)
      if (atomic) await q('COMMIT')
      events.push('Credited merchant · receipt 4827')
    }
    async function snapshot() {
      const data = await q('SELECT balance FROM wallets ORDER BY id')
      return [Number(data.get(0)?.balance), Number(data.get(1)?.balance)]
    }
    await transfer(fail)
    const first = await snapshot()
    if (!low && atomic) {
      if (fail) await transfer(false)
      await transfer(false)
    }
    const final = await snapshot(),
      count = (await q('SELECT * FROM receipts')).numRows
    await q(
      'CREATE TABLE seats(id INT PRIMARY KEY, remaining INT); INSERT INTO seats VALUES (17,1)',
    )
    const claims = [(await q(claim)).numRows, (await q(claim)).numRows]
    return {
      claims,
      engine,
      atomic,
      fail,
      low,
      first,
      final,
      count,
      events,
      sql: recipe(atomic, fail),
      ok:
        atomic &&
        fail &&
        !low &&
        first[0] === 10000 &&
        first[1] === 5000 &&
        final[0] === 8000 &&
        final[1] === 7000 &&
        count === 1 &&
        claims[0] === 1 &&
        claims[1] === 0,
    }
  })
}
export type Proof = Awaited<ReturnType<typeof verify>>
