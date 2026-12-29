# Benchrift Studio · Phase 3.1

Studio lets you ask one question at a time about a system. Start with **What would happen if fewer people searched for the same product?** You can change the percentage of searches answered by a cache and see which shoppers end up waiting.

![The editable Flash Sale Replay with request 87 highlighted](studio.png)

## Your first experiment

1. Open **Studio → Flash Sale Replay**. You get your own local copy. **A · Direct lookup** sends every shopper through a database. **B · Cached** checks for a saved price first.
2. Select **Run replay**. Studio slows the animation to a quarter of normal speed and stops at one simulated second. The initial screen already shows that snapshot. Use the slider to rewind or step through in tenths of a second.
3. Pick **Request #87** in the trace menu. Switch between A and B. At one second, shopper 87 is waiting in A and already has a price in B. In A, select **Finish backlog** to process the line after new shoppers stop arriving.
4. Select B and choose **Fork**. A fork is an independent copy. Rename it with the pencil field below the editor. Select **Price cache** and move **Cache hit rate** to zero. A hit means the saved price answered the search. At zero, everyone needs a database lookup.
5. Open **Compare designs**. The same 100 shoppers arrive in each design. You should see 80 completions in A, 100 in B and 80 in your copy. Change **Steady** to **Late burst** to send the whole crowd in the final 100 milliseconds.

| Traffic pattern | A · Direct lookup | B · 65% hits | C · 0% hits |
| --- | ---: | ---: | ---: |
| Steady, finished by 1 second | 80 | 100 | 80 |
| Late burst, finished by 1 second | 8 | 73 | 8 |

The database can handle 80 lookups per second, so it has eight slots in each 100 ms step. In the burst, B answers 65 searches from saved prices and finishes eight more in the database. That leaves 27 shoppers waiting. The cache helps when people ask for the same thing. A real store would also need a way to keep those prices current.

## Practice recovery

Choose **Failure Lab** to test an incident on your current design, or open [Database Down](failure-lab.md) from the Studio gallery for a guided first run. Lab controls leave your saved project unchanged.

## Shift traffic between replicas

Open **Split traffic** and select the load balancer. Choose a destination to copy and click **Add replica**. The copy has its own capacity and keeps the onward route. Open **Automatic failover** to compare five ways to distribute traffic during an outage. [The Domino Effect](domino-effect.md) walks through a worked example with three servers.

## Plan capacity for a sale

Select a connected load balancer, choose a replica and open **Auto Scaling Group**. This experiment isolates a pool of identical servers. It starts with the selected replica’s capacity. Compare a fixed pool with a scheduled or automatic policy. Use **Save policy to design** to persist the settings on the balancer. The ordinary design replay keeps its original topology. [The Midnight Drop](midnight-drop.md) explains startup delays, the second wave and simulated credits.

## Investigate a double sale

Select a database and open **Database Cluster**. The lab models one inventory record and up to five read replicas. Choose a read policy and checkout protection. Use **Restart with settings** after editing the workload, then **Save cluster to design**. The design stores this configuration for Consistency Lab. Its ordinary traffic replay continues to use the database’s capacity. [The Last Pair](last-pair.md) walks through the 200 ms decision and explains how to prevent two orders for one pair.

## Trace a message

Select a **Message queue** and open **Event Lab**. Try a crash, inspect waiting messages and compare deliveries with shipments. Choose **Save broker to design** to keep the current workload and planned policy. The regular graph still uses the queue’s buffer setting. [The Missing Order](missing-order.md) explains when a retry can help and when you need an outbox.

## Build a distributed checkout

Select an API server or worker and open **Saga Lab**. Choose how services coordinate, change the service order and enable corrections under **Edit workflow**. Use **Apply from start** to compare the new workflow with A. **Save workflow to design** stores the plan, experiment and seed on this component. The graph’s normal traffic simulation stays independent. [The Phantom Refund](phantom-refund.md) shows how to repair a missing credit safely.

## Instrument your design

Select any component in a connected design and open **Trace Lab**. Change which components record metrics, logs and spans. Try a fault on a processing component in B and compare boosted recovery in C. **Save monitoring to design** stores component settings with the project. The board has a separate local save. [The Invisible Bottleneck](invisible-bottleneck.md) explains span timing, sampling and the five guided challenges.

## Protect the entrance

Insert an **API gateway** on the link from Shoppers to Search API. Both outputs initially connect to Search API. You can reconnect one to a separate server or add a **Rate limiter** to a single route. Open **Traffic Lab** on either component to compare policies using the traffic arriving there. **Save policy to design** keeps your draft and returns to Studio. [The Uninvited Traffic](uninvited-traffic.md) explains which rules carry into the full graph.

## Inspect a cache

Open **Cache Lab** on a price, local or shared cache. The lab replays the traffic that reaches this component using individual products. The hit percentage controls how many products start in memory. **Save cache to design** saves the draft rules for the next lab session. Ordinary Studio playback keeps the percentage-based routing.

For two layers, connect **Local cache → Miss** to **Shared cache**. Connect both Hit outputs to Response and the shared Miss output to the database. Draw a control connection from an **Invalidation channel** or **Refresh coordinator** to a cache, then open its lab. These controls carry update signals or coordinate reads without creating shopper traffic. For preset arrivals, open [The Vanishing Cache](vanishing-cache.md) from Studio.

## Test how product ownership changes

Select **Load balancer**, **Server pool** or **Consistent hash router** with two to six connected destinations. Open **The Great Reshuffle** to replay traffic reaching that component. Each connected server, worker or database supplies its capacity. The lab models each destination as a server with its own cache and a common backing database. Schedule membership changes under **Servers**. A small Studio workload may finish before a new server is ready.

**Save routing to design** stores the routing settings. A connected **Service registry** starts the lab with push updates. A **Health checker** enables 100 ms local probes. These control wires carry no shoppers. Ordinary Studio runs the original graph with fixed destinations. The hash router uses consistent hashing with its saved positions and weights. Load balancers and pools use round robin. [The Great Reshuffle walkthrough](great-reshuffle.md) explains the five guided incidents.

## Move customer groups between databases

Create **Client → Shard router → Sharded database cluster → Response**, or select an existing **Database**. Open **Shard Lab** from the component inspector. The lab repeats one second of traffic reaching the selected component for 30 seconds. A **Migration worker** connected to that component enables checkpoints and two workers. A **Change capture stream** starts the lab with Live CDC, verification and stale writer protection.

Choose **Save shard policy** to keep the settings on that component. Ordinary Studio replay uses the cluster’s total capacity. The per-shard queues, data moves and fault schedule run inside Shard Lab. For a guided incident with Asha’s order, open [The Overloaded Shard](overloaded-shard.md) in the gallery.

## Elect a leader

Select a **Database** or **Sharded database cluster** on a valid route and open **Consensus Lab**. Reuse one second of arrivals for 25 simulated seconds. Configure three to nine voters, cut a link and inspect the election. **Save consensus policy** stores the settings for the next time you open this component’s lab. Regular Studio replay uses the component’s aggregate capacity. For the guided version, open [The Two Kings](two-kings.md) in the gallery.

## Protect a concert booking

Open **The Double Booking** in Studio. Use **Race timeline** to see when both buyers read the same seat, **Locks** to inspect who is waiting and **Customer** to count tickets. Compare the original with an atomic reservation and a protected lease. Check the underlying database rule in **SQL Lab**.

To use your own traffic, select a database or shard cluster and open **Concurrency Lab**. The lab repeats a one-second arrival pattern for 20 seconds. Save a booking policy on that component and export your comparison separately. See [the full experiment](double-booking.md) for all five challenges.

## Investigate an uncertain payment

Open **The Double Charge** to see why a successful payment can appear to fail. Select a bank entry to follow its attempt. Reconcile it in **Money ledger** or compare strategies in **Policy**. Select an API server or worker in a design and open **Idempotency Lab** to use its traffic. Save the draft policy on that component. Reports and live interventions stay separate. See the [five investigations](double-charge.md).

## Recover a region

Open [The Continental Blackout](continental-blackout.md) and find BR-1042 in **Order passport**. Compare the standby’s history with the missing orders in **Promotion preview**. Try **Fast** in B and **Protected** in C. Select **Compare outcomes** for recovery times, copy gaps and peak credits.

For your own traffic, select an API server, gateway, database or sharded database cluster. Open **Global Resilience Lab** to repeat one second of component arrivals for 90 seconds. **Save regional policy** stores the draft on this component. Export your report separately.

## Test overlapping failures

Open [The Perfect Storm](perfect-storm.md) to investigate an overloaded database. At the guided pause, follow a customer, inspect the blast radius and remove the cache outage with **What if**. Compare the result with a protected run.

From the editor, choose **Chaos Lab** on a connected design. The lab uses your traffic pattern, connections and component capacities for a separate 120-second simulation. Experiment changes leave your design untouched. Save a draft in your browser or export the experiment as JSON. The printable report summarizes evidence across A, B and C.

## Draw your own route

Choose **Blank project**. Add **Client**, **API server** and **Response**. Drag a line from each right-hand output dot to the next input. On a phone, tap a component in the scrolling library to place it, select the sending component in the inspector and choose **Connect to…**. Use **Zoom to selected component** to read a small card and **Fit design** to see the whole route again.

Drag a **Database** onto the line from API server to Response. Studio makes room and connects both sides. You can also select the line, choose Database and press **Insert on line**. Now change its capacity or pause it for 300 ms. A disconnected component keeps the diagram editable and pauses simulation until the route is complete. The message above the canvas tells you what to fix.

| Component | What it does |
| --- | --- |
| Client | Introduces the requests according to the selected pattern. |
| API server | Accepts work up to its capacity. Extra requests wait. |
| Shard router | Directs shoppers to a database or sharded cluster. |
| Sharded database cluster | Processes traffic with a shared rate in Studio. Inspect individual shards in Shard Lab. |
| Migration worker | A control wire enables two copy workers and checkpoints in Shard Lab. |
| Change capture stream | A control wire enables live change replay and verification in Shard Lab. |
| Consistent hash router | Sends each product to its next clockwise server. |
| Server pool | Groups two to six destinations for traffic distribution. |
| Service registry | Sends membership updates to a routing component in the lab. |
| Health checker | Checks a routing component’s destinations in the lab. |
| Price cache | Sends hits to Response and misses down the lookup path. |
| Local cache | Keeps a copy on each server in Cache Lab. |
| Shared cache | Lets several servers use a common copy. |
| Invalidation channel | Tells a cache to discard an old version after a change. |
| Refresh coordinator | Lets servers wait for a common refresh while a lease lasts. |
| Database | Finishes a limited number of lookups each step. |
| Load balancer | Takes turns sending requests to at least two servers, workers or databases. Try **Split traffic**. |
| Message queue | Holds work temporarily. Arrivals beyond its limit are dropped before processing. Try **Order processing**. |
| Worker | Processes jobs in arrival order. |
| API gateway | Routes catalog and checkout calls through separate outputs. |
| Rate limiter | Paces or refuses calls according to a saved admission policy. |
| Response | Counts successful completions. |

Use **Undo** and **Redo** while editing. Select a line to disconnect it, or select a component to remove it along with its lines. You can also rename the project at the top of the editor.

## Where your work goes

Studio saves projects in the current browser on the current site. **Recent projects** reopens them. The project URL uses a local ID. Use **Export JSON** to keep a backup or send a copy to someone else. **Import JSON** opens a new project and leaves existing ones alone. If storage is blocked or full, export before closing or refreshing. Undo history and playback position last only for the editing session.

A project supports up to six designs with 30 components and 100 connections each. The shared traffic control accepts 10 to 500 requests over one second. The editor uses the free core of React Flow. Simulation, storage and file handling run locally. No account, API key, paid service or live traffic generator is involved.

## How the code fits together

1. [Templates](../src/studio/templates.ts) create a starting diagram. [Studio](../src/studio/Studio.tsx) opens the gallery or the local project named by the URL.
2. [Graph rules](../src/studio/graph.ts) describe components and the arrows between them. Each new link is checked for problems such as loops. A loop could send the same shopper around forever.
3. [Diagram](../src/studio/Diagram.tsx) handles dragging, zooming and connecting. [Parts](../src/studio/Parts.tsx) draws the component cards and settings. Moving a card changes its coordinates. Changing a connection changes the route.
4. [The engine](../src/studio/engine.ts) divides arrivals into ten groups, processes each step from upstream to downstream and stores a snapshot. It continues until every request has finished or been dropped. Each request remembers the components it visited.
5. [Editor](../src/studio/Editor.tsx) coordinates the design tabs, forks, undo and playback. [Replay](../src/studio/Replay.tsx) reads the snapshots and compares results. [Project storage](../src/studio/projects.ts) saves the settings so the snapshots can be calculated again.
6. [Model tests](../tests/studio.test.mjs) check the math against the original Canvas replay. [Browser tests](../tests/studio.mjs) exercise the controls, including an actual drag onto a wire and a mobile build from scratch.

**How to interpret the numbers.** The model uses fixed capacities, repeatable cache hits and first-in, first-out waiting lines. A request can pass through several components during one step. Network delay, cache refresh costs, retries and operating costs are outside this model. P95 is the time by which 95% of successful requests have completed, measured from each request’s arrival. It includes waiting after the one-second mark. Check dropped requests separately. Use **Benchmark** for measured DuckDB lookup times on your device.
