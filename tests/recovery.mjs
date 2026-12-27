import { AxeBuilder } from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
export async function checkRecovery(page, switchTheme) {
  const lab = page.locator('main.cb')
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const field = (name) => lab.getByRole('combobox', { name, exact: true })
  const slider = lab.getByRole('slider', { name: 'Incident time' })
  const audit = async () => {
    assert.equal(await page.evaluate(() => document.body.scrollWidth - innerWidth), 0)
    const { violations } = await new AxeBuilder({ page }).analyze()
    assert.deepEqual(
      violations.map((v) => [v.id, v.nodes[0].failureSummary, v.nodes[0].target]),
      [],
    )
  }
  const studio = () => page.getByRole('link', { name: 'Studio', exact: true }).click()
  await page.setViewportSize({ width: 1360, height: 920 })
  await studio()
  await page.locator('a[href="#studio/false-recovery"]').click()
  await field('Incident speed').selectOption('2')
  await btn('Challenge').click()
  await btn('Run incident').click()
  await btn('Resume').waitFor()
  assert.equal(await slider.inputValue(), '5')
  await btn('Fork here · 500 ms').click()
  await btn('Trust one probe').waitFor()
  assert.equal(await slider.inputValue(), '10')
  assert.equal(await lab.locator('.cb-contact').count(), 1)
  await audit()
  await btn('Trust one probe').click()
  await btn('Replay').waitFor()
  await btn('Compare outcomes').click()
  assert.match(await page.locator('tr').filter({ hasText: 'Early closes' }).innerText(), /1$/)
  await btn('Close').click()
  await btn('A · Original').click()
  await lab.locator('.fl-events button').filter({ hasText: 'Failure threshold' }).first().click()
  await field('When blocked').selectOption('cache')
  await btn('Fork here · 500 ms').click()
  await btn('Keep testing').click()
  await lab.getByText('Challenge passed', { exact: true }).waitFor()
  await btn('Compare outcomes').click()
  const file = page.waitForEvent('download')
  await btn('Export report').click()
  const data = JSON.parse(await readFile(await (await file).path(), 'utf8'))
  assert.deepEqual(
    data.outcomes.map((o) => [o.results.served, o.results.cached, o.results.errors]),
    [
      [354, 0, 46],
      [340, 48, 12],
    ],
  )
  await audit()
  await btn('Close').click()
  await switchTheme('Light')
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 850 })
    await audit()
    await btn('Compare outcomes').click()
    await audit()
    await btn('Close').click()
  }
  await lab.locator('.fl-events button').filter({ hasText: 'Opened' }).first().click()
  await btn('Probe now').click()
  await btn('Replay').waitFor()
  await lab.getByText('Fine-tune breaker', { exact: true }).click()
  await field('Probe limit').selectOption('2')
  await field('Checks to close').selectOption('3')
  await field('Protected connection').selectOption({ label: 'Shoppers → Search API' })
  assert.equal(await slider.inputValue(), '0')
  assert.ok(await field('When blocked').locator('option[value=cache]').isDisabled())
  await audit()
  await page.setViewportSize({ width: 1360, height: 920 })
  await btn('Back to Studio').click()
  await page.locator('.st-card').filter({ hasText: 'Split traffic' }).click()
  await page
    .getByLabel('Inspect component or connection')
    .selectOption({ label: 'Load balancer → Server 1' })
  await btn('Add circuit breaker').click()
  assert.equal(
    await field('Protected connection').locator('option:checked').innerText(),
    'Load balancer → Server 1',
  )
  await btn('Back to design').click()
  await btn('Failure Lab').click()
  await btn('Circuit breakers').click()
  await btn('Back to Failure Lab').click()
  await studio()
  await page.locator('a[href="#studio/retry-storm"]').click()
  await btn('Circuit breakers').click()
  await field('Incident speed').selectOption('2')
  await btn('Apply from start').click()
  await btn('Replay').waitFor()
  await btn('Compare outcomes').click()
  assert.match(
    await page.locator('tr').filter({ hasText: 'Retry attempts' }).innerText(),
    /92\s+12$/,
  )
  await btn('Close').click()
  await btn('Back to Retry Storm').click()
  await switchTheme('Dark')
  console.log(
    'Verified False Recovery, probes, manual intervention, fallback, challenge, custom and retry integration, mobile, accessibility and export',
  )
}
