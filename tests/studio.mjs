import { AxeBuilder } from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

export async function checkStudio(page, switchTheme) {
  const button = (name) => page.getByRole('button', { name, exact: true })
  const label = (name) => page.locator('.br-studio').getByLabel(name, { exact: true })
  const inspect = label('Inspect component or connection')
  const block = (name) => page.locator('.react-flow__node').filter({ hasText: name })
  const count = async (value) =>
    assert.equal(
      await page.locator('.st-counts span').nth(1).locator('b').textContent(),
      String(value),
    )
  const check = async () => {
    assert.equal(await page.evaluate(() => document.body.scrollWidth - innerWidth), 0)
    const result = await new AxeBuilder({ page }).analyze()
    assert.deepEqual(
      result.violations.map((v) => [v.id, v.nodes[0].html, v.nodes[0].failureSummary]),
      [],
    )
  }
  await page.setViewportSize({ width: 1360, height: 950 })
  await page.getByRole('link', { name: 'Studio', exact: true }).click()
  await page.waitForSelector('.st-home')
  await check()
  await page.getByText('Flash Sale Replay', { exact: true }).click()
  await page.waitForSelector('.st-counts')
  await count(100)
  await check()
  await label('Trace request').selectOption('87')
  assert.match(await page.locator('.st-trace').innerText(), /Price cache → Replies/)
  await page.getByText('Direct lookup', { exact: true }).click()
  await count(80)
  assert.match(await page.locator('.st-trace').innerText(), /Waiting/)
  await button('Finish backlog').click()
  await count(100)
  await button('Reset replay').click()
  await count(0)
  await button('Step forward').click()
  await count(8)
  await label('Replay speed').selectOption('2')
  await button('Run replay').click()
  await button('Run replay').waitFor()
  await count(80)
  await page.getByText('Cached', { exact: true }).click()
  await button('Fork').click()
  await label('Cache hit rate').press('Home')
  await count(80)
  await button('Undo').click()
  await count(100)
  await button('Redo').click()
  await count(80)
  await button('Compare designs').click()
  assert.deepEqual(await page.locator('.st-results strong').allTextContents(), [
    '80 / 100',
    '100 / 100',
    '80 / 100',
  ])
  await label('Traffic pattern').selectOption('burst')
  assert.deepEqual(await page.locator('.st-results strong').allTextContents(), [
    '8 / 100',
    '73 / 100',
    '8 / 100',
  ])
  await switchTheme('Light')
  await check()
  await label('Traffic pattern').selectOption('steady')
  await button('Edit design').click()
  await button('Guide').click()
  await page.getByText('Studio guide', { exact: true }).waitFor()
  await page.keyboard.press('Escape')
  await check()
  const move = async (from, to) => {
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(to.x, to.y, { steps: 14 })
    await page.mouse.up()
  }
  const center = async (locator) => {
    const { x, y, width, height } = await locator.boundingBox()
    return { x: x + width / 2, y: y + height / 2 }
  }
  const shopper = block('Shoppers')
  const at = await center(shopper)
  await move(at, { x: at.x, y: at.y + 115 })
  assert.ok((await center(shopper)).y > at.y + 90)
  await button('Undo').click()
  assert.ok(Math.abs((await center(shopper)).y - at.y) < 2)
  // Insert a real component on the first wire with a native drag.
  const edge = page.locator('.react-flow__edge-interaction').first()
  const target = await center(edge)
  const board = page.locator('.st-board')
  const box = await board.boundingBox()
  await button('Worker').dragTo(board, {
    targetPosition: { x: target.x - box.x, y: target.y - box.y },
  })
  await block('Worker').waitFor()
  await count(60)
  await label('Pause from 400 to 700 ms').check()
  await count(42)
  await button('Undo').click()
  await button('Undo').click()
  await count(80)
  // Break a wire, then restore it by dragging one port to another.
  const wire = await center(edge)
  await page.mouse.click(wire.x, wire.y)
  await button('Disconnect').click()
  assert.equal(await button('Run replay').isDisabled(), true)
  await move(
    await center(shopper.locator('.source')),
    await center(block('Search API').locator('.target')),
  )
  await count(80)
  await label('Project name').fill('Sale test')
  await label('Project name').press('Enter')
  const waiting = page.waitForEvent('download')
  await button('Export JSON').click()
  const file = await waiting
  const data = JSON.parse(await readFile(await file.path(), 'utf8'))
  assert.equal(data.name, 'Sale test')
  assert.equal(data.graphs.length, 3)
  await page.reload()
  await count(80)
  await label('Back to Studio').click()
  await page.getByRole('link', { name: 'Sale test' }).waitFor()
  await label('Project file').setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{}'),
  })
  await page.locator('.st-home [role=alert]').waitFor()
  await label('Project file').setInputFiles({
    name: 'copy.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  })
  await count(80)
  await switchTheme('Dark')
  await page.setViewportSize({ width: 390, height: 870 })
  await check()
  await button('Zoom to selected component').click()
  await page.waitForFunction(
    () => document.querySelector('.react-flow__node.selected')?.getBoundingClientRect().width > 180,
  )
  await button('Fit design').click()
  await label('Back to Studio').click()
  await button('Blank project').click()
  for (const name of ['Client', 'API server', 'Response']) await button(name).click()
  await inspect.selectOption({ label: 'Client' })
  await label('Connect out').selectOption({ label: 'API server' })
  await inspect.selectOption({ label: 'API server' })
  await label('Connect out').selectOption({ label: 'Response' })
  await count(100)
  await check()
  await page.setViewportSize({ width: 320, height: 850 })
  await check()
  await label('Back to Studio').click()
  await page.waitForSelector('.st-home')
  await check()
  console.log(
    'Verified Studio editing, traffic, trace, comparison, local projects and mobile controls',
  )
}
