import { AxeBuilder } from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

export async function checkFailureLab(page, switchTheme) {
  const button = (name) => page.getByRole('button', { name, exact: true })
  const lab = page.locator('.fl-lab')
  const metric = async (i) => Number(await lab.locator('.fl-metrics b').nth(i).textContent())
  const field = (name) =>
    lab.getByRole(name === 'Incident time' ? 'slider' : 'combobox', { name, exact: true })
  const check = async () => {
    assert.equal(await page.evaluate(() => document.body.scrollWidth - innerWidth), 0)
    const result = await new AxeBuilder({ page }).analyze()
    assert.deepEqual(
      result.violations.map((v) => [v.id, v.nodes[0].html, v.nodes[0].failureSummary]),
      [],
    )
  }
  await page.setViewportSize({ width: 1360, height: 940 })
  await page.locator('a[href="#studio/database-down"]').click()
  await button('Challenge').click()
  await field('Incident speed').selectOption('2')
  await button('Run incident').click()
  await button('Resume').waitFor()
  assert.equal(await field('Incident time').inputValue(), '6')
  assert.equal(await metric(1), 53)
  assert.equal(await metric(2), 7)
  await check()
  await button('#41').click()
  assert.match(await lab.locator('.fl-path').innerText(), /Database.*Waiting/s)
  await button('#42').click()
  assert.doesNotMatch(await lab.locator('.fl-path').innerText(), /Database/)
  await button('Restore now').click()
  await lab.getByText(/Challenge passed/).waitFor()
  await button('Incident report').click()
  await check()
  const download = page.waitForEvent('download')
  await button('Export report').click()
  const report = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  assert.deepEqual(
    report.runs.map((r) => r.metrics.peak),
    [0, 11, 7],
  )
  assert.deepEqual(
    report.runs.map((r) => r.metrics.clear),
    [null, 10, 8],
  )
  await button('Close').click()
  await button('A · Original').click()
  await lab.getByText('Extra waiting', { exact: true }).click()
  assert.equal(await field('Incident time').inputValue(), '5')
  await button('Next 100 ms').click()
  await button('Fork & restore at 2×').click()
  await button('Replay').waitFor()
  await lab.getByText('Restored at 2×', { exact: true }).click()
  await button('Next 100 ms').click()
  assert.equal(await metric(2), 0)
  await lab.locator('.react-flow__node').filter({ hasText: 'Price cache' }).click()
  assert.equal(await field('Failure').inputValue(), 'bypass')
  await field('Component').selectOption({ label: 'Database' })
  await field('Restore after').selectOption('hold')
  await button('Inject now').click()
  await button('Replay').waitFor()
  assert.equal(await metric(2), 35)
  await button('Restore now').click()
  await page.waitForFunction(
    () => document.querySelectorAll('.fl-metrics b')[1].textContent === '100',
  )
  await switchTheme('Light')
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 870 })
    await check()
    await button('Incident report').click()
    await check()
    await button('Close').click()
  }
  await button('Back to Studio').click()
  await page.getByText('Order processing', { exact: true }).click()
  await button('Failure Lab').click()
  await field('Failure').selectOption('overflow')
  await field('Incident time').press('End')
  assert.ok((await metric(3)) > 4)
  await check()
  await button('Back to design').click()
  assert.equal(await page.locator('.st-counts b').last().textContent(), '4')
  await switchTheme('Dark')
  console.log(
    'Verified Database Down, recovery forks, timeline, exports, manual recovery, Studio isolation and mobile accessibility',
  )
}
