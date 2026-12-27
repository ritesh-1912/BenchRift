import { AxeBuilder } from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

export async function checkConsistency(page, switchTheme) {
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const lab = page.locator('main.lp')
  const time = lab.getByLabel('Incident time')
  const read = lab.getByLabel('Read strategy'),
    policy = lab.getByLabel('Checkout protection')
  async function check() {
    assert.equal(await page.evaluate(() => document.body.scrollWidth - innerWidth), 0)
    assert.ok(
      await lab.locator('.lp-canvas').evaluate((canvas) => {
        const box = canvas.getBoundingClientRect()
        return Array.from(canvas.querySelectorAll('.lp-node')).every((el) => {
          const r = el.getBoundingClientRect()
          return (
            r.top >= box.top && r.bottom <= box.bottom && r.left >= box.left && r.right <= box.right
          )
        })
      }),
    )
    const { violations } = await new AxeBuilder({ page }).analyze()
    assert.deepEqual(
      violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]),
      [],
    )
  }
  await page.getByRole('link', { name: 'Studio', exact: true }).click()
  await page.locator('a[href="#studio/last-pair"]').click()
  await btn('Challenge').click()
  await page.getByLabel('Playback speed').selectOption('1')
  await btn('Start incident').click()
  await btn('Replica lag').click()
  assert.equal(await time.inputValue(), '200')
  assert.match(await lab.locator('.lp-bottom').innerText(), /v1.*1 left/)
  await check()
  await btn('Resume').click()
  await btn('Rewind to Dev’s read').click()
  assert.equal(await time.inputValue(), '200')
  await btn('Inspect record').click()
  await btn('Follow update to 400 ms').click()
  assert.equal(await time.inputValue(), '400')
  await btn('Transactions').click()
  await page.getByLabel('Event type').selectOption('Read')
  await lab.locator('.lp-log button').filter({ hasText: 'Dev' }).first().click()
  await btn('Fork here · 200 ms').click()
  await btn('Resume').click()
  await btn('Resume').waitFor()
  assert.equal(await time.inputValue(), '300')
  assert.match(await lab.locator('.lp-bottom').innerText(), /No pair remains/)
  await btn('Resume').click()
  await lab.getByText('Challenge passed', { exact: true }).waitFor()
  await btn('Compare outcomes').click()
  const download = page.waitForEvent('download')
  await btn('Export report').click()
  const data = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  assert.equal(data.firstDifference, 300)
  assert.deepEqual(
    data.runs.map((r) => [r.metrics.orders, r.metrics.stale, r.metrics.invalid]),
    [
      [2, 1, 1],
      [1, 1, 0],
    ],
  )
  await page.getByRole('dialog').getByRole('button', { name: 'First difference · 300 ms' }).click()
  const drag = lab.getByLabel('Dev arrival')
  await drag.scrollIntoViewIfNeeded()
  const box = await drag.boundingBox()
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 65, y, { steps: 6 })
  await page.mouse.up()
  assert.ok(Number(await drag.getAttribute('aria-valuenow')) < 200)
  await drag.press('Home')
  assert.equal(await drag.getAttribute('aria-valuenow'), '0')
  await lab.getByLabel('Experiment').selectOption('race')
  await read.selectOption('primary')
  await policy.selectOption('lock')
  await btn('Apply from start').click()
  await time.press('End')
  await lab.getByText('Challenge passed', { exact: true }).waitFor()
  await switchTheme('Light')
  await lab.getByText('Cluster & shoppers', { exact: true }).click()
  await lab.getByLabel('Read replicas').press('End')
  await btn('Restart with settings').click()
  assert.equal(await lab.locator('.lp-copy').count(), 5)
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 890 })
    await check()
    await btn('Compare outcomes').click()
    await check()
    await btn('Close report').click()
  }
  await btn('Back to Studio').click()
  await page.setViewportSize({ width: 1360, height: 950 })
  await page.locator('.st-card').filter({ hasText: 'Flash Sale Replay' }).click()
  const open = async () => {
    await page.getByLabel('Inspect component or connection').selectOption({ label: 'Database' })
    await btn('Database Cluster').click()
    await lab.waitFor()
  }
  await open()
  await read.selectOption('session')
  await policy.selectOption('optimistic')
  await btn('Save cluster to design').click()
  await btn('Failure Lab').waitFor()
  await page.reload()
  await open()
  assert.equal(await read.inputValue(), 'session')
  assert.equal(await policy.inputValue(), 'optimistic')
  await btn('Back to design').click()
  await switchTheme('Dark')
  console.log(
    'Verified consistency, timeline drag, fork, replica history, cluster persistence, exports, small screens and accessibility',
  )
}
