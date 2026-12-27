# The Last Pair

Asha and Dev both want the last pair of Midnight Runners. The store has one pair in stock. How can it issue two receipts, even when every database eventually shows zero?

![Dev sees one available pair while the primary has sold out. Two updates are in flight.](last-pair.png)

## Follow Dev's stock check

1. [Run Benchrift locally](../README.md#run-locally). Open **Studio → The Last Pair**, turn on **Challenge** and press **Start incident**.
2. At 100 ms, Asha buys the pair. The primary database owns the inventory record. It changes from version 1 with one pair to version 2 with zero. A replica is a copy that can answer reads while an update is still travelling.
3. At the 200 ms pause, choose **Replica lag**. Dev read version 1 from Replica A. Select **Inspect record** under Customer to see when the next version will arrive. A stale read means the answer was already out of date when the shopper received it.
4. **Resume**. At 300 ms the original checkout trusts the earlier display. Dev gets a receipt even though there is nothing left to reserve. The receipt log shows two confirmations. The inventory record stays at zero.
5. Select **Rewind to Dev’s read**, then **Fork here · 200 ms**. B keeps every event through that instant. The next checkout uses **Atomic reservation**. This combines checking and reserving into one operation on the primary. Only a successful reservation can create an order.
6. **Resume** to the first different result. Dev sees **Sold out** at 300 ms. Resume once more to watch the updates reach A at 400 ms and B at 600 ms. Choose **Compare outcomes** to inspect the complete runs. **Export report** downloads the workload, policy changes, receipts, operations and update times as JSON.

The timing matters. Forking at 300 ms keeps the invalid receipt. Rewind to a moment before the mistake to change it.

## Two bugs to investigate separately

| Experiment | Stale product reads | Receipts | Invalid receipts |
| --- | ---: | ---: | ---: |
| Original sale with unsafe checkout | 1 | 2 | 1 |
| Atomic reservation after 200 ms | 1 | 1 | 0 |
| Original sale with primary reads from the start | 0 | 1 | 0 |
| Simultaneous primary reads and unsafe checkout | 0 | 2 | 1 |
| Simultaneous primary reads and atomic reservation | 0 | 1 | 0 |

Choose **Simultaneous checkout**, set **Read strategy** to **Primary** and **Checkout protection** to **Unsafe checkout**, then **Apply from start**. Both read at 0 ms and both see an accurate stock count of one. Neither has reserved it yet. Switch to **Atomic reservation** and apply from the start again. Asha wins the tie because her request was scheduled first. The same input always gives the same order.

**Try changing who wins.** Drag Dev’s purple diamond to the left of Asha’s on the simultaneous timeline. You can also focus it and use the left arrow. Apply atomic reservation again and replay. Dev now buys first. Each timing edit restarts both histories. Blue marks the initial read request and purple marks checkout. Network delay and any wait for an update affect when checkout becomes possible.

## Choose a read strategy

- **Read replica** uses a local copy. Asha and Dev use A. Other shoppers rotate through the available replicas.
- **Primary** uses the latest committed inventory at the time of the read.
- **Read your own writes** checks the shopper's version when refreshing after a purchase. If their local copy is behind that version, the primary answers. A different customer can still see older data.
- **Bounded staleness** measures how long the oldest missing update has been pending. If it exceeds the limit, the primary answers. Try 99 ms and 100 ms at Dev’s default read.
- **Wait for replication** waits for the copy to reach the primary version observed when the read began. A deadline can expire while waiting.

Each confirmed shopper refreshes after 20 ms plus network delay. The report counts these refreshes separately. Under **Customer**, select a shopper and an operation to inspect the version they saw. **Data inspector** shows the selected database’s version history. **Transactions** lets you filter the full operation log and jump to an event.

## Choose checkout protection

| Method | Decision |
| --- | --- |
| Unsafe checkout | Issue a receipt based on the earlier stock check. An order without inventory is flagged even if the balance stays at zero. |
| Atomic reservation | Check and decrement the primary in one step. Refuse an order if stock has run out. |
| Optimistic locking | Accept only the version previously seen. If it changed and stock remains, try the new version once more after 10 ms within the deadline. |
| Pessimistic locking | Reserve exclusive access to the row for 40 ms and check stock while holding it. Contending requests wait or time out. |

## Progress through the challenges

- **The Last Pair** isolates the delay between one committed inventory change and the copies receiving it.
- **Simultaneous checkout** removes that delay so you can reproduce a race between two current reads.
- **100 buyers** starts with ten pairs. Compare atomic reservations with a lock. At the default 500 ms deadline the lock allows ten purchases and 90 requests time out. Atomic reservation serves ten buyers and tells the others the item is sold out.
- **Repeated requests** sends each confirmed purchase key again after 60 ms plus network delay. Enable **Reuse receipt for retries** along with atomic reservation and apply from the start. The same key returns the existing receipt. This is called idempotency.

A passing challenge sells the available pairs up to the number of shoppers, issues no invalid receipts, avoids timeouts, gives each initial decision within 500 ms and delivers all updates by 1,000 ms. With retries enabled every repeated purchase must reuse its receipt. An intentional sold-out response is a valid decision.

## Configure a Studio database

Open **Studio → Flash Sale Replay** and select **Database**. Choose **Database Cluster**. Under **Cluster & shoppers** set one to five replicas, inventory, workload, delay and deadlines. Press **Restart with settings** to apply those inputs. Choose the desired read and checkout policies, then **Save cluster to design**. The saved configuration can be undone, reopened or transferred in a Studio project file. Export the incident report separately before leaving if you want the histories.

The experiment isolates one inventory row with one writer. The regular Studio graph still uses the database's normal capacity. The lab never contacts a live database, takes payment or starts cloud resources.

## Follow the implementation

1. [Event queue](../src/studio/events.ts) jumps to the next millisecond with work. A small ordered data structure called a heap keeps the earliest operation at the front.
2. [Consistency model](../src/studio/consistency.ts) processes completed locks, replica deliveries, reads, checkout attempts and deadline events in that order at equal times. Equal phases preserve insertion order. Zero-lag copies update with the write. The first replica uses the configured lag. Each additional copy adds 200 ms up to 2,000 ms.
3. [Consistency Lab](../src/studio/ConsistencyLab.tsx) replays the resulting history. Playback speed changes the animation. The order of the transactions stays the same.
4. [Model tests](../tests/consistency.test.mjs) check timing, contention, retries, imports and correctness. [Browser tests](../tests/consistency.mjs) exercise the guided investigation, dragging, keyboard controls, mobile layouts and saved settings.
