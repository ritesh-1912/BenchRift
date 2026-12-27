import { AxeBuilder } from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
export async function checkScaling(page, switchTheme) {
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const lab = page.locator('.md-lab')
  const time = page.getByLabel('Sale time')
  const policy = page.getByLabel('Scaling policy')
  async function check() {
    assert.equal(await page.evaluate(() => document.body.scrollWidth - innerWidth), 0)
    const { violations } = await new AxeBuilder({ page }).analyze()
    assert.deepEqual(
      violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]),
      [],
    )
  }
  await page.setViewportSize({ width: 1360, height: 950 })
  await page.getByRole('link', { name: 'Studio', exact: true }).click()
  await page.locator('a[href="#studio/midnight-drop"]').click()
  await btn('Challenge').click()
  await page.getByLabel('Playback speed').selectOption('2')
  await btn('Start drop').click()
  await btn('Rewind & pre-warm').waitFor()
  assert.equal(await time.inputValue(), '30')
  await btn('Rewind & pre-warm').click()
  assert.equal(await time.inputValue(), '10')
  assert.equal(await lab.locator('.md-unit.Provisioning').count(), 4)
  await btn('Next 100 ms').click()
  await lab.locator('.md-unit.Starting').first().click()
  assert.match(await lab.locator('.md-info').first().innerText(), /00:00:00.0/)
  await check()
  await btn('Resume').click()
  await btn('Resume').waitFor()
  assert.equal(await time.inputValue(), '60')
  await btn('Resume').click()
  await lab.getByText('Challenge passed', { exact: true }).waitFor()
  await lab.getByText('Midnight Architect', { exact: true }).waitFor()
  await btn('Compare outcomes').click()
  const download = page.waitForEvent('download')
  await btn('Export report').click()
  const data = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  assert.equal(data.firstDifference, 10)
  assert.deepEqual(
    data.runs.map((r) => [r.metrics.served, r.metrics.cost]),
    [
      [1032, 20.2],
      [1620, 54.6],
    ],
  )
  await check()
  await btn('First difference · 23:59:58.0').click()
  await btn('A · Original').click()
  await btn('Shoppers').click()
  await btn('First miss').click()
  assert.match(await lab.locator('.md-bottom').innerText(), /500 ms/)
  await btn('Add server').click()
  await btn('Next 100 ms').click()
  await btn('Remove server').click()
  await policy.selectOption('target')
  await lab.getByLabel('Pre-warm for the drop').check()
  await btn('Apply from start').click()
  await btn('First difference').click()
  await switchTheme('Light')
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await check()
    await btn('Compare outcomes').click()
    await check()
    await btn('Close report').click()
  }
  await lab.getByText('Traffic & budget', { exact: true }).click()
  await page.getByLabel('Peak requests / s').press('ArrowRight')
  await btn('Restart with settings').click()
  await btn('Restore drop').click()
  await btn('Back to Studio').click()
  await page.setViewportSize({ width: 1360, height: 950 })
  await page.locator('.st-card').filter({ hasText: 'Split traffic' }).click()
  const open = async () => {
    await page
      .getByLabel('Inspect component or connection')
      .selectOption({ label: 'Load balancer' })
    await btn('Auto Scaling Group').click()
    await lab.waitFor()
  }
  await open()
  await policy.selectOption('queue')
  await btn('Save policy to design').click()
  await btn('Failure Lab').waitFor()
  await page.reload()
  await open()
  assert.equal(await policy.inputValue(), 'queue')
  await btn('Back to design').click()
  await switchTheme('Dark')
  console.log(
    'Verified scaling decisions, cold starts, manual changes, A/B costs, challenge, JSON, saved Studio policy, keyboard and mobile layouts',
  )
}
