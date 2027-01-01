# The Deadlock at Midnight

Open **Forge → 06 · The Deadlock at Midnight** or visit `#forge/deadlock`. Nexa has 487 blocked sessions, a full 500-connection pool and just 24% database CPU use. Waiting takes little CPU. Follow the owners before deciding whether extra capacity would help.

![Lock Universe showing the cycle between three transactions](lock-universe.png)

## Try the five investigations

1. **Wallet.** Run DuckDB with a failure after the debit. The first attempt leaves ₹8,000 with the customer and ₹5,000 with the merchant. Turn on Use transaction and run again. ROLLBACK restores ₹10,000 and ₹5,000. The retry commits ₹8,000 and ₹7,000. A repeated request sees receipt 4827 and skips the debit. Try Low balance to see the check reject insufficient funds. Return to the protected failure experiment for the badge.
2. **One seat.** Interleave the four turns of each buyer. They can both read one available seat and both confirm. Try Conditional update. The database changes the row only while inventory is positive. Inspect the two sequential DuckDB claims saved with the wallet test. Compare the simulated overlapping turns using the other strategies. Drag a turn or select Earlier and Later. A blocked turn resumes after the owner finishes. The bounded example uses a zero wait budget.
3. **Detective.** Rewind and advance one operation at a time. A needs B’s seat, B needs C’s coupon and C needs A’s wallet. At 60 ms the dependency closes. Open the registry, inspect a passport, submit Circular dependency and step through the graph search. Compare victim rules. Leave Retry whole transaction on and release a victim. With Youngest, C rolls back at 70 ms. B commits, A commits, then C retries and commits at 150 ms. Select a node and use arrow keys to reposition it. Tidy restores the layout.
4. **Isolation.** Compare each anomaly under all four levels. Record a protective choice for each. Move through the versions in the vault. This teaching model allows dirty reads at Read uncommitted, changing values at Read committed and phantom rows under Repeatable read. The doctors’ example requires serializable execution under these assumptions. Real engines vary, particularly for snapshots and phantom protection.
5. **Live sale.** Run the original incident, then try Maya’s configuration. Keep the payment receipt and retry budget. Change only lock ordering to Opposite orders. Both protected designs complete every eligible booking. Explain what changes in the number of rollbacks. Pass the five interview questions and write a reflection of at least 40 characters for a case study.

## Build a puzzle

Open Free play. Choose two to five transactions. Set two lock requests per transaction. S allows other readers. X requires sole access. Repeating a resource with S then X asks for an upgrade. Add up to 30 preferred turns, followed by automatic round-robin scheduling. A turn tries the next operation. A blocked turn cannot skip the required lock. Consistent ordering merges duplicate requests at the strongest mode and takes resources in ascending order.

| Puzzle code | Experiment |
| --- | --- |
| `DL1-01.12.20--0` | Reproduce the opening three-way cycle. |
| `DL1-01.12.20--1` | Order the same requests consistently. |
| `DL1-01.10-000-0` | Let A finish before B requests anything. |
| `DL1-50.50--0` | Both readers try to upgrade a shared wallet lock. |
| `DL1-01.10.23.32--0` | Resolve two independent cycles. Both victims retry after the cycles clear. |
| `DL1-01.12.23.34.40--0` | Break a five-way cycle by reversing one pair. |

Each digit from 0 through 4 identifies an exclusive request for the wallet, seat, coupon, merchant or payment. Add 5 for shared mode. The final flag enables ordering. Codes carry only the starting lock puzzle. They exclude scores, notes, sale policies and proof. Save branch keeps the schedule, position, recovery choices and sale policy locally. Free play edits a temporary copy. Campaign progress uses IndexedDB when available.

## Why the graph works

Each arrow points from a waiter to a conflicting owner. Tarjan’s depth-first search groups transactions that can reach each other. A group of two or more is a cycle in this model. A transaction queued behind the group may also be blocked, but aborting that bystander will not break the cycle. The simulator uses row-level shared and exclusive locks. The separate compatibility exercise illustrates intention modes on a table.

The victim choices compare fixture age, undo work, priority, affected rows or a weighted cost. Weighted cost adds work, 20 times priority and one quarter of the row count. Starvation awareness adds 30 units for each previous abort. These policies illustrate trade-offs and do not describe a particular production database.

## Reproduce the midnight sale

The Speed battle uses 100 ms cohorts over 120 seconds. The sale applies a separate reference lock pattern and the control desk settings. Changing an arbitrary Free play graph does not change demand. A reporting query and pool pressure temporarily reduce service capacity. Opposite ordering introduces cycles during the surge. Graph detection aborts one victim per cycle. Timeout-only recovery models three aborted participants. At 90 seconds, 12 uncertain confirmations test the receipt guard.

| Policy | Completed | Cycles | Rollbacks | P95 wait |
| --- | ---: | ---: | ---: | ---: |
| Original | 54,865 | 980 | 298,988 | 682 ms |
| Maya with opposite order | 101,500 | 980 | 980 | 28 ms |
| Maya with consistent order | 101,500 | 0 | 0 | 28 ms |

A retry adds an attempt, never an original booking. Multiple rollbacks per original are possible. P95 estimates the wait at or below which 95% of successful requests finish waiting. Rollback rate divides rollbacks by attempts. Recovery measures residual capacity pressure after demand falls at 100 seconds. Exhaustion means a request ran out of retries or time.

All six battles require zero duplicate charges, double bookings, lost money, unresolved cycles and exhausted requests. They require at least 99.9% completion, p95 below 250 ms, rollback rate below 2% and recovery under 30 seconds. Speed favors short waits. Throughput penalizes peak retries and rollback rate. Correctness ranks safe designs by wait. Efficiency weighs rollback work and pool size. Resilience rewards recovery. Blind adds a surprise burst.

## Evidence and limits

The [wallet worker](../src/forge/deadlock/wallet.ts) executes controlled DuckDB-Wasm statements on disposable data. The interruption is injected by the app. The receipt check demonstrates sequential duplicate suppression. The two conditional seat updates are sequential. Concurrent booking, lock timing, isolation and [production traffic](../src/forge/deadlock/sale.ts) are local teaching models. The incident does not measure persistent crash recovery or real payment processing.

Export Markdown, JSON, a wait-for SVG or a printable report. Maya uses local rules. No account or external API is required. See [lock scheduling](../src/forge/deadlock/locks.ts), [model tests](../tests/deadlock-forge.test.mjs), [browser checks](../tests/deadlock-forge.mjs) and [PRD pages 92–93](../output/pdf/Benchrift-PRD.pdf).
