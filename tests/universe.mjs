import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { AxeBuilder } from '@axe-core/playwright'
export async function checkUniverse(page, switchTheme) {
  const root = page.locator('main.nx')
  const button = (name) => root.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const see = (text) => root.getByText(text).first().waitFor({ timeout: 25000 })
  const ready = () => root.getByText('Updating replay…').waitFor({ state: 'hidden' })
  async function audit() {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    const result = await new AxeBuilder({ page }).analyze()
    assert.deepEqual(
      result.violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]),
      [],
    )
  }
  await page.getByRole('link', { name: 'Universe', exact: true }).click()
  await see('The Night Everything Connected')
  await audit()
  await click('Delays')
  await root.getByRole('button', { name: /NovaCart/ }).click()
  await click('Customer')
  await click('Flash sale')
  await click('Retry payment')
  await see(/Two charges/)
  await click('Architecture')
  await click('Fork here')
  await click('Protected')
  await ready()
  await click('Apply to whole night')
  await ready()
  await click('Customer')
  await click('Retry payment')
  await see(/Original receipt restored/)
  await click('Incidents')
  await click('Mystery incident')
  await ready()
  await click('Clear practice faults')
  await ready()
  await click('Universe')
  for (let i = 0; i < 5; i++) {
    await click('Mission 0' + (i + 1))
    await root.getByLabel('Your prediction').fill('Orders have a dedicated lane')
    await click('Verify with SQL')
    await see(/Mission recorded/)
  }
  await click('Report')
  await see('All targets met')
  await root.getByLabel('Decision notes').fill('Private observation')
  const link = await root.getByLabel(/Design link/).inputValue()
  assert.ok(!decodeURIComponent(link).includes('Private observation'))
  const pending = page.waitForEvent('download')
  await click('Export JSON')
  const data = JSON.parse(await readFile(await (await pending).path(), 'utf8'))
  assert.equal(data.records.filter(Boolean).length, 5)
  await page.reload()
  await see(/5\/5 recorded/)
  await page.goto(link)
  await see(/Shared sandbox/)
  await see('8,630')
  await switchTheme('Light')
  await page.setViewportSize({ width: 320, height: 840 })
  for (const name of ['Universe', 'Architecture', 'Incidents', 'Customer', 'Report']) {
    await click(name)
    await audit()
  }
  await page.setViewportSize({ width: 1360, height: 960 })
  await switchTheme('Dark')
  console.log(
    'Universe missions, five SQL investigations, receipt retry, forks, incidents, sharing, report and accessibility passed',
  )
}
