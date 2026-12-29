import { AxeBuilder } from '@axe-core/playwright'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

export async function checkReview(page, switchTheme) {
  const root = page.locator('main.ar')
  const button = (name) => root.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const see = (text) => root.getByText(text, { exact: false }).first().waitFor()
  const check = async () => {
    const { violations } = await new AxeBuilder({ page }).analyze()
    assert.deepEqual(
      violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]),
      [],
    )
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  await page.getByRole('link', { name: 'Review', exact: true }).click()
  await see('Database overloaded')
  await see('55 credits over')
  await check()
  await root.getByLabel('Preview cache ceiling').press('End')
  await see('100,000 / 100,000 reads')
  await see('7 / 10')
  await click('Stress · 85%')
  await see('5,000 dropped/s')
  await root.getByLabel('Map overlay').selectOption('Cost')
  await root.locator('.ar-node').nth(1).press('Enter')
  await see('375 steady credits')
  const [svg] = await Promise.all([page.waitForEvent('download'), click('Download diagram')])
  assert.match(await readFile(await svg.path(), 'utf8'), /375 credits/)
  await click('Fix it with me')
  await click('Increase storage capacity')
  await see('A useful starting point')
  await click('Inspect test evidence')
  assert.equal(await root.locator('.ar-results details[open]').count(), 1)
  await click('Find alternatives')
  await see('5 matches from 854 designs')
  await check()
  await click('Preview 600 credits')
  await see('10 / 10 checks')
  await click('Reject Partitions')
  await see('8 / 10 checks')
  await click('Preview 600 credits')
  await click('Save as fork')
  await see('Fork saved locally')
  await click('Compare tests')
  await click('Run SQL check')
  await root
    .getByText(/1 active claim/)
    .filter({ visible: true })
    .first()
    .waitFor({ timeout: 30000 })
  await see('SQL verified')
  await check()
  await click('Report')
  await button('Print / PDF').waitFor()
  await check()
  const [json] = await Promise.all([page.waitForEvent('download'), click('Export JSON')])
  const path = await json.path()
  const data = JSON.parse(await readFile(path, 'utf8'))
  assert.equal(data.sql.count, 1)
  assert.equal(data.original.report.peak.cost, 655)
  assert.equal(data.report.peak.cost, 600)
  assert.equal(data.report.pass, true)
  await click('Edit design')
  await root.getByLabel('Unique claims', { exact: true }).uncheck()
  await root.getByLabel('Protected retries', { exact: true }).uncheck()
  await click('Review changes')
  await see('Payment retry is unsafe')
  await click('Verify')
  assert.equal(await root.getByText(/SQL verified/).count(), 0)
  await click('Run SQL check')
  await root.getByText(/SQL verified.*2 active claims/).waitFor({ timeout: 30000 })
  await click('History')
  await click('Open fork')
  await see('10 / 10')
  await click('Optimize')
  await root.getByLabel('Optimization request').fill('Cheapest design under 500 credits')
  await click('Preview targets')
  await click('Run search')
  await see('No matching design found')
  await see('Lowest tested cost is 580')
  await click('Reset targets')
  await click('History')
  const upload = root.getByLabel('Import review JSON')
  await upload.setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{}'),
  })
  await see('Invalid report')
  await upload.setInputFiles({
    name: 'review.json',
    mimeType: 'application/json',
    buffer: await readFile(path),
  })
  await see('10 / 10')
  await switchTheme('Light')
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 860 })
    await check()
    await click('Optimize')
    await check()
    await click('Verify')
    await check()
    await click('Overview')
  }
  await page.setViewportSize({ width: 1360, height: 950 })
  await switchTheme('Dark')
  console.log(
    'Review challenge, optimizer, selective rollback, SQL, saved forks, exports, mobile and accessibility passed',
  )
}
