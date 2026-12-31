import { AxeBuilder } from '@axe-core/playwright'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
export async function checkCommand(page, switchTheme, snap = async () => {}) {
  const main = page.locator('main.ga'),
    b = (name) => main.getByRole('button', { name, exact: typeof name === 'string' }),
    click = (x) => b(x).click(),
    see = (x) => main.getByText(x).first().waitFor({ timeout: 15000 })
  const enable = async (name) => {
    if ((await b(name).getAttribute('aria-pressed')) !== 'true') await click(name)
  }
  const launch = async (name = 'Launch milestone') => {
    if (await b(name).isDisabled()) throw Error(await main.locator('aside').innerText())
    await click(name)
  }
  await click(/^(Quick Start ·|Continue to|Resume) Chapter 08/)
  await see('Replay against CENTURION')
  await snap('command-history')
  await click('Explore Nexa Command')
  await click('Simulate')
  await click('Pause')
  await click('Rewind')
  for (const x of ['Global', 'Region', 'Service', 'Request', 'Company']) await click(x)
  await click('Capacity')
  await main.getByLabel('Server estimate').fill('239')
  await click('Apply festival capacity')
  await snap('command-capacity')
  await launch()
  await click('Data')
  await click('Distribute festival writes')
  await click('Benchmark three queries')
  await see(/Rows verified/)
  await snap('command-sql')
  await launch()
  await click('FinOps')
  await click('Pin design · 0/3')
  await click('Apply balanced savings')
  await snap('command-cost')
  await launch()
  await click('Teams')
  await click('Transfer engineer')
  await click('Transfer engineer')
  for (const x of ['Service ownership', 'Automate releases', 'Contract tests', 'On-call rotation'])
    await enable(x)
  const cleanup = main.getByLabel('Debt cleanup sprints', { exact: true })
  await cleanup.press('Home')
  for (let i = 0; i < 6; i++) await cleanup.press('ArrowRight')
  await click('Rehearse Friday')
  await click('Roll back payments')
  await snap('command-teams')
  await launch()
  await click('War Room')
  await click('Pin design · 0/3')
  for (const x of [
    'Waiting room',
    'Isolate payments',
    'Reuse charge keys',
    'Enforce partner quotas',
    'Automatic rollback',
    'Route to standby',
    'Fence stale replicas',
    'Independent monitoring',
    'Reconcile on return',
  ])
    await enable(x)
  await click('Anaya')
  for (let i = 0; i < 4; i++) await click('Continue booking')
  await see('Blocked')
  await click('Investigate from start')
  await enable('Atomic seat claim')
  await click(/15:00 · Final ticket release/)
  await snap('command-war')
  await click('Architecture')
  await snap('nexa-command')
  await click('Battle')
  await click('Challenge Maya')
  await see(/base \+ .*burst/)
  await snap('command-battle')
  await click('Anaya')
  for (let j = 0; j < 10; j++) await click('Continue booking')
  await snap('command-anaya')
  await launch('Welcome customer 100M')
  await main
    .getByLabel('Explain one trade-off', { exact: false })
    .fill(
      'Restoring spare capacity protects the booking queue. I would repeat the same demand with fewer shards before reducing the budget.',
    )
  for (const [j, v] of [0, 1, 2, 0, 1].entries())
    await main.locator('.nc-main select').nth(j).selectOption(String(v))
  await click('Submit architecture defense')
  await see(/Promoted · Chief Architect/)
  await snap('command-defense')
  for (const ext of ['JSON', 'MD', 'SVG']) {
    const file = page.waitForEvent('download')
    await click('Export ' + ext)
    const data = await readFile(await (await file).path(), 'utf8')
    if (ext === 'JSON') {
      const { career, metrics } = JSON.parse(data)
      assert.ok(career.promoted)
      assert.equal(metrics.failed, 0)
      assert.equal(career.history.length, 5)
      console.log(
        'Command passed',
        career.origin.quick ? 'practice' : 'carryover',
        career.proof,
        metrics.cost,
      )
    } else assert.ok(data.includes('CENTURION 2027'))
  }
  await page.reload()
  await click('Resume Chapter 08')
  await see(/Promoted · Chief Architect/)
  await click('Open Infinite')
  await click('Generate code')
  await main.getByLabel('Customers (millions)', { exact: true }).press('End')
  await click('Load challenge')
  await see('Challenge loaded')
  await switchTheme('Light')
  await page.setViewportSize({ width: 320, height: 850 })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  const result = await new AxeBuilder({ page }).analyze()
  assert.deepEqual(
    result.violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]),
    [],
  )
  await page.setViewportSize({ width: 1360, height: 960 })
  await switchTheme('Dark')
  await click('Return to career')
  await see(/Promoted · Chief Architect/)
}
