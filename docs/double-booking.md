# The Double Booking

**Phase 3.16 · Distributed locking, race conditions and concurrency control**

Open **Studio → The Double Booking** or append `#studio/double-booking` to your local URL. Everything runs on your device. You can explore simulated checkouts without creating accounts, provisioning servers or making payments.

Asha and Dev both want the last concert seat. The database ends up showing Dev’s name. Why is Asha also standing at the entrance with a valid ticket?

![Rift Arena pauses at 190 ms with two active checkouts competing for H12](double-booking.png)

## Solve your first race

1. Select **Start incident**. The replay pauses at 190 ms. Select **Race timeline**. Asha read “available” at 0 ms and Dev read it at 50 ms. Both read version 17 of the same record. Payment authorization only checks whether a buyer can pay.
2. Select **Next event** twice. At 200 ms Asha writes her name and gets a ticket. At 250 ms Dev replaces her name. Look at **Arena** and switch between buyers in **Customer**. Both were charged ₹2,499. Updating a name cannot recall a ticket.
3. Choose **Atomic → Run as B**. This time, at 100 ms Asha checks and holds H12 in a single operation. Dev’s claim at 150 ms fails. Check **Architecture** to see who was charged. The first successful claim wins.
4. Return to **A · Original**, select **Decision point**, then **Fork here into C**. This keeps everything through 190 ms and adds checks to later writes and repeated requests. Try the same fork at 250 ms. The extra ticket has already left the system.
5. Open **Compare outcomes**. The report uses complete runs even if playback is paused. The live counters above the arena use only events through the displayed time. Export the JSON or print the report before changing challenges or leaving.

This is a **race condition**. The outcome depends on when two operations happen relative to each other. Moving Dev’s read after Asha’s write can hide the problem. A safer design still works when both read the same old value.

## Five investigations

| Challenge | What to inspect | A useful experiment |
| --- | --- | --- |
| The Double Booking | H12 has two tickets and one record owner. | Move the read, payment and write sliders. Then keep the overlap and change the strategy. |
| The Invisible Lock | Separate servers each think they own the only lock. | In **Load**, reduce three app servers to one. Restore the original and use a shared reservation. |
| The Expired Promise | Asha pauses at 100 ms. Her permission expires at 300 ms. Dev takes token 42 at 320 ms and writes at 350 ms. | Pause at 440 ms. Under **Protected**, storage rejects token 41 when Asha returns at 450 ms. Dev keeps H12. |
| The Deadlock | Asha holds H11, Dev holds H12. At 50 ms each needs the other seat. | Open **Locks**. Follow both arrows. Give both buyers the same seat order or enable rollback and retry. The group must get both seats or neither. |
| Black Friday · The Ticket War | Five servers, 1,000 seats and 10,000 customers. Popular seats attract most requests. | Sell at least 900 seats with no extra tickets, repeated charges, pending checkouts or stranded holds. Compare the three presets. |

**Rollback** means canceling the unfinished transaction and giving up its holds. **Deadlock** means the buyers form a circle of waiting. A consistent lock order prevents this particular circle. Detecting a cycle and canceling one participant breaks a circle that already exists.

## What each strategy protects

| Strategy | How it works in the model | What to watch |
| --- | --- | --- |
| No protection | Read the seat, authorize payment, then write. | Two buyers can rely on the same stale read. |
| Local mutex | One checkout per seat at a time on one server. | Another server has a different lock. |
| Atomic reservation | Check availability and hold all requested seats together before authorization. | Repeated calls to the payment or ticket service still need protection. |
| Row lock | Hold exclusive access to each database row through checkout. | Slow checkouts make others wait. Different lock orders can deadlock. |
| Version check | Claim only if the record still carries the version read earlier. | A changed version rejects the request. |
| Timed lock | A shared lease gives temporary permission. It can be renewed while the worker is connected and running. | A frozen worker can wake up believing its expired permission still works. |
| Protected lease | Storage checks current ownership, the numbered token and seat availability. Repeated order IDs are recognized. | A stale worker loses permission even if it previously authorized payment. |

A **fencing token** is a numbered permission slip. Storage must check it. A timer alone cannot stop an old worker from sending a write. **Idempotency** means processing a repeated order without issuing another ticket or taking payment twice. In this model, the protected strategy includes that check. Other strategies offer it separately.

## Make your own incident

- **Arena** supports zoom, a demand heatmap, selecting a seat, staging a new race and pairing seats. Select a customer to follow the same checkout across views. The first four lessons focus on the participating seats. The sale opens ten 100-seat sections.
- **Race timeline** separates planned timing from actual events. Drag a slider or use arrow keys. Earlier changes shift later operations. A wait, retry or freeze can delay them further. Select an event to seek to it.
- **Find a race** tests up to 40 two-buyer, single-seat schedules with the draft strategy and no additional faults, independent of the full workload. A failing schedule opens in C. A clean search covers only those timings.
- **Policy** changes how requests coordinate. **Load** changes the number of servers, customers, demand for premium seats and repeated requests where applicable. Choose a preset before editing. Run as B or C to apply the draft from time zero. Forking instead applies a fixed guard to the displayed branch after the selected time.
- **Faults** can schedule up to 16 actions. Try freezing or crashing a worker, slowing or timing out payment, delaying a write, expiring a lease, disconnecting a lock client, interrupting the shared lock service or repeating a completed request. Schedule a repeat after the selected server has issued a ticket. Changes to load, seats and faults switch to free play.

## Reproduce the sale

The default workload uses seed 316. Bulk arrivals span 25 seconds. Premium seats receive about 70% of demand. Every twentieth bulk request asks for a pair. Five percent of request IDs are flagged to repeat if they succeed. The same four disruptions affect each preset.

| Preset | Distinct seats | Tickets issued | Extra tickets | Charges | Duplicate charges | P95 booking |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Original · Timed lock | 961 | 1,004 | 43 | 983 | 40 | 280 ms |
| Atomic | 962 | 1,003 | 41 | 980 | 41 | 270 ms |
| Protected | 961 | 961 | 0 | 941 | 0 | 270 ms |

Extra tickets equal tickets issued minus distinct booked seats. A group pays once for two seats, so ticket and charge totals can differ. The protected run rejects 12 stale writes and blocks 39 repeats. Try **Atomic** with **Deduplicate charges and tickets** enabled to isolate what changes when repeats are handled.

P95 booking is the time by which 95% of successful checkouts finished, measured from each arrival. Wait statistics cover every request, including rejected ones. Durations are simulated in 10 ms steps over five seconds for the pair or 30 seconds for the sale. Expirations take effect before writes at the same tick. This teaching model assumes capture and ticket issuance happen together after an accepted write. It does not contact a payment service or benchmark a distributed database.

## Verify the rule with real SQL

Open **SQL Lab**, choose the first writer and select **Run local SQL**. Two DuckDB-Wasm connections read the same available H12 record. Both can see version 17. The first writer runs the equivalent of this statement.

```sql
UPDATE seats SET holder = 'Asha', rev = rev + 1
WHERE id = 'H12' AND holder IS NULL
RETURNING holder, rev;
```

The first write returns a row. The second returns zero rows because H12 is taken. A version-17 update also changes nothing. A unique concert-and-seat constraint rejects the second ticket. A separate test on H11 shows a conflicting update during an open transaction and verifies that rollback releases the provisional hold. Switch the first writer and run it again.

These are actual local queries with device-specific timings. The two connections run in a controlled order. The SQL results are independent of the simulated branches.

## Connect a Studio design

Select a database or shard cluster receiving traffic and open **Concurrency Lab**. Benchrift groups the first visit by each request into ten 100 ms buckets and repeats that one-second pattern for 20 seconds. It simulates up to 10,000 arrivals. **Save booking policy** stores the settings on the selected component. It leaves the graph’s original routing model intact. Run history and faults are temporary. The JSON report includes inputs, totals, cycles and the first 100 requests per branch.

## Code tour

- [Booking plan](../src/studio/bookingPlan.ts) defines the five challenges, policies and input bounds.
- [Simulation](../src/studio/booking.ts) schedules the events. A [browser worker](../src/studio/booking.worker.ts) keeps that work off the interface thread.
- [Lab](../src/studio/BookingLab.tsx), [synchronized views](../src/studio/BookingViews.tsx) and [report](../src/studio/BookingReport.tsx) turn the same event history into different explanations.
- [Local SQL](../src/studio/bookingSQL.ts), [model tests](../tests/booking.test.mjs) and [browser checks](../tests/booking.mjs) verify the key outcomes.
