import assert from 'node:assert/strict'
export async function checkConfig(page, switchTheme, snap = async () => {}) {
  await page.setViewportSize({ width: 1360, height: 980 })
  await page.getByRole('navigation').getByRole('link', { name: 'LiveOps' }).click()
  await page.getByRole('link', { name: /10 · The Configuration/ }).click()
  const root = page.locator('main.cf')
  const click = (name) =>
    root.getByRole('button', { name, exact: true }).first().click({ timeout: 5000 })
  const see = (x) => root.getByText(x).first().waitFor({ timeout: 15000 })
  await see('The Configuration Catastrophe')
  await see('41.20%')
  await snap('config-map')
  await click(/Mumbai.*Override/)
  await click('Inspect server 12')
  for (const x of [/checkout.timeoutMs/, /newCheckout/, /rolloutPercent/]) await click(x)
  await see(/Confirmed · the feature/)
  await snap('config-xray')
  await click('Journey')
  await see(/Payment response arrived too late/)
  await click('Record trace')
  await click('Flags')
  await click('Reduce to 1%')
  await click('Delivery')
  await click('Roll back to v42')
  await click('+30 s')
  await see('Control plane · v42 accepted')
  await see('80 / 100')
  async function audit(i, expected) {
    await root.getByLabel('SQL audit').selectOption(String(i))
    await click('Run audit')
    await root.getByRole('button', { name: 'Run audit' }).waitFor({ timeout: 25000 })
    const out = await root.locator('pre[role=status]').textContent()
    console.log(out.slice(0, 140))
    assert.match(out, expected)
  }
  await audit(0, /43 \| 60/)
  await audit(1, /Virginia \| 20/)
  await audit(2, /Mumbai \| 300/)
  await audit(3, /Old client \| 20/)
  await audit(4, /Frankfurt \| 20 \| 20/)
  await click('Journey')
  await click('Verify all regions')
  await see(/Verify blocked/)
  await click('Delivery')
  for (const x of [
    'Clear Mumbai',
    'Refresh Singapore',
    'Repair London',
    'Refresh London',
    'Repair Virginia',
    'Refresh Virginia',
  ])
    await click(x)
  await audit(0, /42 \| 100/)
  await click('Journey')
  await see(/Payment confirmed/)
  await click('Verify all regions')
  await see(/Every server acknowledged/)
  await switchTheme('Light')
  await click('Release')
  await click('Start employee canary')
  await click('Slow payments')
  await click('Observe window')
  await see(/Automatic rollback · checkout/)
  await click('Slow payments')
  await click('Start employee canary')
  for (let i = 0; i < 6; i++) {
    await click('Observe window')
    await click('Advance cohort')
  }
  await click('Observe window')
  await see('Global release verified')
  await snap('config-release')
  await click('Game Day')
  for (const x of [
    'Range validation',
    'Rollout cap',
    'Override expiry',
    'Offline fallback',
    'Cache refresh',
    'Flag expiry',
    'Environment check',
    'Dependency check',
    'Rollback cooldown',
    'Peer approval',
  ])
    await click(x)
  await click('Run all ten')
  await see('10 / 10 passed')
  await root.getByText('Test a proposed configuration').click()
  await see(/Blocked · Timeout/)
  await root
    .getByLabel('Draft change')
    .fill(
      JSON.stringify({
        timeoutMs: 3000,
        rollout: 1,
        environment: 'production',
        paymentReady: true,
      }),
    )
  await click('Simulate approval')
  await see(/Accepted by enabled/)
  await click('Playground')
  await click('Pin experiment')
  await click('Advance 30 s')
  await snap('config-play')
  await click('Review')
  await see('Release complete · 1000 / 1000')
  await click('Save comparison')
  const dl = page.waitForEvent('download')
  await click('Replay JSON')
  assert.equal((await dl).suggestedFilename(), 'inc-1059.json')
  await click('Reset shift')
  await click('Review')
  await click('Restore comparison')
  await click('Review')
  await see('Release complete · 1000 / 1000')
  await switchTheme('Dark')
  console.log('Configuration rollback, SQL, trace, release, safeguards and replay passed')
}
