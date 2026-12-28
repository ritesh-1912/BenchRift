# The Great Reshuffle

**Why did adding a healthy server slow down the store?**

A product’s assigned server is the first place we ask for its price. When that assignment changes, a warm copy can still sit on the old machine. A request to the new machine may need a trip to the database.

Open **Studio → The Great Reshuffle** or add `#studio/great-reshuffle` to your local URL. No cloud services or credentials are needed.

![The ring at 4,600 ms. Server D takes the highlighted orange section. The right panel previews a different distribution.](great-reshuffle.png)

## Follow SKU-1042

1. Press **Start incident**. The guided replay pauses at 3,900 ms. The top row summarizes the entire run. The diagram, ring and queues follow the clock. A, B and C label experiments. Server letters belong to the machines inside each experiment.
2. Choose **Add Server D**. A fourth server starts at 4,000 ms. Press **Next event** twice. The machine is ready at 4,400 ms and registers at 4,500 ms. Registration adds it to the directory that routers consult.
3. Choose **Router split**. At 4,600 ms, East sees four servers. Switch the viewpoint to West. It still sees three. **Registry** shows both lists. The two routers disagree on 7,449 of the 10,000 products until 5,100 ms.
4. Switch back to East. **Movement** shows the old owners down the left and the new owners across the top. Select a count to inspect the products that took that route. Products on the diagonal kept their owner.
5. Enter **1042** in the SKU field and press the search button. Open **Trace → First miss**. Shopper BR-6901 reaches East at 4,600 ms. Server D has no copy and the read completes at 4,700 ms. Back in **Ownership**, select a server to inspect its cache, traffic and queue.
6. Select **Policy → Ring → Run as B**. Inspect the highlighted arc. Repeat with **Optimized → Run as C**. BR-6901 now gets a reply from Server C in 5 ms. Compare outcomes and export JSON or use **Print / PDF** before switching challenges. B and C are temporary and each new run replaces that slot.

### Where the new destination comes from

A hash turns a product ID into a repeatable number. Our example gives SKU-1042 the number 3,416,066,543. **Modulo** uses the remainder after dividing by the number of known servers. With three servers, the remainder is 2, which selects C when we count from zero. With four servers, it is 3, which selects D.

**Consistent hashing** gives products and servers positions around a circle. Walk clockwise from a product to the next server marker. When D joins, it takes over part of one arc. The old copies are still there. Refreshes happen on demand. The inner band shows original owners and the outer band shows current ones. Click a point on the ring or use the SKU field to inspect a product.

**Virtual nodes** give the same server several positions. A server with a larger weight gets proportionally more positions. Under **Server weights and positions**, drag a marker or use the first-position slider. Extra positions stay fixed. The draft preview recalculates the planned distribution. Press **Run as B** or **Run as C** to replay it.

## Compare the three plans

All three guided runs start with one warm copy per product under their own initial policy. They receive the same 17,250 shoppers in the same order. Traffic starts at 1,500 requests/s and rises to 1,950/s at five seconds. Each server can start 600 lookups/s. A database with 1,000 reads/s of capacity sits behind them.

| Full replay | Changes | Largest deviation from equal share | DB reads | Peak DB demand/s | P95 | Within 500 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| A · Modulo | 7,449 | 2.96% | 7,255 | 1,474 | 2,000 ms | 67.79% |
| B · Ring | 1,524 | 39.04% | 1,473 | 321 | 205 ms | 100% |
| C · Optimized | 2,471 | 5.36% | 2,441 | 509 | 100 ms | 100% |

B makes the fewest database reads. D owns 1,524 products, far below the even share of 2,500. Its shortfall of 976 divided by 2,500 gives the 39.04% imbalance. C spends more reads to share work more evenly. Its largest server queue falls from B’s 230 requests to six.

C combines 64 positions per server, gradual admission over 500 ms, push notifications, shorter delays, faster health checks and a single retry on a stale route. To isolate one effect, load Ring and change only **Virtual nodes**. Use **Discard draft** to restore the active run’s plan.

## Five investigations

| Challenge | Experiment | Evidence |
| --- | --- | --- |
| The Great Reshuffle | Add D. Compare modulo with the ring. | Keep changes under 35%, imbalance at most 20%, demand at most 1,000 reads/s and 99% on time, with no lost replies. |
| The Ghost Server | B crashes at 4 s. Try local checks before enabling retries. | A loses 251 replies. The optimized plan stops stale routes and brings the directory and routers into agreement within 100 ms. |
| The Unfair Ring | Start with uneven positions. Compare one, eight and 64 positions per server. | The optimized plan brings maximum imbalance down to 6.68%. Watch the server queue even when the database is idle. |
| The Celebrity Sneaker | From 4 s, 40% of shoppers request SKU-1042. Try three copies and the least busy destination. | A single product overwhelms C despite balanced ownership. The optimized plan cuts the peak queue from 1,755 to six. |
| Black Friday: The Moving Target | D and E join, B crashes, West receives a delayed update and every fifth product expires at 6.6 s. | C delivers every response within 500 ms. The longest discovery disagreement is 600 ms. |

## Try your own design

- **Policy** also offers rendezvous hashing, where each server scores each product and the highest score wins. Each unit of weight buys another score. Round robin takes turns. Weighted round robin adds turns. Least connections compares outstanding work relative to capacity. Power of two checks two candidates. These last four methods choose on each arrival, so they have no permanent product owner.
- **Discovery** controls polling or push delivery, common network delay, extra delay to West, heartbeat frequency, local probes and a retry. After two missed beats, the registry removes a crashed server. A local probe can stop routing to it earlier. Older updates cannot override a newer directory version.
- **Servers** allows up to twelve scheduled joins, crashes or drains across six machines. A crash loses queued work. Draining finishes accepted work while refusing new arrivals. Removing an event also removes later dependent events for that machine. **Start free play** clears the scenario events and enables custom rates. Custom experiments are unscored. The preview counts ideal assignment changes in event order. The replay includes startup, discovery and queue delays.
- In **Studio**, open a connected load balancer, server pool or consistent hash router with two to six destinations. Connect a service registry to enable push updates, or a health checker for 100 ms probes. The lab uses actual arrival times at that component and the destination rates. It generates product IDs locally. New simulated servers have 600 requests/s of capacity. **Save routing to design** keeps the draft policy. The temporary event schedule stays in the lab.

### Reading the results

The [model](../src/studio/reshuffle.ts) advances in 100 ms steps in a browser worker. Each step admits up to one tenth of each server’s rate and one tenth of the database rate. A memory hit takes 5 ms. A database read takes 100 ms after admission. Simultaneous misses can each cause a read. A retry chooses one other known destination in the same step. There is no additional modeled network cost for retrying.

Peak database demand counts new reads requested in a rolling second, including reads that must wait. P95 is the time by which 95% of successful calls finish, relative to their own arrival. Failed requests count against the on-time share. The report totals ownership changes at each actual membership change, so one product may move twice. The ring compares one router’s current view with its initial one. Recovery measures time from 4 s through the final step with a database backlog, a router out of sync or a server queue larger than one step of capacity.

These are teaching simulations. Actual infrastructure, network timing and production capacity are outside the experiment. See [placement rules](../src/studio/placement.ts), [model tests](../tests/reshuffle.test.mjs) and [browser checks](../tests/reshuffle.mjs).
