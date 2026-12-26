import { chromium } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'

// Use the built site and a fresh browser profile. No user or repository access.
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
let browser
try {
  browser = await chromium.launch({ channel: 'chrome' })
  const context = await browser.newContext()
  const page = await context.newPage()
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name) => page.getByRole('button', { name, exact: true })
  async function expectText(css, expected) {
    const value = await page.locator(css).innerText()
    assert.ok(value.includes(expected), 'Expected ' + expected + ' in ' + value)
  }
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForSelector('.plot')
  await page.evaluate(() => document.fonts.ready)
  for (const width of [320, 390, 768, 945, 1100, 1160, 1360]) {
    await page.setViewportSize({ width, height: 900 })
    assert.equal(await page.evaluate(() => document.body.scrollWidth), width)
  }

  for (const width of [1360, 390]) {
    await page.setViewportSize({ width, height: 870 })
    await button('Reset').click()
    await expectText('.chosen', 'Indexed search')
    await page.locator('.breakpoint button').click()
    await expectText('.chosen', 'Cached search')
    await page.locator('.breakpoint button').click()
    await expectText('.chosen', 'Indexed search')
    await page.locator('#traffic').press('Home')
    await expectText('.chosen', 'Full table scan')
    await page.locator('#traffic').press('End')
    await page.locator('#hits').press('Home')
    await expectText('.advice', 'All strategies')

    // Persist a run where no strategy qualifies. Recover it via both paths.
    await button('Save run').click()
    await button('Reset').click()
    await page.getByText('Saved runs').click()
    await page.locator('.run button').first().click()
    await expectText('.advice', 'All strategies')
    await button('Share').click()
    const link = await page.locator('.link').inputValue()
    await page.goto(link)
    await page.reload()
    await expectText('.advice', 'All strategies')
    await button('Saved').click()
    await button('Delete run').click()
    await button('Close').click()

    await button('Reset').click()
    await page.locator('.plot').click({ position: { x: 1, y: 40 } })
    await expectText('.chosen', 'Full table scan')
    await button('Expand graph').click()
    await page.locator('dialog .plot').press('End')
    await page.keyboard.press('Escape')
    await expectText('.chosen', 'Cached search')
    await page.locator('.chosen').click()
    await page.locator('summary').click()
    await expectText('pre', 'I(')
    await button('Close').click()
    await button('Guide').click()
    await button('Close').click()
    for (const theme of ['Light', 'Dark']) {
      await button(theme + ' mode').click()
      const { violations } = await new AxeBuilder({ page }).analyze()
      assert.deepEqual(
        violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
        [],
      )
    }
    console.log('Journey and automated accessibility checks passed at ' + width + 'px')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server.close()
}
