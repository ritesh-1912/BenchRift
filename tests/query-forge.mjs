import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
export async function checkQuery(page, switchTheme, snap = async () => {}) {
  const root = page.locator('main.qu')
  const click = (name) => root.getByRole('button', { name, exact: true }).click({ timeout: 6000 })
  const see = (text) => root.getByText(text).first().waitFor({ timeout: 10000 })
  await page.setViewportSize({ width: 1360, height: 980 })
  await page.getByRole('navigation').getByRole('link', { name: 'Forge', exact: true }).click()
  await page.getByRole('link', { name: /05 · The Query/ }).click()
  await see('Query Universe')
  await root.locator('.cm-content').waitFor()
  await snap('query-universe')
  async function run(option, pass = true) {
    await click(option)
    await click('Run SQL')
    try {
      await root.locator('.qu-proof').waitFor({ timeout: 18000 })
    } catch (e) {
      console.log(await root.locator('[role=status]').allTextContents())
      throw e
    }
    const text = await root.locator('.qu-proof').innerText()
    console.log(option, text.split('Results')[0].slice(0, 190))
    assert.equal(text.includes('Mission verified'), pass)
  }
  await run('N+1', false)
  await see('1,001')
  await click('Save branch')
  await run('Parallel × 8', false)
  await run('Inner join', false)
  await see(/First difference · row 47/)
  await run('Batch')
  await run('Left join')
  await click('Compare')
  await click('Continue to Indexes')
  await run('Table scan', false)
  await run('Two indexes')
  await run('Customer index')
  await click('Continue to Plans')
  await run('Sort all', false)
  await run('Count instead', false)
  await run('Top ten')
  await click('Query X-Ray')
  await root.locator('.qu-tree button').first().waitFor()
  console.log('plan', await root.locator('.qu-tree').innerText())
  await snap('query-plan')
  await click('Raw plan')
  await snap('query-raw')
  await click('Continue to Pagination')
  await run('Offset', false)
  await run('Time only', false)
  await click('Insert')
  await run('Composite cursor')
  await click('Delete')
  await run('Composite cursor')
  await click('Continue to Live sale')
  await click('Deploy and replay')
  await see('Sale protected')
  for (const x of [
    'Left join',
    'Storage and writes',
    'Read the plan',
    'Unique ID',
    'Correctness checks',
  ])
    await click(x)
  await root
    .getByLabel('Explain one trade-off')
    .fill('A second index costs more storage and write work. A left join preserves guests.')
  await see('Engineering case study')
  await page.reload()
  await see('Engineering case study')
  await snap('query-report')
  let code
  for (const name of ['JSON', 'Markdown', 'SVG']) {
    const wait = page.waitForEvent('download')
    await click(name)
    const data = await readFile(await (await wait).path(), 'utf8')
    if (name === 'JSON') {
      const out = JSON.parse(data)
      code = out.scenario
      assert.ok(out.sale.safe)
      assert.equal(out.proof.length, 4)
      assert.ok(out.proof.every((x) => x.plan.length && x.mismatch === 0 && x.hidden))
      assert.ok(out.history.some((x) => x.calls === 1001 && x.mismatch === 0))
    } else assert.ok(data.includes(name === 'SVG' ? '<svg' : 'The Query That Killed Production'))
  }
  await click('Free play')
  await click('Restore branch')
  await root.getByRole('button', { name: /Investigation/ }).click()
  await root.getByLabel(/^Orders ·/).press('End')
  await run('Left join')
  await root.getByLabel(/^Orders ·/).press('Home')
  await run('Batch')
  await click('N+1')
  await click('Run SQL')
  await click('Cancel')
  await see('Run cancelled.')
  await run('Left join')
  await root.getByLabel('Load settings').fill(code)
  await click('Load scenario')
  await see(/Design restored/)
  await switchTheme('Light')
  await snap('query-light')
  await click('Return to campaign')
  await see('Engineering case study')
  await switchTheme('Dark')
  console.log('Query incident passed')
}
