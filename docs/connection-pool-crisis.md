# The Connection Pool Crisis

Open **Forge → 08 · The Connection Pool Crisis** at `#forge/pool`. Everything in this incident runs in the browser. The case file, loan history and sale are separate simulations. Starting a drill replaces current progress after confirmation and preserves up to four saved designs.

![Connection Observatory showing slot 27 after a payment decline](pool-universe.png)

## 1. Follow a connection

A pool lends out reusable connections. In **Borrow**, select slot 27 at the opening snapshot. Request 3,328 arrives at 33.270 s and waits 2.990 s for a slot. Its SQL finishes in 35 ms. A payment decline arrives 2.5 seconds later. The handler exits without giving the slot back. When this happens repeatedly, new customers can time out even though the database has little work.

Choose **Pin leak evidence** and **Compare strategies**. Try the same arrivals on one shared slot, new connections with a setup cost and a reusable pool. The count covers successful loans completed by the end of the minute. The one-server replay injects a failure on every tenth admitted request arriving from second five onward when the selected operation is inside the loan. Rewind or open **Loan history** to revisit an owner. The wait limit applies before a slot is assigned.

## 2. Test a cause and patch the error path

Open the **Hypothesis board**. Collect two sources, test a suspected cause and choose a response. The guided case uses the missing return. **Mystery** draws another case from seven archived scenarios. **On call** adds a 15-minute clock that continues across reloads. Acknowledge impact and describe mitigation with a recheck. Early declarations and late handoffs appear in the assessment. The messages stay inside the exercise.

In **Repair**, select **SQL error**. Compare the three patches. Returning a connection with an open transaction can expose the next borrower to unfinished work. Select **Rollback, release or discard** and verify. The SQL fault also models a failed rollback. A broken client must be discarded. The code panel illustrates the selected policy with pseudocode.

## 3. Shorten the loan

In **Boundaries**, drag Payment and Notify outside or click each task. With the default durations the loan falls from 3,000 ms to 35 ms. The customer still waits for the provider. Other customers can use the connection in the meantime.

Keep related database writes atomic, so each group succeeds or fails together. A real checkout also needs durable reservations, a stable payment key and a way to undo abandoned reservations. The exercise checks policy choices and does not execute payments.

At 100 requests per second and 0.035 seconds per loan, average demand is 3.5 slots in steady state. Leave headroom for bursts. Use this estimate as a starting point for pool sizing.

## 4. Plan the scaling budget

In **Scale**, five servers with 50 slots each can ask for 250 connections. At double scale they can ask for 500. Ten reserved slots leave 190 of 200 available. A proxy shares that allowance. Backpressure leaves excess work upstream while the same wait deadline runs. Immediate retries can consume capacity. A stable key links payment attempts to one purchase.

## 5. Rescue Black Friday

In **Rescue**, select Original, save a branch and run. Save a second branch with Maya’s design. Scrub the graph, replay at 10× or jump to a particular event. Changing demand reruns the stored designs on that same workload. Restore a design to edit it.

| Standard policy | Completed | Leaks | Acquisition p95 | Credits |
| --- | ---: | ---: | ---: | ---: |
| Original | 7,984 | 17 | 2,950 ms | 420 |
| Original with safe cleanup and stable key | 8,272 | 0 | 2,950 ms | 420 |
| Maya | 1,000,000 | 0 | Under 50 ms | 450 |

Maya uses five servers with 36 slots each, a proxy, backpressure, safe cleanup and keyed payments. She releases the connection during external work and disables immediate retries. **Hidden peak** defeats this design. Try changing the query time in Borrow to 25 ms.

### Reading the model

- The sale distributes exactly one million originals over ten 30-second stages and allows 30 extra seconds to drain. Each 50 ms interval spends available slot time on the oldest requests. Unused whole-request capacity expires. Counters track completed, waiting and lost originals separately from retry attempts.
- The chart samples every second. The queue peak includes intermediate ticks. Acquisition p95 is the wait bucket covering 95% of admissions. Zero means the request was admitted within the same tick. Always inspect loss too.
- The sale overrides lab arrivals and fault selection. It doubles replicas from 120 through 270 seconds and removes one for 30 seconds at 210. Excess direct connections incur a modeled 35% capacity penalty. One in 200 admissions from 90 through 270 seconds triggers a recoverable exception. Completion assumes eventual settlement for admitted originals. Leak, duplicate and unresolved transaction counters are separate safety checks.
- Credits equal twice peak admitted slots plus eight per starting server and 30 for the proxy. Unsafe designs score zero. These teaching values are estimates internal to Benchrift.
- Complete the evidence and cleanup checklist, meet all seven safeguards, answer all seven questions and write at least 40 characters about a trade-off. Export a Markdown report, JSON evidence, SVG summary or use Print to save a PDF. The reflection is length-checked. Maya uses local rules. Progress is stored in local storage when available.

See the [simulator](../src/forge/pool/model.ts), [acceptance tests](../tests/pool-forge.test.mjs) and [browser walkthrough](../tests/pool-forge.mjs).
