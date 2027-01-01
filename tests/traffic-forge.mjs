import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
export async function checkRush(page, switchTheme, snap = async () => {}) {
  const root = page.locator('main.rush')
  const click = (name) => root.getByRole('button', { name, exact: true }).click({ timeout: 5000 })
  const see = (text) => root.getByText(text).first().waitFor({ timeout: 5000 })
  const select = (name, x) => root.getByLabel(name).selectOption(String(x), { timeout: 5000 })
  await page.setViewportSize({ width: 1360, height: 980 })
  await page.getByRole('navigation').getByRole('link', { name: 'Forge', exact: true }).click()
  await page.getByRole('link', { name: /04 · The Million/ }).click()
  await see('Traffic Universe')
  await snap('rush-universe')
  await click('Play')
  await click('Pause')
  await click('Rewind')
  await click('Fixed window')
  await click('Cross boundary')
  await see(/200 allowed in 20 ms/)
  await click('Record boundary test')
  await click('Continue to Algorithms')
  for (const s of ['Elapsed time', 'Refill', 'After spending', 'Bucket key']) await select(s, 1)
  await click('Run comparison')
  await see('GCRA')
  await snap('rush-code')
  await click('Continue to Quotas')
  await select('Quota design', 4)
  await select('During outage', 3)
  await click('Disconnect quota store')
  await click('Atomic claim')
  await click('Continue to Traffic jam')
  await select('Backpressure', 2)
  await select('Scheduling', 4)
  await click('Block automation')
  await click('Reserve payments')
  await root.getByText('Fork & compare').click()
  await click('Save fork')
  await click('Continue to Final sale')
  await click('Run million requests')
  await see('Sale protected')
  await snap('rush-final')
  for (const s of [
    'Time reset the count',
    'Only to its cap',
    'Check and spend together',
    'Outside admission',
    'Another attempt',
  ])
    await click(s)
  await root
    .getByLabel('Explain a trade-off')
    .fill('Waiting outside increases fan delay but protects payment latency.')
  await see('Engineering case study')
  await page.reload()
  await see('Engineering case study')
  await snap('rush-report')
  let code
  for (const name of ['JSON', 'Markdown', 'Diagram']) {
    const event = page.waitForEvent('download')
    await click(name)
    const data = await readFile(await (await event).path(), 'utf8')
    if (name === 'JSON') {
      const x = JSON.parse(data)
      code = x.scenario
      assert.ok(x.outcome.safe && x.fork.safe)
      assert.equal(x.book.proof.length, 6)
    } else assert.ok(data.includes(name === 'Diagram' ? '<svg' : 'The Million Request Challenge'))
  }
  await click('Free play')
  await root.getByLabel('Load settings').fill(code)
  await click('Load scenario')
  await see('Settings loaded')
  await switchTheme('Light')
  await snap('rush-light')
  await click('Return to campaign')
  await see('Engineering case study')
  await switchTheme('Dark')
  console.log('Million Request Challenge passed')
}
