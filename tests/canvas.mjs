import assert from 'node:assert/strict'
import { AxeBuilder } from '@axe-core/playwright'

export async function checkCanvas(page) {
  const button = (name) => page.getByRole('button', { name, exact: true })
  const toggle = (name) => page.getByRole('switch', { name })
  const clock = page.getByLabel('Replay time', { exact: true })
  const canvas = page.getByRole('link', { name: 'Canvas', exact: true })
  await canvas.click()
  await page.waitForSelector('.canvasPage')
  await button('Guide').click()
  await page.getByText('Canvas guide', { exact: true }).waitFor()
  await button('Close').click()
  for (const width of [320, 390, 640, 645, 761, 880, 1001, 1180, 1360]) {
    await page.setViewportSize({ width, height: 870 })
    assert.equal(await page.evaluate(() => document.body.scrollWidth), width)
  }
  for (const width of [1360, 390]) {
    await page.setViewportSize({ width, height: 890 })
    await button('Reset').click()
    assert.match(await page.locator('.inspector').innerText(), /6 searches are ahead/)
    await button('Follow search 81 in A').click()
    assert.match(await page.locator('.inspector').innerText(), /First in line/)
    await page.getByLabel('Search to follow').selectOption('87')
    await button('Step forward').click()
    assert.equal(await clock.inputValue(), '11')
    assert.equal(await page.locator('.trace.done').count(), 2)
    await button('Step back').click()
    await button('Finish queue').click()
    await page.getByText('All complete', { exact: true }).waitFor()
    assert.equal(await clock.inputValue(), '13')
    await button('Replay').click()
    await button('Pause').click()
    const paused = await clock.inputValue()
    await page.waitForTimeout(450)
    assert.equal(await clock.inputValue(), paused)
    await clock.press('Home')
    await page.getByLabel('Playback speed').selectOption('2')
    await button('Play').click()
    await button('Replay').waitFor()
    assert.equal(await clock.inputValue(), '10')
    await button('Try 20% hits').click()
    await page.locator('#canvasHits').press('ArrowLeft')
    assert.match(await page.locator('.canvasPage .advice').innerText(), /1 in B/)
    await toggle('Price cache').click()
    assert.match(await page.locator('.canvasPage .advice').innerText(), /20 in B/)
    await toggle('Second reader').click()
    assert.match(await page.locator('.canvasPage .advice').innerText(), /0 in B/)
    await button('0.3 s outage').click()
    assert.match(await page.locator('.canvasPage .advice').innerText(), /44 waiting in A/)
    await button('Reset').click()
    await button('Late burst').click()
    assert.match(await page.locator('.canvasPage .advice').innerText(), /92 waiting in A, 27 in B/)
    await button('View full queue A').click()
    await button('#99').click()
    assert.match(await page.locator('.inspector').innerText(), /90 searches are ahead/)
    if (width === 390) await button('B · 27 waiting').click()
    await page.locator('.laneB .station').first().click()
    await page.getByRole('dialog').waitFor()
    await button('Close').click()
    await button('Share moment').click()
    const link = await page.getByLabel('Replay link').inputValue()
    await button('Close').click()
    await page.goto(link)
    await page.reload()
    await page.waitForSelector('.canvasPage')
    assert.equal(await page.getByLabel('Search to follow').inputValue(), '99')
    assert.match(await page.locator('.canvasPage .advice').innerText(), /27 in B/)
    await page.getByLabel('Database capacity per reader').selectOption('20')
    await button('Reset').click()
    for (const mode of ['Light', 'Dark']) {
      await button(mode + ' mode').click()
      await page.waitForFunction(
        (name) =>
          document.querySelector('.app').classList.contains('light') === (name === 'Light') &&
          !document.getAnimations().some((a) => a.animationName === 'theme-sweep'),
        mode,
      )
      const { violations } = await new AxeBuilder({ page }).analyze()
      assert.deepEqual(
        violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
        [],
      )
    }
    console.log(
      'Canvas replay, routing, editing, sharing and accessibility passed at ' + width + 'px',
    )
  }
}
