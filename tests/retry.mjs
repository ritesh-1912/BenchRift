import { AxeBuilder } from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

export async function checkRetryStorm(page, switchTheme) {
  const lab = page.locator('main.rs')
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const field = (name) => lab.getByRole('combobox', { name, exact: true })
  const time = lab.getByRole('slider', { name: 'Incident time' })
  const metric = async (i) => Number(await lab.locator('.fl-metrics b').nth(i).textContent())
  const check = async () => {
    assert.equal(await page.evaluate(() => document.body.scrollWidth - innerWidth), 0)
    const result = await new AxeBuilder({ page }).analyze()
    assert.deepEqual(
      result.violations.map((v) => [v.id, v.nodes[0].html, v.nodes[0].failureSummary]),
      [],
    )
  }
  await page.setViewportSize({ width: 1360, height: 930 })
  await page.getByRole('link', { name: 'Studio', exact: true }).click()
  await page.locator('a[href="#studio/retry-storm"]').click()
  await btn('Challenge').click()
  await field('Incident speed').selectOption('2')
  await btn('Run incident').click()
  await btn('Resume').waitFor()
  assert.equal(await time.inputValue(), '11')
  assert.equal(await metric(2), 16)
  assert.equal(await field('Trace shopper').inputValue(), '89')
  await btn('Retry 1').click()
  assert.match(await lab.locator('.fl-path').innerText(), /Database/)
  await btn('Limited').click()
  await check()
  await btn('Fork here · 1100 ms').click()
  await lab.getByText('Challenge passed', { exact: true }).waitFor()
  assert.equal(await metric(0), 200)
  assert.equal(await metric(1), 8)
  await btn('Compare outcomes').click()
  const download = page.waitForEvent('download')
  await btn('Export report').click()
  const report = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  assert.deepEqual(
    report.outcomes.map((r) => r.metrics.served),
    [200, 179, 200],
  )
  assert.deepEqual(
    report.outcomes.map((r) => r.metrics.retries),
    [0, 92, 8],
  )
  assert.equal(report.fork.at, 11)
  await check()
  await btn('Close').click()
  await btn('A · Original').click()
  await lab.getByText('Peak queue', { exact: true }).click()
  assert.equal(await time.inputValue(), '20')
  assert.equal(await lab.locator('.rs-cells .repeat').count(), 47)
  await lab.getByText('Deadline missed', { exact: true }).click()
  assert.equal(await field('Trace shopper').inputValue(), '141')
  await time.press('End')
  assert.equal(await metric(3), 21)
  await btn('B · Intervention').click()
  await switchTheme('Light')
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 850 })
    await check()
    await btn('Compare outcomes').click()
    await check()
    await btn('Close').click()
  }
  await btn('Off').click()
  await btn('Apply from start').click()
  await time.press('End')
  assert.equal(await metric(1), 0)
  await btn('Backoff').click()
  await btn('Apply from start').click()
  await lab.getByText('Fine-tune retries', { exact: true }).click()
  await field('Max retries').selectOption('2')
  await field('Retry timer').selectOption('2')
  await field('Extra delay').selectOption('2')
  await field('Per 100 ms').selectOption('3')
  await lab.getByText('Incident settings', { exact: true }).click()
  await field('Failed component').selectOption({ label: 'Database' })
  await field('Start at').selectOption('2')
  await field('Duration').selectOption('4')
  await field('Shopper deadline').selectOption('8')
  await check()
  await btn('Back to Studio').click()
  await page.locator('.st-card').filter({ hasText: 'Split traffic' }).click()
  await btn('Failure Lab').click()
  await btn('Retry Storm').click()
  await field('Retry at').selectOption({ label: 'Server 1' })
  await time.press('End')
  // Server 2 is down. Healthy Server 1 finishes without retries.
  assert.equal(await metric(1), 0)
  await field('Retry at').selectOption({ label: 'Server 2' })
  await time.press('End')
  assert.equal(await metric(1), 160)
  await btn('Back to Failure Lab').click()
  await btn('Back to design').click()
  assert.equal(await page.locator('.st-counts b').nth(1).textContent(), '100')
  await switchTheme('Dark')
  console.log(
    'Verified Retry Storm, trace, queue, intervention, export, controls, custom graph and accessibility',
  )
}
