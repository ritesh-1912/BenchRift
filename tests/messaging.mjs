import { AxeBuilder } from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

export async function checkMessaging(page, switchTheme) {
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const lab = page.locator('main.mq')
  const time = lab.getByLabel('Incident time')
  const level = lab.getByLabel('Experiment')
  const passed = () => lab.getByText('Challenge passed', { exact: true }).waitFor()
  async function check() {
    assert.equal(await page.evaluate(() => document.body.scrollWidth - innerWidth), 0)
    const { violations } = await new AxeBuilder({ page }).analyze()
    assert.deepEqual(
      violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]),
      [],
    )
  }
  await page.getByRole('link', { name: 'Studio', exact: true }).click()
  await page.locator('a[href="#studio/missing-order"]').click()
  await lab.getByLabel('Playback speed').selectOption('1')
  await btn('Start incident').click()
  await btn('Rewind & protect').waitFor()
  assert.equal(await time.inputValue(), '150')
  await check()
  await btn('Rewind & protect').click()
  await passed()
  await btn('Compare outcomes').click()
  const download = page.waitForEvent('download')
  await btn('Export report').click()
  const data = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  assert.equal(data.firstDifference, 100)
  assert.deepEqual(
    data.runs.map((r) => [r.metrics.published, r.metrics.shipments]),
    [
      [0, 0],
      [1, 1],
    ],
  )
  await page.getByRole('dialog').getByRole('button', { name: 'First difference · 100 ms' }).click()
  assert.equal(await time.inputValue(), '100')
  await level.selectOption('double')
  await lab.getByLabel('Playback speed').selectOption('1')
  await btn('Start incident').click()
  await btn('Protect retry').click()
  await passed()
  await btn('First difference · 650 ms').click()
  assert.match(await lab.locator('.lp-guide').innerText(), /stored result/)
  await lab.locator('.mq-open').nth(1).click()
  assert.equal(await lab.getByLabel('Subscription').inputValue(), 'Email')
  await btn('Email order 1042 · Completed').click()
  await lab.getByText('Message payload', { exact: true }).click()
  assert.match(await lab.locator('pre').innerText(), /EVT-1042/)
  await level.selectOption('poison')
  await time.press('End')
  await btn('Inspect dead letters').click()
  await btn('Repair & redrive').click()
  await passed()
  await level.selectOption('backlog')
  await btn('Apply from start').click()
  await time.press('End')
  await passed()
  await level.selectOption('chaos')
  await btn('Apply from start').click()
  await time.press('End')
  await btn('Repair all dead letters').click()
  await passed()
  assert.match(await lab.locator('.lp-stats').innerText(), /500/)
  await level.selectOption('double')
  await btn('Pause queue').click()
  await btn('Resume queue').click()
  await btn('Next event').click()
  assert.equal(await time.inputValue(), '100')
  await switchTheme('Light')
  await lab.getByText('Traffic & failures', { exact: true }).click()
  await lab.getByLabel('Incoming orders').press('ArrowRight')
  await btn('Restart with settings').click()
  await time.press('End')
  await btn('Queue X-Ray').click()
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 890 })
    await check()
    await btn('Compare outcomes').click()
    await check()
    await btn('Close report').click()
  }
  await btn('Back to Studio').click()
  await page.setViewportSize({ width: 1360, height: 950 })
  await page.locator('.st-card').filter({ hasText: 'Order processing' }).click()
  const open = async () => {
    await page
      .getByLabel('Inspect component or connection')
      .selectOption({ label: 'Message queue' })
    await btn('Event Lab').click()
    await lab.waitFor()
  }
  await open()
  await lab.getByLabel('Transactional outbox').check()
  await btn('Save broker to design').click()
  await page.getByLabel('Inspect component or connection').waitFor()
  await page.reload()
  await open()
  assert.equal(await lab.getByLabel('Transactional outbox').isChecked(), true)
  await btn('Back to design').click()
  await switchTheme('Dark')
  console.log(
    'Verified Event Lab challenges, redrive, queue inspection, comparison, exports, saved brokers, mobile layout and accessibility',
  )
}
