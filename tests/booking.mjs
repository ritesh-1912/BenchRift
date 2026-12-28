import { AxeBuilder } from '@axe-core/playwright'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
export async function checkBooking(page, switchTheme) {
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const lab = page.locator('main.bk')
  const field = (name) => lab.getByLabel(name, { exact: true })
  const check = async () => {
    const { violations } = await new AxeBuilder({ page }).analyze()
    assert.deepEqual(
      violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]),
      [],
    )
  }
  await page.getByRole('link', { name: 'Studio', exact: true }).click()
  await page.locator('a[href="#studio/double-booking"]').click()

  await field('Playback speed').selectOption('10')
  await click('Start incident')
  await btn('Resume').waitFor()

  assert.equal(await field('Incident time').inputValue(), '190')
  assert.equal(await lab.locator('.bk-seat.Contested').count(), 1)
  await check()
  await click('Next event')
  await click('Next event')
  assert.equal(await field('Incident time').inputValue(), '250')
  assert.equal(await lab.locator('.bk-seat.Conflict').count(), 1)
  await field('Inspect booking').selectOption('1')
  await click('Customer')
  assert.match(await lab.innerText(), /Dev · H12/)
  await click('Architecture')
  assert.match(await lab.innerText(), /Server B/)
  await click('Race timeline')
  await field('Dev read').press('ArrowRight')
  assert.equal(await field('Dev pay').inputValue(), '160')
  await click('Atomic')
  await click('Run as B')
  await btn('B · Atomic reservation').waitFor()
  await click('A · Original')
  await click('Decision point')
  await click('Fork here into C')
  await btn('C · Fork').waitFor()
  await click('Finish replay')
  await lab.getByText('Challenge passed', { exact: true }).waitFor()
  await click('Compare outcomes')
  const result = page.waitForEvent('download')
  await click('Export report')
  const data = JSON.parse(await readFile(await (await result).path(), 'utf8'))
  assert.deepEqual(
    data.runs.map((r) => r.stats.tickets),
    [2, 1, 1],
  )
  assert.equal(data.runs[2].input.guard, 190)
  await click('Close report')
  await click('Find a race')
  await lab.getByText(/No double booking in 40 schedules/).waitFor()
  await click('Original')
  await click('Find a race')
  await btn('C · No protection').waitFor()
  await click('Arena')
  await click('Zoom')
  await lab.locator('.bk-seat').first().click()
  await click('Pair with H12')
  await click('Run as B')
  await btn('B · No protection').waitFor()
  await click('SQL Lab')
  for (const who of ['Asha', 'Dev']) {
    await field('First writer').selectOption(who)
    await click('Run local SQL')
    await lab.getByText(who + ' owns H12 · one ticket', { exact: true }).waitFor({ timeout: 90000 })
  }
  await switchTheme('Light')
  for (let i = 1; i < 5; i++) {
    await field('Challenge').selectOption(String(i))
    if (i === 3) {
      await click('Decision point')
      await click('Locks')
      assert.equal(await lab.locator('.bk-edge').count(), 2)
      await click('Race timeline')
      await click('Dev · H11 → H12')
      await click('Run as B')
      await btn('B · Row lock').waitFor()
      await click('Finish replay')
      await lab.getByText('Challenge passed', { exact: true }).waitFor()
    }
    await click('Protected')
    await click('Run as C')
    await btn('C · Protected lease').waitFor()
    await click('Finish replay')
    await lab.getByText('Challenge passed', { exact: true }).waitFor()
  }
  await click('Decision point')
  await click('Heatmap')
  await field('Section').selectOption('1')
  await click('Faults')
  await field('Failure action').selectOption('Delay write')
  await click('Schedule at 500 ms')
  await click('Run as B')
  await btn('B · Protected lease').waitFor()
  await click('Policy')
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    for (const name of ['Arena', 'Race timeline', 'Locks', 'Customer', 'Architecture', 'SQL Lab']) {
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
  await inspect.selectOption({ label: 'Database' })

  await click('Concurrency Lab')
  await click('Protected')
  await click('Save booking policy')
  await inspect.waitFor()
  await page.reload()
  await inspect.selectOption({ label: 'Database' })
  await click('Concurrency Lab')
  assert.equal(await field('Strategy').inputValue(), 'Protected lease')
  await click('Back to design')
  await switchTheme('Dark')
  console.log(
    'Verified Concurrency Lab, five challenges, SQL, timing, forks, lock ordering, ticket history, Studio, mobile and accessibility',
  )
}
