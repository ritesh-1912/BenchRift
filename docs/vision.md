# Benchrift · product blueprint

**Which implementation fits today, and when should we change it?**

A small store is growing. Its developer wants search to feel quick during a sale. Adding a cache might help, but it also introduces new infrastructure and can show old prices. Benchrift should help that developer decide whether the extra work is justified.

## First visit through return visit

1. **Open the playground.** No account, installation or repository access. One store and three strategies are already running in a browser model. A shared URL opens the same assumptions.
2. **Define success.** Choose a response time target. In this example the goal concerns the average response, so it says little about the slowest customers.
3. **Explore growth.** Change requests per second or select a point on the chart. Change catalog size and the fraction of searches answered by cache. Hold the other inputs constant to understand cause and effect.
4. **Choose a strategy.** Compare scanning, indexing and caching on top of an index. Highlight the simplest option that meets the target. Show when it stops qualifying, or say when nothing works. Give the fastest option no special preference.
5. **Inspect evidence.** Open any strategy to see its request path, assumptions, costs and modeled limit. Read the guide before relying on an estimate.
6. **Save and share.** Store a snapshot on this browser or share a versioned link containing only the inputs. A colleague can change the inputs without editing the original. A returning visitor can reopen a saved run or remove it.
7. **Come back after growth.** Replay the original assumptions and adjust the traffic. Compare recommendations. This is a manual review today.

## A design question before every feature

Does it help someone choose, explain or revisit an engineering decision? A single clear example is more useful here than many disconnected dashboards. The two paths of the logo stand for alternative implementations. The chart and cards share the same colors and ordering.

## From simulator to engineering decision platform

- **Phase 1 · modeled playground.** Free static site. Test whether a beginner can explain why the fastest option can be unnecessary and find the traffic level where the recommendation changes.
- **Phase 2 · measured experiments.** The [local DuckDB benchmark](benchmark.md) uses curated implementations, fixed datasets and independent correctness checks. Run one at a time on the same device, warm up, repeat, and publish the environment and variation. Mark measurements separately from estimates. Never extrapolate a browser measurement into server capacity.
- **Phase 3 · architecture replay.** [Canvas](canvas.md) follows individual shoppers through two fixed designs under the same traffic.
- **Phase 3.1 · editable architecture.** [Studio](studio.md) lets a developer fork a template, change the route, simulate traffic and compare the results. A project stays in local browser storage and can travel as a JSON file.
- **Phase 3.2 · Failure Lab.** [Database Down](failure-lab.md) shows how a failure affects individual shoppers. Replay the same incident with a different repair and compare the time it takes to clear the waiting line.
- **Phase 3.3 · cascading failures and resilience.** [Retry Storm](retry-storm.md) follows a cache outage into an overloaded database. Inspect duplicate work, limit retries during playback and compare how many shoppers received an answer on time.
- **Phase 3.4 · circuit breakers and recovery.** [False Recovery](false-recovery.md) lets users attach protection to one connection, test a brief recovery and compare the cost to shoppers of restoring traffic too early or too late.
- **Phase 3.5 · automatic failover and traffic routing.** [The Domino Effect](domino-effect.md) shows how a healthy server can become overloaded when another fails. Compare five routing strategies, explain an individual choice and bring capacity back gradually.
- **Phase 3.6 · auto scaling and elastic infrastructure.** [The Midnight Drop](midnight-drop.md) asks when it pays to start extra servers. Compare five policies, follow a shopper through two runs and account for every simulated credit.
- **Phase 3.7 · distributed databases and consistency.** [The Last Pair](last-pair.md) lets learners explain two receipts for a single pair, distinguish stale data from a checkout race and validate the repair against simultaneous reads and repeated submissions.
- **Phase 3.8 · message queues and event-driven architecture.** [The Missing Order](missing-order.md) follows a sale from checkout to Shipping. Users test an outbox, prevent duplicate shipments, repair invalid messages and drain a backlog.
- **Phase 3.9 · distributed transactions and the Saga pattern.** [The Phantom Refund](phantom-refund.md) follows one cancelled order through independent service records. Learners reconcile missing credits, prevent duplicate refunds and test both coordination styles across 500 simulated checkouts.
- **Phase 3.10 · observability and distributed tracing.** [The Invisible Bottleneck](invisible-bottleneck.md) asks learners to explain slow checkouts despite passing health checks. They use traces, metrics and logs to test a hypothesis, compare repairs and write a postmortem.
- **Phase 3.11 · rate limiting and backpressure.** [The Uninvited Traffic](uninvited-traffic.md) asks learners to protect checkout with fixed capacity. Compare five algorithms, follow one customer through retries and see how a gateway adapts to slower service.
- **Phase 3.12 · caching and invalidation.** [The Vanishing Cache](vanishing-cache.md) follows a saved price through expiry, a rush of duplicate reads and a late update. Compare five incidents, inspect per-product history and test how checkout can stay safe when the cache is wrong.
- **Phase 3.13 · load balancing, service discovery and consistent hashing.** [The Great Reshuffle](great-reshuffle.md) follows 10,000 products as servers join or leave. Compare seven strategies, investigate two routers with different server lists and explain why fewer moves can lead to longer queues.
- **Phase 3.14 · database partitioning, sharding and rebalancing.** [The Overloaded Shard](overloaded-shard.md) follows one confirmed order through a change of owner. Move customer groups, recover interrupted transfers and verify a copied table in local DuckDB.
- **Phase 3.15 · distributed consensus and leader election.** [The Two Kings](two-kings.md) follows BR-1042 to the courier service. Compare two leaders’ viewpoints, investigate conflicting logs and prevent duplicate dispatches during a network split.
- **Phase 3.16 · distributed locking and concurrency control.** [The Double Booking](double-booking.md) follows two buyers competing for H12. Investigate a race, a stale lock and a deadlock, then protect a 10,000-customer sale and verify conditional writes with local SQL.
- **Phase 3.17 · idempotency and duplicate prevention.** [The Double Charge](double-charge.md) follows a lost payment reply from Asha’s wallet to the provider. Recover an uncertain debit, test exactly-once effects under repeated deliveries and protect a 10,000-order sale.
- **Phase 3.18 · multi-region architecture, disaster recovery and geo-replication.** [The Continental Blackout](continental-blackout.md) follows a confirmed order through a regional outage. Verify a remote copy, prevent conflicting sales, recover checkout and bring the original site back safely.
- **Phase 3.19 · chaos engineering and resilience testing.** [The Perfect Storm](perfect-storm.md) combines timed failures in one sale. Predict the impact, isolate a trigger, repair the design and test it across multiple seeds.
- **Phase 3.20 · system design interviews.** [The Million Fan Rush](million-fan-rush.md) asks learners to clarify a ticket sale, size a service, draw its request paths and test competing seat claims. Defend two decisions, review the evidence and retry a saved design. Local rules keep five scenarios and three practice formats free.
- **Phase 3.21 · Maya Intelligence.** [Challenge your design](maya-intelligence.md) in The Million Fan Rush. Predict what happens, inspect SQL or simulation evidence and defend the trade-off. Optional on-device AI asks follow-ups. Benchrift calculates the score.
- **Phase 3.22 · Architecture Review.** [Take The 600-Credit Challenge](600-credit-challenge.md). Find the bottleneck with Maya, compare affordable alternatives, reject individual edits and verify ten checks. Save a fork and explain what the extra capacity buys.
- **Phase 3.23 · Benchrift Architect.** [Take The Blank Canvas Challenge](blank-canvas.md). Turn a ticket brief into five editable checkpoints. Compare a proposed repair, verify it, defend the trade-off and export a decision journal. Optional local AI can suggest a read path. The simulator checks both options.
- **Phase 3.24 · Architecture Playground.** [Take The One-Billion-Link Challenge](billion-link.md). Compare eight product profiles, open a ticket or short-link brief, and see the result of a design choice in a working preview. Protect a code with real SQL, stress two approaches with the same outage and defend the cost difference.
- **Phase 3.25 · E-commerce architecture.** [Run The Black Friday Meltdown](black-friday.md). Trace a missing payment reply in NovaCart, protect the last phone with a guarded database update and compare the customer and revenue impact of three designs during a sale.
- **Phase 3.26 · Real-time messaging architecture.** [Replay The Midnight Message Storm](midnight-storm.md). Follow a message across devices in Orbit, restore missing history and explain why a system can keep every acknowledged message while some people still cannot send.
- **Phase 3.27 · Video streaming architecture.** [Play The Final Whistle](final-whistle.md). Help three friends see the winning goal in Pulse. See how segment size, adaptive quality and regional routing change when viewers see it. Send an Orbit reaction, measure stalls in DuckDB and defend the compromise between cost and delay.
- **Phase 3.28 · Food delivery architecture.** [Run The Dinner Rush](dinner-rush.md). Dispatch riders across a schematic Bengaluru, compare nearby and fastest assignments, recover a disconnected courier and reconcile cancelled orders. Explain who pays for the savings when infrastructure gets cheaper.
- **Phase 3.29 · Ride-hailing architecture.** [Play The Surge Hour](surge-hour.md). Match passengers in batches, stabilize fares and move drivers before a stadium empties. Compare a cheaper design against the number of rides lost in each district.
- **Phase 3.30 · Social media architecture.** [Explore The Viral Post](viral-post.md). Follow a photo across six communities. Choose when to prepare feeds, count retried likes once, explain whose posts are visible and protect a deleted post. Compare cost with the time a reader waits.
- **Phase 3.31 · Benchrift Universe.** [Run The Night Everything Connected](universe.md). Follow a highlight across eight products. Trace a delayed payment through shared infrastructure, compare forked designs and use SQL evidence to defend a repair.
- **Phase 3.32 · Engineering Career Mode.** [Start The Garage](garage.md). Take Nexa from zero to one hundred registrations, compare architecture costs, measure SQL lookups and explain what changed on a second timeline.
- **Phase 3.33 · First Customers.** [Open the Engineering Desk](first-customers.md). Grow Nexa to 10,000 registrations through tracing, SQL, pagination, connection management and a staged release.
- **Phase 3.34 · Going Viral.** [Run the festival](going-viral.md). Grow to 100,000 registrations, compare incident timelines and demonstrate safe payments.
- **Phase 3.35 · Growing Pains.** [Modernize Nexa](growing-pains.md). Plan work for five engineers, compare architecture drafts, verify migration evidence and reach one million registrations.
- **Phase 3.36 · The Breaking Point.** [Run Mission Control](breaking-point.md). Follow five incidents from one to five million registrations, compare recovery costs and lead the Staff Engineer review.
- **Phase 3.37 · Building an Ecosystem.** [Open Platform Studio](building-an-ecosystem.md). Support eight partners, compare quotas and reliability, verify tenant data and defend a ten-million-customer launch.
- **Phase 3.38 · Going Global.** [Explore Nexa Atlas](going-global.md). Expand to six regions, compare customers and survive ONEWORLD 2027 at fifty million registrations.
- **Phase 3.39 · The Hundred Million Club.** [Explore Nexa Command](hundred-million-club.md). Grow to 100 million customers, trace one booking, defend the design and explore new scenarios in Infinite.
- **Phase 3.40 · Benchrift Forge.** [Investigate The 3 AM Deployment](forge.md). Find repeated customer lookups, repair SQL, preserve guest orders and separate local timings from traffic estimates. Export the evidence and a monitoring plan.
- **Phase 3.41 · The Memory Monster.** [Explore Memory City](memory-monster.md). Follow retained references, measure JavaScript membership tests and compare memory budgets across a simulated day.
- **Phase 3.42 · The Cache That Lied.** [Trace NX-4824](cache-that-lied.md). Distinguish fast answers from correct ones, repair stale writes and protect venue entry during a simulated outage.
- **Phase 3.43 · The Million Request Challenge.** [Protect the concert sale](million-request-challenge.md). Measure six limiters locally and explain when a waiting room protects payments.
- **Phase 3.44 · The Query That Killed Production.** [Investigate a slow order page](query-that-killed-production.md). Compare real SQL plans, preserve every order and rehearse a Black Friday release.
- **Phase 3.45 · The Deadlock at Midnight.** [Follow the lock owners](deadlock-at-midnight.md). Trace a circular wait, verify rollback and compare prevention with safe retries.
- **Phase 3.46 · The Infinite Event Loop.** [Trace a delayed payment](infinite-event-loop.md). Predict callback order, repair starvation, measure Web Workers and protect checkout in a simulated sale.
- **Phase 3.47 · The Connection Pool Crisis.** [Follow a missing loan](connection-pool-crisis.md). Diagnose a checkout outage, repair transaction cleanup, test pool capacity and explain the result in an incident postmortem.
- **Phase 3.48 · The Ghost Bug.** [Capture an intermittent error](ghost-bug.md). Replay competing requests, minimize a failing schedule and compare repairs before exporting a standalone regression test.
- **Phase 3.49 · The Deployment That Broke Everything.** [Release checkout during a sale](deployment-crisis.md). Compare rollout strategies, protect customers and demonstrate a safe rollback with local SQL.
- **Phase 3.50 · Benchrift LiveOps.** [Take the on-call shift](liveops.md). Follow a failed checkout from alert to recovery, explain the impact and compare alternate responses to The Silent Outage.
- **Phase 3.51 · The Black Box.** [Investigate a misleading dashboard](black-box.md). Cross-check telemetry against the payment ledger, restore monitoring and prove the alert would have warned the team.
- **Phase 3.52 · The Database Is Full.** [Protect paid orders during storage exhaustion](database-full.md). Plan maintenance, check archive integrity and compare capacity forecasts.
- **Phase 3.53 · The Expired Certificate.** [Trace a checkout that fails before HTTP](expired-certificate.md). Compare DNS caches, deploy a replacement and test renewal under failure.
- **Phase 3.54 · The Day Time Broke.** [Reconstruct an order across drifting clocks](day-time-broke.md). Restore synchronization safely and compare time policies over a simulated year.
- **Phase 3.55 · The Third-Party Meltdown.** [Recover from a payment provider outage](third-party-meltdown.md). Verify uncertain charges, isolate slow dependencies and compare ten stress scenarios.
- **Phase 3.56 · The Runaway Cloud Bill.** [Trace cost increases from the bill to the deployment](runaway-cloud-bill.md). Right-size a fleet, protect service quality and test twelve monthly incidents.
- **Phase 3.57 · The Great Migration.** [Move Nexa while orders keep arriving](great-migration.md). Verify data with local SQL, switch writers and prove that a rollback preserves acknowledged orders.
- **Phase 3.58 · The Backup That Never Worked.** [Prove a recovery from damaged backups](backup-recovery.md). Rescue valid transactions, verify financial records and test a year of recovery drills.
- **Phase 3.59 · The Configuration Catastrophe.** [Investigate a global feature release](configuration-catastrophe.md). Compare desired and effective values, trace a customer and prove a safe rollout.

The [product requirements](../output/pdf/Benchrift-PRD.pdf) define the acceptance checks and proposed roadmap.
- **Future · local repository runner.** With explicit permission, use a selected revision and generate competing patches in separate environments. Keep the test criteria outside agent control. Show changes, failed checks and reproducible reports. Require review before applying a patch.
- **Future · hosted agents.** Only after validating demand and cost, add strong isolation, permissions, time and spend limits, cleanup, and opt-in monitoring to revisit a decision. Charge for hosted execution. Keep the educational playground independent of paid capacity.

## How to validate the idea

Give five developers a task. “At 600 requests per second, do we need caching? What if traffic doubles? What if almost nobody repeats a search?” Observe whether they can justify a decision and describe which evidence is missing. Ask what they would want to measure in their own application. No telemetry or accounts are required.
