// Diagnostic timings in a production build. Run npm run build first.
import { preview } from 'vite'
import { chromium } from 'playwright'
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  await page.goto(server.resolvedUrls.local[0] + '#universe')
  const root = page.locator('main.nx')
  await root.getByText('Highlights', { exact: true }).waitFor()
  const times = await root.evaluate(async (main) => {
    const sample = async (a, b, expected) => {
      const values = []
      for (let i = 0; i < 20; i++) {
        const btn = Array.from(main.querySelectorAll('button')).find(
          (el) => el.textContent.trim() === (i % 2 ? b : a),
        )
        const pre = performance.now()
        btn.click()
        await new Promise((resolve, reject) => {
          function check() {
            if (performance.now() - pre > 4000) return reject(Error('Update timed out'))
            if (expected(i)) return resolve()
            requestAnimationFrame(check)
          }
          requestAnimationFrame(check)
        })
        values.push(performance.now() - pre)
      }
      values.sort((a, b) => a - b)
      return { median: values[9].toFixed(1), p95: values[18].toFixed(1) }
    }
    const seek = await sample('Flash sale', 'Highlights', (i) =>
      main.innerText.includes(i % 2 ? '20:20' : '20:30'),
    )
    return seek
  })
  console.log('Event click to frame (ms)', times)
  await root.getByRole('button', { name: 'Architecture', exact: true }).click()
  const edits = await root.evaluate(async (main) => {
    const times = []
    for (let i = 0; i < 12; i++) {
      const btn = Array.from(main.querySelectorAll('button')).find(
        (el) => el.textContent.trim() === (i % 2 ? 'Lean' : 'Protected'),
      )
      const before = performance.now()
      btn.click()
      while (!main.querySelector('.nx-kpis').innerText.includes(i % 2 ? '7,010' : '8,630')) {
        if (performance.now() - before > 4000) throw Error('Update timed out')
        await new Promise(requestAnimationFrame)
      }
      times.push(performance.now() - before)
    }
    times.sort((a, b) => a - b)
    return { median: times[5].toFixed(1), max: times.at(-1).toFixed(1) }
  })
  console.log('Plan click to updated credits (ms)', edits)
} finally {
  await browser.close()
  await server.close()
}
