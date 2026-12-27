# The Uninvited Traffic

A shoe launch starts at midnight. One price monitor refreshes the catalog 76 times in a tenth of a second. Checkout BR-1507 needs one slot. Should the monitor get to use the entire service first?

Open **Studio → The Uninvited Traffic**. Everything happens in your browser. This is a simulated store. No payment, account, external traffic or API key is involved.

![Traffic Lab at the first guided pause, with 8,300 calls waiting](uninvited-traffic.png)

## Run one investigation

1. Choose **Start incident**. At 5.1 seconds the replay pauses with 8,300 requests waiting. The first four figures describe this 100 ms step. The last two summarize all 30 seconds, including later replies. You can turn **Guided** off to skip the pause.
2. Choose **Follow BR-1507**. The store is waiting for service. Open **Inspect decision → Follow in Trace Lab**. Select **Waiting** and **Pin span**. The checkout arrives at 5,100 ms, starts processing at 6,000 ms and finishes at 6,100 ms. The customer spent 900 ms in line and 100 ms getting served.
3. Use the **Global** draft and select **Run as B**. The gateway accepts at most 5,000 requests per second. BR-1507 now finishes on time. Check the whole population. Almost half of the checkouts still miss their deadline.
4. Select **Balanced → Run as C**. Each client starts with two tokens and regains four each second. The gateway sets aside 40% of service slots for checkout and lends unused slots to browsing. It also pauses optional suggestions, reacts to slower service and spreads retries out.
5. In **Overview**, choose **Jump to 13 s**. Look at **Queue**. Database capacity falls to 2,000/s for one second. The service signals the gateway to slow down. At 14 s the allowance starts rising by 500/s every 100 ms and reaches 5,000/s at 14.5 s. This feedback is **backpressure**.
6. Open **Compare outcomes**. Check the selected request and the full run. Use **Export report** to save JSON with settings, frame counts, evidence and the selected history in each run. **Print / PDF** creates a readable summary. Replacing B or C clears its old evidence. Leaving the lab or changing challenges clears the experiments.

| Full replay | A · Original | B · Global | C · Balanced |
| --- | ---: | ---: | ---: |
| Checkout BR-1507 | 1,000 ms | 100 ms | 100 ms |
| Checkouts served within 500 ms | 6,570 | 16,140 | 31,500 |
| On-time checkout | 20.86% | 51.24% | 100% |
| Browsing served | 37.18% | 35.90% | 98.46% |
| Peak waiting | 50,000 | 3,000 | 0 |
| Extra attempts | 318,860 | 452,700 | 7,540 |

The global cap protects the queue but makes browsing slightly worse. In C, the service finishes fewer total calls because it spends less work on repeated refreshes. Even C loses 1% of shopper journeys. Try changing one rule at a time to see why.

## Four more challenges

| Incident | Experiment | Reference check |
| --- | --- | --- |
| The Boundary Burst | Watch client 1 at 5.9 and 6.0 seconds in **Algorithms**. Compare a fixed window with a sliding log. | A fixed counter admits 20 across the boundary. The sliding log admits 10 in any rolling second. |
| The Never-Ending Queue | Under **Pressure**, adjust queue length, simultaneous operations and the thresholds for slowing and recovering. | Reduce peak waiting from 2,500 to at most 500. Activate feedback and serve 99% of checkouts on time. |
| The Rejection Storm | Choose **Decisions → First retry**. Compare a short fixed delay with retry advice, increasing delays, jitter and a budget. | Keep extra attempts under 5% of original calls, on-time checkout at least 99% and browsing at least 95%. |
| Black Friday: Hold the Line | Keep checkout available as recommendations compete with shoppers and the database slows. | At least 99% on-time checkout, 95% browsing, P95 at most 500 ms, peak waiting at most 500, under 2% lost shoppers and recovery within 5 seconds. |

**Balanced** is a tested starting point for each challenge. For the boundary case it selects the sliding log. For the rejection storm it tightens the retry budget. **Run as B** and **Run as C** replay the same original arrivals. Retry traffic changes in response to the policy.

## Read the controls

- **Rate limit** sets the number of new calls a gateway may accept per second. **Concurrency** limits how many can run together. Service takes 100 ms per operation. A limit of 100 concurrent operations therefore permits up to 1,000 completions per second.
- **Algorithms** compares five client rules against the same inputs using your draft settings, before global and endpoint checks. Fixed counters reset every second. Sliding logs retain individual timestamps for one second. Sliding counters estimate the recent share of the previous second. Token buckets spend stored credits and refill over time. Leaky buckets pace departures and refuse work when full.
- **Priority** sets aside an admission share for checkout. Admitted priority checkouts go first at the service. **Load shedding** pauses recommendation calls under pressure. The storefront still offers the core shopping journey. This is graceful degradation.
- **Retries** can honor a one-second wait after a 429, double the delay after each retry and add up to 400 ms of repeatable variation called jitter. This avoids synchronized retries. The budget limits new retry bookings in each tick. Per-client protection allows at most one booking per client per tick.
- **Decisions** records 200 for a reply, 429 for a limit, 503 for refused work or 504 for an expired queue wait. Click a traffic source or the refusal count to inspect a matching call when available. A reply after 500 ms can still be a late checkout. The request number field accepts any original ID in one lane.
- **Reports** count each customer once. Checkout P95 is the time by which 95% of successful checkouts replied, measured from the first attempt. Failed journeys count toward losses. Retries and optional work can make rejected attempts exceed the original request count. Recovery measures time after the surge ends at 20 s until the last tick with a queue, held calls, feedback, retries or refusals.

## Test your design

Open **Flash Sale Replay**. In the inspector choose **Shoppers → Search API**, insert **API gateway**, then select the new component. Both routes initially point to the same server. Reconnect **checkout** to a separate path or insert a **Rate limiter** on the catalog path. Four out of every ten Studio request IDs are checkout. Catalog requests share a client.

Open **Traffic Lab** on the connected gateway or limiter. It takes the actual arrival counts and endpoint mix reaching that component, assigns local IDs and tests the selected service capacity in isolation. The component lab has no scripted midnight surge. **Save policy to design** stores the draft in local project data and its JSON export. Reopening the lab restores it.

The ordinary Studio replay applies saved client, endpoint and global admission rules, checkout priority and a downstream queue check, then follows actual connections. Its processing costs come from the rest of the graph. Timed retries, optional work, full adaptive recovery and scoring belong to Traffic Lab. Earlier specialist labs retain their own incident rules.

## How it stays free

The [worker](../src/studio/traffic.worker.ts) runs the [traffic model](../src/studio/traffic.ts) locally and sends the page frame totals plus the selected journeys. Guided incidents use ten identical parallel lanes with distinct clients and equal shares of capacity. One simulated representative stands for ten calls. Per-client meters are measured in one lane. Service and population counts include all lanes. This approximation keeps the browser responsive. It cannot predict production performance.

In the first scenario, the base workload jumps from 2,000 to 46,500/s at 5 s, including 500/s of optional recommendations. Retries emerge from actual refusals and timeouts. Original demand returns to normal at 20 s. Arrivals end at 30 s and pending work drains. The [admission rules](../src/studio/admission.ts) use client IDs, endpoints and capacity. Labels such as monitor and shopper describe the workload and scoring. They give the gateway no special power to identify a bot.

Read the [model checks](../tests/traffic.test.mjs) and [browser walkthrough](../tests/traffic.mjs). Run `npm test` and `npm run test:browser` from the repository root.
