# The Query That Killed Production

Open **Forge → 05 · The Query That Killed Production** or visit `#forge/query`. Nexa’s latest release makes a database call for every customer on an order page. At 09:42 all 500 modeled connections are busy. Keep all the orders and reduce the work.

![Query Universe showing the original connection bottleneck](query-universe.png)

## A first investigation

1. **Count the trips.** Select N+1 and run SQL. One call fetches 1,000 orders. The other 1,000 calls look up names. Parallel × 8 puts up to eight lookups in flight on the same worker and connection. It still does the same work. Batch makes two calls. Left join makes one. Try Inner join and find the first incorrect row. Every 47th order is a guest order. Returning 1,000 rows does not guarantee they are the right 1,000.
2. **Test an index.** Compare Table scan, Customer index and Two indexes. An index is a directory that costs work to maintain. Read the access path DuckDB chose. Compare several runs of the lookup and the 1,000-row insert. Inserts roll back and the lab removes experimental indexes before the next run.
3. **Inspect the plan.** Compare Sort all with Top ten. Both should find the same ten customers. Count instead ranks order counts instead of spend. Open Query X-Ray and select GROUP BY in the editor. Look for a grouping operation. Click an operator to inspect its details. Follow SQL selection restores automatic highlighting. The mapping is a teaching aid. Check Raw plan for the full profile.
4. **Move a page boundary.** Insert or delete an order before the next page. Offset counts positions, which can move. A timestamp alone misses ties. Composite cursor stores both time and a unique ID. Verify 20 consecutive orders and a second boundary. Unchanged lets you see why a fragile approach may initially appear correct.
5. **Defend a release.** Deploy and replay the simulated sale. Scrub to a spike or play at 10×. Inspect CPU load, connections and response times. Try six scoring modes. Complete five interview questions and describe a trade-off in at least 40 characters. Export Markdown with raw plans, JSON with evidence and replay frames, an SVG architecture sketch or a printable report.

## Repeat the experiment

Save a branch before changing the design. Restore it to revisit its settings. Local runs retain recent measurements and protect the currently selected evidence. Selecting an earlier run restores its settings and measurement. The campaign saves in browser storage. Free play starts from a temporary copy. Paste a scenario code in Free play to change settings without importing results. Re-run any missing checks.

| Design | Scenario code | Calls per page | Simulated p95 |
| --- | --- | ---: | ---: |
| Original | `QP1-0-0-0-0-10000-0-50-0` | 1,001 | 12,800 ms |
| Batch | `QP1-2-1-1-2-10000-0-50-0` | 2 | 77 ms |
| Left join | `QP1-4-1-1-2-10000-0-50-0` | 1 | 84 ms |

These are Balanced mode results at 10,000 orders. The model assigns a lower processing cost to a batch than to a join. Your local SQL timings can reverse that ranking. The p95 value is the 95th percentile of the 121 modeled one-second samples.

## Measurement boundaries

- The [guided editor](../src/forge/query/model.ts) matches supported SQL patterns with flexible whitespace and case. Only built-in statements run. Use the buttons to see valid forms. Parallel and sequential lookups use identical SQL with different scheduling.
- The [database worker](../src/forge/query/engine.ts) runs DuckDB-Wasm locally. Data scale chooses 1,000 to 1 million orders. At 500,000 orders the fixture also has 100,000 customers, 50,000 products, 500,000 payments and a million order items. The exercises query orders and customers. No live database is contacted.
- The measured duration includes query execution, browser communication and result handling. Generation, index creation, write testing, verification and profiling are separate. The results pane previews up to 20 rows. The full sort transfers extra rows before selecting ten. The plan profiles the first read for multi-call strategies. Operator times come from another profiling pass and need not sum to the displayed duration.
- One worker serves repeated experiments at a scale. Cancelling a run or leaving the incident releases it. Choose a small scale on memory-limited devices. Local SQL timings vary with hardware, caches and concurrent work. DuckDB plans do not predict a transactional database’s production behavior.
- The [sale model](../src/forge/query/model.ts) uses fixed service costs, 24 bytes per indexed order per index, a 500-connection ceiling and a 12.8 s timeout. Payment failures and queue recovery are illustrative. The score requires matching evidence for every repair, at most five calls, p95 under 300 ms, at least 99.9% payment success, at most 24 MiB of index storage and recovery within 30 seconds.
- Balanced rewards latency, fewer indexes and fewer calls. Speed favors response time. Efficiency weighs storage and calls. Write-heavy increases inserts. Scale increases work per query. Blind reveals an extra surge after deployment. Maya uses deterministic rules and a reference design. No keys or paid services are needed.

Run `npm test` for [model checks](../tests/query-forge.test.mjs) and `npm run test:browser` for the [browser journey](../tests/query-forge.mjs). See the [product requirements](../output/pdf/Benchrift-PRD.pdf) on pages 90–91.
