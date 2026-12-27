import { AxeBuilder } from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
export async function checkRouting(page, switchTheme) {
  const lab = page.locator('main.rt')
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const select = (name) => lab.getByRole('combobox', { name, exact: true })
  const time = lab.getByRole('slider', { name: 'Incident time' })
  const check = async () => {
    assert.equal(await page.evaluate(() => document.body.scrollWidth - innerWidth), 0)
    const { violations } = await new AxeBuilder({ page }).analyze()
    assert.deepEqual(
      violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]),
      [],
    )
  }
  await page.setViewportSize({ width: 1380, height: 940 })
  await page.getByRole('link', { name: 'Studio', exact: true }).click()
  await page.locator('a[href="#studio/domino-effect"]').click()
  await btn('Challenge').click()
  await select('Incident speed').selectOption('2')
  await btn('Run incident').click()
  await btn('Resume').waitFor()
  assert.equal(await time.inputValue(), '12')
  await btn('Fork here · 1200 ms').click()
  await btn('First difference').waitFor()
  assert.equal(await time.inputValue(), '13')
  assert.equal(await select('Trace request').inputValue(), '148')
  assert.match(await lab.locator('.rt-explain').innerText(), /Replica B.*A chose Replica C/)
  await check()
  await btn('Resume').click()
  await lab.getByText('Challenge passed', { exact: true }).waitFor()
  await btn('Compare outcomes').click()
  const download = page.waitForEvent('download')
  await btn('Export report').click()
  const data = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  assert.deepEqual(
    data.outcomes.map((o) => [o.metrics.served, o.metrics.peak]),
    [
      [363, 43],
      [464, 0],
    ],
  )
  assert.equal(data.actions[0].at, 12)
  await check()
  await btn('Close').click()
  await btn('A · Original').click()
  await lab.locator('.fl-events button').filter({ hasText: 'Queue grows' }).first().click()
  assert.equal(await time.inputValue(), '13')
  await btn('B · Intervention').click()
  await select('Routing strategy').selectOption('weighted')
  await lab.getByText('Replica weights', { exact: true }).click()
  await select('Replica C').selectOption('5')
  await select('Restore traffic').selectOption('Verified')
  await select('When no route is available').selectOption('12')
  await lab.getByText('Health checks & incident', { exact: true }).click()
  await select('Requests / second').selectOption('150')
  await select('Retries at router').selectOption('Limited')
  await select('Check every').selectOption('3')
  await lab.getByLabel('Balanced circuit breakers').check()
  await btn('Apply from start').click()
  await btn('First difference').waitFor()
  await lab.getByText('Manual intervention', { exact: true }).click()
  await select('Manage replica').selectOption({ label: 'Replica B' })
  await btn('Isolate replica').click()
  await time.press('End')
  await lab.locator('.fl-events button').filter({ hasText: 'Isolated' }).first().click()
  await btn('Next 100 ms').click()
  await btn('Release replica').click()
  await time.press('End')
  await switchTheme('Light')
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 850 })
    await check()
    await btn('Compare outcomes').click()
    await check()
    await btn('Close').click()
  }
  await btn('Back to Studio').click()
  await page.setViewportSize({ width: 1360, height: 920 })
  await page.locator('.st-card').filter({ hasText: 'Split traffic' }).click()
  await page.getByLabel('Inspect component or connection').selectOption({ label: 'Load balancer' })
  await btn('Add replica').click()
  assert.equal(await page.locator('.react-flow__node').count(), 6)
  await btn('Automatic failover').click()
  await lab.waitFor()
  assert.equal(await lab.locator('.rt-pool button').count(), 3)
  await btn('Back to design').click()
  await btn('Undo').click()
  await btn('Failure Lab').click()
  await btn('Automatic failover').click()
  await lab.waitFor()
  assert.equal(await lab.locator('.rt-pool button').count(), 2)
  await btn('Back to Failure Lab').click()
  await btn('Back to design').click()
  await switchTheme('Dark')
  console.log(
    'Verified failover, #148, forks, challenge, policies, overrides, export, custom replicas, mobile and accessibility',
  )
}
