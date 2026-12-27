# Failure Lab · Retry Storm

A shopper asks for a price. The first answer is slow, so the app asks again. Both copies now wait in line. If enough shoppers do this, the line grows faster, more timers expire and even more copies arrive. Engineers call this a **retry storm**.

## Follow one shopper

1. Open **Studio → Retry Storm** or add `#studio/retry-storm` to the local site URL. Select **Challenge** to aim for at least 190 shoppers served on time. Keep the default settings for this first experiment.
2. Select **Run incident**. The price cache usually answers 65% of lookups from saved prices. At 400 ms it goes offline for one second. All 100 lookups per second now reach a database that can handle 80. Incoming work starts piling up.
3. The replay pauses at **1,100 ms**. Select **Original** and **Retry 1** for shopper **#89**. Their first lookup started at 800 ms. At 1,000 ms its 200 ms timer expired and sent another copy. The original answered at 1,100 ms. The second copy is still in line.
4. Look at **In line**. Blue squares represent original attempts and striped squares represent retries. There are 16 attempts waiting but only 14 shoppers still need an answer. Click a component to see its own counts.
5. Select **Limited** and then **Fork here · 1100 ms**. A fork is a second version of the same run. Version B keeps everything that happened up to this point, including the work already waiting. Only future retry decisions change.
6. Open **Compare outcomes**. The report covers the full run even while playback is paused. **Export report** saves the design, rules and results to a JSON file on your device. Export before leaving the experiment.

![Shopper 89 at the first retry, with Limited ready to apply](retry-storm.png)

## Read the result

| Same 200 simulated shoppers | Served within 500 ms | Retries sent | Longest line | Run finished |
| --- | ---: | ---: | ---: | ---: |
| Healthy cache, Fast | 200 | 0 | 0 | 2,000 ms |
| A · Cache outage, Fast | 179 | 92 | 64 | 3,100 ms |
| B · Same outage, Limited from 1,100 ms | 200 | 8 | 24 | 2,100 ms |

Select **A · Original** and click **Service back** in the failure chain. At 1,400 ms the cache is healthy again, but 42 attempts are still waiting. Jump to **Deadline missed** to see shopper #141. Then jump to **Peak queue**. At 2,000 ms, 47 of the 64 waiting attempts are retries. That explains why the database is busiest after the cache recovers.

**Try one change.** Go back to **Service back** in A and fork with Limited there. Waiting just 300 ms longer drops the result to 194 shoppers served. You can replace B as often as you like. **Apply from start** creates a fresh experiment and clears the comparison.

## Choose a protection

A **retry timer** gives the app permission to ask again. A **deadline** is when the shopper stops waiting altogether. An answer that arrives exactly on the deadline still counts. Each shopper can succeed once. The simulation assumes earlier lookups keep running, so late and duplicate replies cost work.

| Policy | What the app does |
| --- | --- |
| Fast | After 200 ms, try again immediately. Allow up to two retries per shopper. |
| Limited | Wait 300 ms. Allow one retry per shopper and one across the entire service every 100 ms. Block excess retries. |
| Backoff | After a 100 ms timer, wait another 100 ms before retrying. Double that extra wait each time. Add a small stagger of 0–200 ms, called jitter, to spread out the requests. Allow up to three retries. |
| Off | Let the first attempt run on its own. In this particular outage all 200 originals can finish on time with retries off. |

Use **Fine-tune retries** to change one rule at a time. A running timer keeps its expiry when you fork. Newly started timers use the new duration. A shopper who has already received an answer or missed the deadline sends no further retries.

## Try your own design

Open a connected design in Studio, select **Failure Lab → Retry Storm**, and use **Incident settings** to choose which component fails and when. **Retry at** controls where copies enter the design. On the Split traffic template, take Server 2 down. Try retrying at Server 1 and then at Server 2. Only requests that reach the selected service start a retry timer.

This is a repeatable browser simulation. It sends no traffic to a live service and needs no account or paid API. Traffic follows the Studio pattern twice over two seconds, up to 1,000 shoppers. The engine advances in 100 ms steps and stops at ten simulated seconds even if work remains. The line shows up to 64 attempts while the totals cover the whole queue. The report identifies capped runs. The exported timing values use 100 ms steps.

## Follow the code

- [retry.ts](../src/studio/retry.ts) schedules arrivals, timers and deadlines. Each step routes work through the design, then records a snapshot. The timeline can jump between snapshots without sending any requests.
- [RetryStorm.tsx](../src/studio/RetryStorm.tsx) connects those snapshots to the canvas, traces, policy controls and outcome report. [History.tsx](../src/studio/History.tsx) draws the timeline shared with [Database Down](failure-lab.md).
- [Model tests](../tests/retry.test.mjs) check the numbers above and what happens when capacity changes. [Browser tests](../tests/retry.mjs) walk through the challenge, report and custom designs.

## Try a circuit breaker

Choose **Circuit breakers** to replay the selected outage and retry policy with a protected connection. [False Recovery](false-recovery.md) explains why one successful probe can be misleading.
