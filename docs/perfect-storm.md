# The Perfect Storm

The sale starts in ten seconds. A product page normally comes from a fast copy called the **cache**. If that copy disappears, the database has to answer the extra requests while still processing purchases. Can a small fault take down the whole shop?

Open **Studio → The Perfect Storm** or visit `#studio/perfect-storm` on your local Benchrift site. No account, external service or paid infrastructure is required.

![The Perfect Storm showing the price cache offline, overloaded API and database, and six draggable faults](perfect-storm.png)

## Your first experiment

1. **Predict.** In Mission, pick “Retries will exceed 25% of arrivals”. A prediction gives you a specific claim to check. Choose **Run experiment**. The guided replay pauses at 42 seconds. Decision point jumps there.
2. **Find the trigger.** Open Signals and select the first database error. At 19 seconds, the database gets 203 attempts. At 20 seconds the price cache goes offline. The database gets 1,136 attempts and can serve 400. The other 736 try again one second later.
3. **Follow the cascade.** Select Next second. The API receives 1,137 new customers and 736 retries. It can handle 1,500 attempts. That leaves 373 API errors. These retries grew from failed attempts. There is no scheduled retry storm.
4. **Check the blast radius.** The blast radius is the part of the system affected by the fault. Click a service and choose **Why did this fail?** Local errors happen at that service. Affected attempts include calls that failed farther along the route. Avoid adding these counts together. A single call can pass through several services.
5. **Follow a customer.** Open Customers. Pick a step on a failed checkout trace to inspect that component. Each second shows a real example from the simulation for each outcome and customer type that occurred.
6. **Test an explanation.** Return to A. Open **What if**, check only Cache outage and choose **Replay without selected**. C repeats A without the outage. Ghost comparison lets you scrub the same second on both designs. Removing a traffic change can change the number of arrivals.
7. **Test a repair.** Select **A · Baseline → Protect → Protected → Run as B**. Select **Finish replay** and open **Report**. Look at fallback pages, lost orders, cost and recovery as well as customer success. Export JSON or print the report before leaving.

## Read the result

These are reproducible results for seed 42. The report counts a customer once. The live charts count attempts, including retries.

| Full 120-second run | A · Baseline | B · Protected | C · No cache outage |
| --- | ---: | ---: | ---: |
| Customers | 100,000 | 100,000 | 100,000 |
| Successful responses | 29,346 | 100,000 | 65,487 |
| Fallback responses included above | 0 | 73,436 | 0 |
| Final failures | 70,654 | 0 | 34,513 |
| Retries | 161,236 | 0 | 96,351 |
| P95 response time | 2,685 ms | 455 ms | 2,320 ms |
| Confirmations lost | 13 | 0 | 50 |
| Peak credits | 260 | 615 | 260 |
| Score | 42 | 100 | 53 |

**Why does C lose more orders?** More purchases finish before the regional outage. In this model the most recent second of confirmations is still waiting for a remote copy. An unprotected regional outage erases those confirmations. Removing one fault alone helps availability but leaves that risk in place.

**What did B trade away?** It reserves more infrastructure and can serve saved or basic product pages. Those pages count as successful browsing even when the full catalogue is unavailable. Checkout still requires a successful purchase path. Of 9,920 purchase attempts from distinct customers in this scenario, all 9,920 receive confirmations in B.

**Try repairing a live incident.** On A, seek to 76 seconds. Select Protected and **Apply shield live in C**. The change starts at 77 seconds. Compare the lost confirmations with B. A live intervention cannot rewrite a receipt that was already lost.

## The five challenges

| Challenge | Question to investigate |
| --- | --- |
| The Perfect Storm | Can you protect checkout from overlapping failures within 650 credits? |
| Death by a Thousand Cuts | Which small delays combine to push P95 above 500 ms? |
| The Domino Experiment | Can you contain the database failure before retries overload the API? |
| The Unknown Enemy | Infer the hidden fault from metrics, event history and traces. Submit a diagnosis or reveal the incident to unlock the schedule and report. |
| Black Friday · Survival Mode | Will the same protections survive three consecutive seeds? The report lists all three trials. |

A **seed** is a number that repeats the same random choices. Restart seed runs a new baseline. Randomize seed picks a new number. Export the current results first. Diagnosis is a learning prompt. The engineering verdict is based on the replay.

## Design a different failure

Select **Faults**. Drag an item to a compatible component or choose a service and click a highlighted item. New faults start at the displayed time. Select a track name to set the start, duration, scope and any additional parameters. Drag the bar to move it or the right handle to resize. You can disable, duplicate or delete a fault.

The library includes server crashes and restarts, capacity cuts, zone and regional outages, cache outages and expiry, database outages, slow queries, connection exhaustion, packet loss, network delay, service disconnection, application errors, paused consumers, duplicate delivery, traffic surges, ramps and concentrated demand. Scope controls the affected share of traffic or capacity. Concentrated demand increases cache misses. Overlapping traffic changes are capped at five times normal demand.

- **Run as B** and **Run as C** recompute a draft from the start, then return to the selected time. They replace the named slot. A remains available.
- **Inject now in C** adds the selected fault to the displayed run on the next second. **Clear active faults in C** ends current faults and keeps future ones scheduled.
- **Apply shield live in C** keeps all prior settings and events through the selected second, then replaces later protection changes. Use the draft buttons to test the same protections from the start.
- **Targets and safety stop** lets you test stricter goals. An enabled safety stop clears all faults on the next second if attempt success falls below its threshold. The run continues to show recovery and cannot pass.
- **Save or import experiment** stores one draft locally or downloads a reusable JSON file. Copy run to draft first to include a live intervention. The report JSON is a separate record of the evidence.
- Open **Chaos Lab** from a connected Studio design to test its actual traffic routes. The lab repeats the ten arrival buckets as a ten-second pattern scaled to requests per second. It uses component rates, cache hit percentages, queue buffers and outages. Control connections and policies from other labs stay outside this simplified model. Chaos settings leave the Studio design unchanged.

Modified fault schedules, imported files and Studio traffic run in free play. The editor accepts up to 24 faults and 24 live protection changes. Custom experiments are capped at 2,500 new customers per second.

## Understand the protections

**Capacity.** Change API copies and database throughput. Auto scaling adds two API copies after two busy seconds. A read replica can handle product lookups separately. A queue holds eligible overflow for up to two seconds.

**Containment.** Rate limiting rejects excess traffic early. A circuit breaker pauses database reads for two seconds after errors cross its threshold. A retry budget limits the extra work failures generate. Exponential backoff spaces two retries two and four seconds apart.

**Continuity.** Cache fallback serves a saved page. Graceful degradation offers a basic catalogue on failure. Automatic failover assumes a ready, synchronized standby for database or region outages. Deduplication reuses a payment key when delivery repeats.

## How to read the score

- **Success, 30 points.** Multiply 30 by the fraction of customers who receive responses.
- **Integrity, 25 points.** Earn all 25 only if no confirmations are lost and no payment is duplicated.
- **Recovery, 20 points.** Start the clock after the final fault clears. Look for at least three seconds of stability through the end. Each needs 99% successful attempts, no pending customers and P95 at or below 500 ms. An immediate stable return earns a recovery time of zero. Insufficient evidence earns zero recovery points.
- **Latency, 15 points.** P95 is the time within which 95% of successful requests finished. It includes queue and retry delays.
- **Cost, 10 points.** Compare the highest simulated infrastructure cost with 650 credits.

For recovery, latency and cost, divide the reference limit (15 seconds, 500 ms or 650 credits) by the observed value, cap at one and multiply by the category weight. Round each category. A score alone cannot pass the challenge. Guided runs also require at least 99% success, all three limits, intact data, verified recovery and no safety stop. Tighter targets still apply.

## How it runs for free

[The experiment plan](../src/studio/chaosPlan.ts) defines the sale, compatible faults and validation. [The simulator](../src/studio/chaos.ts) advances one second at a time. A [browser worker](../src/studio/chaos.worker.ts) processes arrivals and retries, records a small sample of traces and runs extra survival trials off the main interface thread. [The views](../src/studio/ChaosViews.tsx) show different parts of that same history.

Each customer has a stable ID. The model assigns checkout to every tenth ID within each arrival bucket. Each attempt follows a valid route until a reply or failure. Request timing, payments, replication, network delays and credits are teaching assumptions. No real infrastructure is contacted or disrupted.

Run `node --test tests/chaos.test.mjs` to verify the examples or `npm run test:browser` for the complete local Chrome journey.
