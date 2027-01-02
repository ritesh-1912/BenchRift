# LiveOps 02 · The Black Box

Open **LiveOps → 02 · The Black Box** or use `#liveops/black-box`. Start in Guided with seed 1050. The clock opens paused at 09:17:00, one minute into the replay. Use the same seed to compare decisions against the same customers.

![Reality Lens comparing reported and actual order success](black-lens.png)

## Investigate the complaint

Nina has receipts from customers who cannot see their orders. The dashboard reports 100% order success. Look at **Data age**. A seven-minute-old observation cannot tell you whether checkout works right now.

Follow the six clues in any order. Keep the clock paused to reproduce the reference figures.

1. **Frozen dashboard** — Compare the last update with the 15-second freshness target. Stripes mark periods where the dashboard kept an old value. Record the evidence.
2. **Missing logs** — The order service saw errors. The collector filtered them out. Compare the local and central records and save the clue.
3. **Perfect traces** — A trace follows one request. When failed requests have no chance of selection, every retained trace looks successful. Record this gap.
4. **Misleading average** — Select P99 and record the result. This is the latency at or below which 99% of requests finished. The average hides a group waiting 2,840 ms.
5. **Follow the money** — Run the audit. DuckDB checks successful payments for a corresponding order or refund. The first audit finds 2,127 gaps out of 18,270 charges. At ₹499 each, that is ₹1,061,373 awaiting resolution. The exposure is a cumulative figure. The 83.1% success rate is for the current second.
6. **Silent alert** — Test the original dashboard rule. Then choose unmatched payments above zero for ten consecutive samples. Keep Critical and On call selected. Install the tested rule. It fires at 09:16:29, nine seconds after the first failing sample.

The ledger audit plus three other clues unlock **Reality**. Drag the divider across the chart. Select **Evidence** and choose a clue to follow the connection between tools.

## Recover safely

1. Save a branch before changing anything. Open **Recovery** and test a hypothesis. Order writes take 1,200 ms while the service allows 800 ms. The separate telemetry problem hides these failures.
2. Select **Restore deadline** and **Execute**. The previous 1,600 ms limit protects future orders. If you paused payment capture, resume it. Pausing turns shoppers away.
3. Go back to **Follow the money**. Select **Reconcile payments**. The simulator assumes every fifth affected shopper requested a refund. DuckDB restores 1,702 orders and records 425 refunds. It repeats the transaction to check that retries do not duplicate work. Run the audit again to verify zero gaps.
4. In **Telemetry**, preview the balanced policy and apply it. It costs 214 simulated credits. Try the customer ID label separately to see why tracking every customer as a separate metric can overwhelm the collector.
5. Advance twice by 20 seconds. A passing synthetic purchase must arrive before the 20-second healthy period can complete. At 09:17:40 the reference plan scores 979/1000.
6. In **Review**, export the Markdown report and evidence JSON. Compare the final outcomes of your saved plans. Rewind, act earlier and check how many shoppers benefit. A new decision replaces later events on the current timeline.

## Scope and limits

The four-minute replay groups requests by second. The chart clips values below 70%. The alert test uses the full untreated replay. Guided, Independent and Nightmare allow 750, 500 and 350 credits respectively. Independent varies the deadline with the seed. Nightmare adds traffic bursts and a higher write failure rate.

The terminal, services, costs, payments and guidance are simulated locally. The SQL audit and repair run on disposable DuckDB tables in a browser worker. Timelines are saved in this browser, including up to four comparisons. Changing difficulty or seed clears comparisons after confirmation.

[Simulation model](../src/liveops/black/model.ts) · [SQL audit](../src/liveops/black/ledger.ts) · [Acceptance tests](../tests/black-box.test.mjs)
