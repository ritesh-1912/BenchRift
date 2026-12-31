// Production assets and first visible heading in a clean Chrome context.
// Run npm run build first. Local timing is diagnostic, not a network SLA.
import { chromium } from 'playwright'
import { preview } from 'vite'
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  for (const [hash, selector] of [
    ['', 'main'],
    ['#architect', '.pg-cards'],
    ['#career', '.ga-office'],
    ['#architect/ride', '.dr .pl-hero'],
    ...(process.argv.includes('--social') ? [['#architect/social', '.rp .pl-hero']] : []),
  ]) {
    const runs = []
    for (let i = 0; i < 7; i++) {
      const ctx = await browser.newContext()
      const p = await ctx.newPage()
      await p.addInitScript((sel) => {
        const watch = new MutationObserver(() => {
          if (document.querySelector(sel)) {
            watch.disconnect()
            requestAnimationFrame(() => {
              window.ready = performance.now()
            })
          }
        })
        watch.observe(document, { subtree: true, childList: true })
      }, selector)
      await p.goto(server.resolvedUrls.local[0] + hash)
      await p.waitForFunction(() => window.ready)
      await p.waitForTimeout(140)
      runs.push(
        await p.evaluate(() => {
          const js = performance.getEntriesByType('resource').filter((e) => e.name.endsWith('.js'))
          return {
            ms: Math.round(window.ready),
            bytes: js.reduce((a, x) => a + x.decodedBodySize, 0),
            scripts: js.length,
          }
        }),
      )
      await ctx.close()
    }
    console.log(hash || 'Home', runs.sort((a, b) => a.ms - b.ms)[3])
  }
} finally {
  await browser.close()
  await server.close()
}
