import { AxeBuilder } from '@axe-core/playwright'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

export async function checkMaya(page, switchTheme) {
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const see = (text) => page.getByText(text, { exact: false }).first().waitFor()
  const chat = page.locator('.my-panel')
  const ask = async (text) => {
    const q = page.getByLabel('Ask Maya', { exact: true })
    await q.fill(text)
    await q.press('Enter')
  }
  const check = async () => {
    const { violations } = await new AxeBuilder({ page }).analyze()
    assert.deepEqual(
      violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]),
      [],
    )
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  const stage = (name) =>
    page
      .locator('.iv-stages')
      .getByRole('button', { name: new RegExp(name) })
      .click()
  await page.getByRole('link', { name: 'Interviews', exact: true }).click()
  await click('Set up local AI')
  await see('About 300 MB')
  await check()
  await click('Use standard Maya')
  await click('Start interview')
  await click('Challenge my design')
  assert.ok(await btn('Run SQL experiment').isDisabled())
  await click('Yes')
  await click('Run SQL experiment')
  await chat
    .locator('.my-evidence')
    .getByText(/2 active claims/)
    .waitFor({ timeout: 30000 })
  await check()
  await stage('Database')
  await page.getByLabel('Allow only one active claim per resource').check()
  await chat.getByText(/Earlier design/).waitFor()
  await ask('Our design prevents double booking.')
  await click('Yes')
  await click('Run SQL experiment')
  await chat
    .locator('.my-evidence')
    .getByText(/1 active claim/)
    .waitFor({ timeout: 30000 })
  await stage('Architecture')
  await click('Cached example')
  await ask('What if the cache drops to 70%?')
  await see('Cache hit rate · 70%')
  await click('No')
  await click('Run experiment')
  await chat
    .locator('.my-evidence')
    .getByText(/70% hits/)
    .waitFor()
  await click('Interview memory')
  await see('Your statements')
  await check()
  await click('Back to conversation')
  await see('Saved locally')
  await page.reload()
  await chat
    .locator('.my-evidence')
    .getByText(/70% hits/)
    .waitFor()
  await stage('Defend')
  await click('Defense 1/3')
  await see('Defense 1 of 3')
  await click('Finish interview')
  await click('Submit interview')
  await see('Prediction review')
  await check()
  const [file] = await Promise.all([page.waitForEvent('download'), click('Export report')])
  const { session, coaching } = JSON.parse(await readFile(await file.path(), 'utf8'))
  assert.equal(session.maya.findings.length, 3)
  assert.equal(session.design.graph.parts.find((p) => p.kind === 'cache').hits, 90)
  assert.equal(coaching.length, 3)
  await page.getByRole('link', { name: 'Interview history' }).click()
  await page.locator('.my-profile summary').click()
  await click('Use my interview history')
  await click('Reset averages')
  await see('Finish an interview to see your practice goals')
  await click('Forget profile')
  await page.getByRole('link', { name: 'All scenarios' }).click()
  await switchTheme('Light')
  await page.setViewportSize({ width: 320, height: 850 })
  await click('Start interview')
  await ask('I will retry the payment.')
  await click('No')
  await check()
  await click('Run experiment')
  await chat
    .locator('.my-evidence')
    .getByText(/2 payment effects/)
    .waitFor()
  await check()
  await page.setViewportSize({ width: 1360, height: 950 })
  await switchTheme('Dark')
  await checkFallback(page)
  console.log(
    'Maya setup, SQL race, predictions, safe experiments, memory, defense, review, profile, mobile and accessibility passed',
  )
}

// Exercise missing and broken device APIs without requesting a microphone or model.
async function checkFallback(page) {
  const p = await page.context().newPage()
  try {
    p.setDefaultTimeout(8000)
    await p.addInitScript(() => {
      Object.defineProperty(navigator, 'gpu', { value: undefined, configurable: true })
      class LocalSpeech {
        static async available(options) {
          return options.processLocally ? 'available' : 'unavailable'
        }
        get processLocally() {
          return this.local
        }
        set processLocally(v) {
          this.local = v
        }
        start() {
          if (!this.processLocally) throw Error('Cloud recognition is not allowed')
          setTimeout(() => {
            this.onresult({ results: [[{ transcript: 'I use unique seat claims.' }]] })
            this.onend()
          }, 0)
        }
        abort() {}
      }
      window.SpeechRecognition = LocalSpeech
    })
    const b = (name) => p.getByRole('button', { name, exact: true })
    await p.goto(new URL('#interviews', page.url()).href)
    await b('Set up local AI').click()
    await p.getByText('WebGPU unavailable').waitFor()
    assert.ok(await b('Enable local AI').isDisabled())
    await b('Use standard Maya').click()
    await p.evaluate(() => {
      Object.defineProperty(navigator, 'gpu', { value: { requestAdapter: async () => ({}) } })
      window.Worker = class {
        postMessage() {
          queueMicrotask(() => this.onmessage({ data: { type: 'error' } }))
        }
        terminate() {}
      }
    })
    await b('Set up local AI').click()
    await b('Enable local AI').click()
    await b('Retry local AI').waitFor()
    await b('Use standard Maya').click()
    await b('Start interview').click()
    await b('Dictate locally').click()
    await p.waitForFunction(
      () =>
        document.querySelector('[aria-label="Ask Maya"]')?.value === 'I use unique seat claims.',
    )
    assert.equal(await p.locator('.my-lab').count(), 0)
    await b('Ask').click()
    await b('Run SQL experiment').waitFor()
  } finally {
    await p.close()
  }
}
