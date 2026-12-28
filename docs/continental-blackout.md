# The Continental Blackout

Asha has a receipt for seat H12. Mumbai goes offline. Singapore can take traffic, but its copy of the orders stopped updating six seconds before Asha paid. **Would you let Singapore sell H12?**

Open **Studio → The Continental Blackout** or visit `#studio/continental-blackout` on your local Benchrift site. This 90-second exercise runs entirely in your browser.

![Singapore is paused while Mumbai is offline. The preview shows 82 missing orders.](continental-blackout.png)

## Follow a single order

1. Select **Start incident**. The clock pauses at 30 seconds. You can also jump straight there with **Decision point**.
2. Zoom or drag the **World map**. Select Singapore using a pin or the list below it. A healthy server can still have old records. Singapore has 195 of the 277 orders that customers have already confirmed.
3. Open **Order passport** and select **Go to confirmation**. At 24 seconds Mumbai writes BR-1042. Step forward using the timeline. Frankfurt and Virginia receive copies before Mumbai disappears at 25 seconds. Singapore stopped copying at 18 seconds.
4. Return to the decision point. In **Replication**, move the clock to see which copies caught up. Of the 82 missing in Singapore, 81 are available from a reachable site or backup. One is stranded in Mumbai. No purchase has been permanently lost.
5. Open **Architecture**. Inspect a region, its zones and its servers. A zone is a group of machines that can fail together. Removing one zone cuts capacity. Losing the whole region takes every zone there offline.

## Compare three responses

Keep **A** as the original. Under **Plan**, choose **Fast → Run as B**, then **Protected → Run as C**. Each run computes the whole incident from the beginning and opens at the current clock time. Select **Finish replay** and **Compare outcomes**. Export the JSON report or print it before changing challenges or leaving.

| First incident | Longest checkout interruption | Missing at promotion | Purchases confirmed out of 1,000 | Browsing served | Peak credits |
| --- | ---: | ---: | ---: | ---: | ---: |
| A · Wait for Mumbai | 35 s | No switch | 611 | 61.13% | 216 |
| B · Fast | 5.3 s | 82 | 923 | 92.10% | 252 |
| C · Protected | 8 s | 0 | 911 | 100% | 228 |

**Failover** means moving work to another region. B starts a hot standby after three seconds of failed checks. Some customers still use the old address briefly because their devices remember it. This delay is controlled by **DNS cache lifetime**. B accepts 12 more purchases than C, but Asha’s existing receipt cannot be found on the new writer when it takes over.

C requires a current remote copy before confirming a purchase. It spends three seconds detecting the failure and five preparing the smaller warm standby. During the interruption, 89 purchases go unconfirmed. Every earlier confirmation is present when the new writer opens. Browsing stays available.

**Try a different question.** Go back to A at 30 seconds and choose **Fork here into C**. A fork keeps the past and turns on verification and retry protection for future decisions. The one record trapped in Mumbai still matters. A safe switch must wait for a surviving copy. Choosing Protected from the beginning gave the system a second copy in advance.

## Read a recovery report

- **RTO**, the recovery time objective, is the longest interruption you can tolerate. The default target is 15 seconds. Compare it to the longest outage, and look at total downtime separately.
- **RPO**, the recovery point objective, is how much recent history you can afford to lose. The target here is zero. The lab checks the time covered by missing history at each switch. The 82 missing orders in B span 7.4 seconds. Another site may still hold those records.
- **At risk** counts purchases with fewer than two reachable copies and no independent snapshot. **Stranded** means a copy exists only on an unreachable site. **Lost** means no copy survives anywhere, including the latest snapshot.
- **Failback** moves writes home. In C, Mumbai returns at 60 seconds. It must catch up before it receives writes again. Customer traffic shifts back over ten seconds.
- **Fencing** takes write permission away from the old site. Protected promotion requires a complete copy and a connected majority, such as three of four regions. This stops two disconnected sites from selling the same seat.

## Five guided challenges

| Challenge | Experiment |
| --- | --- |
| The Continental Blackout | Reopen checkout within 15 seconds without hiding a confirmed order. |
| The Missing Continent | Use BR-1042 to find the missing copy. Check that the new writer has H12 before it starts selling. |
| The Divided World | Mumbai is isolated but still running. Compare the original conflicting sale with a fenced writer. |
| The Dangerous Comeback | A rushed return leaves Mumbai 243 orders behind. Fork at 59 seconds and let it catch up before switching. |
| Black Friday · The Global Meltdown | Two sites fail in a six-region sale. Try to serve 99% of browsing, retain all purchases and stay within 650 credits. |

All guided challenges require a switch, a recovered checkout, no missing confirmations at a switch, no lost or stranded records at the end, no conflicting sales or duplicate payments, and at most 15 seconds per interruption and 650 credits. You can set tighter targets. The fourth also requires a verified return to Mumbai. The finale requires at least two failovers.

In the protected finale 100,000 simulated customers generate 75,000 browsing requests and 25,000 intended purchases. Checkout pauses for 5.4 and 3.1 seconds. Retries recover 2,361 purchases. All 25,000 finish with zero duplicate payments and 606 peak credits. The original policy repeats 250 payments. Correcting a payment later leaves its history visible.

## Design your own drill

- **Plan** compares a single region, snapshot restore, pilot light, warm standby, hot standby and active-active. A pilot light keeps a replica running. A warm site also keeps a smaller service ready. A hot site keeps full capacity ready. Active-active shares traffic while one database accepts checkout writes.
- **Region** controls zones, servers, request capacity, copy delay, copy bandwidth and routing weight. **Routing** can favor geography, latency, weights, health, spare capacity, current data or a hybrid of delay, load and freshness.
- **Faults** can schedule up to 32 actions including built-in events. **Inject now in C** applies an action to the displayed run on the next tick. **Schedule** changes the draft for a subsequent run. **Surprise drill in B** selects one of four failures. The report records which one occurred.
- **Recovery** lets you fence a writer, copy missing records, promote a site, restore a snapshot, add capacity or reconcile payments. Try corrupting a single database at 25 seconds. A snapshot taken at 20 seconds can recover older records. Recovering newer ones requires another copy. Restoring connectivity alone cannot replace erased records.
- From a Studio design, select an API server, gateway, database or sharded database cluster. Open **Global Resilience Lab**. It repeats one second of arrivals at that component for 90 seconds. **Save regional policy** stores the four-region draft on that component. Ordinary Studio replay stays unchanged. Custom traffic and interventions use free play.

## How the simulator works

[The plan](../src/studio/regionPlan.ts) sets the starting conditions. A [background worker](../src/studio/regions.worker.ts) runs [the simulation](../src/studio/regions.ts) in 100 ms steps so the controls remain responsive. Each step applies actions, checks reachability, moves saved orders, routes requests and records a frame. The views read that same frame. Each site tracks which batches it actually holds. The passport uses that history to show where a particular order went.

This is a teaching model. One customer in four tries to buy. The finale retries interrupted purchases during the sale window and repeats one payment request per 100 confirmations. An asynchronous copy travels later, subject to delay and bandwidth. Synchronous confirmation assumes an immediate acknowledgement by one current remote replica. Real networks add delay. Geography and latency are estimates. These experiments do not contact live servers or process payments.

Credits compare designs. Each running server costs 5 credits, a warm standby server 3 and a scaled server 8. A database adds 25 plus 8 per block of 500 orders per second of copy bandwidth. A snapshot-only standby costs 3 credits. The report shows the highest total during the run. These figures have no cash value.

The offline map uses [Natural Earth public-domain land outlines](https://www.naturalearthdata.com/about/terms-of-use/) from the [1:110m dataset](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson). The routes are simulated. No API key, cloud account or paid map service is needed.

Run `node --test tests/regions.test.mjs` to check the examples. The [browser checks](../tests/regions.mjs) exercise the guided journeys, accessibility, mobile layouts, policy saving and exported evidence.
