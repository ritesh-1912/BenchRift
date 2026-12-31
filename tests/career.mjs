import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { AxeBuilder } from '@axe-core/playwright'
export async function checkCareer(page, switchTheme, snap = async () => {}) {
  const root = page.locator('main.ga')
  const btn = (name) => root.getByRole('button', { name, exact: typeof name === 'string' })
  const click = (name) => btn(name).click()
  const see = (text) => root.getByText(text).first().waitFor({ timeout: 20000 })
  async function audit() {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    const r = await new AxeBuilder({ page }).analyze()
    assert.deepEqual(
      r.violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]),
      [],
    )
  }
  await page.getByRole('link', { name: 'Career', exact: true }).click()
  await btn('Meet the founders').waitFor()
  await audit()
  await snap('garage')
  await click('Meet the founders')
  await click(/Negotiate a pilot/)
  await click(/Microservices/)
  assert.ok(await btn('Build architecture').isDisabled())
  await click(/Scalable monolith/)
  await snap('garage-design')
  await click('Build architecture')
  await root.getByLabel('Predict the fastest lookup').selectOption('1')
  await click('Run DuckDB')
  await see(/180 verified lookups/)
  await snap('garage-search')
  await click(/Deploy Index/)
  await click('Two waves · 3 days')
  await see(/65 requests.s/)
  await click('All at once · 1 day')
  await snap('garage-launch')
  await click('Plan team tasks')
  await click(/Meera · Reliability/)
  for (const n of ['Monitor errors', 'Protect retries', 'Test rollback']) {
    await click('Schedule ' + n)
    await click('Finish ' + n)
  }
  await snap('garage-team')
  await click('Engineering desk →')
  await click('Launch Nexa')
  await click(/Recover and reconcile/)
  const select = root.locator('section select')
  for (const [i, v] of ['1', '1', '2'].entries()) await select.nth(i).selectOption(v)
  await root
    .getByRole('textbox')
    .fill('We traded monthly credits for earlier detection and safer rollbacks.')
  await click('Submit review')
  await see('Promoted · Software Engineer')
  await snap('garage-portfolio')
  const done = page.waitForEvent('download')
  await click('Export JSON')
  const data = JSON.parse(await readFile(await (await done).path(), 'utf8'))
  assert.equal(data.state.users, 100)
  assert.equal(data.state.day, 22)
  assert.equal(data.state.proof.checked, 180)
  await page.reload()
  await see(/Chapter complete/i)
  await click('Timeline')
  const backup = page.waitForEvent('download')
  await click('Back up careers')
  const file = await (await backup).path()
  await click(/Before the brief/)
  await btn('Meet the founders').waitFor()
  await click('Timeline')
  await root.locator('input[type=file]').setInputFiles(file)
  await see('Restored 2')
  await switchTheme('Light')
  await page.setViewportSize({ width: 320, height: 840 })
  for (const t of ['Headquarters', 'Timeline', 'Portfolio']) {
    await click(t)
    await audit()
  }
  await page.setViewportSize({ width: 1360, height: 960 })
  await switchTheme('Dark')
  console.log(
    'Career brief, budget, real DuckDB benchmark, team, recovery, review, export, IndexedDB, fork, restore, mobile and accessibility passed',
  )
}
