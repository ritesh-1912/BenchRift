# Chapter 08 — The Hundred Million Club

Can every booking succeed while fans still have a terrible experience? Try the two designs below. Both finish every request, but one makes people wait up to 36 seconds in the model.

Open **Career → Quick Start · Chapter 08**, or continue after promotion in [Going Global](going-global.md). Quick Start uses examples. A continued career inherits operating costs, debt, capacity and partner context. Time Machine identifies saved chapters and examples. It uses representative service mixes to compare earlier fleets under the same festival traffic.

[Time Machine](command-history.png) · [Capacity](command-capacity.png) · [SQL evidence](command-sql.png) · [Costs](command-cost.png) · [Teams](command-teams.png)

![Nexa Command at peak traffic](nexa-command.png)

## Five releases in one engineering year

Choose **Explore Nexa Command**. Start in Guided mode for prompts or try Professional and Expert for less help. Use the architecture levels to move from the company to a single request. Select a release check to investigate it. Press **Launch milestone** after each of the first four experiments. Keep the replay at the start while configuring a baseline.

1. **60M · The Capacity Ceiling.** At the eventual 100M target, 30% active users × 3 sessions × 40 calls yields 3.6 billion daily requests. Divide by 86,400 seconds and multiply by 20 for a busy period. A server handling 5,000 requests per second at 70% utilization has room for 3,500. Round up to **239** servers. Enter that estimate, then choose **Apply festival capacity**. A special event needs extra headroom, so plan 300 regular and 1,400 temporary servers.
2. **70M · The Billion Record Problem.** A shard holds part of a database. Choose **Distribute festival writes** to spread work across 24 shards and use 40 workers for receipts. Run **Benchmark three queries**. DuckDB runs locally on 200,000 sample bookings. Fetch every column, then just two columns, then the same two from a prepared recent subset. Compare the same 101 bookings totaling 302,000. Each timing includes transfer and decoding and excludes table creation. Repeat before drawing conclusions.
3. **80M · The Cost of Success.** Pin the current design, then **Apply balanced savings**. Archive 70%, target 94% cache hits, retain 30% of logs, use two replicas and reserve baseline capacity. Keep backups. Check that monthly credits per customer fall below your inherited rate. The chapter budget is two million fictional credits.
4. **90M · The Organization That Broke Itself.** Move two engineers from Search to Reliability. Give services owners, automate releases, test agreements between services and rotate on-call duty. Spend six sprints on debt cleanup. Choose **Rehearse Friday** and **Roll back payments**. This brings Reliability to 14 people within a total staff of 140.
5. **100M · The Hundred Millionth Customer.** In the [War Room](command-war.png), enable the waiting room, isolate payments, reuse charge keys, enforce quotas, automate rollback, route to standby, fence stale replicas, monitor independently and reconcile after recovery. Leave **Atomic seat claim** off. Step through [Anaya’s booking](command-anaya.png). When the seat fails, investigate from the start, enable the single-owner claim and run all ten steps again. Choose **Welcome customer 100M**.

## Reproduce the queue experiment

During the fifth release, rewind to zero before each change. Pin up to three plans. Edits apply from the cursor and replace later edits. A fix at minute 19 cannot undo a duplicate charge at minute 7. The clock covers 20 minutes in five-second batches. At 15 minutes demand peaks at ten million requests per second.

| Quick Start with all protections | Monthly credits | Largest queue | Longest wait | Success | Satisfaction |
| --- | ---: | ---: | ---: | ---: | ---: |
| 16 shards × 3 replicas | 1,611,624 | 259,290,000 | 36 s | 100% | 62% |
| 24 shards × 2 replicas | 1,611,624 | 0 | 0 s | 100% | 98% |

Both use 48 shard copies. More shards allow more simultaneous writes here. Both queues empty by the end, so success alone hides the difference. With 24 shards, peak modeled P95 is 150 ms and P99 is 263 ms. Those estimates describe processing at the 95th and 99th percentiles. Inspect waiting time separately. Recovery takes 30 seconds. The replay admits 5,913,540,000 requests and counts 280,090,000 excess partner attempts separately.

## Defend the release

[Challenge Maya](command-battle.png) to search 36 combinations in a background worker. Compare balanced, speed, efficiency, reliability, recovery or blind results. Unsafe or unaffordable runs cannot receive a passing rank. The search covers a fixed set of options and cannot guarantee a global optimum.

Answer the five [reviewers](command-defense.png) and explain a trade-off in at least 60 characters. Aim for 85/100. Performance and customer outcomes contribute up to 25 points. The reflection is self-reviewed. Export JSON, Markdown or SVG, or use Print to save a PDF. Quick Start examples stay labeled. Chief Architect unlocks **Infinite** for independent scenarios and shareable CX8 challenge codes.

Everything runs in the browser. Only the SQL timings measure local database work. Traffic, outages, costs, team performance, promotion and customer outcomes are fictional. No real tickets or payments are created.

[Simulation](../src/career/command/engine.ts) · [Regression tests](../tests/command.test.mjs) · [PRD, pages 80–81](../output/pdf/Benchrift-PRD.pdf)
