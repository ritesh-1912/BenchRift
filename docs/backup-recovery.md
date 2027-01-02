# The Backup That Never Worked

**LiveOps 09 · INC-1058 · Phase 3.58**

Open **LiveOps → 09 · The Backup That Never Worked** or use `#liveops/backup`. Start in Guided mode. Keep playback paused between steps. The top clock advances the incident. The cursor inside the chart selects a historical version of the database.

![Time Machine showing the sudden drop in database integrity](backup-time.png)

## Two clocks and two sets of orders

At 02:17 UTC, Nexa reports damaged balances. Replication has already copied the damage. All 30 backup jobs reported success, but nobody has proven a restore in 187 days.

The first set of orders was placed before the alert. Its history needs reconstruction. New requests arriving during recovery go into a separate queue. Restoring a file cannot address both problems by itself.

## Guided recovery

1. **Contain the damage.** Under the transaction explorer, select **Isolate production**, **Queue requests** and **Stop replication**. Keeping writes disabled without a queue turns customers away.
2. **Inspect the chain.** Open Backup Vault. Select **B4** and follow the arrows. The file depends on B6, which is missing. Choose **B2**, a differential backup that needs only B3, its full base. A differential holds changes since the full base. An incremental holds changes since the last link.
3. **Choose a time.** Return to Time Machine. Pin a comparison on the damaged side. Select the refund at **02:14:59**, one second before the maintenance job, and choose **Use 02:14:59**. A later version already contains the damage.
4. **Restore into isolation.** In Restore Lab choose eight workers, 4 GB/s, 800 GB disk and 60× log replay. Click **Start restore** and **Advance to completion**. Copying 766 GB takes 192 seconds and replaying the logs takes 15 more. At 207 seconds, 8,280 new requests are queued and 18,420 earlier orders still need recovery.
5. **Try a blind replay.** In Rescue choose **Replay selected events** without protections. In Integrity run eight SQL checks and try to verify. Expect 84 duplicate payments, 12 payments without a parent order, 248 missing refunds and the original damage. Try advancing traffic. The rollout stays locked.
6. **Rescue legitimate events.** In Rescue enable all five protections, then replay. Each attempt rebuilds from the same isolated baseline. Open Integrity, run the SQL checks again and select **Verify recovery**. All eight results should be zero. If the original snapshot was damaged, discard the sandbox and choose an earlier point first.
7. **Reopen in stages.** In Rollout advance through 1%, 10%, 30%, 60% and 100%. The queue drains at full release. Stopping midway discards the sandbox and preserves pending requests.
8. **Test prevention.** In Game Day try daily full copies, five-minute increments, five-second logs, 30 days of retention, two regions, daily restore tests, immutable copies and hot standby. Keep the restore settings above. Choose **Run all ten** and **Simulate year**. Expect 40 of 40 incidents and 1,000 points. In Review save the comparison before changing your plan.

## Experiments to try

- Change only the log interval. The recovery point objective (RPO) is the acceptable amount of recent history at risk. Compare the plan estimate with the 30-second objective.
- Reduce bandwidth. The recovery time objective (RTO) is how long service can stay down. Guided allows 20 minutes, Independent 10 and Nightmare 5.
- In harder modes, investigate missing receipt sequences and regional availability. In Nightmare, look for two maintenance events.
- Export the JSON replay, CSV decisions, Markdown report or SVG summary. Rewinding and acting replaces future decisions. Changing difficulty starts a new shift. Saved shifts and comparisons stay in this browser.

## Model and evidence

The synthetic journal processes individual order, payment, refund and retry events. DuckDB-Wasm runs eight queries on temporary tables built from the resulting counts. The balance damage is one summarized batch. The queries verify the fixture and do not constitute independent production evidence.

Transfer speed, storage, queued traffic, instantaneous final queue release and INR costs are simulated. The year runs a deterministic rotation of ten failure types every ninth day, with variable recovery durations. It is a comparison exercise, not a reliability forecast. No cloud database or API key is needed.

Run `npm test` for the [engine tests](../tests/backup-live.test.mjs). The [browser walkthrough](../tests/backup-live.mjs) covers SQL, blocked rollout, recovery, the annual plan and restored comparisons.
