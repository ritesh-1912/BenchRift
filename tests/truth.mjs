import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
export async function checkTruth(page, switchTheme, snap = async () => {}) {
  const root = page.locator('main.ct')
  const btn = (name) => root.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const see = (t) => root.getByText(t).first().waitFor({ timeout: 20000 })
  await page.setViewportSize({ width: 1360, height: 980 })
  await page.getByRole('link', { name: 'Forge', exact: true }).click()
  await page.getByRole('link', { name: /03 · The Cache That Lied/ }).click()
  await see('The Ghost Ticket')
  await snap('truth-map')
  await click('Five screens')
  await see('Entry permitted')
  await snap('truth-screens')
  await click('Truth Map')
  await click('Delete copy')
  await click('Read your writes Off')
  await click('Continue to Race')
  await click('Fork here')
  await see(/Saved fork/)
  await click('Check version')
  await snap('truth-race')
  await click('Continue to Delivery')
  await click('Event inbox')
  for (const s of [
    'Duplicate',
    'Out of order',
    'Publisher down',
    'Transactional outbox',
    'Acknowledge applied events',
    'Retry delivery',
    'Dead-letter queue',
    'Reconcile copies',
  ])
    await click(s)
  await click('Guarded update')
  await click('Run local proof')
  await see(/Verified · DuckDB/)
  await snap('truth-delivery')
  await click('Continue to Five screens')
  await click('Five screens')
  await click('Verify charges and gate scans Off')
  await click('Atomic seat and entry claim Off')
  await click('Offline edge')
  await root.getByLabel('When gates disconnect').selectOption('2')
  await see('Held for recheck')
  await click('Continue to Festival')
  await click('Run festival')
  await click('Pause festival')
  await click('Run festival')
  await btn('Run festival').waitFor({ timeout: 20000 })
  await snap('truth-festival')
  for (let i = 0; i < 5; i++)
    await root
      .locator('label select')
      .nth(i)
      .selectOption(String(i % 2))
  await root
    .getByLabel(/Explain one trade/)
    .fill(
      'Waiting protects cancelled tickets but increases the queue. Monitor recovery reads and admissions.',
    )
  await click('Resolve incident')
  await see('Engineering case study')
  await page.reload()
  await see('Engineering case study')
  await snap('truth-report')
  let code
  for (const ext of ['JSON', 'Markdown', 'SVG']) {
    const event = page.waitForEvent('download')
    await click('Export ' + ext)
    const data = await readFile(await (await event).path(), 'utf8')
    if (ext === 'JSON') {
      const x = JSON.parse(data)
      assert.equal(x.outcome.invalid, 0)
      assert.equal(x.outcome.valid, x.outcome.admitted)
      assert.equal(x.proof.refused, 10000)
      assert.ok(x.forkReplay.length > 0)
      code = x.scenario
      console.log(x.proof.databaseMs, x.proof.cacheMs, x.outcome.high)
    } else assert.ok(data.includes(ext === 'SVG' ? '<svg' : 'The Cache That Lied'))
  }
  await click('Free play')
  await root.getByLabel('Scenario code').fill(code)
  await click('Load scenario')
  await see('Scenario loaded.')
  await switchTheme('Light')
  await snap('truth-light')
  await click('Return to campaign')
  await see('Engineering case study')
  await switchTheme('Dark')
  await page.setViewportSize({ width: 1360, height: 960 })
  console.log('The Cache That Lied passed')
}
