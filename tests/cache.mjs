import { AxeBuilder } from '@axe-core/playwright'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
export async function checkCache(page, switchTheme) {
  const lab = page.locator('main.ca')
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const field = (name) => lab.getByLabel(name, { exact: true })
  const check = async () => {
    assert.equal(await page.evaluate(() => document.body.scrollWidth - innerWidth), 0)
    const { violations } = await new AxeBuilder({ page }).analyze()
    assert.deepEqual(
      violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]),
      [],
    )
  }
  await page.getByRole('link', { name: 'Studio', exact: true }).click()
  await page.locator('a[href="#studio/vanishing-cache"]').click()
  await field('Playback speed').selectOption('5')
  await click('Start incident')
  await btn('Resume').waitFor()
  assert.equal(await field('Incident time').inputValue(), '1990')
  await click('Next event')
  assert.match(await lab.locator('.lp-stats').innerText(), /900/)
  await check()
  await click('Database')
  await field('Filter reads').selectOption('Active')
  assert.match(await lab.locator('.ca-log').innerText(), /#1 /)
  await click('Trace Lab')
  await lab.locator('.tr-line').filter({ hasText: 'Database queue' }).click()
  await click('Pin span')
  await click('Run as B')
  await btn('B · Shared read').waitFor()
  await click('Protected')
  await click('Run as C')
  await btn('C · Coordinated').waitFor()
  await click('Compare outcomes')
  const download = page.waitForEvent('download')
  await click('Export report')
  const data = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  assert.deepEqual(
    data.runs.map((r) => r.stats.queries),
    [9223, 196, 82],
  )
  assert.ok(data.pins.length)
  await click('Close report')
  await click('Memory')
  await field('Sort entries').selectOption('Popularity')
  await field('Product number').fill('1242')
  await click('Find product')
  assert.match(await lab.locator('.ca-item').innerText(), /SKU-1242/)
  await field('Manual action').selectOption('Remove')
  await click('Apply in C')
  await lab.getByText('1 action', { exact: true }).waitFor()
  assert.match(await lab.locator('.ca-item').innerText(), /No copy/)
  await click('Measure')
  await click('Measure on my device')
  await btn('Use measured timings').waitFor({ timeout: 90000 })
  await click('Use measured timings')
  await click('Run as B')
  await lab
    .locator('.ca-info')
    .getByText(/Device inputs/)
    .waitFor()
  await switchTheme('Light')
  for (let i = 1; i < 5; i++) {
    await field('Challenge').selectOption(String(i))
    await click('Protected')
    await click('Run as C')
    await btn('C · Coordinated').waitFor()
    await lab.getByText('Challenge passed').waitFor()
    if (i === 1) {
      await click('A · Original')
      await click('Storefront')
      await click('First stale')
      await click('Add to cart')
      await click('Try checkout')
      assert.match(await lab.locator('.ca-shop').innerText(), /Price mismatch/)
    }
    if (i === 3) {
      await click('Follow this key')
      await field('Incident time').press('End')
      await click('Pin evidence')
      assert.equal(await lab.locator('.ca-copies button').count(), 5)
    }
  }
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await click('Midnight')
    for (const tab of ['Memory', 'Follow this key', 'Database', 'Storefront', 'Trace Lab']) {
      await click(tab)
      assert.equal(await page.evaluate(() => document.body.scrollWidth - innerWidth), 0, tab)
      if (tab === 'Memory') await check()
    }
    await click('Compare outcomes')
    await check()
    await click('Close report')
  }
  await page.setViewportSize({ width: 1360, height: 950 })
  await click('Back to Studio')
  await page.locator('.st-card').filter({ hasText: 'Flash Sale Replay' }).click()
  const inspect = page.getByLabel('Inspect component or connection')
  await inspect.selectOption({ label: 'Price cache' })
  await click('Cache Lab')
  await click('Protected')
  await click('Run as B')
  await btn('B · Coordinated').waitFor()
  await click('Save cache to design')
  await inspect.waitFor()
  await page.reload()
  await inspect.selectOption({ label: 'Price cache' })
  await click('Cache Lab')
  assert.equal(await field('Time to live').inputValue(), '7000')
  await click('Back to design')
  await switchTheme('Dark')
  console.log(
    'Verified Cache Lab, five incidents, memory actions, store, trace, measurements, reports, Studio persistence, mobile and accessibility',
  )
}
