# Chapter 05 · The Breaking Point

Nexa has one million customers. A few buyers wait eight seconds for payment while everyone else checks out almost instantly. Your job as Tech Lead is to find those buyers, keep them from paying twice and grow to five million registrations.

Open **Career → Continue to Chapter 05** after promotion in [Growing Pains](growing-pains.md). Your fleet, spending, technical debt, database layout and selected safeguards affect the replay. **Quick Start · Chapter 05** gives you a practice company. Use **Resume Chapter 05** on its saved branch to return.

![Mission Control at the first slow payment](breaking-point.png)

## Investigate before changing anything

Choose Guided for Maya’s prompts, Professional for less help or Expert to investigate independently. Use **Jump** to change tools and **Focus** to make room for the replay.

1. Use **Traces** and select the log time below. A log says what happened. A trace shows the steps one request took.
2. Pin the log and affected trace at the same time. Choose the root cause. The healthy reference is available for comparison.
3. **Rewind** before changing the design. A change starts at the selected time and replaces later edits. Earlier failed requests still count. Pin up to two timelines in **Compare** before experimenting.
4. Check the full replay results. Select an unmet check to open its tool. Resolve each incident to keep the repaired configuration for the next one.

| Incident | Inspect | Trigger | Registration target |
| --- | --- | --- | ---: |
| The Invisible Enemy | 01:30 | Payment delay | 1,500,000 |
| The Domino Collapse | 02:00 | Retry storm | 2,000,000 |
| The Last Available Seat | 03:00 | Seat race | 3,000,000 |
| The Region Goes Dark | 04:00 | Regional blackout | 4,000,000 |
| The Black Swan | 05:30 | Bad release | 5,000,000 |

![Linked log and trace](mc-trace.png)

## 1. Find the missing two percent

In **Observatory**, run the supplied query. The median payment takes 15 ms. Select **Use P99** and run again. P99 tells you how long 99 out of 100 requests take or less. Two percent of payments take 8,310 ms, so P99 reaches 8,310 ms even though the average is only 180.9 ms.

DuckDB-Wasm executes the two supported queries locally against 40,000 generated rows. Query time measures your computer. The payment durations come from the sample.

![Payment query and results](mc-sql.png)

## 2. Keep retries from taking over

In **Resilience**, try one retry, exponential backoff, spread retries, a circuit breaker and a 20% login reserve. Backoff makes each retry wait longer. Spreading adds variation so thousands of clients do not try again together. The breaker temporarily stops calls to a struggling service. Compare failures before and after.

![Compare two timelines](mc-compare.png)

## 3. Sell H12 once

Step through **Transactions**. If A and B both read “available” before either confirms, both can win. Move the third operation earlier, then force overlap again. Changing the order clears comparisons so their inputs stay consistent.

Try **Atomic update**. It checks availability and claims the seat in one operation. Turn on expiring holds, reusable payment keys and a durable outbox. A retry uses the original payment identity. The outbox keeps confirmation work until mail recovers. The four guards model the single-winner outcome, with no real lock contention or lease timing.

![Two buyers and seat H12](mc-seat.png)

## 4. Switch regions without losing orders

Choose **Active-passive** in **Regions**. Enable synchronous copy, fencing, reconciliation and buffering during promotion. The standby has a current copy. Fencing prevents the former primary from accepting new writes. At 04:30 inspect the new writer, then see whether the waiting requests drain.

![Standby promotion](mc-region.png)

## 5. Lead the combined incident

Enable **Serve cached catalog**. In **War Room**, declare SEV-1, assign different traffic, payments and recovery leads, freeze deployments and roll back v42. Write at least 30 characters explaining customer impact and when you will update them. This draft stays local.

![Incident command](mc-war.png)

### Is a larger standby worth it?

For this Quick Start experiment, apply the settings above at 00:00, leave other defaults unchanged and vary only standby capacity. The unprotected row uses the original defaults throughout.

| Plan | Peak credits | Failed requests | Success | Recovery |
| --- | ---: | ---: | ---: | ---: |
| Unprotected | 27,195 | 75,328,500 | 25.712% | 120 s |
| 250,000/s | 72,395 | 45,960 | 99.955% | 30 s |
| 350,000/s | 78,595 | 0 | 100% | 30 s |

The eight-minute finale models 101.4 million requests. The 99.9% target allows 101,400 failures. Both protected plans pass and clear 7.5 million buffered requests. Would you spend 6,200 credits to prevent the remaining 45,960 failures? Healthy P95 only covers error-free intervals outside the outage, so read it alongside recovery time and pending work.

## Review and practice

Write five reflections of at least 20 characters each and answer six questions for the fictional Staff Engineer promotion. The app checks answer choices and minimum writing length. You assess the quality of your own writing. Export JSON, Markdown or SVG, or print the review to PDF.

![Staff review](mc-review.png)

Use **Sandbox** to schedule up to 20 events from 12 fault types. After five incidents, **Mystery** lets another learner repeat your case by entering the same seed. Switching modes resets trial controls. Career progress stays separate.

## How it works

The [model](../src/career/mission/engine.ts) calculates one batch every five simulated seconds. The [workspace](../src/career/mission/Control.tsx) reads those results as you scrub. [DuckDB](../src/career/mission/Query.tsx) runs on demand. Traffic, credits, customer stories and recovery are teaching simulations. No paid service, real payment or external deployment is involved.

Run `node --test tests/mission.test.mjs` for the [reference cases](../tests/mission.test.mjs). The [browser walkthrough](../tests/mission.mjs) runs in `npm run test:browser`.

Continue to [Chapter 06 · Building an Ecosystem](building-an-ecosystem.md) after promotion to Staff Engineer.
