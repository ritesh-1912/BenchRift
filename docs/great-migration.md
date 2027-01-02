# The Great Migration

**LiveOps 08 · INC-1057 · Phase 3.57**

Open **LiveOps → 08 · The Great Migration** or visit `#liveops/migration`. Start in Guided mode with time paused. Your job is to keep orders flowing while moving Nexa to a new database.

![Mission Control shows the original writer, destination follower and stopped partition 04](migration-control.png)

## Why the progress bar can fool you

The snapshot is a photograph of the database when copying began. Change data capture (CDC) is a list of edits made since then. Even a perfect photograph goes out of date as customers buy things. Check both the snapshot and the pending changes.

1. **Find the stalled worker.** Select partition 04 in Mission Control. In Data Movement choose **Restart 04** and set **Workers** to 8. Keep the other defaults. The original copy lacks 11,000 rows and the stream has another 144,000 changes waiting.
2. **Catch up.** Click **+30 s** twice. Eight workers process 6,000 changes each second while 3,000 new changes arrive. The queue falls to 54,000 after 30 seconds and empties after 48. Four workers only keep pace.
3. **Find the lie.** In Console run **Row counts** and then **Key sets**. Both databases have 20,000 sample orders. Order 41 is missing and deleted order 71 has come back. Try **Payment mapping** to find a payment copied as 4,999 paise instead of 499,900.
4. **Repair the data.** In Integrity open each of the eight cases and apply its repair. Run **Run six checks**. Repeat the key comparison in Console. It should return no differences.
5. **Keep older code working.** In Schema choose **Expand**, **Backfill** and **Retire legacy readers**. These steps add the new fields, fill existing records and stop older clients from depending on the old layout. Keep the old columns through the rollback window.
6. **Test the destination.** In Cutover set **Shadow reads** to 20% and advance five seconds. A shadow read compares both answers while customers still see the original. Click **Advance reads** six times to move through 1%, 5%, 10%, 25%, 50% and 100%. The source still owns writes.
7. **Switch writers.** Save a checkpoint and arm reverse CDC so changes can travel back after the switch. Select **Fence writer** and **Promote destination** while paused. A fence briefly queues incoming writes so only one database can accept them. If you wait five seconds, the original writer resumes.

## The rollback trap

In Recovery pause reverse CDC and advance ten seconds. A slow query pushes P95 latency to 820 ms. That means about 95% of reads finish within 820 ms. Try **Safe rollback**. The old database is missing 30,000 changes. A backup taken before those orders arrived cannot contain them.

Resume reverse CDC and advance ten seconds. At zero pending changes choose **Verify source**, **Fence writer**, **Safe rollback** and **Patch query**. Recovery took ten seconds from the alert. The goal is at most 60 seconds (RTO) with zero acknowledged writes lost (RPO).

Advance five seconds for fresh shadow reads. Repeat the six read stages, fence and promote again. In Rehearsal choose **Run all ten**. At T+90, both positions should be 414,000. Review should show **1,000 / 1,000**. Save a comparison before rewinding. A new action after rewind replaces the later decisions.

## Try another path

- In Customers, compare an immediate follower read with a read from the writer while the queue is growing. Which one can show an old address?
- Disable deduplication and inject a duplicate batch. Clear the fault, restore protection and repair the duplicate before running checks again.
- Repeat in Nightmare mode. Look for a second stopped partition and another failure during the slowdown. Rehearsals run isolated one-minute queue simulations and check the protections you selected.

## What runs locally

The 680 GB, 55-million-row migration, latency, costs, routing and clock are deterministic models. The planner compares strategies. The guided incident follows CDC. No production data moves. DuckDB-Wasm runs real SQL against disposable synthetic tables derived from your repairs. The six simulator checks use the case state, so the SQL exercises are optional. The time limit is 30 simulated minutes. Removing legacy columns belongs after the rollback window.

Run `npm test` for the [engine tests](../tests/migration-live.test.mjs). The [browser walkthrough](../tests/migration-live.mjs) exercises all ten SQL queries, rollback, recovery and local replay.
