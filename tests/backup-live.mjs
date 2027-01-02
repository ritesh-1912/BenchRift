import assert from 'node:assert/strict'
export async function checkBackup(page, switchTheme, snap = async () => {}) {
  await page.setViewportSize({ width: 1360, height: 980 })
  await page.getByRole('navigation').getByRole('link', { name: 'LiveOps' }).click()
  await page.getByRole('link', { name: /09 · The Backup/ }).click()
  const root = page.locator('main.bk')
  const click = (name) =>
    root.getByRole('button', { name, exact: true }).first().click({ timeout: 5000 })
  const see = (x) => root.getByText(x).first().waitFor({ timeout: 16000 })
  const choose = (label, v) => root.getByLabel(label, { exact: true }).selectOption(String(v))
  await see('Recovery Time Machine')
  await snap('backup-time')
  for (const x of [
    'Isolate production',
    'Queue requests',
    'Stop replication',
    'Pin comparison',
    /02:14:59.*Refund/,
    'Use 02:14:59',
    'Backup Vault',
    /^B4\s*Incremental/,
  ])
    await click(x)
  await see('File missing')
  await snap('backup-vault')
  await click(/^B2\s*Differential/)
  await click('Restore Lab')
  await choose('Restore workers', 8)
  await choose('Bandwidth · GB/s', 4)
  await click('Start restore')
  await click('Advance to completion')
  await see(/18,420 valid orders missing/)
  await click('Rescue')
  await click('Replay selected events')
  await click('Integrity')
  async function checkSql(result) {
    await click('Run eight SQL checks')
    await root.getByRole('button', { name: 'Run eight SQL checks' }).waitFor({ timeout: 25000 })
    console.log(await root.locator('p[role=status]').textContent())
    await see(result)
    await click('Verify recovery')
  }
  await checkSql('SQL · differences found')
  await see(/Verification failed/)
  await click('Rollout')
  await click('Advance traffic')
  await see(/Rollout blocked/)
  await click('Rescue')
  for (const x of [
    'Exclude maintenance writes',
    'Deduplicate by event ID',
    'Restore parent orders first',
    'Confirm refunds against ledger',
    'Fill log gaps from receipts',
    'Replay selected events',
    'Integrity',
  ])
    await click(x)
  await checkSql('SQL · all clear')
  await see(/Eight checks passed/)
  await switchTheme('Light')
  await snap('backup-integrity')
  await click('Rollout')
  for (let i = 0; i < 5; i++) await click('Advance traffic')
  await see(/Service restored. Queued/)
  await click('Game Day')
  for (const [label, v] of [
    ['Full every · days', 1],
    ['Incremental · minutes', 5],
    ['Log interval · seconds', 5],
    ['Retention · days', 30],
    ['Regions', 2],
    ['Restore test · days', 1],
    ['Immutable copies', 1],
    ['Standby', 2],
  ])
    await choose(label, v)
  await click('Run all ten')
  await click('Simulate year')
  await see(/40 \/ 40 incidents passed/)
  await snap('backup-strategy')
  await click('Review')
  await see('Recovery complete · 1000 / 1000')
  await click('Save comparison')
  const dl = page.waitForEvent('download')
  await click('Replay JSON')
  assert.equal((await dl).suggestedFilename(), 'inc-1058.json')
  await click('Reset shift')
  await click('Review')
  await click('Restore comparison')
  await click('Review')
  await see('Recovery complete · 1000 / 1000')
  await switchTheme('Dark')
  console.log('Backup chain, SQL, rescue, drills, exports and replay passed')
}
