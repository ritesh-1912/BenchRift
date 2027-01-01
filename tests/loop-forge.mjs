import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
export async function checkLoop(page, switchTheme, snap = async () => {}) {
  await page.setViewportSize({ width: 1360, height: 980 })
  await page.getByRole('navigation').getByRole('link', { name: 'Forge', exact: true }).click()
  await page.getByRole('link', { name: /07 · The Infinite/ }).click()
  const root = page.locator('main.ev')
  const see = (text) => root.getByText(text).first().waitFor({ timeout: 5000 })
  const click = (name) => root.getByRole('button', { name, exact: true }).click({ timeout: 4000 })
  const select = (name, n) => root.getByLabel(name).selectOption(String(n), { timeout: 4000 })
  await see('Event Loop Universe')
  await snap('loop-universe')
  for (const name of [
    'Node.js model',
    'Inside I/O callback',
    'Browser',
    'Rewind',
    'Next operation',
    'Save branch',
    'A',
    'D',
    'C',
    'B',
    'Check prediction',
  ])
    await click(name)
  await see(/8\/8 reference/)
  await click('Continue to Promises')
  await select('Promise strategy', 2)
  await select('Fail service', 3)
  await see('Checkout ready')
  await snap('loop-promises')
  await click('Continue to Starvation')
  await click('Generate recommendations')
  await see('Simulated freeze')
  await select('Root cause', 1)
  await select('Repair', 4)
  await click('Headphones · Add to cart +')
  await see('Cart · 1')
  await click('Continue to Workers')
  await click('Interrupt worker 1')
  await click('Run benchmarks')
  await see('Checksums verified')
  await snap('loop-workers')
  await click('Continue to Live sale')
  await click('Run million requests')
  await see('Targets missed')
  await click('Maya’s configuration')
  await click('Run million requests')
  await see('Checkout protected')
  for (const name of [
    'Promise reaction',
    'No',
    'Every microtask adds another',
    'The calling thread',
    'Bounded intake',
  ])
    await click(name)
  await root
    .getByLabel('Explain one trade-off')
    .fill('Cancel stale recommendations to protect payment latency under heavy load.')
  await see('Engineering case study')
  await page.reload()
  await see('Engineering case study')
  await snap('loop-report')
  for (const name of ['JSON', 'Markdown', 'SVG']) {
    const [d] = await Promise.all([page.waitForEvent('download'), click(name)])
    const content = await readFile(await d.path(), 'utf8')
    if (name === 'JSON') {
      const out = JSON.parse(content)
      assert.ok(out.book.proof.lost)
      assert.ok(out.sale.safe && out.book.proof.trials[5].detached)
      assert.equal(out.sale.lost, 0)
    } else assert.ok(content.includes(name === 'SVG' ? '<svg' : 'The Infinite Event Loop'))
  }
  await click('Free play')
  await root.getByText('Build an execution puzzle').click()
  await root.getByLabel('Load puzzle').fill('EL1-05210')
  await click('Import puzzle')
  await see('Puzzle loaded')
  await switchTheme('Light')
  await snap('loop-light')
  await click('Return to campaign')
  await see('Engineering case study')
  await switchTheme('Dark')
}
