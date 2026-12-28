import { AxeBuilder } from '@axe-core/playwright'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

export async function checkCharge(page, switchTheme) {
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const lab = page.locator('main.dc')
  const field = (name) => lab.getByLabel(name, { exact: true })
  const see = (s) => lab.getByText(s, { exact: true }).first().waitFor()
  const check = async () => {
    const { violations } = await new AxeBuilder({ page }).analyze()
    assert.deepEqual(
      violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]),
      [],
    )
  }
  await page.getByRole('link', { name: 'Studio', exact: true }).click()
  await page.locator('a[href="#studio/double-charge"]').click()
  await field('Playback speed').selectOption('10')
  await click('Start incident')
  await btn('Resume').waitFor()
  assert.equal(await field('Incident time').inputValue(), '500')
  await see('₹7,501')
  await see('Payment timed out')
  await check()
  await click('Retry payment')
  await btn('C · No protection').waitFor()
  await click('Finish replay')
  await see('₹5,002')
  await click('Inspect ledger')
  await click('Run reconciliation')
  await btn('Refund extra charges').click()
  await see('₹7,501')
  await see(/Returned extra debit/)
  await click('A · Original')
  await click('Decision point')
  await click('Fork here into C')
  await btn('C · Fork').waitFor()
  await click('Finish replay')
  await see('Challenge passed')
  await click('A · Original')
  await click('Request DNA')
  await lab.locator('.dc-diff').filter({ hasText: 'REQ-002' }).waitFor()
  await field('Strategy').selectOption('Provider keys')
  await click('Run as B')
  await btn('B · Provider keys').waitFor()
  await see('Challenge passed')
  await click('Key registry')
  await see('Provider · Key saved')
  await click('Compare outcomes')
  const download = page.waitForEvent('download')
  await click('Export report')
  const data = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  assert.deepEqual(
    data.runs.map((r) => r.stats.charges),
    [2, 1, 1],
  )
  assert.equal(data.runs[2].input.guard, 500)
  await click('Close report')
  await click('SQL Lab')
  for (const amount of ['2499', '4999']) {
    await field('Retry amount').selectOption(amount)
    await click('Run local SQL')
    await lab.getByText('All SQL checks passed').waitFor({ timeout: 90000 })
    await see(
      amount === '2499'
        ? 'Receipt CH-01 reused · one payment'
        : 'Changed amount rejected · one payment',
    )
  }
  await switchTheme('Light')
  for (let i = 1; i <= 4; i++) {
    await field('Challenge').selectOption(String(i))
    await click('Protected')
    await click('Run as C')
    await btn('C · End-to-end').waitFor()
    await click('Finish replay')
    await see('Challenge passed')
  }
  await see('10000')
  await click('Decision point')
  await click('Faults')
  await field('Failure action').selectOption('Duplicate message')
  await click('Schedule at 1,000 ms')
  await click('Run as B')
  await btn('B · End-to-end').waitFor()
  await click('Policy')
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    for (const name of [
      'Checkout',
      'Architecture',
      'Request DNA',
      'Key registry',
      'Money ledger',
      'SQL Lab',
    ]) {
      await click(name)
      assert.equal(await page.evaluate(() => document.body.scrollWidth - innerWidth), 0, name)
      if (width === 320) await check()
    }
    await click('Compare outcomes')
    await check()
    await click('Close report')
  }
  await page.setViewportSize({ width: 1360, height: 950 })
  await click('Back to Studio')
  await page.locator('.st-card').filter({ hasText: 'Flash Sale Replay' }).click()
  const inspect = page.getByLabel('Inspect component or connection')
  await inspect.selectOption({ label: 'Search API' })
  await click('Idempotency Lab')
  await click('Protected')
  await click('Save payment policy')
  await inspect.waitFor()
  await page.reload()
  await inspect.selectOption({ label: 'Search API' })
  await click('Idempotency Lab')
  assert.equal(await field('Strategy').inputValue(), 'End-to-end')
  await click('Back to design')
  await switchTheme('Dark')
  console.log(
    'Verified The Double Charge, five investigations, recovery, retries, trace, SQL, exports, Studio, mobile and accessibility',
  )
}
