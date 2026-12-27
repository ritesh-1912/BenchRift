# Failure Lab · False Recovery

A database answers once during an outage. Would you send every shopper back to it? In this experiment you can trust that first answer, rewind and try waiting for a second one.

## Your first run

1. Open **Studio → False Recovery** or [launch the local lesson](http://127.0.0.1:5173/#studio/false-recovery). Choose **Challenge** for an optional goal. The price cache answers 65% of searches normally. We protect its lookup connection to the database.
2. Select **Run incident**. Run A monitors calls with protection off. At 400 ms the database begins refusing calls. At 500 ms enough failures have arrived to pause the lesson.
3. Leave **Balanced** selected and choose **Fork here · 500 ms**. Run B keeps the work and failures already observed. The switch opens, blocking new calls on this connection. Normal cache hits continue.
4. At 900 ms the wait ends. A test request, called a **probe**, reaches the database. At 1,000 ms shopper #92 has an answer. The lesson pauses. Choose **Trust one probe**. Notice the early close in **Compare outcomes**.
5. Select **A · Original** and jump to **500 ms · Failure threshold**. Fork with Balanced again. This time choose **Keep testing**. The second probe fails. The breaker opens again. The database returns for good at 1,800 ms, but normal calls resume only after two successful probes at 2,200 ms.
6. Select **Compare outcomes** and **Export report** before leaving. Try **When blocked → Use saved price if available** on a new fork at 500 ms. Compare the answers customers receive.

![False Recovery paused after the first successful probe](false-recovery.png)

## How to read the switch

- **Monitoring** means the breaker is disabled. The simulator still records failed calls so a new policy can use that history.
- **Closed** lets calls through. Balanced opens after three consecutive refusals or slow calls. A successful call resets the streak.
- **Open** stops new calls while old work can still finish. Balanced waits 400 ms. Choose **Probe now** to test early.
- **Half-open** admits only a limited number of test calls. Balanced allows one at a time and needs two successes. A failed test restarts the wait. Use **Open now** to pause traffic manually.

The top track shows actual service health. The breaker only sees results from calls it lets through. At a time boundary the health track shows what is available for the next step. Call counts and probe results describe the preceding 100 ms. This is why the first successful probe and the relapse both appear at 1,000 ms.

## What the comparison means

These are simulated results for 400 arrivals, a 500 ms shopper deadline and retries off. Each intervention begins at 500 ms.

| Policy | Normal answers | Older prices | Errors | Failed or slow calls | Blocked calls |
| --- | ---: | ---: | ---: | ---: | ---: |
| Unprotected | 354 | 0 | 46 | 46 | 0 |
| Balanced, fail fast | 340 | 0 | 60 | 6 | 54 |
| Balanced, saved price | 340 | 48 | 12 | 6 | 54 |

Protection reduces the number of failed calls reaching the database. During cooldown it can also deny shoppers who could have received a normal answer. The simulated fallback uses an older price for product IDs that are not multiples of four. Each request ID stands in for one product ID. A saved price is counted separately and may be stale. This exercise makes no assumption that an older price is suitable for checkout.

**Challenge** requires at least 340 normal answers, at most eight failed or slow calls, no close before the final repair and a close by 2,300 ms. Use the database connection and leave retries off.

## Test a design or combine it with retries

In a connected Studio design, select a line into a database, API, worker or queue. Choose **Add circuit breaker** in the inspector. The dropdown works on touchscreens and with a keyboard. You can also open **Failure Lab → Circuit breakers**. Switch connections on the canvas or in the inspector. Only a price cache miss line into a database supports the saved-price fallback.

In [Retry Storm](retry-storm.md), select the retry strategy and target, then open **Circuit breakers**. This starts a new comparison from the beginning with the selected policy, outage and traffic. The retry run stays available when you return. Fast retries in the default scenario generate 92 retry attempts with a peak queue of 64. Applying Balanced from the start reduces these to 12 and 16. Compare the shopper errors too. A blocked retry does not cancel an earlier lookup.

**Fine-tune breaker** controls the failure threshold, cooldown, number of successful checks, simultaneous probe limit and call timeout. Timeouts inform the breaker even when work later finishes. Changing the connection or retry strategy clears the comparison. A new intervention keeps earlier changes in B through the chosen point and replaces subsequent decisions. A is always unprotected.

## Model and implementation

- [breaker.ts](../src/studio/breaker.ts) counts the outcomes of attempts on one incoming line. It groups calls by the circuit state that admitted them so earlier replies cannot close a new circuit. A failed probe wins over simultaneous successful probes.
- [retry.ts](../src/studio/retry.ts) processes arrivals, attempts, refusals and deadlines in 100 ms steps. False Recovery uses four seconds of arrivals and immediate refusals. Retry Storm retains its two seconds of arrivals and queued work. Both stop after at most ten simulated seconds. A quiet connection may never receive another probe.
- [recovery.ts](../src/studio/recovery.ts) computes events and totals. [RecoveryLab.tsx](../src/studio/RecoveryLab.tsx) connects the timeline, inspector, comparison and export. Report timing fields use 100 ms steps.
- [Model tests](../tests/recovery.test.mjs) and [Chrome tests](../tests/recovery.mjs) cover the guided numbers, early and manual recovery, shared destinations, fallback eligibility, export and small screens.

Each experiment protects one connection. The simulator runs on this device and sends no live requests to a database. Branches are temporary and do not modify the saved Studio project. Reports are evidence exports, separate from importable project files.
