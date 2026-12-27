# The Domino Effect

**Can two healthy servers handle a flash sale after a third one fails?** Try the same 480 lookups twice. Change only how the remaining servers share the work.

![The Domino Effect paused at the first different routing decision for request 148](domino-effect.png)

## Run the experiment

1. [Start Benchrift locally](../README.md#run-locally) and open **Studio → The Domino Effect**. Turn on **Challenge** if you want a target.
2. Press **Run incident**. Three replicas, or servers that can answer the same price lookup, share 120 requests every second. The load balancer is the traffic director. It takes turns sending requests to each server.
3. Watch Replica A fail at **800 ms**. The balancer checks every 200 ms. It takes two missed checks, at 1,000 and 1,200 ms, to stop routing to A. During that gap 16 shoppers miss out. This automatic switch to other servers is called **failover**.
4. At the pause, leave **Capacity-aware** selected and press **Fork here · 1200 ms**. A fork makes a second version of the replay. Both versions keep all the decisions up to the pause. The labels **A · Original** and **B · Intervention** refer to the two runs. Each run still has three replicas.
5. The replay stops at **1,300 ms**. Look under **Why this server?** and inspect **#148**. The original sends this shopper to Replica C. The intervention chooses Replica B. See the calculation below.
6. Press **Resume**, then **Compare outcomes**. Use **Export report** to keep the settings, events, selected request and results as JSON. The lab settings and experiments last only for this session.

## Why shopper #148 changes lanes

Every 100 ms, 12 new shoppers arrive. With A out of rotation, the original keeps taking turns. The second run accounts for how quickly each server can finish a lookup.

| Replica | Can finish per step | Equal split | Capacity-aware |
| --- | ---: | ---: | ---: |
| B | 8 | 6 | 8 |
| C | 4 | 6 | 4 |

The equal split leaves two unused slots on B while two extra requests join C's line each step. Select **A · Original** and click **Queue grows** on the timeline to watch it happen. C is still online. Its waiting line is the second domino.

At the moment #148 arrives, B already has two requests and C has one. The router adds the new request to each possible line and divides by the server's speed.

- **Replica B** would take about 38 ms for three lookups at 80 per second.
- **Replica C** would take 50 ms for two lookups at 40 per second.

B can finish first even with the longer line. These estimates help rank destinations. The replay itself advances in 100 ms steps.

## Try all five strategies

Return to the original at 1,200 ms and fork with a different **Routing strategy**. Keep the default weights, gradual return, retries off and circuit breakers off for this comparison. A shopper counts as on time when the answer arrives within 500 ms.

| Strategy after the pause | Decision rule | On time | Missed | Peak waiting |
| --- | --- | ---: | ---: | ---: |
| Round robin | Keep taking turns even through failed health checks | 408 | 72 | 0 |
| Healthy round robin | Take turns among available servers | 363 | 117 | 43 |
| Weighted | Give faster servers more turns using their configured weights | 464 | 16 | 0 |
| Least outstanding | Pick the server with the fewest unfinished requests | 464 | 16 | 4 |
| Capacity-aware | Pick the earliest expected finish among servers with space | 464 | 16 | 0 |

Why does ignoring health sometimes look better here? Round robin keeps losing calls to A, so fewer reach C. Healthy round robin sends enough extra work to C that more shoppers miss their deadline. The best three strategies avoid both problems after detection. Try changing C's capacity to see how the result depends on the design.

## Bring A back safely

A starts working again at 2,600 ms. **Immediate** admits traffic after one good check at 2,800 ms. **Verified** waits for the second at 3,000 ms. **Gradual** starts at that second check and unlocks 10%, 25%, 50%, 75% and 100% of A's capacity in 200 ms steps. Full capacity returns at 3,800 ms.

To pass the challenge, serve at least 460 shoppers on time, keep peak waiting at four or fewer and restore full capacity by 3,800 ms.

- Under **Manual intervention**, isolate B while A is down. Release B and watch where new requests go. Work already assigned stays in its queue.
- Change **When no route is available** to compare a short waiting line with failing immediately.
- Under **Health checks & incident**, change one setting at a time. Try [limited retries](retry-storm.md) or [circuit breakers](false-recovery.md), which pause calls over failing connections. Changing the incident starts a fresh comparison. Export first if you need the earlier results.

## Use your own Studio design

Open **Studio → Split traffic**, select **Load balancer**, choose a replica to copy and click **Add replica**. Adjust the new component's capacity, then select the balancer and open **Automatic failover**. You can also enter through **Failure Lab**. The [Studio editor](studio.md) saves the design in your browser and supports undo.

The lab models one selected load balancer and one scheduled outage at a time. Use destinations that can serve the same read request. The lab assumes the copies have the same data. It skips database synchronization and elections for a new writer. Four seconds of traffic run locally, with up to 2,000 arrivals and a ten-second simulation limit. These are simulated outcomes. Use [Benchmark](benchmark.md) for measured local DuckDB timings.

## Follow the code

Start with the [three-replica template](../src/studio/templates.ts). The [router](../src/studio/routing.ts) tracks health, compares destinations and records the reason for each choice. The [replay engine](../src/studio/retry.ts) processes queues, retries and deadlines. The [lab interface](../src/studio/RoutingLab.tsx) lets you inspect the resulting snapshots. The [model tests](../tests/routing.test.mjs) check the numbers and the [browser walkthrough](../tests/routing.mjs) exercises the controls.
