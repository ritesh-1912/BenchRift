// Production assets and first visible heading in a clean Chrome context.
// Run npm run build first. Local timing is diagnostic, not a network SLA.
import { chromium } from 'playwright'
import { preview } from 'vite'
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  for (const [hash, selector] of [
    ['', 'main'],
    ['#liveops/config', '.cf-map'],
    ['#liveops/backup', '.bk-time'],
    ['#liveops/migration', '.mig-control'],
    ['#liveops/finops', '.fin-overview'],
    ['#liveops/meltdown', '.md-tower'],
    ['#liveops/time', '.tm-observe'],
    ['#liveops/tls', '.tls-journey'],
    ['#liveops/storage', '.ds-atlas'],
    ['#liveops/black-box', '.bb-lens'],
    ['#liveops', '.lo-map'],
    ['#forge/release', '.rl-map'],
    ['#forge/ghost', '.gh-stage'],
    ['#forge/pool', '.cp-grid'],
    ['#forge/loop', '.ev-map'],
    ['#forge/deadlock', '.dl-universe'],
    ['#forge/query', '.qu-map'],
    ['#forge/traffic', '.rush-map'],
    ['#forge/truth', '.ct-map'],
    ['#forge/memory', '.mm-city'],
    ['#forge', '.forge .fg-src'],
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
          button('Garage').click()
          await new Promise(requestAnimationFrame)
          const startMission = performance.now()
          button('Quick Start · Chapter 05').click()
          while (!document.querySelector('.mc-map')) {
            if (performance.now() - startMission > 6000) throw Error('Mission Control did not open')
            await new Promise(requestAnimationFrame)
          }
          const missionMs = Math.round(performance.now() - startMission)
          const panels = [],
            scrubs = []
          for (let j = 0; j < 12; j++) {
            const label = j % 2 ? 'Overview' : 'Resilience',
              begin = performance.now()
            button(label).click()
            await new Promise(requestAnimationFrame)
            if (button(label).getAttribute('aria-pressed') !== 'true')
              throw Error('Panel unavailable')
            panels.push(performance.now() - begin)
            const tick = document.querySelectorAll('.mc-bars button')[j * 7]
            const t = performance.now()
            tick.click()
            await new Promise(requestAnimationFrame)
            if (tick.getAttribute('aria-pressed') !== 'true') throw Error('Clock unavailable')
            scrubs.push(performance.now() - t)
          }
          button('Garage').click()
          await new Promise(requestAnimationFrame)
          const startPlatform = performance.now()
          button('Quick Start · Chapter 06').click()
          while (!document.querySelector('.ps-map')) {
            if (performance.now() - startPlatform > 6000)
              throw Error('Platform Studio did not open')
            await new Promise(requestAnimationFrame)
          }
          const platformMs = Math.round(performance.now() - startPlatform)
          const switching = []
          for (let j = 0; j < 12; j++) {
            const label = j % 2 ? 'Overview' : 'Traffic',
              start = performance.now()
            button(label).click()
            await new Promise(requestAnimationFrame)
            if (button(label).getAttribute('aria-pressed') !== 'true')
              throw Error('Platform panel unavailable')
            switching.push(performance.now() - start)
          }
          button('Garage').click()
          await new Promise(requestAnimationFrame)
          const atlasStart = performance.now()
          button('Quick Start · Chapter 07').click()
          while (!document.querySelector('.at-world')) {
            if (performance.now() - atlasStart > 6000) throw Error('Atlas did not open')
            await new Promise(requestAnimationFrame)
          }
          const atlasMs = Math.round(performance.now() - atlasStart)
          const atlasPanels = []
          for (let j = 0; j < 12; j++) {
            const label = j % 2 ? 'World' : 'Regions',
              start = performance.now()
            button(label).click()
            await new Promise(requestAnimationFrame)
            if (button(label).getAttribute('aria-pressed') !== 'true')
              throw Error('Atlas panel unavailable')
            atlasPanels.push(performance.now() - start)
          }
          button('Garage').click()
          await new Promise(requestAnimationFrame)
          const startCommand = performance.now()
          button('Quick Start · Chapter 08').click()
          while (!document.querySelector('.nc-history')) {
            if (performance.now() - startCommand > 6000) throw Error('Command did not open')
            await new Promise(requestAnimationFrame)
          }
          const commandMs = Math.round(performance.now() - startCommand),
            commandPanels = [],
            layers = []
          for (let j = 0; j < 12; j++) {
            const label = j % 2 ? 'Capacity' : 'Architecture',
              start = performance.now()
            button(label).click()
            await new Promise(requestAnimationFrame)
            if (button(label).getAttribute('aria-pressed') !== 'true')
              throw Error('Command panel unavailable')
            commandPanels.push(performance.now() - start)
            if (j % 2 === 0) {
              const t = performance.now()
              button('Service').click()
              await new Promise(requestAnimationFrame)
              if (button('Service').getAttribute('aria-pressed') !== 'true')
                throw Error('Service unavailable')
              layers.push(performance.now() - t)
            }
          }
          return {
            commandMs,
            commandPanelMs: Math.round(commandPanels.sort((a, b) => a - b)[5]),
            layerMs: Math.round(layers.sort((a, b) => a - b)[2]),
            atlasMs,
            atlasPanelMs: Math.round(atlasPanels.sort((a, b) => a - b)[5]),
            platformMs,
            platformPanelMs: Math.round(switching.sort((a, b) => a - b)[5]),
            missionMs,
            missionPanelMs: Math.round(panels.sort((a, b) => a - b)[5]),
            scrubMs: Math.round(scrubs.sort((a, b) => a - b)[5]),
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
