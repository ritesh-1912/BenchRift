import { AxeBuilder } from '@axe-core/playwright'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

export async function checkTracing(page, switchTheme) {
  const lab = page.locator('main.tr')
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const time = lab.getByLabel('Incident time')
  const scenario = lab.getByLabel('Experiment')
  const choose = async (name) => {
    await scenario.selectOption(name)
    await click('All signals')
  }
  const pin = async (text) => {
    await lab.locator('.tr-water button.tr-line').filter({ hasText: text }).first().click()
    await click('Pin span')
  }
  const diagnose = async (...labels) => {
    for (const label of labels) await lab.getByLabel(label).check()
    await click('Test hypothesis')
    await lab.getByText('Diagnosis supported', { exact: true }).waitFor()
    await click('Repair')
  }
  const solve = async () => {
    await click('Run as B')
    await lab.getByText('Challenge passed', { exact: true }).waitFor()
    await time.press('End')
  }
  const check = async () => {
    assert.equal(await page.evaluate(() => document.body.scrollWidth - innerWidth), 0)
    const { violations } = await new AxeBuilder({ page }).analyze()
    assert.deepEqual(
      violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]),
      [],
    )
  }
  await page.getByRole('link', { name: 'Studio', exact: true }).click()
  await page.locator('a[href="#studio/invisible-bottleneck"]').click()
  await lab.getByLabel('Database queries').check()
  assert.match(await lab.locator('.tr-gap').innerText(), /7,500 ms/)
  await click('All signals')
  await lab.getByLabel('Playback speed').selectOption('10')
  await click('Start incident')
  await btn('Resume').waitFor()
  assert.equal(await time.inputValue(), '6000')
  await check()
  await click('Critical path')
  await click('Zoom in')
  await click('Zoom out')
  await click('Collapse Inventory')
  await click('Expand Inventory')
  await click('Connections')
  await click('Pin owner')
  await lab.getByLabel('Payment is overloaded').check()
  await click('Test hypothesis')
  await lab.getByText(/Check the causes/).waitFor()
  await lab.getByLabel('Payment is overloaded').uncheck()
  await lab.getByLabel('Prevention notes').fill('Return the connection before upload.')
  await click('Save investigation')
  await page.reload()
  await click('All signals')
  await click('Board')
  assert.equal(await lab.locator('.tr-pins>div').count(), 1)
  await diagnose('Export workers retain connections')
  await lab.getByLabel('Export policy').selectOption('release')
  await solve()
  await lab.getByLabel('Export policy').selectOption('limit')
  await click('Run as C')
  await time.press('End')
  await click('Compare outcomes')
  const download = page.waitForEvent('download')
  await click('Export report')
  const data = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  assert.deepEqual(
    data.histories.map((h) => h.duration),
    [8000, 900, 900],
  )
  assert.equal(data.verifiedDiagnosis, true)
  assert.equal(data.prevention, 'Return the connection before upload.')
  await click('Close report')
  await click('A · Original')
  await click('Metrics')
  await lab.locator('.tr-charts button').first().press('ArrowLeft')
  await click('Logs')
  await lab.getByLabel('Search logs').fill('1042')
  await lab.getByLabel('Severity').selectOption('WARN')
  await lab
    .locator('.tr-events>div button:first-child')
    .filter({ hasText: 'Acquire connection' })
    .click()
  assert.equal(await time.inputValue(), '2100')
  await click('Requests')
  await lab.getByLabel('Find request').fill('1043')
  await lab.locator('.tr-request').first().click()
  assert.match(await lab.locator('.lp-product').innerText(), /1043/)
  await choose('tail')
  await pin('Pricing lookup')
  await diagnose('Slow pricing lookup')
  await lab.getByLabel('Cache pricing lookups').check()
  await solve()
  await choose('missing')
  await lab.getByLabel('Propagate trace context').uncheck()
  assert.match(await lab.locator('.tr-gap').innerText(), /4,200 ms/)
  await lab.getByLabel('Propagate trace context').check()
  await pin('Pricing lookup')
  await diagnose('Slow pricing lookup')
  await lab.getByLabel('Cache pricing lookups').check()
  await solve()
  await choose('cascade')
  await pin('Retry 1')
  await diagnose('Slow queries trigger retries')
  await lab.getByLabel('Index slow stock scans').check()
  await solve()
  await choose('sale')
  await lab.getByLabel('Strategy').selectOption('head')
  await lab.getByLabel('Sample rate').press('Home')
  for (let i = 0; i < 15; i++) await lab.getByLabel('Sample rate').press('ArrowRight')
  await lab.locator('.tr-line').filter({ hasText: 'Acquire connection' }).click()
  await click('Next event')
  await click('Connections')
  await click('Pin owner')
  await click('Waterfall')
  await pin('Retry 1')
  await pin('Pricing lookup')
  await diagnose(
    'Export workers retain connections',
    'Slow pricing lookup',
    'Slow queries trigger retries',
  )
  await lab.getByLabel('Export policy').selectOption('release')
  await lab.getByLabel('Index slow stock scans').check()
  await lab.getByLabel('Cache pricing lookups').check()
  await solve()
  await switchTheme('Light')
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await check()
    await click('Compare outcomes')
    await check()
    await click('Close report')
  }
  await click('Back to Studio')
  await page.setViewportSize({ width: 1360, height: 950 })
  await page.locator('.st-card').filter({ hasText: 'Flash Sale Replay' }).click()
  const open = async () => {
    await page.getByLabel('Inspect component or connection').selectOption({ label: 'Search API' })
    await click('Trace Lab')
    await lab.waitFor()
  }
  await open()
  await click('Inject as B')
  await time.press('End')
  await click('Double recovery capacity in C')
  await time.press('End')
  await lab.getByLabel('Enable logs').uncheck()
  await click('Save monitoring to design')
  await page.getByLabel('Inspect component or connection').waitFor()
  await page.reload()
  await open()
  assert.equal(await lab.getByLabel('Enable logs').isChecked(), false)
  await click('Back to design')
  await switchTheme('Dark')
  console.log(
    'Verified five trace investigations, sampled spans, pins, charts, logs, three comparisons, exports, custom Studio monitoring, mobile and accessibility',
  )
}
