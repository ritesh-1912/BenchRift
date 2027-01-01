import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
export async function checkLive(page, switchTheme, snap = async () => {}) {
  await page.setViewportSize({ width: 1360, height: 980 })
  await page.getByRole('navigation').getByRole('link', { name: 'LiveOps' }).click()
  const root = page.locator('main.lo')
  const click = (name) =>
    root.getByRole('button', { name, exact: true }).first().click({ timeout: 4000 })
  const see = (x) => root.getByText(x).first().waitFor({ timeout: 4000 })
  const jump = async (t) =>
    root.getByLabel('Shift second').evaluate((x, t) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(x, t)
      x.dispatchEvent(new Event('input', { bubbles: true }))
    }, t)
  const get = async (name) => {
    const [d] = await Promise.all([page.waitForEvent('download'), click(name)])
    return readFile(await d.path(), 'utf8')
  }
  await snap('live-brief')
  await root.getByLabel('Speed').selectOption('10')
  await click('Begin shift')
  await see('SEV 1')
  await click('Acknowledge')
  await jump(60)
  await snap('live-ops')
  await click('Logs')
  await root.getByText('Which signal changed first?', { exact: false }).click()
  await click('Run local SQL')
  await root
    .getByText(/First retry 03:42:16 · Full pool 03:42:51 · First blocked order 03:42:51/)
    .waitFor({ timeout: 15000 })
  await snap('live-sql')
  await jump(20)
  await click('Run local SQL')
  await root
    .getByText(/First retry 03:42:16 · Full pool none · First blocked order none/)
    .waitFor({ timeout: 15000 })
  await jump(60)
  await root.getByLabel('Search logs').fill('BR-9216')
  await root.locator('.lo-feed button').first().click()
  await see('Retry 3')
  await click('Record trace')
  await click('Record change')
  await click('Timeout mismatch')
  await click('Team')
  await click('Ask Arjun')
  await root.getByLabel('Team update').fill('APAC checkout is failing. Testing a longer deadline.')
  await click('Post update')
  await click('Terminal')
  await click('Raise timeout')
  await click('Execute')
  await click('+20 s')
  await click('+20 s')
  await click('Open review')
  await see('2,330 failed')
  await click('Save branch')
  const plan = JSON.parse(await get('Export replay'))
  assert.equal(plan.events.at(-1).k, 13)
  assert.match(await get('Postmortem + runbook'), /Recovery runbook/)
  assert.match(await get('Root cause diagram'), /<svg/)
  assert.ok(JSON.parse(await get('Decision timeline')).length)
  await click('Alert')
  await jump(59)
  await click('Terminal')
  await root.getByLabel('Command').fill('kubectl rollout undo deployment/payment-api')
  await click('Execute')
  await jump(110)
  await click('Review')
  await see('Restore 1')
  await switchTheme('Light')
  await snap('live-review')
  await click('Restore 1')
  await page.reload()
  await see('Recovery verified')
  await switchTheme('Dark')
  await click('Shift settings')
  const file = root.getByLabel('Import replay')
  await file.setInputFiles({
    name: 'broken.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{}'),
  })
  await see('Invalid replay')
  page.once('dialog', (dialog) => dialog.accept())
  await file.setInputFiles({
    name: 'replay.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(plan)),
  })
  await see('Recovery verified')
  await click('Open review')
  await see('2,330 failed')
  console.log('LiveOps shift, SQL evidence, recovery, branches, exports and restored replay passed')
}
