import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { AxeBuilder } from '@axe-core/playwright'
export async function checkRipple(page, switchTheme) {
  const root = page.locator('main.rp')
  const btn = (name) => root.getByRole('button', { name, exact: true }),
    click = (name) => btn(name).click()
  const label = (name) => root.getByLabel(name, { exact: true })
  const see = (text) => root.getByText(text).first().waitFor({ timeout: 11000 })
  const gallery = () => page.getByRole('link', { name: 'Architect', exact: true }).click()
  async function check() {
    const result = await new AxeBuilder({ page }).analyze()
    assert.deepEqual(
      result.violations.map((x) => [x.id, x.nodes[0].target, x.nodes[0].failureSummary]),
      [],
    )
    assert.ok(await page.evaluate(() => innerWidth >= document.documentElement.scrollWidth))
  }
  const sql = async (name, i) => {
    await click('SQL lab')
    await click('Run ' + name)
    await root
      .getByText(/Verified · DuckDB/)
      .nth(i)
      .waitFor({ timeout: 20000 })
    await click('Back to mission')
  }

  await gallery()
  await page
    .getByLabel('Describe a system')
    .fill('Social media for 50m users, 5m active users, 100000 posts and 6000 credits')
  await page.getByRole('button', { name: 'Read brief', exact: true }).click()
  assert.equal(await label('Active users').inputValue(), '5000000')
  await gallery()
  await page.getByRole('link', { name: 'Open Social Media' }).click()
  await btn('Start guided replay').waitFor()
  await check()
  await click('Start guided replay')
  await click('Verify mission')
  await see(/Predict an outcome/)
  await click('Plans')
  await click('Use Intelligent Hybrid')
  const picks = [
    'Merge it at read time',
    'One reaction per account',
    'Rotate creators',
    'At revocation',
    'All nine targets',
  ]
  for (const [i, pick] of picks.entries()) {
    await click(pick)
    if (i < 4) await sql(['feed', 'reaction', 'trending', 'privacy'][i], i)
    await click('Verify mission')
    await click(i < 4 ? 'Next mission' : 'Defend design')
  }
  await label('Decision notes').fill('Fan-out evidence')
  await click('Feed')
  await label('Write a post').fill('Private practice caption')
  await label('Attach image').setInputFiles('docs/architecture-playground.png')
  await click('Publish')
  await click('My posts')
  const post = (id) => root.getByRole('article', { name: 'Post ' + id, exact: true })
  await post(483).getByRole('button', { name: 'Edit', exact: true }).click()
  await label('Edit caption').fill('Private practice edit')
  await click('Save changes')
  await see('Private practice edit')
  await label('Switch account').selectOption('Aarav Sharma')
  await click('For you')
  await post(482)
    .getByRole('button', { name: /^Like 482/ })
    .click()
  await post(482).getByRole('button', { name: 'Orbit' }).click()
  await post(482).getByRole('button', { name: 'Kabir Rao' }).click()
  await see(/Orbit · Delivered/)
  await check()
  await root.getByRole('button', { name: /^Privacy · 4 ms/ }).click()
  assert.equal(
    await root.getByRole('button', { name: /17 · Privacy/ }).getAttribute('aria-pressed'),
    'true',
  )
  await click('Cache failure')
  await click('Alert outage')
  await see(/Practice · Cache failure · Alert outage/)
  await click('Clear faults')
  await click('Battle')
  await click('Search cheaper variants')
  await see(/3,806 credits/)
  await click('Journal')
  for (const name of ['Download journal', 'Export JSON']) {
    const wait = page.waitForEvent('download')
    await click(name)
    const file = await readFile(await (await wait).path(), 'utf8')
    assert.match(file, /Fan-out evidence/)
    assert.doesNotMatch(file, /Private practice|blob:/)
    if (name === 'Export JSON') assert.equal(JSON.parse(file).ready, true)
  }
  await click('Network')
  await click('Play')
  await page.waitForTimeout(400)
  await click('Pause')
  await page.reload()
  await see(/5\/5 recorded/)
  await switchTheme('Light')
  await page.setViewportSize({ width: 320, height: 840 })
  await check()
  await click('Privacy')
  await check()
  await page.setViewportSize({ width: 1360, height: 960 })
  await switchTheme('Dark')
  await gallery()
  await page.getByRole('button', { name: /Saved ·/ }).click()
  await page
    .getByRole('link', { name: /Ripple · .*5\/5/ })
    .first()
    .click()
  await see(/5\/5 recorded/)
  console.log(
    'Ripple missions, live SQL, account switching, feed, Orbit, faults, Battle, reports, saved projects, mobile and accessibility passed',
  )
}
