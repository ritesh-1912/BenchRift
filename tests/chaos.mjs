import { AxeBuilder } from '@axe-core/playwright'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
export async function checkChaos(page, switchTheme) {
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const lab = page.locator('main.cx')
  const field = (name) => lab.getByLabel(name, { exact: true })
  const see = (name) => lab.getByText(name, { exact: true }).first().waitFor()
  const check = async () => {
    const { violations } = await new AxeBuilder({ page }).analyze()
    assert.deepEqual(
      violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]),
      [],
    )
  }
  const download = async (name) => {
    const ready = page.waitForEvent('download')
    await click(name)
    return JSON.parse(await readFile(await (await ready).path(), 'utf8'))
  }
  await page.getByRole('link', { name: 'Studio', exact: true }).click()
  await page.locator('a[href="#studio/perfect-storm"]').click()
  await field('Prediction').selectOption('3')
  await field('Replay speed').selectOption('20')
  await click('Run experiment')
  await btn('Resume').waitFor()
  assert.equal(await field('Experiment time').inputValue(), '42')
  await check()
  await click('Why did this fail?')
  await click('Show hint')
  await click('Signals')
  await click('Customers')
  await see('Customer traces · 00:42')
  await click('Architecture')
  await click('What if')
  await lab.getByRole('checkbox', { name: /Cache outage/ }).check()
  await click('Replay without selected')
  await btn('C · Free play').waitFor()
  assert.equal(await lab.locator('.cx-ghost .cx-board').count(), 2)
  await click('A · Baseline')
  await click('Protect')
  await click('Protected')
  await click('Run as B')
  await btn('B · Shielded').waitFor()
  await click('Finish replay')
  await see('Challenge passed')
  await click('Report')
  const report = await download('Export report')
  assert.equal(report.runs[0].predictionHeld, true)
  assert.equal(report.runs[1].stats.failed, 0)
  assert.equal(report.runs[2].input.faults.length, 5)
  assert.equal(report.runs[0].stats.arrived, report.runs[2].stats.arrived)
  await click('Close report')
  await click('A · Baseline')
  await click('Decision point')
  await click('Apply shield live in C')
  await btn('C · Live repair').waitFor()
  await click('Architecture')
  await click('Fullscreen')
  await click('Exit fullscreen')
  await switchTheme('Light')
  for (let i = 1; i <= 4; i++) {
    await field('Challenge').selectOption(String(i))
    if (i === 3) {
      await btn('Reveal incident').waitFor()
      assert.equal(await lab.locator('.cx-timeline').count(), 0)
      await field('Suspected fault').selectOption('Packet loss')
      await click('Submit diagnosis')
      await see('Correct · Packet loss at 24s')
    }
    await click('Protect')
    await click('Protected')
    await click('Run as B')
    await btn('B · Shielded').waitFor()
    await click('Finish replay')
    await see('Challenge passed')
  }
  await click('Report')
  await see('Seed 44 · 100.00% · Passed')
  await click('Close report')
  await click('Decision point')
  const lane = lab.locator('.cx-segment').first()
  const drag = async (loc, px) => {
    await loc.scrollIntoViewIfNeeded()
    const b = await loc.boundingBox()
    const x = b.x + b.width / 2,
      y = b.y + b.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + px, y, { steps: 4 })
    await page.mouse.up()
  }
  await drag(lane.locator('button').first(), 25)
  assert.ok(+(await field('Starts at').inputValue()) > 10)
  await drag(lane.locator('button').last(), -30)
  assert.ok(+(await field('Duration').inputValue()) < 80)
  await lab.locator('.cx-runs').evaluate((el) => el.scrollIntoView({ block: 'start' }))
  await lab
    .locator('.cx-library')
    .getByText('Cache outage', { exact: true })
    .dragTo(lab.locator('.cx-node').filter({ hasText: 'Price cache' }))
  await see('Fault 9 · Cache outage')
  await click('Duplicate')
  await click('Remove')
  await click('Inject now in C')
  await btn('C · Free play').waitFor()
  await check()
  await lab.getByText('Save or import experiment', { exact: true }).click()
  await click('Save draft')
  const file = await download('Export experiment')
  assert.equal(file.input.faults.length, 9)
  await click('Load saved draft')
  await btn('Run experiment').waitFor()
  await lab.getByText('Save or import experiment', { exact: true }).click()
  await field('Import experiment').setInputFiles({
    name: 'trial.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(file)),
  })
  await see('Experiment draft · 9 active rules')
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    for (const name of [
      'Architecture',
      'Faults',
      'Blast radius',
      'Signals',
      'Customers',
      'Protect',
      'Ghost comparison',
    ]) {
      await click(name)
      assert.equal(await page.evaluate(() => document.body.scrollWidth - innerWidth), 0, name)
      if (width === 320) await check()
    }
    await click('Report')
    await check()
    await click('Close report')
  }
  await page.setViewportSize({ width: 1360, height: 950 })
  await click('Mission')
  await lab.getByText('Save or import experiment', { exact: true }).click()
  file.input.faults = []
  await field('Import experiment').setInputFiles({
    name: 'empty.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(file)),
  })
  await see('Experiment draft · 0 active rules')
  await click('Back to Studio')
  await page.locator('.st-card').filter({ hasText: 'Flash Sale Replay' }).click()
  await click('Chaos Lab')
  await see('Studio routes and capacity · extended to 120 seconds.')
  await click('Next second')
  await click('Back to design')
  await switchTheme('Dark')
  console.log(
    'Verified Chaos Lab, five challenges, predictions, hidden diagnosis, drag and resize, What If, live protection, Studio, reports, mobile and accessibility',
  )
}
