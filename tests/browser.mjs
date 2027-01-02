import { checkConfig } from './config-live.mjs'
import { checkBackup } from './backup-live.mjs'
import { checkMigration } from './migration-live.mjs'
import { checkFinOps } from './finops-live.mjs'
import { checkMeltdown } from './meltdown-live.mjs'
import { checkTime } from './time-live.mjs'
import { checkTLS } from './tls-live.mjs'
import { checkStorage } from './storage-live.mjs'
import { checkBlackBox } from './black-box.mjs'
import { checkLive } from './liveops.mjs'
import { checkRelease } from './release-forge.mjs'
import { checkGhost } from './ghost-forge.mjs'
import { checkPool } from './pool-forge.mjs'
import { checkLoop } from './loop-forge.mjs'
import { checkDeadlock } from './deadlock-forge.mjs'
import { checkQuery } from './query-forge.mjs'
import { checkRush } from './traffic-forge.mjs'
import { checkTruth } from './truth.mjs'
import { checkMemory } from './memory.mjs'
import { checkForge } from './forge.mjs'
import { checkCommand } from './command.mjs'
import { checkAtlas } from './atlas.mjs'
import { checkPlatform } from './platform.mjs'
import { checkMission } from './mission.mjs'
import { checkGrowth } from './growth.mjs'
import { checkViral } from './viral.mjs'
import { checkCareer } from './career.mjs'
import { checkFirst } from './first.mjs'
import { checkUniverse } from './universe.mjs'
import { checkRipple } from './ripple.mjs'
import { checkDrift } from './drift.mjs'
import { checkDash } from './dash.mjs'
import { checkPulse } from './pulse.mjs'
import { checkOrbit } from './orbit.mjs'
import { checkStore } from './store.mjs'
import { checkLinks } from './links.mjs'
import { checkArchitect } from './architect.mjs'
import { checkReview } from './review.mjs'
import { checkMaya } from './maya.mjs'
import { checkInterviews } from './interviews.mjs'
import { checkChaos } from './chaos.mjs'
import { checkRegions } from './regions.mjs'
import { checkCharge } from './charge.mjs'
import { checkBooking } from './booking.mjs'
import { checkKings } from './kings.mjs'
import { checkShard } from './shard.mjs'
import { checkReshuffle } from './reshuffle.mjs'
import { checkCache } from './cache.mjs'
import { checkTraffic } from './traffic.mjs'
import { checkTracing } from './tracing.mjs'
import { checkSaga } from './saga.mjs'
import { checkMessaging } from './messaging.mjs'
import { checkConsistency } from './consistency.mjs'
import { checkScaling } from './scaling.mjs'
import { checkRouting } from './routing.mjs'
import { checkRecovery } from './recovery.mjs'
import { checkRetryStorm } from './retry.mjs'
import { checkFailureLab } from './failure.mjs'
import { checkStudio } from './studio.mjs'
import { checkCanvas } from './canvas.mjs'
import { readFile } from 'node:fs/promises'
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
  const assets = []
  context.on('request', (req) => assets.push(req.url()))
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name) => page.getByRole('button', { name, exact: true })
  async function expectText(css, expected) {
    const value = await page.locator(css).innerText()
    assert.ok(value.includes(expected), 'Expected ' + expected + ' in ' + value)
  }
  async function switchTheme(theme) {
    await button(theme + ' mode').click()
    await page.waitForFunction((name) => {
      const applied = document.querySelector('.app').classList.contains('light')
      return (
        applied === (name === 'Light') &&
        !document.getAnimations().some((a) => a.animationName === 'theme-sweep')
      )
    }, theme)
  }
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForSelector('.plot')
  await page.evaluate(() => document.fonts.ready)
  for (const width of [320, 390, 768, 945, 1100, 1160, 1360]) {
    await page.setViewportSize({ width, height: 900 })
    assert.equal(await page.evaluate(() => document.body.scrollWidth), width)
  }

  // Both directions should originate at the actual button, including keyboard activation.
  await page.evaluate(() => {
    window.waves = []
    document.addEventListener('animationstart', (event) => {
      if (event.animationName !== 'theme-sweep') return
      const root = document.documentElement
      const rect = document.querySelector('.utilities button').getBoundingClientRect()
      window.waves.push({
        x: parseFloat(root.style.getPropertyValue('--theme-x')) - rect.left - rect.width / 2,
        y: parseFloat(root.style.getPropertyValue('--theme-y')) - rect.top - rect.height / 2,
        mask: getComputedStyle(root, '::view-transition-new(root)').maskImage,
      })
    })
  })
  await switchTheme('Light')
  await page.setViewportSize({ width: 390, height: 870 })
  await button('Dark mode').press('Enter')
  await page.waitForFunction(() => window.waves.length === 2)
  const waves = await page.evaluate(() => window.waves)
  for (const wave of waves) {
    assert.ok(Math.abs(wave.x) < 1 && Math.abs(wave.y) < 1)
    assert.match(wave.mask, /radial-gradient/)
  }
  await page.waitForFunction(
    () => !document.getAnimations().some((a) => a.animationName === 'theme-sweep'),
  )
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await switchTheme('Light')
  assert.equal(await page.evaluate(() => window.waves.length), 2)
  await page.reload()
  await button('Dark mode').waitFor()
  await switchTheme('Dark')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  console.log('Theme origin, keyboard, reduced motion and persistence passed')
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
      await switchTheme(theme)
      const { violations } = await new AxeBuilder({ page }).analyze()
      assert.deepEqual(
        violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
        [],
      )
    }
    console.log('Journey and automated accessibility checks passed at ' + width + 'px')
  }
  await checkCanvas(page)
  // The playground and canvas must not load the engine. Every run uses local assets only.
  await page.goto(server.resolvedUrls.local[0])
  await page.getByRole('link', { name: 'Benchmark', exact: true }).click()
  await page.waitForSelector('.bench')
  assert.equal(
    assets.some((url) => url.endsWith('.wasm')),
    false,
  )
  await button('Guide').click()
  await expectText('dialog', 'Benchmark guide')
  await button('Close').click()

  // Pause the first database fetch to make cancellation deterministic.
  let resume
  const waiting = new Promise((resolve) => {
    resume = resolve
  })
  await context.route(
    '**/*.wasm',
    async (route) => {
      await waiting
      await route.continue().catch(() => {})
    },
    { times: 1 },
  )
  const started = context.waitForEvent('request', (req) => req.url().endsWith('.wasm'))
  await button('Run benchmark').click()
  await started
  await button('Cancel run').click()
  resume()
  await expectText('.bench [role=alert]', 'cancelled')
  assert.equal(await page.locator('.evidence').count(), 0)

  for (const width of [1360, 390]) {
    await page.setViewportSize({ width, height: 870 })
    await button('Reset').click()
    if (width === 390) {
      await page.locator('#bench-rows').press('Home')
      await page.locator('#bench-hits').press('Home')
      await button('3').click()
    }
    await button('Run benchmark').click()
    await page.waitForSelector('.evidence, .bench [role=alert]', { timeout: 30000 })
    assert.equal(await page.locator('.bench [role=alert]').count(), 0)
    await expectText(
      '.localNote',
      width === 390 ? '180 prices verified · 0 cache hits' : '360 prices verified · 78 cache hits',
    )
    for (const text of ['Round timings', 'Compare with the simulator', 'SQL and query plans']) {
      await page.getByText(text, { exact: true }).click()
    }
    await expectText('.evidence', 'Sequential Scan')
    await expectText('.evidence', 'Index Scan')
    assert.equal(await page.evaluate(() => document.body.scrollWidth), width)
    const downloading = page.waitForEvent('download')
    await button('Export JSON').click()
    const file = await downloading
    const data = JSON.parse(await readFile(await file.path(), 'utf8'))
    assert.equal(data.config.rows, width === 390 ? 100000 : 1000000)
    for (const samples of Object.values(data.samples)) {
      assert.equal(samples.length, data.config.rounds)
      assert.ok(samples.every((ms) => Number.isFinite(ms) && ms >= 0))
    }
    console.log('Verified DuckDB', data.engine, data.config, data.checked, 'lookups')
    for (const theme of ['Light', 'Dark']) {
      await switchTheme(theme)
      const { violations } = await new AxeBuilder({ page }).analyze()
      assert.deepEqual(
        violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
        [],
      )
    }
    await page.locator('#bench-hits').press('End')
    assert.equal(await page.locator('.evidence').count(), 0)
  }
  await checkStudio(page, switchTheme)
  await checkFailureLab(page, switchTheme)
  await checkRetryStorm(page, switchTheme)
  await checkRecovery(page, switchTheme)
  await checkRouting(page, switchTheme)
  await checkScaling(page, switchTheme)
  await checkConsistency(page, switchTheme)
  await checkMessaging(page, switchTheme)
  await checkSaga(page, switchTheme)
  await checkTracing(page, switchTheme)
  await checkTraffic(page, switchTheme)
  await checkCache(page, switchTheme)
  await checkReshuffle(page, switchTheme)
  await checkShard(page, switchTheme)
  await checkKings(page, switchTheme)
  await checkBooking(page, switchTheme)
  await checkCharge(page, switchTheme)
  await checkRegions(page, switchTheme)
  await checkChaos(page, switchTheme)
  await checkInterviews(page, switchTheme)
  await checkMaya(page, switchTheme)
  await checkReview(page, switchTheme)
  await checkArchitect(page, switchTheme)
  await checkLinks(page, switchTheme)
  await checkStore(page, switchTheme)
  await checkOrbit(page, switchTheme)
  await checkPulse(page, switchTheme)
  await checkDash(page, switchTheme)
  await checkDrift(page, switchTheme)
  await checkRipple(page, switchTheme)
  await checkUniverse(page, switchTheme)
  await checkCareer(page, switchTheme)
  await checkFirst(page, switchTheme)
  await checkViral(page, switchTheme)
  await checkGrowth(page, switchTheme, undefined, false)
  await checkMission(page, switchTheme)
  await checkPlatform(page, switchTheme)
  await checkAtlas(page, switchTheme)
  await checkCommand(page, switchTheme)
  await checkForge(page, switchTheme)
  await checkMemory(page, switchTheme)
  await checkTruth(page, switchTheme)
  await checkRush(page, switchTheme)
  await checkQuery(page, switchTheme)
  await checkDeadlock(page, switchTheme)
  await checkLoop(page, switchTheme)
  await checkPool(page, switchTheme)
  await checkGhost(page, switchTheme)
  await checkRelease(page, switchTheme)
  await checkLive(page, switchTheme)
  await checkBlackBox(page, switchTheme)
  await checkStorage(page, switchTheme)
  await checkTLS(page, switchTheme)
  await checkTime(page, switchTheme)
  await checkMeltdown(page, switchTheme)
  await checkFinOps(page, switchTheme)
  await checkMigration(page, switchTheme)
  await checkBackup(page, switchTheme)
  await checkConfig(page, switchTheme)
  assert.ok(
    assets.every((url) => new URL(url).origin === new URL(server.resolvedUrls.local[0]).origin),
  )
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server.close()
}
