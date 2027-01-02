import assert from 'node:assert/strict'
export async function checkMigration(page, switchTheme, snap = async () => {}) {
  await page.setViewportSize({ width: 1360, height: 980 })
  await page.getByRole('navigation').getByRole('link', { name: 'LiveOps' }).click()
  await page.getByRole('link', { name: /08 · The Great/ }).click()
  const root = page.locator('main.mig')
  const click = (name) =>
    root.getByRole('button', { name, exact: true }).first().click({ timeout: 5000 })
  const see = (x) => root.getByText(x).first().waitFor({ timeout: 18000 })
  await see('The Great Migration')
  await see('Migration Mission Control')
  await snap('migration-control')
  await click(/04.*Stopped/)
  await click('Data Movement')
  await click('Restart 04')
  await root.getByLabel('Workers', { exact: true }).selectOption('8')
  await click('+30 s')
  await click('+30 s')
  await snap('migration-movement')
  await click('Console')
  async function sql(i, result) {
    await root.getByLabel('SQL investigation').selectOption(String(i))
    await click('Run SQL')
    await see(result)
  }
  await sql(0, /orders \| 20000 \| 20000/)
  await sql(1, /41 \| missing/)
  await sql(2, /51 \| 2/)
  await sql(3, /81 \| Mumbai \| Delhi/)
  await sql(4, /494901/)
  await sql(5, /91 \| 90001/)
  await sql(6, /111 \| pending/)
  await sql(8, /324000 \| 324000/)
  await sql(9, /case_id \| repaired/)
  await sql(7, /61 \| 499900 \| 4999/)
  await click('Integrity')
  const labels = [
    'Missing order',
    'Duplicate customer',
    '₹49.99 payment',
    'Forgotten deletion',
    'Old address',
    'Orphan payment',
    'Midnight timestamp',
    'Half transaction',
  ]
  const fixes = [
    'Replay missing key',
    'Deduplicate by ID',
    'Keep integer paise',
    'Replay tombstone',
    'Keep newest version',
    'Relink verified order',
    'Normalize to UTC',
    'Replay transaction',
  ]
  for (let i = 0; i < 8; i++) {
    await click(labels[i])
    if (i === 2) await snap('migration-integrity')
    await click(fixes[i])
  }
  await click('Run six checks')
  await see(/Six checks passed/)
  await click('Console')
  await sql(1, 'No differences')
  await click('Schema')
  await click('Expand')
  await click('Backfill')
  await click('Retire legacy readers')
  await click('Cutover')
  await root.getByLabel('Shadow reads').selectOption('20')
  await click('+5 s')
  for (let i = 0; i < 6; i++) await click('Advance reads')
  await click('Save checkpoint')
  await click('Arm reverse CDC')
  await click('Fence writer')
  await click('Promote destination')
  await see(/Destination owns writes/)
  await click('Recovery')
  await click('Pause reverse CDC')
  await see(/Resume reverse CDC in Recovery/)
  await click('+5 s')
  await click('+5 s')
  await click('Safe rollback')
  await see(/Rollback blocked/)
  await switchTheme('Light')
  await snap('migration-rollback')
  await click('Resume reverse CDC')
  await click('+5 s')
  await click('+5 s')
  await click('Verify source')
  await click('Fence writer')
  await click('Safe rollback')
  await click('Patch query')
  await click('+5 s')
  await click('Cutover')
  for (let i = 0; i < 6; i++) await click('Advance reads')
  await click('Fence writer')
  await click('Promote destination')
  await click('Rehearsal')
  await click('Run all ten')
  await see('10 / 10 passed')
  await snap('migration-drills')
  await click('Review')
  await see('Migration complete · 1000 / 1000')
  await click('Save comparison')
  const dl = page.waitForEvent('download')
  await click('Replay JSON')
  assert.equal((await dl).suggestedFilename(), 'inc-1057.json')
  await click('Reset shift')
  await click('Review')
  await click('Restore comparison')
  await click('Review')
  await see('Migration complete · 1000 / 1000')
  await switchTheme('Dark')
  console.log('Migration SQL, rollback trap, recovery, final cutover and replay passed')
}
