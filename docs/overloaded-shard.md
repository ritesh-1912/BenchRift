# The Overloaded Shard · Phase 3.14

Asha orders a pair of shoes for ₹4,999. The store confirms her order. Half a second later, the orders page cannot find it. All three databases now look healthy. What happened?

Open **Studio → The Overloaded Shard** or visit **#studio/overloaded-shard** on your local Benchrift site.

![Asha’s order has just been confirmed on A. Group 42 is 75% copied and A has 1,075 requests waiting.](overloaded-shard.png)

## Follow the order

1. Start the incident. A **partition** is a piece of a table. A **shard** here is a database responsible for some of those pieces. The **directory** tells the store which shard to ask. The store splits a million customers into 100 groups.
2. Compare **Storage** and **Traffic**. A holds 40% of the rows but receives 1,200 of 1,800 requests each second. It can handle 800. Group 42 alone sends 500 requests per second despite holding just 1% of all rows.
3. Open **Orders** at the guided pause, 2,800 ms. Asha placed BR-1042 at 1,600 ms and A confirmed it at 2,400 ms. The copy is based on the state at 1,000 ms. It cannot include a later order by itself.
4. Choose **Next event**. At 2,900 ms the directory switches to B. A still has the order. B does not. A total of 183 confirmed writes are absent from the current owner. These include ordinary changes as well as Asha’s order.
5. Choose **Pause** in the plan, then **Run as B**. This holds new writes to the moving group while the copy runs. Asha waits longer for confirmation and her order survives.
6. Choose **Live**, then **Run as C**. Under **Migration**, step through change replay, the short write pause, verification and the switch. Return to **Orders** and use **Jump to switch**. B has the receipt. The old copy stays available until 7,800 ms.
7. Select **Compare outcomes**. Print or export the comparison before leaving. A always holds the original experiment. B and C replay a draft from the beginning. The top numbers summarize the full replay. The map and history follow the playhead.

| Guided run | Switch time | Write pause | Missing writes | P95 of completed replies |
| --- | ---: | ---: | ---: | ---: |
| A · Copy and switch | 2,900 ms | 0 ms | 183 | 810 ms |
| B · Pause writes | 3,100 ms | 2,200 ms | 0 | 710 ms |
| C · Live CDC | 4,800 ms | 200 ms | 0 | 1,510 ms |

**P95** is the time by which 95% of completed calls have received a reply. C keeps writes available longer, but the slower copy leaves a queue on A. That makes C’s P95 higher. B and C both pass the first challenge. Check **Waiting at end** alongside P95 so an unfinished backlog cannot hide behind fast replies.

## Change the plan

Drag group 42 onto a shard, or select its tile and choose **Destination**. The preview shows the projected load after a move. B gives 700, 700 and 400 requests per second. Moving to C would overload it at 900. Try **Split group** to move just 42a. A would still receive 950. Use **Merge halves** while both halves have the same owner, or **Select multiple** for several groups from one source. A preset replaces the draft.

A **shard key** is the value used to choose a home for a row. Under **Cluster**, compare a directory, consecutive ranges, hash buckets, a consistent hash ring and a hybrid that subdivides cities by customer group. The key can represent a customer group, city, signup month, plan or city plus customer ID. Changing workload or infrastructure starts unscored free play. Choose a preset to reset.

**Change data capture** (CDC) keeps a list of changes that happen during copying. The destination applies them in order. A short pause allows the final changes to arrive before the switch. Verification compares the receipt ID, customer, version, operation and value. **Dual writes** instead waits for both shards to accept each new write. Try a destination outage to see the cost of waiting for both.

Under **Faults**, pause at a chosen time, schedule a failure and run the draft. Try a worker crash at 1,800 ms with and without checkpoints. A checkpoint remembers how far the copy got. Test a duplicate delivery with repeated events allowed. Verification should block the switch. A stale router holds an old address. Blocking stale writers redirects those requests to the current owner. Try **Roll back** at 5,500 ms in the Live plan. The model reconciles new writes before returning ownership to A. Repeat at 9,000 ms. The old copy is gone.

## Five investigations

| Challenge | What to try | Evidence |
| --- | --- | --- |
| The Overloaded Shard | Move group 42 to B safely. | Finish within 8 seconds of copy start. Keep demand below 90% on each shard and serve at least 99% within 500 ms in the last three seconds. |
| The Wrong Key | A promotion sends 70% of requests to Mumbai. Try Hybrid. | Peak demand falls from 1,560 to 609 requests per second. |
| The Lost Writes | 60% of calls are writes. Compare a pause with Live. | A leaves 364 changes behind. Live verifies and switches with a 200 ms pause. |
| The Expensive Query | One in five calls requests a customer report. Try Targeted. | Asking one owner instead of three cuts report P95 from 4,210 ms to 10 ms. |
| Black Friday · The Broken Migration | Inspect the worker crash, destination outage, duplicate change, stale router and interrupted switch. | Live resumes, verifies and switches at 7,800 ms without losing a confirmed change. |

## Try a real table comparison

Open **SQL Lab**. Select 10,000, 100,000 or 1,000,000 rows. Choose Range, Hash or Region. Uncheck **Replay late change** and run. DuckDB-Wasm builds three local tables, copies the owner’s table and updates customer 1042 from revision 17 to 18 on the source. Both tables still have the same row count. Comparing every row in both directions with `EXCEPT ALL` finds one missing new version and one extra old version.

Enable replay and rerun. Both differences should reach zero. Inspect the SQL, query profile and exported measurements. Every lookup path gets one warm-up and three timed samples in rotating order. The median includes communication with the local database worker. The first run loads roughly 36 MB of same-origin database code. The disposable database closes after each experiment.

## What the model assumes

- The [placement model](../src/studio/shardPlan.ts) repeats a one-second traffic pattern. The [migration worker](../src/studio/migration.ts) processes 100 ms steps over 30 seconds. The default workload is 54,000 requests. A slot serves one request, copies up to 100 base rows or applies up to ten logged changes. A completed call adds 10 ms of service time.
- Base rows occupy fixed logical ranges of 4.8 KB per row. The model tracks individual confirmed changes for moving groups. Inserts and deletes change the history while storage estimates use the starting row count. The rollback reconciliation is instantaneous. Timing, failures and capacity are teaching assumptions.
- The [SQL experiment](../src/studio/shardSQL.ts) measures real tables in one local database. Its generated rows and layout are independent of the simulated store. Local timings cannot predict network latency or production throughput.
- [Studio](studio.md) can reuse the traffic arriving at one selected component. Its lab repeats arrival counts and assigns synthetic customer groups, including a quarter of visits to group 42. Saving stores the policy on the component. Draft moves, incident history and reports stay in the lab.
- See the [model tests](../tests/shard.test.mjs) and [browser walkthrough tests](../tests/shard.mjs) for reproducible checks.
