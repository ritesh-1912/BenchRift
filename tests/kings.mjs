import { AxeBuilder } from '@axe-core/playwright'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
export async function checkKings(page, switchTheme) {
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const lab = page.locator('main.kg')
  const field = (name) => lab.getByLabel(name, { exact: true })
  const check = async () => {
    const { violations } = await new AxeBuilder({ page }).analyze()
    assert.deepEqual(
      violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]),
      [],
    )
  }
  await page.getByRole('link', { name: 'Studio', exact: true }).click()
  await page.locator('a[href="#studio/two-kings"]').click()

  await field('Playback speed').selectOption('10')
  await click('Start incident')
  await btn('Resume').waitFor()

  assert.equal(await field('Incident time').inputValue(), '3975')
  assert.equal(await lab.locator('.kg-server.Leader').count(), 2)
  await check()
  await field('Viewpoint').selectOption('0')
  assert.equal(await lab.locator('.kg-server.Leader').count(), 1)
  await lab.locator('.kg-server').nth(2).click()
  assert.match(await lab.innerText(), /Its current status is unknown/)
  await field('Viewpoint').selectOption('-1')
  await click('Election room')
  assert.match(await lab.innerText(), /3 \/ 5 votes · Elected/)
  await click('Next event')
  await click('Next event')
  await click('Customer')
  assert.match(await lab.innerText(), /2 dispatches for one order/)
  await click('Log')
  await click('Find assignment')
  assert.match(await lab.innerText(), /BR-1042 · Meera/)
  await click('Majority')
  await click('Run as B')
  await btn('B · Majority').waitFor()
  await click('A · Original')
  await click('Decision point')
  await click('Resilient')
  await click('Fork here into C')
  await btn('C · Fork').waitFor()
  await click('Finish replay')
  await lab.getByText('Challenge passed', { exact: true }).waitFor()
  await click('Customer')
  assert.match(await lab.innerText(), /One courier dispatched/)
  await click('Compare outcomes')
  const result = page.waitForEvent('download')
  await click('Export report')
  const data = JSON.parse(await readFile(await (await result).path(), 'utf8'))
  assert.deepEqual(
    data.runs.map((r) => r.stats.decisions),
    [2, 1, 1],
  )
  assert.equal(data.runs[2].input.fork.at, 3975)
  await click('Close report')
  await switchTheme('Light')
  for (let i = 1; i < 5; i++) {
    await field('Challenge').selectOption(String(i))
    await click('Resilient')
    await click('Run as C')
    await btn('C · Resilient').waitFor()
    await click('Finish replay')
    await lab.getByText('Challenge passed', { exact: true }).waitFor()
  }
  await click('Decision point')
  const server = lab.locator('.kg-server').first()
  await server.scrollIntoViewIfNeeded()
  const box = await server.boundingBox()
  await page.mouse.move(box.x + 25, box.y + 25)
  await page.mouse.down()
  await page.mouse.move(box.x + 65, box.y + 55, { steps: 6 })
  await page.mouse.up()
  assert.ok((await server.boundingBox()).x > box.x + 20)
  await click('Reset layout')
  await lab.locator('.kg-map').evaluate((node) => node.scrollIntoView({ block: 'center' }))
  const line = await lab.locator('.kg-line.live .kg-wire').first().boundingBox()
  await page.mouse.click(line.x + line.width / 2, line.y + line.height / 2)
  await lab.getByText(/4,975 ms · Cut link/).waitFor()
  await field('Failure action').selectOption('Freeze 1 s')
  await click('Schedule at 4,975 ms')
  await click('Run as B')
  await btn('B · Resilient').waitFor()
  await click('Cluster')
  await field('Voting servers').press('End')
  await click('Run as C')
  await lab.locator('.kg-server').nth(8).waitFor()
  await click('Policy')
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    for (const name of ['Cluster map', 'Election room', 'Log', 'Customer']) {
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

  await click('Consensus Lab')
  await click('Resilient')
  await click('Save consensus policy')
  await inspect.waitFor()
  await page.reload()
  await inspect.selectOption({ label: 'Database' })
  await click('Consensus Lab')
  assert.ok(await field('Reject stale tokens').isChecked())
  await click('Back to design')
  await switchTheme('Dark')
  console.log(
    'Verified Consensus Lab, five challenges, elections, dispatch history, forks, independent voters, Studio, mobile and accessibility',
  )
}
