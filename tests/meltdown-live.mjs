import assert from 'node:assert/strict'
export async function checkMeltdown(page, switchTheme, snap = async () => {}) {
  await page.setViewportSize({ width: 1360, height: 980 })
  await page.getByRole('navigation').getByRole('link', { name: 'LiveOps' }).click()
  await page.getByRole('link', { name: /06 · The Third/ }).click()
  const root = page.locator('main.md')
  const click = (name) =>
    root.getByRole('button', { name, exact: true }).first().click({ timeout: 5000 })
  const see = (x) => root.getByText(x).first().waitFor({ timeout: 18000 })
  await see('Dependency Control Tower')
  await snap('meltdown-tower')
  await click('Attach complaint')
  await click('Trace PayNova')
  await click('Console')
  await click('Run SQL')
  await see(/5 exceptions/)
  await click('Payments')
  for (const [i, x] of [
    'Lost response',
    'Double charge',
    'Late webhook',
    'Phantom failure',
    'Missing refund',
  ].entries()) {
    await click(x)
    await click('Query status')
    if (i === 0) await snap('meltdown-case')
    await click(
      [
        'Confirm capture',
        'Reverse extra charge',
        'Confirm capture',
        'Confirm capture',
        'Track settlement',
      ][i],
    )
  }
  await click('Reconcile opening batch')
  await see(/Opening ledger reconciled/)
  await click('Resilience')
  await click('Apply guardrails')
  await click('+30 s')
  await snap('meltdown-policy')
  await switchTheme('Light')
  await click('Routing')
  await click('Adaptive')
  await click('Shift over 30 seconds')
  await click('+30 s')
  await snap('meltdown-routing')
  await click('Fallbacks')
  for (const name of [
    'Payments',
    'Fraud checks',
    'Shipping',
    'Email',
    'SMS',
    'Recommendations',
    'Rewards',
    'Invoices',
  ])
    await root.getByLabel(name, { exact: true }).selectOption('1', { timeout: 4000 })
  await click('Customer view')
  await see('Payment confirmed')
  await click('Game Day')
  await click('Run all ten')
  await see('10 / 10 passed')
  await snap('meltdown-game')
  await click('Review')
  await see('Incident resolved · 1000 / 1000')
  await click('Save comparison')
  const dl = page.waitForEvent('download')
  await click('Replay JSON')
  assert.equal((await dl).suggestedFilename(), 'inc-1055.json')
  await click('Reset shift')
  await click('Review')
  await click('Restore comparison')
  await click('Review')
  await see('Incident resolved · 1000 / 1000')
  await switchTheme('Dark')
  console.log('Meltdown ledger, isolation, routing, Game Day and comparison passed')
}
