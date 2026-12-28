# The Vanishing Cache

A thousand people open the same shoe at midnight. The store has a copy of its price in fast memory, but that copy expires at exactly midnight. How many times should the store ask its database for the new price?

Open **Studio → The Vanishing Cache** or add `#studio/vanishing-cache` to your local Benchrift URL. The entire lab runs in the browser. No sign-in, cloud database or paid API is needed.

![At 2,100 ms the database has 100 busy slots. Striped cells show products being loaded and red cells mark expired copies.](vanishing-cache.png)

## Follow one shopper

1. Choose **Start incident**. Guided mode pauses at 1,990 ms. Select **1042** in **Memory**. A key like SKU-1042 is the name used to find a product. Its time to live (TTL) tells the store how long it may reuse the copy.
2. Press **Next event**. The clock reaches 2,000 ms, our simulated midnight. Open **Database**. There are 100 reads running and 900 waiting. This sudden rush of work for the same expired data is a **cache stampede**.
3. Open **Trace Lab** and follow **BR-2000**. The bars split one second into 900 ms waiting and 100 ms reading. Pin the queue span as evidence.
4. Under **Policy**, choose **Shared read**, then **Run as B**. Now the first shopper starts a refresh. The other 999 wait for that same answer. BR-2000 finishes in 100 ms.
5. Choose **Protected** and **Run as C**. This plan refreshes popular items ahead of the rush and varies their expiry times. BR-2000 gets a copy directly from memory in 5 ms.
6. Open **Compare outcomes**. Export the report before changing challenges or leaving the lab. The JSON includes policies, manual actions, the selected product’s history and pinned evidence. Use the print option to save a PDF from your browser.

### Same 14,900 arrivals, three policies

| Default replay | Database reads | Duplicate reads | Fresh hits | Within 500 ms | P95 |
| --- | ---: | ---: | ---: | ---: | ---: |
| A · Original | 9,223 | 9,125 | 38.10% | 41.46% | 7,590 ms |
| B · Shared read | 196 | 0 | 84.64% | 100% | 100 ms |
| C · Protected | 82 | 0 | 99.99% | 100% | 5 ms |

A **fresh hit** returns the current price from an unexpired copy. A duplicate read asks for a key while another lookup for it is pending. A shopper joining existing work still waits, so that shopper does not count as a hit. **P95** is the time by which 95% of successful replies have arrived, measured from each shopper’s request.

B already meets the first challenge. C also changes the TTL from 2 to 7 seconds, spreads it by up to 20% in either direction and warms 80 products at 100 per second starting at 700 ms. Those 80 reads count toward its total. To isolate a single change, start with Original, vary one setting and run B again. A long TTL can keep an old price visible when an update goes missing.

## Five investigations

| Challenge | Try this | What to look for |
| --- | --- | --- |
| The Vanishing Cache | Compare A with B. | A single shared read clears the midnight queue for SKU-1042. Check the full run for other products. |
| The Wrong Price | Select **Storefront → First stale → Add to cart → Try checkout** in A. Then compare B and C. | A read starts at 2,000 ms for ₹4,999 (v17). The price drops to ₹3,999 (v18) at 2,050 ms. The old reply arrives at 2,100 ms and puts v17 back. Sharing alone spreads the old answer to more shoppers. C rejects the late copy and checks again. |
| The Memory Puzzle | Keep 1 MB for 10,000 products. Switch between FIFO, LRU and LFU. | At 3 seconds shoppers change favourites. FIFO removes the oldest entry, LRU the one unused longest and LFU the one used least often. Compare fresh hits **after** the change. |
| The Forgotten Update | Open **Follow this key**. Compare Server C against the database. | Server C misses a message to discard an old price. Replaying that message brings all three local copies to v18 by 2,500 ms in C. Two replies during the update still carry old prices. |
| Black Friday: The Perfect Storm | Try C, then disable retry and run another experiment. | Reads starting from 2,000 to just before 2,700 ms take twice as long. The first sale refresh for SKU-1043 fails. The affected shoppers can join a replacement lookup. Check errors, checkout safety and recovery together. |

## Break it yourself

- Pause, select a product and choose **Expire**, **Remove** or **Refresh**. Expiring ends its useful life, removing frees its space and refreshing requests another copy. **Flush** clears all stores. Applying an action from A creates a B experiment. Actions on B or C replay earlier actions up to the selected time. Starting a new policy run replaces that experiment.
- **Cache-aside** gives the API responsibility for loading missing data. **Read-through** gives the job to the cache. Both use the same underlying lookup cost here.
- **Jitter** varies expiry times. **Early refresh** starts loading before expiry. A **grace period** lets shoppers see an expired copy during refresh. Grace can reduce waiting, but a cached price may have changed.
- **Write-around** goes to the database. **Write-through** updates both stores together. **Write-behind** shows the change first and saves it later. In The Wrong Price, choose write-behind and crash the writer at 2,100 ms. The default 500 ms delay leaves the new price vulnerable until 2,550 ms.
- **Invalidation** tells a cache to stop using an old copy. A version check can only reject versions the cache already knows are old. A final checkout check uses the authoritative price and reserves stock in one operation. The simulation scripts three purchase attempts for two pairs when enough eligible shoppers arrive. Your checkout preview leaves those results unchanged.

## Bring your own Studio design

Select **Price cache**, **Local cache** or **Shared cache** and open **Cache Lab**. Connect an **Invalidation channel** or **Refresh coordinator** directly to the cache to enable that behaviour in the lab. Coordination lets servers share a refresh for a limited time called a lease. Once it expires, a new lookup may start.

The lab takes the arrival times at the selected component, maps them to 32 products and uses the hit-rate slider to seed initial coverage. The component's rate determines the number of read slots. **Save cache to design** stores the policy. The ordinary Studio graph still routes traffic using the configured hit percentage. Custom experiments have no guided score.

## How the numbers work

The [simulation](../src/studio/cacheModel.ts) schedules arrivals, database starts, completions and invalidations in time order inside a [browser worker](../src/studio/cache.worker.ts). That lets you scrub back and inspect a prior state. A fixed seed makes random eviction and expiry spread reproducible. Each copy uses 16, 24 or 32 KB from a common budget. The model counts 1,024 KB as 1 MB.

Guided defaults use 100 read slots, 100 ms per read and 5 ms per hit. The sale sends requests for six seconds. The clock runs longer if shoppers are still waiting. Check the live counters at the playhead and use the comparison for whole-run results.

**Measure → Measure on my device** runs DuckDB-Wasm locally over 100,000 generated products, 20 repeated keys and three rounds. **Use measured timings** substitutes median indexed lookup and memory hit times rounded up to at least 1 ms. Setup and prefill are shown separately. Parallelism, traffic, failures and customer outcomes remain simulated. These numbers cannot predict capacity on a production server.

The [policies](../src/studio/cachePolicy.ts), [model tests](../tests/cache.test.mjs) and [browser journey](../tests/cache.mjs) show how the examples are checked.
