# Benchrift

**Which search strategy fits today, and when will it stop meeting our goal?**

Benchrift is a browser-based engineering playground. Explore a simulated store in **Playground**, run real DuckDB-Wasm product lookups on your device in **Benchmark**, follow the same shopper through two designs in **Canvas**, build your own architecture in **Studio**, defend your design in **Interviews**, design a social, ride-hailing, delivery, streaming, messaging, shopping, link or ticket service in **Architect** and compare repairs in **Review**.

[Product requirements (PDF)](output/pdf/Benchrift-PRD.pdf) · [The Configuration Catastrophe](docs/configuration-catastrophe.md) · [The Backup That Never Worked](docs/backup-recovery.md) · [The Great Migration](docs/great-migration.md) · [The Runaway Cloud Bill](docs/runaway-cloud-bill.md) · [The Third-Party Meltdown](docs/third-party-meltdown.md) · [The Day Time Broke](docs/day-time-broke.md) · [The Expired Certificate](docs/expired-certificate.md) · [The Database Is Full](docs/database-full.md) · [The Black Box](docs/black-box.md) · [LiveOps](docs/liveops.md) · [The Deployment That Broke Everything](docs/deployment-crisis.md) · [The Ghost Bug](docs/ghost-bug.md) · [The Connection Pool Crisis](docs/connection-pool-crisis.md) · [The Infinite Event Loop](docs/infinite-event-loop.md) · [The Deadlock at Midnight](docs/deadlock-at-midnight.md) · [The Query That Killed Production](docs/query-that-killed-production.md) · [The Million Request Challenge](docs/million-request-challenge.md) · [The Cache That Lied](docs/cache-that-lied.md) · [The Memory Monster](docs/memory-monster.md) · [Forge](docs/forge.md) · [The Hundred Million Club](docs/hundred-million-club.md) · [Going Global](docs/going-global.md) · [Building an Ecosystem](docs/building-an-ecosystem.md) · [The Breaking Point](docs/breaking-point.md) · [Growing Pains](docs/growing-pains.md) · [Going Viral](docs/going-viral.md) · [First Customers](docs/first-customers.md) · [The Garage](docs/garage.md) · [Benchrift Universe](docs/universe.md) · [The Viral Post](docs/viral-post.md) · [The Surge Hour](docs/surge-hour.md) · [The Dinner Rush](docs/dinner-rush.md) · [The Final Whistle](docs/final-whistle.md) · [The Midnight Message Storm](docs/midnight-storm.md) · [The Black Friday Meltdown](docs/black-friday.md) · [Architecture Playground](docs/billion-link.md) · [The Blank Canvas Challenge](docs/blank-canvas.md) · [Architecture Review](docs/600-credit-challenge.md) · [Maya Intelligence](docs/maya-intelligence.md) · [Interview Room walkthrough](docs/million-fan-rush.md) · [The Perfect Storm walkthrough](docs/perfect-storm.md) · [The Continental Blackout walkthrough](docs/continental-blackout.md) · [The Double Charge walkthrough](docs/double-charge.md) · [The Double Booking walkthrough](docs/double-booking.md) · [The Two Kings walkthrough](docs/two-kings.md) · [The Overloaded Shard walkthrough](docs/overloaded-shard.md) · [The Great Reshuffle walkthrough](docs/great-reshuffle.md) · [The Vanishing Cache walkthrough](docs/vanishing-cache.md) · [The Uninvited Traffic walkthrough](docs/uninvited-traffic.md) · [The Invisible Bottleneck walkthrough](docs/invisible-bottleneck.md) · [The Phantom Refund walkthrough](docs/phantom-refund.md) · [The Missing Order walkthrough](docs/missing-order.md) · [The Last Pair walkthrough](docs/last-pair.md) · [The Midnight Drop walkthrough](docs/midnight-drop.md) · [The Domino Effect walkthrough](docs/domino-effect.md) · [False Recovery walkthrough](docs/false-recovery.md) · [Retry Storm walkthrough](docs/retry-storm.md) · [Database Down walkthrough](docs/failure-lab.md) · [Studio walkthrough](docs/studio.md) · [Product vision and complete user journey](docs/vision.md) · [Flash Sale Replay guide](docs/canvas.md) · [Beginner’s guide to the code](docs/walkthrough.md) · [Mobile view](docs/mobile.png)

![Benchrift search playground with three latency curves and workload controls](docs/playground.png)

## Run locally

Use Node.js 22.18 or a newer LTS release and npm. From the repository folder, run these commands.

~~~sh
npm ci
npm run dev
~~~

Open the local URL printed by Vite. No accounts, keys or paid services are needed. All fonts and computation are local. To stop the server, press Control+C in its terminal.

## LiveOps · The Configuration Catastrophe

Open **LiveOps → 10 · The Configuration Catastrophe**. Trace a failed checkout, find the timeout override that survives rollback and release the fix in stages. [Follow the configuration walkthrough](docs/configuration-catastrophe.md).

## LiveOps · The Backup That Never Worked

Open **LiveOps → 09 · The Backup That Never Worked**. Find a usable backup, rewind to the last healthy second and rescue orders before reopening checkout. [Follow the recovery walkthrough](docs/backup-recovery.md).

## LiveOps · The Great Migration

Open **LiveOps → 08 · The Great Migration**. Find missing orders despite matching row counts, test the new database with shadow reads and recover without losing writes. [Follow the guided migration](docs/great-migration.md).

## LiveOps · The Runaway Cloud Bill

Open **LiveOps → 07 · The Runaway Cloud Bill**. Trace six cost increases across 248 fictional resources, stress-test a smaller fleet and defend the budget. [Follow the FinOps walkthrough](docs/runaway-cloud-bill.md).

![Cloud Cost Command Center](docs/finops-overview.png)

## LiveOps · The Third-Party Meltdown

Open **LiveOps → 06 · The Third-Party Meltdown**. Trace a payment outage, reconcile five ledger exceptions and route new traffic without double charging customers. [Try the walkthrough and Game Day](docs/third-party-meltdown.md).

![Dependency Control Tower](docs/meltdown-tower.png)

## LiveOps · The Day Time Broke

Open **LiveOps → 05 · The Day Time Broke**. Reconstruct an order from contradictory timestamps, synchronize twelve servers and replay a year of time failures. [Follow the incident walkthrough](docs/day-time-broke.md).

![Time Observatory](docs/time-observatory.png)

## LiveOps · The Expired Certificate

Open **LiveOps → 04 · The Expired Certificate**. Trace a failed checkout, repair the renewal job and check what every edge serves. [Try the guided recovery and reroute experiment](docs/expired-certificate.md).

![Connection Journey](docs/tls-journey.png)

## LiveOps · The Database Is Full

Open **LiveOps → 03 · The Database Is Full**. Find the fastest-growing files, schedule maintenance and verify an archive before the sale fills the disk. [Follow the guided recovery](docs/database-full.md) or let the volume fill and rescue the pending orders.

![Storage Atlas and the festival sale forecast](docs/storage-atlas.png)

## LiveOps · The Black Box

Open **LiveOps → 02 · The Black Box**. Follow six clues to find missing orders behind a healthy dashboard. Compare reported and actual traffic, reconcile charges with DuckDB and test a preventive alert. [Follow the investigation](docs/black-box.md).

![Reality Lens comparing a stale dashboard with current order success](docs/black-lens.png)

## LiveOps · The Silent Outage

Open **LiveOps** and begin your first on-call shift at Nexa. Payments are failing while every server passes its checks. Follow an order, coordinate the response and compare fixes on identical traffic. [Try the guided investigation](docs/liveops.md).

![Nexa checkout incident with passing pod checks and a saturated orders database](docs/live-ops.png)

## Forge · The Deployment That Broke Everything

Open **Forge → 10 · The Deployment That Broke Everything**. Release checkout during a million-request sale. Compare four rollout strategies, catch a UPI timeout and test whether the old app can still read the database. [Replay the incident](docs/deployment-crisis.md) and compare three outcomes on the same traffic.

![Stable and candidate checkout fleets during the payment peak](docs/release-universe.png)

## Forge · The Ghost Bug

Open **Forge → 09 · The Ghost Bug**. Rewind an intermittent cart error, adjust request timings and reduce a failing recording. Compare repairs on the same events, explore all 20 like schedules and export a standalone Node regression test. [Follow the five missions](docs/ghost-bug.md).

![Ghost Observatory with two out-of-order requests](docs/ghost-universe.png)

## Forge · The Connection Pool Crisis

Open **Forge → 08 · The Connection Pool Crisis**. Trace a missing return on slot 27, test cleanup and replay one million simulated requests. Try a hidden diagnosis or a timed handoff and export a postmortem. [Follow the five missions](docs/connection-pool-crisis.md).

![Connection Observatory and checkout trace](docs/pool-universe.png)

## Forge · The Infinite Event Loop

Open **Forge → 07 · The Infinite Event Loop**. Predict console output, compare Promise schedules and rescue a frozen cart. Measure real browser workers before testing the design against a simulated million requests. [Follow the five missions](docs/infinite-event-loop.md).

![Nexa event loop replay](docs/loop-universe.png)

## Forge · The Deadlock at Midnight

Open **Forge → 06 · The Deadlock at Midnight**. Interrupt a real local wallet transaction, inspect a simulated lock cycle and rescue a ticket sale. Build a puzzle with up to five transactions and share its code. [Walkthrough and sample puzzles](docs/deadlock-at-midnight.md)

![Lock Universe with three blocked transactions](docs/lock-universe.png)

## Forge · The Query That Killed Production

Open **Forge → 05 · The Query That Killed Production**. Replace 1,001 database calls, check for missing guest orders and explore real DuckDB execution plans. Test a composite cursor and defend your design during a simulated Black Friday sale. [Walkthrough and scenario codes](docs/query-that-killed-production.md)

![Query Universe during the order history incident](docs/query-universe.png)

## Forge · The Million Request Challenge

Open **Forge → 04 · The Million Request Challenge**. Catch a burst that slips through a time limit, repair a token bucket and compare six algorithms locally. Protect payments during a simulated million-request sale and export the evidence. [Walkthrough and replay codes](docs/million-request-challenge.md)

![Traffic Universe during a simulated API outage](docs/rush-universe.png)

## Forge · The Cache That Lied

Open **Forge → 03 · The Cache That Lied**. Trace a cancelled ticket across five screens, fork a race, test delivery failures and verify guarded repairs with DuckDB and a JavaScript Map. [Investigate NX-4824](docs/cache-that-lied.md) before running the million-scan festival.

![Truth Map showing conflicting versions of a cancelled ticket](docs/truth-map.png)

## Forge · The Memory Monster

Open **Forge → 02 · The Memory Monster**. Compare two snapshots, trace a retained profile, benchmark five JavaScript collections and repair the service before a simulated 24-hour load test. Explore [the five missions and local case study](docs/memory-monster.md).

![Memory City at 07:05](docs/memory-monster.png)

## Forge · The 3 AM Deployment

Open **Forge** and investigate why 32 orders require 33 database calls. Follow one order through the deployed loop, fork a SQL repair and compare it with Maya in DuckDB. Rehearse a flash sale, simulate rollback and export a case study. [Follow the guided incident](docs/forge.md).

![Forge incident workspace](docs/forge.png)

## The Hundred Million Club · Grow Nexa from 50M to 100M

Open **Career → Quick Start · Chapter 08** or continue from a promoted Atlas career. In [Nexa Command](docs/hundred-million-club.md), forecast capacity, benchmark three queries and lead 140 engineers through a global ticket release. Follow Anaya’s booking, compare designs with Maya and export your architecture defense. All eight chapters are playable locally.

![Nexa Command during the final release](docs/nexa-command.png)

## Going Global · Operate Nexa across six regions

Open **Career → Quick Start · Chapter 07** or continue from a promoted Chapter 06 career. Move a fan around the map, compare regional latency, trace restricted copies and protect the last seat. Prepare for a global festival in [Nexa Atlas](docs/going-global.md).

![Nexa Atlas international routes](docs/nexa-atlas.png)

## Building an Ecosystem · Open Nexa to eight partners

Open **Career → Quick Start · Chapter 06** or continue from a promoted Chapter 05 career. Publish a booking API, check tenant isolation with DuckDB and recover missing notifications. Grow to ten million registrations in [Platform Studio](docs/building-an-ecosystem.md).

![Nexa Connect at the final ticket drop](docs/platform-studio.png)

## The Breaking Point · Keep Nexa running for five million customers

Open **Career → Quick Start · Chapter 05** or continue your promoted Chapter 04 branch. Trace a slow payment, protect seat H12 and switch regions during a ticket rush. Compare two recovery budgets and lead the incident review in [Mission Control](docs/breaking-point.md).

![Mission Control during the first payment delay](docs/breaking-point.png)

## Growing Pains · Modernize Nexa for a million customers

Open **Career → Quick Start · Chapter 04** or continue a promoted Going Viral release. Compare module boundaries, plan a five-person sprint, investigate paid bookings with SQL and roll back an incorrect ticket fee. Each assignment ends with a simulated pull request.

[Explore Engineering HQ](docs/growing-pains.md) · [Compare the two reference architectures](tests/growth.test.mjs)

![Engineering HQ and the Nexa architecture](docs/growing-pains.png)

## Going Viral · Grow Nexa to 100,000 customers

Choose **Career → Quick Start · Chapter 03** or continue a promoted Chapter 02 release. Run a five-minute festival rush, inspect the customer experience and pin a timeline. Rewind, repair the system and compare payment safety at the same load.

[Walk through the Control Room](docs/going-viral.md) · [Reproduce the finale](tests/viral.test.mjs)

![Nexa Control Room during an influencer traffic spike](docs/going-viral.png)

## Grow Nexa to 10,000 customers

Open **Career → Quick Start · Chapter 02** or continue your promoted Garage branch. Trace a slow search, write real SQL in DuckDB, repair pagination, rescue the connection pool and roll back a risky release. Compare customer retention across campaigns and export your review.

[Play First Customers](docs/first-customers.md) · [Check the simulation](tests/first.test.mjs)

![First Customers Engineering Desk](docs/customers.png)

## Become Nexa’s first engineer

Open **Career → Meet the founders** to play **The Garage**, chapter one of *From Zero to One Hundred Million*. Choose a deadline, spend 500 simulated credits, benchmark catalog search in real DuckDB and recover a stalled launch. Fork an earlier decision to see what changes. Your browser keeps the career and can export a portfolio and backup.

[Play the first five assignments](docs/garage.md) · [Compare the launch models](tests/career.test.mjs)

![The Garage with an interactive desk, server rack and founder brief](docs/garage.png)

## Run eight products through a championship final

Open **Universe → The Night Everything Connected**. Follow a viral highlight across eight products, protect orders when shared services fail and replay a lost payment receipt from a customer’s phone. Try two designs on the same night and use five real DuckDB queries to check your reasoning. The workload and customer journeys are simulated locally.

[Explore Benchrift Universe](docs/universe.md) · [Read the simulation model](src/universe/model.ts) · [Check reference results](tests/universe.test.mjs)

![Nexa city showing eight connected products and the current mission](docs/nexa-city.png)

## Keep a viral post fast and private

Open **Architect → Social Media → Start guided replay**. Follow one stadium photo from a celebrity repost to deletion. Try the feed as two different people. Then change the distribution policy, check a retried like in DuckDB, inspect the ranking and prove that an old bookmark cannot reveal a private post.

[Play The Viral Post](docs/viral-post.md) · [Compare design checks](tests/ripple.test.mjs)

![Ripple shows how a stadium photo reaches six communities](docs/viral-post.png)

### Check startup speed

Run `npm run build` and `node tests/performance.mjs --social` with Chrome installed. The test opens seven fresh browser contexts per route and reports the median time to the first animation frame after the target appears in the DOM. Bytes are decoded JavaScript loaded during startup. Network transfer size, first paint and real user latency can differ. For Career, `chapterMs` measures Quick Start to the first frame with the workspace. `tabMs` measures the median frame delay when switching between Monitor and API Lab. Chapter 03 reports opening time in `viralMs` and panel switching in `inspectorMs`. Chapter 04 adds `hqMs` for opening Engineering HQ and `hqPanelMs` for switching between Overview and Time Machine. Chapter 05 measures Mission Control opening, switching panels and moving through the replay in `missionMs`, `missionPanelMs` and `scrubMs`. One local Chrome run measured 19 ms, 17 ms and 17 ms respectively. Chapter 06 adds `platformMs` and `platformPanelMs` for opening Platform Studio and switching between Overview and Traffic. One local Chrome run measured 19 ms and 17 ms respectively. Chapter 07 adds `atlasMs` for opening the map and `atlasPanelMs` for switching between World and Regions. A local Chrome run measured 18 ms and 17 ms respectively. Chapter 08 measures opening Nexa Command, switching panels and changing architecture levels with `commandMs`, `commandPanelMs` and `layerMs`. A local Chrome run recorded 17 ms for each. Forge opens the investigation before loading CodeMirror or DuckDB. In one local run the median time to the investigation was 73 ms across seven fresh Chrome contexts. The same diagnostic for Memory City measured 82 ms locally. Its JavaScript benchmark worker starts on demand. The Truth Map opened in 137 ms locally across seven fresh contexts. Switching between already loaded investigation views took a median 17 ms in a local Chrome check. These measurements exclude on-demand database startup.

| Local Chrome route | Before Phase 3.30 | After Phase 3.30 | Startup JavaScript |
| --- | ---: | ---: | ---: |
| Playground | 46 ms | 44 ms | 270 → 240 KB |
| Architect | 355 ms | 66 ms | 487 → 256 KB |
| Ride Hailing | 357 ms | 87 ms | 563 → 500 KB |

These measurements used an empty library on one machine. The gallery loads readers for existing saves as needed. Canvas and Benchmark fetch their code on first visit. Returning to Benchmark keeps its results.

## Get a city home after the match

Open **Architect → Ride Hailing → Start guided shift**. Match two passengers with two drivers, compare a ₹900 fare with a smoothed quote and protect a driver from competing bookings. Replay 100,000 simulated requests with 15,000 drivers and check the weakest district before cutting infrastructure costs.

[Play through The Surge Hour](docs/surge-hour.md)

![Drift shows the stadium rush and surge in six districts](docs/surge-hour.png)

## Run a dinner shift in Bengaluru

Open **Architect → Food Delivery → Start guided rush**. Close a road, compare rider assignments and track one order through a kitchen and a GPS outage. Dash runs local pathfinding, three DuckDB exercises and a simulated evening with 50,000 requests. Compare cancellations and contribution before choosing a cheaper design.

[Play through The Dinner Rush](docs/dinner-rush.md)

![Dash city map and delivery controls during a rider shortage](docs/dinner-rush.png)

## Keep the winning goal live

Open **Architect → Video Streaming → Start guided final**. Follow the final five minutes of a football match. Tune the player, reroute fans when Mumbai fails and compare the moment three friends see the winning goal. Pulse draws the match in the browser and simulates six groups of viewers. Analyze the replay with real DuckDB queries and defend your design to Maya.

[Play through The Final Whistle](docs/final-whistle.md)

![Three friends see different scores while a reaction arrives through Orbit](docs/pulse-friends.png)

## Send a message at midnight

Open **Architect → Messaging → Start guided storm**. Disconnect Aarav, send a message from Riya and restart the gateway. Can Aarav see it when he returns? Follow one message through Orbit, then see how five million connections change the problem. Run real SQL in DuckDB, compare three designs and defend your choices. The crowd is simulated. A companion tab can exchange sample messages locally.

[Walk through The Midnight Message Storm](docs/midnight-storm.md)

![Riya and Aarav testing offline delivery in Orbit](docs/orbit-devices.png)

## Run a Black Friday sale

Open **Architect → E-commerce → Start guided sale**. Design NovaCart for five million visitors and 10,000 phones. Follow a customer through checkout, reproduce a stock race in DuckDB and compare three designs during a database outage. All payments, traffic and business results are simulations.

[Walk through The Black Friday Meltdown](docs/black-friday.md)

![NovaCart storefront and Customer X-Ray](docs/novacart-store.png)

## Design a service for a billion links

Open **Architect → URL Shortener → Start guided missions**. Create a short code, handle a viral surge, expire a campaign, race two writers in DuckDB and keep writes running during an outage. Predict which design survives a cache failure and compare them on the same clock. The billion-link workload uses simulated totals. No destination is contacted.

[Walk through The One-Billion-Link Challenge](docs/billion-link.md)

![Architecture Playground with eight playable labs](docs/architecture-playground.png)

## Generate an architecture from a ticket brief

Open **Architect → Ticket Booking** and choose **Start challenge**. Estimate opening traffic, confirm the contract and replay five architecture decisions. Select a service, preview a change or edit a copy. Test a colder cache, compare costs, run the local seat experiment and defend a passing design. Standard planning is free and runs locally. Optional on-device AI suggests read paths and asks follow-up questions.

[Walk through The Blank Canvas Challenge](docs/blank-canvas.md)

![Maya explains a generated ticket service beside a live architecture map and cost inspector](docs/blank-canvas.png)

## Take The 600-Credit Challenge

Open **Review** and find out why a 655-credit ticket service drops 5,000 requests per second when the cache hit rate falls to 85%. Choose **Find alternatives**, preview the 600-credit design and compare all ten checks. Run a real local DuckDB seat experiment, save a fork and export your report. Optional on-device AI asks follow-ups. The search, scoring and guided review work without a model download.

[Follow the challenge step by step](docs/600-credit-challenge.md)

![Maya identifies the overloaded database during a concert ticket sale](docs/600-credit-challenge.png)

## Practise a system design interview

Open **Interviews → The Million Fan Rush**. One million fans want 20,000 seats. Ask Maya about the workload, sketch a design and use DuckDB to see what happens when two fans claim H12. Test a traffic spike, a lost payment reply and a budget cut. Review your decisions and try a different design from any recorded step.

Choose guided practice, a 45-minute mock or a 25-minute challenge. Standard Maya runs locally. Optional on-device AI can ask follow-up questions in The Million Fan Rush. Traffic, costs and API calls are simulated. Learn how to reproduce the results in the [beginner walkthrough](docs/million-fan-rush.md).

![Interview Room scenario selection and practice formats](docs/interviews.png)

## Challenge a design with Maya

Tell Maya “My system can never double book H12.” Predict an outcome, run the local SQL race and check your assumptions against two competing writes. Try a payment retry, a lower cache hit rate, doubled read traffic or a regional outage. Review the results in Interview memory.

All five checks work without AI. **Set up local AI** offers optional follow-up questions on WebGPU devices. Enabling it downloads about 300 MB from Hugging Face and GitHub. Inference runs on the device and does not change scoring. See the [guide to Maya](docs/maya-intelligence.md) for setup, privacy and examples.

![Maya asking for a prediction before a real seat reservation check](docs/maya-intelligence.png)

## Build a system in Studio

Open **Studio → Flash Sale Replay**. Fork the cached design, change the cache hit rate and select **Compare designs**. Follow a single request through the edited diagram. Drag a new component onto a connection to change the route. Projects save in your browser and can be imported and exported as JSON.

[Step-by-step Studio experiment and code tour](docs/studio.md)

![Editable Flash Sale Replay in Benchrift Studio](docs/studio.png)

## Practice recovering from an outage

Open **Studio → Database Down** and select **Run incident**. At the guided pause, compare shoppers #41 and #42. Restore the database early and open **Incident report** to see how long the queue took to clear. Open **Failure Lab** on your own connected designs to schedule failures, inject them during playback or try a recovery with double capacity.

[Failure Lab guide and example results](docs/failure-lab.md)

![Database Down with a live request trace and a timeline of waiting requests](docs/database-down.png)

## Stop a retry storm

In **Studio → Retry Storm**, run the guided incident. The cache fails and shoppers start asking for the same price twice. At the pause, inspect shopper #89, choose **Limited** and **Fork here**. Compare both outcomes to see why fewer requests can help more shoppers get an answer.

[Follow the experiment and understand the results](docs/retry-storm.md)

![Retry Storm showing the queue, retry controls and failure timeline](docs/retry-storm.png)

## Test a recovery before restoring traffic

In **Studio → False Recovery**, run the incident and fork with **Balanced** at 500 ms. At the first successful probe, choose whether to trust the connection. Compare normal replies, older saved prices, errors and failed calls. Select a line in your own Studio design to add a circuit breaker, or combine it with **Retry Storm**.

[Explore the timeline and reference results](docs/false-recovery.md)

![False Recovery and the circuit inspector](docs/false-recovery.png)

## Redirect traffic when a replica fails

In **Studio → The Domino Effect**, select **Run incident**. At 1,200 ms, fork with **Capacity-aware** and inspect request #148. See how a faster server with a longer line can finish first. Resume and compare the number of shoppers served within 500 ms. To try your own design, select a load balancer in Studio and open **Automatic failover**.

[Walk through all five strategies and the recovery timeline](docs/domino-effect.md)

![The Domino Effect with three replicas and a routing decision for request 148](docs/domino-effect.png)

## Scale for a midnight launch

Open **Studio → The Midnight Drop**, enable **Challenge** and select **Start drop**. At midnight, choose **Rewind & pre-warm**. Watch four more servers become ready in time for the sale. Resume through the lull, follow shopper #313 and compare the cost of meeting a 500 ms deadline. To save your own settings, select a connected load balancer and open **Auto Scaling Group**.

[Try five scaling strategies and read the simulated bill](docs/midnight-drop.md)

![The Midnight Drop with two ready servers and four starting](docs/midnight-drop.png)

## Stop a double sale in Consistency Lab

Open **Studio → The Last Pair**. At 200 ms, compare the primary with the copy Dev reads. Resume to see the second receipt or fork with **Atomic reservation** to protect checkout. Try simultaneous primary reads to see how even accurate answers can lead to a double sale. Open **Database Cluster** on a Studio database to configure your own experiment.

[Follow both shoppers through the transaction timeline](docs/last-pair.md)

![The Last Pair paused while two inventory updates travel to the replicas](docs/last-pair.png)

## Trace a missing order

Open **Studio → The Missing Order**. Watch checkout succeed while Shipping never hears about the sale. Choose **Rewind & protect** to save the order and its event together. Then try **The Double Delivery** to see how a worker can ship twice after a crash.

[Event Lab](docs/missing-order.md) includes five experiments, Queue X-Ray, message payloads, dead-letter repair and downloadable comparisons. Open it from any Studio message queue to save your own policy. All experiments run locally in the browser.

![Shipping interrupted after completing an order in Event Lab](docs/missing-order.png)

## Investigate a missing refund

Open **Studio → The Phantom Refund**. At 900 ms, compare the customer’s receipt with the payment ledger. Run reconciliation, restart the failed service and recover the missing credit. Then test a lost confirmation where retrying blindly pays twice.

[Saga Lab](docs/phantom-refund.md) includes five incidents, two coordination modes, an editable checkout and recovery workflow, a money flow inspector and downloadable comparisons. All amounts and timings are simulated locally.

![The Phantom Refund at the moment the receipt and payment ledger disagree](docs/phantom-refund.png)

## Investigate an eight-second checkout

Open **Studio → The Invisible Bottleneck**. All health checks pass, but the customer is still waiting. Reveal missing spans, inspect who owns each connection, pin evidence and test a repair against identical traffic.

[Trace Lab](docs/invisible-bottleneck.md) includes five observability challenges, synchronized charts, correlated logs, trace sampling and printable postmortems. Open it from a connected Studio component to instrument your own design.

![A checkout with a 7.5-second wait for a database connection](docs/invisible-bottleneck.png)

## Protect checkout in Traffic Lab

Open **Studio → The Uninvited Traffic**. Follow checkout BR-1507 through a crowded gateway. Compare a shared cap with a bucket per client, then see how the store responds when its database slows. Five guided incidents cover fairness, backpressure and retries. Add an API gateway or rate limiter to your own Studio design to try a custom policy.

[Reproduce the three runs and learn the controls](docs/uninvited-traffic.md)

![Traffic Lab showing the gateway and queue during the sale](docs/uninvited-traffic.png)

## Stop a stampede in Cache Lab

Open **Studio → The Vanishing Cache**. A thousand people want the same shoe just as its saved price expires. Step through midnight, inspect BR-2000 in Trace Lab and try **Shared read → Run as B**. The same 14,900 simulated arrivals now trigger 196 database reads instead of 9,223.

[Follow the five cache investigations](docs/vanishing-cache.md) to see when sharing a read spreads an old price, how to handle a missed update and which products deserve scarce memory. You can also bring in timings from a local DuckDB measurement.

![Cache memory and pending reads during the midnight rush](docs/vanishing-cache.png)

## Add a server in The Great Reshuffle

Open **Studio → The Great Reshuffle**. At 4,600 ms the East router knows about a fourth server and West still sees three. Follow SKU-1042 and discover why a healthy new server can cause a database queue. Replay the same 17,250 shoppers with a ring, then vary the number of positions per server.

[Explore the five routing investigations](docs/great-reshuffle.md) covering service discovery, consistent hashing, hot products and recovery. Compare seven routing strategies or replay traffic from your own Studio design.

![The Great Reshuffle showing which products change servers](docs/great-reshuffle.png)

## Test a design in Chaos Lab

Open **Studio → The Perfect Storm** and predict what happens when six faults overlap during a 100,000-customer sale. Follow the first database errors, remove one fault with **What if** and replay the same traffic with a protected design. Select **Chaos Lab** in the Studio editor to test your own connected architecture.

[Five guided challenges, scoring and example results](docs/perfect-storm.md)

![The Perfect Storm at the guided pause with the editable fault schedule](docs/perfect-storm.png)

## Recover from a regional blackout

Open **Studio → The Continental Blackout**. Follow Asha’s receipt across the map when Mumbai goes offline. Inspect Singapore’s missing orders before moving checkout. Compare a fast switch with a protected one and bring Mumbai back safely. Try five guided challenges and a six-region sale with 100,000 simulated customers. The map, traffic and recovery model run locally.

[Global Resilience Lab walkthrough and example results](docs/continental-blackout.md)

![The Continental Blackout at the decision point in Global Resilience Lab](docs/continental-blackout.png)

## Prevent a double charge

Open **Studio → The Double Charge**. At the 500 ms pause, checkout has timed out but the wallet shows a debit. Follow the payment through Request DNA, recover the lost reply and compare seven ways to handle retries. Check your answer with two real local DuckDB connections.

[Idempotency Lab walkthrough and 10,000-order experiment](docs/double-charge.md)

![Rift Arena checkout times out while the simulated wallet shows a payment](docs/double-charge.png)

## Stop two buyers booking the same seat

Open **Studio → The Double Booking**. Pause at 190 ms and step forward twice. Why do Asha and Dev both have tickets for H12 when the database shows one owner? Change their timing, compare seven strategies and prevent duplicate orders during a 10,000-customer sale. Use **SQL Lab** to check conditional writes and rollback with two local DuckDB connections.

[Concurrency Lab walkthrough and reference results](docs/double-booking.md)

![Two buyers competing for concert seat H12 in the Concurrency Lab](docs/double-booking.png)

## Investigate a split vote

Open **Studio → The Two Kings**. Switch between A and C after the network breaks, inspect the votes and follow Asha’s order to the courier service. Rewind and try a majority commit before dispatch. The [Consensus Lab walkthrough](docs/two-kings.md) explains the five challenges and how to experiment with your own network.

## Move a busy customer group

Open **Studio → The Overloaded Shard**. Track Asha’s confirmed order as group 42 moves between databases. Drag a group or choose a destination, compare three runs and test a worker crash. In **SQL Lab**, use local DuckDB tables to find a missing update even when row counts match. The [Shard Lab walkthrough](docs/overloaded-shard.md) explains all five challenges.

## Your first Playground experiment

1. Start with one million products, 700 searches per second and a 150 ms average latency target. Select **Indexed search** to see why caching can be faster but unnecessary.
2. Click **Try the limit at 848 req/s**. The index now takes about 150.3 ms. Caching is the only strategy still within target. Click **Back** to compare.
3. Take traffic to 1,100 and lower cache hits to zero. Each request now pays for a cache lookup and still needs the database. None of these strategies satisfies the goal.
4. Choose **Save run**, change an input and reopen the snapshot from **Saved runs**. These snapshots live only in local browser storage. **Share** copies a URL with the four inputs and a model version. A localhost URL requires a local copy running at that address.

## Measure the database

Open **Benchmark** and choose **Run benchmark**. Compare identical product lookups on a plain table, an indexed copy and a JavaScript cache backed by the indexed copy. Inspect the observed query plans and export the round averages. The first run loads the database engine on demand.

[Step-by-step benchmark guide](docs/benchmark.md) · [Sample JSON report](docs/example-run.json)

![Measured lookup times from a local DuckDB run](docs/benchmark.png)

## Trace a flash sale

Select **Canvas** and press **Replay**. The simulation pauses one second into a sale so you can compare waiting lines. Follow search #87, switch on a second reader or try sending the whole crowd at once. Select **Share moment** to copy the exact design, selected request and time. These are simulated queues with explicit capacity assumptions.

[Walk through the simulation](docs/canvas.md) · [Mobile canvas](docs/flash-sale-mobile.png)

![Search 87 waits on route A and finishes through a cache on route B](docs/flash-sale.png)

## Check the work

| Command | Purpose |
| --- | --- |
| `npm test` | Exercise the model, workload, verification rules, statistics, queue behavior, storage and links |
| `npm run build` | Check TypeScript and create the static site in `dist/` |
| `npm run preview` | Serve the built files locally |
| `npm run test:browser` | Build and run the journey with Playwright, installed Google Chrome and axe accessibility checks |

## What the results mean

Playground uses illustrative mathematical curves. Benchmark measures exact product ID lookups, one at a time, using synthetic data. Local measurements cannot establish server capacity or validate the simulated limits. Maya uses an optional local model. Hosted execution is future work.

The production output is a static site with relative asset paths. Repository pushes alone do not publish it. Deploy only the generated `dist/` folder to a static host when ready.

## Product requirements

The [126-page PRD](output/pdf/Benchrift-PRD.pdf) covers the learning journey, acceptance criteria, operating limits, release checks and proposed roadmap through Phase 3.59. To regenerate the PDF after editing [its source](docs/build_prd.py), run `python3 docs/build_prd.py` with ReportLab 4 available. Only document generation uses Python.
