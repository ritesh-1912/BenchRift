// Opt-in integration test. Requires WebGPU and a ~300 MB public model download.
// Run after npm run build. Playwright uses a temporary, empty browser profile.
import { chromium } from 'playwright'
import { preview } from 'vite'
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({
  viewport: { width: 1440, height: 1020 },
  reducedMotion: 'reduce',
})
page.setDefaultTimeout(12000)
page.on('pageerror', (e) => console.log(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') console.log(m.text().slice(0, 120))
})
const click = (name) => page.getByRole('button', { name, exact: true }).click()
try {
  await page.goto(server.resolvedUrls.local[0] + '#interviews')
  await click('Set up local AI')
  await click('Enable local AI')
  await page.getByText('On-device AI ready', { exact: true }).waitFor({ timeout: 180000 })
  console.log('loaded')
  await click('Continue')
  await click('Start interview')
  const q = page.getByLabel('Ask Maya')
  const stage = (name) =>
    page
      .locator('.iv-stages')
      .getByRole('button', { name: new RegExp(name) })
      .click()
  await stage('Architecture')
  await click('Cached example')
  for (const t of [
    'I will use Redis to cache seat availability because it is fast.',
    'Our database can never double book H12.',
    'What if traffic doubles?',
    'I plan to retry every payment when the response gets lost.',
  ]) {
    await q.fill(t)
    await q.press('Enter')
    await page
      .getByRole('button', { name: 'AI follow-up', exact: true })
      .waitFor({ timeout: 30000 })
    await page.waitForTimeout(450)
    console.log((await page.locator('.iv-convo').innerText()).slice(-530))
    if (process.env.MAYA_SCREENSHOT && t.startsWith('Our')) {
      await page.mouse.move(0, 0)
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.screenshot({ path: process.env.MAYA_SCREENSHOT, fullPage: true })
    }
  }
  const count = await page.locator('.my-ai').count()
  console.log('Validated questions', count)
  await page.getByRole('link', { name: 'Review', exact: true }).click()
  await click('AI follow-up')
  const question = page.locator('.ar-ai')
  await question.waitFor({ timeout: 30000 })
  console.log('Architecture review', await question.innerText())
  if (!(await page.locator('.ar-stats').innerText()).includes('7 / 10'))
    throw Error('AI changed review results.')
  await page.getByRole('link', { name: 'Architect', exact: true }).click()
  await page.getByRole('link', { name: 'Open Ticket Booking' }).click()
  await click('Start challenge')
  await click('Suggest with AI')
  const suggestion = page.getByText(/On-device AI proposes|No valid model choice/)
  await suggestion.waitFor({ timeout: 30000 })
  console.log('Architect planner', await suggestion.innerText())
  await page.getByRole('combobox', { name: 'Read path' }).selectOption('cache')
  await click('Generate architecture')
  await click('Jump to proposal')
  await click('Optimize')
  await click('Preview 600 credits')
  await click('Apply changes')
  await click('Verify design')
  await click('Defend design')
  await page
    .getByLabel('Defense answer')
    .fill('I need enough API servers to handle a fivefold traffic surge.')
  await click('AI follow-up')
  const follow = page.locator('.ac p[aria-live="polite"]')
  await follow.waitFor({ timeout: 30000 })
  console.log('Architect defense', await follow.innerText())
  await page.getByRole('link', { name: 'Architect', exact: true }).click()
  await page.getByRole('link', { name: 'Open URL Shortener' }).click()
  await click('Ask AI for a route')
  const route = page.getByText(/Local AI suggests|No valid AI suggestion/)
  await route.waitFor({ timeout: 30000 })
  console.log('URL Shortener', await route.innerText())
  await page.getByRole('link', { name: 'Architect', exact: true }).click()
  await page.getByRole('link', { name: 'Open E-commerce' }).click()
  await click('Ask Maya for a plan')
  const plan = page.getByText(/On-device choice|No recognized plan/)
  await plan.waitFor({ timeout: 30000 })
  if (!/Resilient · 5\/5/.test(await plan.innerText()))
    throw Error('Maya did not validate the sale plan')
  console.log('NovaCart', await plan.innerText())
  await page.getByRole('link', { name: 'Architect', exact: true }).click()
  await page.getByRole('link', { name: 'Open Messaging' }).click()
  await click('Ask Maya for a network')
  const orbit = page.getByText(/Resilient · 5\/5 checks/)
  await orbit.waitFor({ timeout: 30000 })
  console.log('Orbit', await orbit.innerText())
  await page.getByRole('link', { name: 'Architect', exact: true }).click()
  await page.getByRole('link', { name: 'Open Video Streaming' }).click()
  await click('Ask Maya for a broadcast')
  const pulse = page.getByText(/Resilient · 5\/5 checks/)
  await pulse.waitFor({ timeout: 30000 })
  console.log('Pulse', await pulse.innerText())
  await page.getByRole('link', { name: 'Architect', exact: true }).click()
  await page.getByRole('link', { name: 'Open Food Delivery' }).click()
  await click('Ask Maya for a network plan')
  const dash = page.getByText(/Balanced · 5\/5 checks/)
  await dash.waitFor({ timeout: 30000 })
  console.log('Dash', await dash.innerText())
  await click('On-device AI · Maya settings')
  await click('Turn off AI')
  await click('Clear model cache')
  await page.getByText('Model cache cleared.').waitFor()
  console.log('cleared')
  if (!count) throw Error('No follow-up matched its topic. Standard Maya remained available.')
} finally {
  await browser.close()
  await server.close()
}
