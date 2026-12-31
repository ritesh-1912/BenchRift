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
      if (hash === '#career') {
        const timing = await p.evaluate(async () => {
          const button = (label) =>
            Array.from(document.querySelectorAll('main button')).find(
              (b) => b.textContent.trim() === label,
            )
          const start = performance.now()
          button('Quick Start · Chapter 02').click()
          while (!document.querySelector('.fc-work')) {
            if (performance.now() - start > 6000) throw Error('Chapter did not open')
            await new Promise(requestAnimationFrame)
          }
          const open = performance.now() - start
          const frames = []
          for (let i = 0; i < 12; i++) {
            const label = i % 2 ? 'Monitor' : 'API Lab'
            const t = performance.now()
            button(label).click()
            await new Promise(requestAnimationFrame)
            if (button(label).getAttribute('aria-pressed') !== 'true')
              throw Error('Tab unavailable')
            frames.push(performance.now() - t)
          }
          button('Garage').click()
          await new Promise(requestAnimationFrame)
          const viralStart = performance.now()
          button('Quick Start · Chapter 03').click()
          while (!document.querySelector('.gv-map')) {
            if (performance.now() - viralStart > 6000) throw Error('Festival did not open')
            await new Promise(requestAnimationFrame)
          }
          const viralMs = Math.round(performance.now() - viralStart)
          const samples = []
          for (let i = 0; i < 12; i++) {
            const label = i % 2 ? 'Mission' : 'Configure'
            const t = performance.now()
            button(label).click()
            await new Promise(requestAnimationFrame)
            if (button(label).getAttribute('aria-pressed') !== 'true')
              throw Error('Control Room panel unavailable')
            samples.push(performance.now() - t)
          }
          button('Garage').click()
          await new Promise(requestAnimationFrame)
          const startHQ = performance.now()
          button('Quick Start · Chapter 04').click()
          while (!document.querySelector('.hq-map')) {
            if (performance.now() - startHQ > 6000) throw Error('HQ did not open')
            await new Promise(requestAnimationFrame)
          }
          const hqMs = Math.round(performance.now() - startHQ)
          const times = []
          for (let j = 0; j < 12; j++) {
            const label = j % 2 ? 'Overview' : 'Time Machine',
              begin = performance.now()
            button(label).click()
            await new Promise(requestAnimationFrame)
            if (button(label).getAttribute('aria-pressed') !== 'true')
              throw Error('HQ view unavailable')
            times.push(performance.now() - begin)
          }
          return {
            hqMs,
            hqPanelMs: Math.round(times.sort((a, b) => a - b)[5]),
            viralMs,
            inspectorMs: Math.round(samples.sort((a, b) => a - b)[5]),
            chapterMs: Math.round(open),
            tabMs: Math.round(frames.sort((a, b) => a - b)[5]),
          }
        })
        Object.assign(runs.at(-1), timing)
      }
      await ctx.close()
    }
    console.log(
      hash || 'Home',
      Object.fromEntries(
        Object.keys(runs[0]).map((k) => [k, runs.map((r) => r[k]).sort((a, b) => a - b)[3]]),
      ),
    )
  }
} finally {
  await browser.close()
  await server.close()
}
