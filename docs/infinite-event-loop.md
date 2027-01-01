# The Infinite Event Loop

Open **Forge → 07 · The Infinite Event Loop** at `#forge/loop`. Nexa’s payment is ready after 100 ms. It starts at 8,420 ms and finishes four milliseconds later. Where did the other 8,320 ms go?

![Runtime replay with timer B waiting and Promise C queued](loop-universe.png)

## 1. Follow a letter

In Runtime, rewind and step through the default example. The stack shows what JavaScript is doing now. A timer asks for a future turn. A Promise reaction goes into the microtask queue, which normally empties before that next turn. A and D print immediately, then C, then B. Predict **A D C B** and check against browser callbacks.

Open the execution passport to inspect a letter. Reorder lines in the puzzle builder or edit the supported patterns. The editor recognizes two to eight labeled lines and maps them to predefined operations. It never evaluates arbitrary code. Try importing `EL1-05210` in Free play. The Node.js view illustrates scheduling rules without running a Node process.

## 2. Keep checkout working

Compare the same four delays. Sequential work takes 300 + 500 + 400 + 600 = 1,800 ms. Starting independent calls together takes 600 ms. If Discount needs Products, its 600 ms begins after 500 ms, giving 1,100 ms.

Select **Promise.allSettled**, fail Discount and leave the dependency off. Inspect the three required results. Now fail Products to see why the same policy cannot save checkout. A Promise represents a future result. Rejecting an aggregate does not automatically stop its other requests.

## 3. Unfreeze the cart

Generate recommendations and try adding headphones. A microtask keeps replacing itself. Even a queue with a single item can occupy every turn. Select that cause, try awaiting an already resolved Promise, then choose **Adaptive budget** at 8 ms. Try adding the item again. The freeze is simulated so the controls remain usable.

## 4. Test real workers

A Web Worker runs JavaScript on a separate thread. Compare synchronous work, an async wrapper and yielding on 8,192 values. Then compare a single worker, a pool copying chunks and a pool transferring ownership on the selected full dataset. Compare times within each group. A matching checksum is a quick consistency check.

Enable **Interrupt worker 1**. The pool terminates the worker after sending a chunk, recreates the data from the original input and submits it again. Try different chunk sizes. Smaller jobs can spend more time passing messages. Repeat runs because startup, reuse and device load affect each observation.

## 5. Protect a million requests

Save a branch. Run **Speed** first with the original policy and then with Maya’s configuration. A bounded queue limits waiting work. Backpressure asks callers to wait outside it. The replay groups requests by second for 120 seconds and allows extra time to drain the backlog.

| Simulated policy | Completed | Cancelled | Lost | p95 loop delay | On-time payments |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original | 205,000 | 0 | 795,000 | 8,420 ms | 1,250 |
| Maya | 989,200 | 10,800 | 0 | 18 ms | 50,000 |
| Maya with cancellation off | 1,000,000 | 0 | 0 | 18 ms | 50,000 |

The p95 value is the delay at or below which 95% of active one-second samples fall. An on-time payment finishes in its arrival second with modeled lag below 250 ms. Cancelled requests are stale recommendations. Try three workers and check whether any payments miss the deadline.

Finish all five missions, answer Maya’s questions and explain one trade-off in at least 40 characters. Export the case study as Markdown, the data as JSON or a graphic as SVG. Print to save a PDF. Campaign progress lives in this browser’s IndexedDB when available. Free play is temporary.

## What the numbers mean

Browser callback order and worker timings are local observations. The replay, store, checkout schedules, interview scoring and sale use fixed rules. The million requests never hit a server. Worker timings do not calibrate the sale. Maya gives local guidance without a paid model or account.

See the [runtime](../src/forge/loop/runtime.ts), [worker pool](../src/forge/loop/bench.ts), [traffic model](../src/forge/loop/sale.ts) and [acceptance tests](../tests/loop-forge.test.mjs).
