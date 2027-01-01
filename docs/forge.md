# Benchrift Forge · The 3 AM Deployment

Open **Forge** or visit `#forge`. No account, server credentials or paid model are required. The incident is fictional. The database is real and runs inside the browser.

![Forge investigation with a highlighted customer lookup](forge.png)

## 1. Trace order 8

Select **Orders API**, **Booking** and **DuckDB** to highlight the corresponding source lines. The API loads the list once. Booking then asks the database for each customer's name separately. With 32 orders, that makes 33 calls. Engineers call this the N+1 problem. N is the number of orders and the extra one is the initial list query.

Change the order selector. Order 8 references customer 99. That customer has no record, but the order is still valid. Call 9 must preserve the order with a missing name. The trace is an illustration of the deployed loop. The benchmark runs its equivalent against the generated data.

## 2. Repair booking.sql

Choose **Replace the per-order lookup**, then **Run tests** or press Command/Ctrl + Enter. The starter uses one call but loses four orders. Check [the failing test](forge-repair.png). Try the hints before reading the answer. Mute Maya to work independently.

**Fork** copies the SQL into the other patch. Compare both drafts without overwriting your first experiment. A browser prompt protects an edited destination. Drafts and results are browser-local. Editing a patch clears its previous evidence. Focus hides the side panels and Escape restores them. The [light theme](forge-light.png) uses the same controls.

<details>
<summary>Show a working repair</summary>

~~~sql
SELECT o.id, o.amount, c.name
FROM orders AS o
LEFT JOIN customers AS c
  ON o.customer_id = c.id
ORDER BY o.id;
~~~

A left join retains every row on the left, even when the right side has no matching record. Try removing the sort. The exercise accepts a different order if the IDs, amounts and names still match.

</details>

The editor accepts one constrained SELECT over orders and customers with an equality JOIN and optional ORDER BY. Use aliases o and c or full table names. Supported join types are inner and left. Free-form programs, file access, extra statements, comments, functions and literals are outside this exercise. The displayed JavaScript is read-only. Cancel stops the disposable worker. The time limit is 30 seconds.

## 3. Benchmark the patch

[Compare the results](forge-results.png). One warm-up per design precedes three timed runs in rotating order. The middle timing is the median. It includes sending queries and reading results. Fixture setup and correctness checks sit outside the timer. Database calls are the resource measure. Browser timings can vary, especially on very small inputs.

| Orders | Deployed loop | Patch | Maya |
| ---: | --- | --- | --- |
| 32 | 33 calls | 1 call | 1 call |
| 10,000 | 10,001 projected calls, skipped | 1 call | 1 call |

Every eighth order lacks a matching customer. The larger dataset has 1,250 such orders. The checker independently reconstructs each expected value, rejects repeated IDs and verifies the output columns. Maya uses a fixed ordered left join and local feedback rules. Matching her SQL can still produce different timings.

## 4. Rehearse the flash sale

Use [Stress test](forge-stress.png) to try six conditions. At 100 base requests per second the flash sale sends 800 requests per second. Each request lists 32 orders. Eight database lanes provide 8,000 milliseconds of work each second. Allow 2 ms per call plus 0.005 ms per order. Database slowdown changes each call to 20 ms.

| Modeled metric | Loop | One join |
| --- | ---: | ---: |
| Service time | 66.16 ms | 2.16 ms |
| Capacity per second | 120 | 3,703 |
| Queued after one minute | 40,800 | 0 |

The queue starts empty. Multiply the positive difference between arrival rate and capacity by 60. Try 600 base requests per second. Even the repair leaves 65,820 requests queued. Return to 100 and accept the rehearsal. Changing traffic clears the approval. These are estimates under fixed assumptions, independent of your laptop's measured times.

## 5. Defend the change

Explain one trade-off in at least 40 characters and one monitoring lesson in at least 20. These are self-reviewed. **Simulate deploy** changes only the current branch. [Export the case study](forge-release.png) as Markdown for reading or JSON for the raw samples. Roll back to restore the original simulated call count. Export before clearing browser data.

[Runner](../src/forge/runner.ts) · [Model tests](../tests/forge.test.mjs) · [Browser journey](../tests/forge.mjs) · [PRD, pages 82–83](../output/pdf/Benchrift-PRD.pdf)

Continue to [Incident 02 · The Memory Monster](memory-monster.md).

Investigate [Incident 03 · The Cache That Lied](cache-that-lied.md).

Investigate [Incident 04 · The Million Request Challenge](million-request-challenge.md).

Investigate [Incident 05 · The Query That Killed Production](query-that-killed-production.md).

Investigate [Incident 06 · The Deadlock at Midnight](deadlock-at-midnight.md).

## 07 · The Infinite Event Loop

[Investigate a delayed payment](infinite-event-loop.md) at `#forge/loop`. Compare browser callbacks and worker benchmarks with a simulated checkout and traffic replay.

## 08 · The Connection Pool Crisis

[Trace a checkout failure](connection-pool-crisis.md) at `#forge/pool`. Investigate a hidden cause, respond to a timed case, move work across loan boundaries and compare pool designs in the Black Friday replay.

## 09 · The Ghost Bug

[Investigate a cart race](ghost-bug.md) at `#forge/ghost`. Reorder events, compare fixes, share a GH1 recording and run a million local simulations.

## 10 · The Deployment That Broke Everything

[Replay the Friday release](deployment-crisis.md). Design a CI pipeline, route traffic to a new version and investigate a payment timeout. Compare a reactive fix with a preventive one, then verify database compatibility in DuckDB before rolling back.
