# LiveOps 03 · The Database Is Full

Open **LiveOps → 03 · The Database Is Full** or visit `#liveops/storage` on a running copy of Benchrift. The shift starts paused at 20:49. The sale begins at 21:00 and the comparison ends at 21:30.

## First investigation

Choose Guided with seed 1052. The seed repeats the same number of shoppers on each replay. The volume has 101 GB free. Click **Growth** and **Audit growth**. Orders occupy the most space, but debug logs grow fastest. Logs, retained transaction history and temporary files add 8.5 of the 9.2 GB per minute. Divide the free space by the growth rate to estimate the time left. The countdown assumes a constant rate. The forecast includes scheduled jobs and the sale.

![Storage Atlas showing the opening allocation and disk forecast](storage-atlas.png)

Select a block for context. In SQL lab, compare growth, historical order counts and index usage. Check the campaign index before and after the sale. Seasonal traffic can make an apparently unused index important.

## Repeat the verified recovery

Keep the clock paused until the work is scheduled.

1. **Logs & WAL** — Inspect WAL, keep errors, rotate logs and start replica catch-up. WAL is the history a database uses to replay changes after a failure. Replica C still needs those changes. Catching up allows the simulator to recycle older segments safely.
2. **Planner** — Start the default Cancel report task immediately. Select Vacuum, enter a one-minute delay and schedule it. The report holds an old view of the rows and creates temporary files. Ending it frees files and lets vacuum reclaim slots for future inserts. The database file still occupies space on disk.
3. **Archive** — Select 2022 and Warm. Check Omit order 42, then copy the partition. The primary still holds every record. Try dragging a future start in Planner on a separate branch. When total disk demand exceeds 100%, simultaneous jobs progress more slowly.
4. **Advance to 21:02:20** — Set the replay slider to tick 80. Each tick is ten seconds. Test the restore. The copy has 2,199 rows instead of 2,200. Release stays disabled. Recopy and verify, then release the partition. DuckDB compares complete rows in both directions, including duplicates. The verified source release frees 110 simulated GB.
5. **Time Machine** — Enable prevention. Compare 30 days with a year. The daily model assumes a smaller sustained workload after the incident and a weekly spike. Change the amount archived each day and the expansion threshold. Projected expansion costs are separate from the on-call budget.
6. **Review** — Save a branch, advance to End shift and check every requirement. Export the report, storage audit and replay JSON. A replay opens at shift end. Its decisions can be inspected with the clock. The audit includes the selected long-term assumptions.

| Guided result | At 21:30 |
| --- | ---: |
| Free volume space | 666.2 GB |
| Reusable space inside the database | 123.4 GB |
| Paid orders recorded | 190,130 |
| Outstanding receipt gaps | 0 |
| Shift cost | 90 credits |
| Review score | 1,000 / 1,000 |

The free and reusable counters answer different questions. Only free volume space can be used directly by other files. Reusable slots can absorb new order rows without growing the orders file.

## Try the full-disk emergency

Save the working branch. Rewind and choose **Emergency → Queue orders** at the start. This replaces the earlier plan. Advance to 21:04. The queue holds at most 12,000 uncharged orders. Excess shoppers leave. Compare that with direct checkout, where charging before a failed write leaves a receipt gap.

To recover, stop debug growth, cancel the report and rotate expired logs. Allow time for queued orders to drain. Reconcile receipts after disk writes resume, then resume checkout. Run reconciliation twice and compare the counters. Each outstanding payment receives one order. Finish the other safety checks, including replica repair, maintenance and verified archiving. Use Review to restore the saved branch.

## Scope and assumptions

The volume, rates, compression, latency, costs, terminal, transaction logs, page maintenance and locking are simplified local models. Only 2022 and 2023 meet the fictional retention policy. One historical partition and one expansion are available per replay. The storage simulation uses compact numbers. DuckDB runs real queries on temporary synthetic tables in a browser worker. The archive represents 20 sample rows per GB. No production server, cloud account or actual multi-terabyte volume is involved.

Independent and Nightmare reduce initial headroom, slow expansion and lower the credit limit. Nightmare forces an incomplete first copy. A required WAL deletion makes a branch unsafe even when the volume has space. Rewind to a point before that action or restore a safe branch.

[Storage model](../src/liveops/storage/model.ts) · [SQL and test restore](../src/liveops/storage/sql.ts) · [Reproducible acceptance checks](../tests/storage-live.test.mjs)
