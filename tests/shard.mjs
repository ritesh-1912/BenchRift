import { AxeBuilder } from '@axe-core/playwright'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
export async function checkShard(page, switchTheme) {
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const lab = page.locator('main.sd')
  const field = (name) => lab.getByLabel(name, { exact: true })
  const check = async () => {
    const { violations } = await new AxeBuilder({ page }).analyze()
    assert.deepEqual(
      violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]),
      [],
    )
  }
  await page.getByRole('link', { name: 'Studio', exact: true }).click()
  await page.locator('a[href="#studio/overloaded-shard"]').click()

  await field('Playback speed').selectOption('10')
  await click('Start incident')
  await btn('Resume').waitFor()
  assert.equal(await field('Incident time').inputValue(), '2800')
  await click('Orders')
  assert.match(await lab.locator('.sd-receipt').innerText(), /Order confirmed/)
  await click('Next event')
  assert.match(await lab.locator('.sd-receipt').innerText(), /Missing at current owner/)
  await click('Previous event')
  await click('Data map')

  await lab.locator('.sd-grid').evaluate((e) => e.scrollIntoView({ block: 'center' }))
  const a = await lab.locator('.sd-tile').filter({ hasText: /^42$/ }).boundingBox(),
    b = await lab.locator('.sd-node').nth(2).boundingBox()
  await page.mouse.move(a.x + 10, a.y + 10)
  await page.mouse.down()
  await page.mouse.move(b.x + 30, b.y + 90, { steps: 12 })
  await page.mouse.up()
  assert.equal(await lab.getByLabel(/^Destination/).inputValue(), '2')
  await click('Split group')
  await click('Merge halves')
  await click('Pause')
  await click('Run as B')
  await btn('B · Pause writes').waitFor()
  await click('Live')
  await click('Run as C')
  await btn('C · Live CDC').waitFor()
  await click('Jump to switch')
  await click('Orders')
  assert.match(await lab.locator('.sd-receipt').innerText(), /Order confirmed/)
  await check()
  await click('Compare outcomes')
  const result = page.waitForEvent('download')
  await click('Export report')
  const data = JSON.parse(await readFile(await (await result).path(), 'utf8'))
  assert.deepEqual(
    data.runs.map((r) => r.stats.lost),
    [183, 0, 0],
  )
  assert.equal(data.runs[2].stats.won, true)
  await click('Close report')

  await click('SQL Lab')
  await click('Run local SQL')
  await lab.getByText('Copies match', { exact: true }).waitFor({ timeout: 90000 })
  await field('Replay late change').uncheck()
  await field('SQL partitioning').selectOption('Hash')
  await click('Run local SQL')
  await lab.getByText('Mismatch found', { exact: true }).waitFor({ timeout: 90000 })
  await switchTheme('Light')
  for (let i = 1; i < 5; i++) {
    await field('Challenge').selectOption(String(i))
    await click(['', 'Hybrid', 'Live', 'Targeted', 'Live'][i])
    await click('Run as C')
    await lab.getByText('Challenge passed', { exact: true }).waitFor()
  }
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    for (const name of ['Data map', 'Migration', 'Orders', 'SQL Lab']) {
      await click(name)
      assert.equal(await page.evaluate(() => document.body.scrollWidth - innerWidth), 0, name)
      if (name === 'Data map') await check()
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

  await click('Shard Lab')
  await click('Live')
  await click('Save shard policy')
  await inspect.waitFor()
  await page.reload()
  await inspect.selectOption({ label: 'Database' })
  await click('Shard Lab')
  assert.equal(await lab.getByLabel(/^Migration strategy/).inputValue(), 'Live CDC')
  await click('Back to design')
  await switchTheme('Dark')
  console.log(
    'Verified Shard Lab, five challenges, migration history, DuckDB, Studio, mobile and accessibility',
  )
}
