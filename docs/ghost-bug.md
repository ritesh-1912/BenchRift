# The Ghost Bug

Open **Forge → 09 · The Ghost Bug** at `#forge/ghost`. A customer picked five headphones and saw two in the cart. Neither request returned an error. Can you explain which update won?

![The Ghost Observatory with two requests finishing in reverse order](ghost-universe.png)

## 1. Catch the bug

Rewind, then step through six events. Each request has an intent, a server operation and a response.

| Time | What happens | Stored | Visible |
| ---: | --- | ---: | ---: |
| 0 ms | A asks for two | 1 | 1 |
| 100 ms | B asks for five | 1 | 1 |
| 180 ms | B writes five | 5 | 1 |
| 220 ms | B shows five | 5 | 5 |
| 800 ms | A overwrites the newer value | 2 | 5 |
| 840 ms | A shows two | 2 | 2 |

This is a **race condition**. The result depends on which operation finishes first. Try **First conflict** and **Causality**. Solid links follow request steps and ordered intents. Dashed links show conflicting updates. Drag A’s handle to finish before B, or select the handle and use the arrow keys. Restore the recording to recover the original schedule.

Use the storefront to record edits. Each edit starts 80 ms after the last. The tab switch changes who sends the next request. Both tabs share a single ordered revision source. Refresh reads the stored quantity and the coupon changes the local price preview. Checkout checks the selected state. No order is placed.

In **Ghost Hunter**, run a seeded investigation with the original code. A seed lets the generator repeat its choices. Each experiment checks rules called invariants after the last reply. Inspect a captured failure to open Replay. Changing missions ends any running batch.

## 2. Replay the same events

Try importing the opening Ghost DNA in **Replay**.

~~~text
GH1-847291-0.0.800.40.2.1_0.100.80.40.5.1
~~~

The six numbers in each row specify case, start, work duration, reply delay, value and tab. Times use integer milliseconds. Ties process sends before commits before replies, then follow input order. The recording contains the actual schedule. Import restores the original policy. Keep the evidence JSON if you also need the selected repair.

Set a breakpoint on event 4 and play from the beginning. Compare the next two changes. Save up to five branches. **Minimize failure** removes one action at a time, restarting after each successful removal. It keeps the same set of violated final rules under the original policy. The result is locally minimal. Another combination of deletions might produce a smaller example.

## 3. Explore alternate schedules

Try **Mystery** to identify the affected feature from a complaint. **Nightmare** combines cart, payment, inventory and logout races. Under **Races**, explore six examples beyond the cart. The numbered search results represent queries. One ticket starts available, and all payment attempts share one purchase identity.

For the like counter, try A, B, A, B, A, B. Both people read 100 and save 101. Explore all 20 possible orders that keep each person’s three steps in sequence. Eighteen lose a like. With atomic increment, the database adds one in a single operation and all 20 reach 102.

Run **Compare logging** with seed 847291. A simulated logging delay adds 80 ms before the second edit. Failures fall from 310 to 24 per 1,000 paired runs. The old code can still fail. This is the observer effect.

## 4. Compare repairs

**Repair** synchronizes three runs. Cancel delivery and the screen shows five while storage holds two. A version guard blocks outdated writes. A response guard blocks outdated displays. Try Maya’s repair and test a different case. The workbench uses predefined policy switches and explanatory snippets.

## 5. Test a million executions

Select **Challenge**, reset conditions, then run with the original policy and again with Maya’s patch. Default results use Mobile and seed 847291.

| Traffic group | Runs | Original failures | Maya failures |
| --- | ---: | ---: | ---: |
| Rapid edits | 250,000 | 37,233 | 0 |
| Browser tabs | 150,000 | 53,691 | 0 |
| Response order | 200,000 | 81,851 | 0 |
| Payment retries | 100,000 | 100,000 | 0 |
| Inventory | 150,000 | 81,978 | 0 |
| Logout | 50,000 | 8,322 | 0 |
| Lost reply and retry | 100,000 | 100,000 | 0 |
| **Total** | **1,000,000** | **463,075** | **0** |

Each run counts at most once even when several values are wrong. Retries model delayed acknowledgement and a repeated payment attempt. Worker stalls and logging add virtual delay. The challenge uses two primary actions per execution. Optional fault injection adds work. The worker retains aggregate counts and up to 12 representative failures, then checks their signatures with a full replay.

A pass requires zero final mismatches, modeled p95 below 250 ms and at most 600 credits. The p95 is the 95th percentile of each run’s slowest modeled round trip, including a 10 ms surcharge for locking inventory. Maya scores 240 ms and 480 credits. Credits are teaching weights. Results describe the sampled final states and cannot rule out every transient error or possible schedule.

## Take a test home

With a failing original and working repair, download the standalone test from **Challenge** and run `node --test ghost.test.mjs`. It embeds the same GH1 simulator and checks the minimized case before and after repair. It needs no packages. To unlock the printable investigation report, pass the challenge, answer all six questions and add at least 40 characters on a trade-off. Maya uses local rules and checks reflection length only.

All cases use simulated customers and a virtual clock. Browser local storage keeps the current session, branches and last run when available. No credentials or paid services are required.

[Replay engine](../src/forge/ghost/replay.js) · [Experiment runner](../src/forge/ghost/batch.ts) · [Acceptance tests](../tests/ghost-forge.test.mjs) · [Browser walkthrough](../tests/ghost-forge.mjs)
