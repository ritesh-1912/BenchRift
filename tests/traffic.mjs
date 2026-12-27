import { AxeBuilder } from '@axe-core/playwright'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
export async function checkTraffic(page, switchTheme) {
  const lab = page.locator('main.tf')
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const check = async () => {
    assert.equal(await page.evaluate(() => document.body.scrollWidth - innerWidth), 0)
    const { violations } = await new AxeBuilder({ page }).analyze()
    assert.deepEqual(
      violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]),
      [],
    )
  }
  await page.getByRole('link', { name: 'Studio', exact: true }).click()
  await page.locator('a[href="#studio/uninvited-traffic"]').click()
  await lab.getByLabel('Playback speed').selectOption('10')
  await click('Start incident')
  await btn('Resume').waitFor()
  assert.equal(await lab.getByLabel('Incident time').inputValue(), '51')
  await check()
  await click('Follow BR-1507')
  assert.match(await lab.locator('.tf-store').innerText(), /Waiting for service/)
  await click('Inspect decision')
  await click('Follow in Trace Lab')
  await lab.locator('.tr-line').filter({ hasText: 'Waiting' }).click()
  await click('Pin span')
  await click('Run as B')
  await btn('B · Global cap').waitFor()
  await click('Balanced')
  await click('Run as C')
  await lab.getByText('Challenge passed').waitFor()
  await click('Storefront')
  await click('View arrival')
  assert.match(await lab.locator('.tf-store').innerText(), /Order confirmed/)
  await click('Compare outcomes')
  const downloading = page.waitForEvent('download')
  await click('Export report')
  const histories = JSON.parse(await readFile(await (await downloading).path(), 'utf8')).histories
  assert.deepEqual(
    histories.map((h) => h.selected.id),
    [1507, 1507, 1507],
  )
  assert.equal(histories[2].stats.checkout, 100)
  await click('Close report')
  await click('Pressure')
  await lab.getByLabel('Automatic backpressure').uncheck()
  await click('Retries')
  await lab.getByLabel('Base delay · ms').press('ArrowRight')
  await click('Limits')
  await click('Algorithms')
  assert.equal(await lab.locator('.tf-meters button').count(), 5)
  await lab.locator('.tf-meters button').last().click()
  await click('Run as B')
  await btn('B · Leaky bucket').waitFor()
  await switchTheme('Light')
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    for (const tab of ['Algorithms', 'Queue', 'Storefront', 'Decisions', 'Trace Lab']) {
      await click(tab)
      assert.equal(await page.evaluate(() => document.body.scrollWidth - innerWidth), 0, tab)
    }
    await check()
    await click('Compare outcomes')
    await check()
    await click('Close report')
  }
  await page.setViewportSize({ width: 1360, height: 950 })
  for (let i = 1; i <= 4; i++) {
    await lab.getByLabel('Challenge', { exact: true }).selectOption(String(i))
    await click('Balanced')
    await click('Run as B')
    await lab.getByText('Challenge passed').waitFor()
    await lab.getByLabel('Incident time').press('End')
  }
  await click('Back to Studio')
  await page.locator('.st-card').filter({ hasText: 'Flash Sale Replay' }).click()
  const inspect = page.getByLabel('Inspect component or connection')
  await inspect.selectOption({ label: 'Shoppers → Search API' })
  await page.getByLabel('Insert component').selectOption('gateway')
  await click('Insert on line')
  await inspect.selectOption({ label: 'API gateway' })
  await click('Traffic Lab')
  await click('Balanced')
  await click('Run as B')
  await btn('B · Token bucket').waitFor()
  await click('Save policy to design')
  await inspect.waitFor()
  await page.reload()
  await inspect.selectOption({ label: 'API gateway' })
  await click('Traffic Lab')
  assert.equal(await lab.getByLabel('Limit each client').isChecked(), true)
  await click('Back to design')
  await switchTheme('Dark')
  console.log(
    'Verified Traffic Lab, five challenges, customer journeys, meter selection, linked spans, A/B/C report, mobile, accessibility and saved gateway',
  )
}
