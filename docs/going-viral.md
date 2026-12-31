# Going Viral · Chapter 03

An influencer shared Nexa’s festival page. People can open the app, but can they buy a ticket at the right price, pay once and get their confirmation?

Open [Career locally](http://127.0.0.1:5173/#career) after running `npm run dev`. Continue from [First Customers](first-customers.md) or choose **Quick Start · Chapter 03**. Practice starts on its own branch with 10,000 registrations, 9,500 active users, two servers and 660 fictional monthly credits. A promoted release brings its own active customers, monthly cost, server count, cache choice, price protection and payment keys.

![Festival control room at the first spike](going-viral.png)

## Start with a fair experiment

1. Choose **Play**, then pause at 00:30. Each tick represents five seconds. The three speeds advance one, two or five ticks per real second. You can also click a bar or move the time slider.
2. **Pin timeline** stores the current plan. **Rewind** returns to the start. Editing changes the design from the selected time forward and discards any later edits on that timeline. Earlier failures still count.
3. Select a component or **Configure**. Try changing one thing. **Compare** shows both five-minute runs. **Swap timelines** restores the pinned version and keeps the other version available. Changing traffic produces a warning because the experiment is no longer like for like.
4. Choose **Mission**. The release button checks all five minutes, even if you only played the first few seconds. A successful release unlocks the next registration target. Pinning is per assignment. Completed releases are retained in the review.

![Pinned and revised runs](viral-compare.png)

## Five assignments

### 01 · The Viral Spike — 20,000

A larger server handles more work. More servers share it. Each tier can serve 1,100 requests per second on a healthy node. Automatic scaling takes time to react. Look for overload at 00:30 and again at 04:00. Try five servers at tier two. Keep traffic at 100% or higher. The first assignment has a generous database allowance so you can isolate the server problem.

### 02 · The Same Question — 35,000

Use **SQL challenge**. Fill the blanks with `COUNT(*)` and `event_id`. SQL groups bookings by show, counts them and returns the top ten, using the ID to break ties. DuckDB-Wasm executes this restricted query on 100,000 generated bookings in a local worker. Only the query time is measured. Event #1842 accounts for 40,000 rows.

![Verified DuckDB aggregation](viral-sql.png)

The database now handles 1,750 reads per second. Redis is simulated. Set cache capacity to 80, enable shared refresh and refresh the price on change. A shared refresh prevents visitors from all requesting a fresh copy at once. Try turning it off at 01:00. At 01:10 the source price rises from ₹999 to ₹1,499. A cached copy can be fast and wrong.

Open the two-slot eviction trace. Least recently used (LRU) keeps the popular entry when you revisit it. First in, first out (FIFO) removes the oldest entry even if someone just read it. The small trace executes the two policies directly. The larger traffic model estimates hit rates from capacity, policy and expiry.

### 03 · The Uneven Load — 50,000

Server 2 is smaller and server 1 fails from 01:30 to 03:30. Equal turns can overload one node while another sits idle. Try **Health checks** and **Adaptive** routing. Compare the same traffic under all five policies. Least connections uses a capacity estimate. Consistent hashing assigns 128 partitions to servers using rendezvous hashing. One partition has unusually heavy traffic.

![Server failure and routing controls](viral-routing.png)

### 04 · The Waiting Game — 75,000

Click or drag email, invoice, analytics and notification into Background. Reservation and payment remain in checkout. Try nine workers, a durable outbox and retries. The outbox saves a job alongside its booking so the 01:30 crash cannot erase the confirmation. Each worker processes 110 tasks per second.

At 02:30 mail goes offline for 30 simulated seconds. Open **Customer & inbox** and try a booking. Watch held messages return to the queue at 03:00. Pausing consumers lets you inspect the backlog. The preview follows the selected time and creates no orders.

![A customer waiting for confirmation](viral-customer.png)

### 05 · The Biggest Night — 100,000

At 02:00 the payment provider slows down. Try **Pending payment response** so customers see that the payment is still underway. Enable **Unique payment keys** to recognize a repeat attempt. Keep the peak estimated P95 under 250 ms, errors below 1%, satisfaction above 85% and spending within 5,000 credits. P95 describes how long 95 out of 100 requests would take or less. The checks use the worst five-second estimate.

![Payment controls at 02:00](viral-final.png)

## Reproduce the finale

Use Quick Start with the settings above, 60-second TTL, LRU, auto scaling off and no manual faults. Compare the final assignment twice from 00:00.

| Five-minute replay | Both payment controls off | Both on |
| --- | ---: | ---: |
| Incoming requests | 1,660,800 | 1,660,800 |
| Request failures | 0 | 0 |
| Bookings | 41,520 | 41,520 |
| Jobs processed | 166,080 | 166,080 |
| Duplicate charges | 486 | 0 |
| Worst P95 | 946 ms | 131 ms |
| Monthly credits | 4,045 | 4,145 |
| Satisfaction | 59% | 97% |

The comparison counts gross ticket value at the displayed price, before costs and without charging for repeats. The starting release cost is reserved. Additional servers cost 210 credits, each higher tier adds 240 per server, cache units cost 4 and workers cost 110. Health checks add 70, shared refresh 85, an outbox 90 and pending payment handling 100.

## Career review

Each milestone adds new registrations. A fraction of earlier active customers stay active, modeled as 90% plus one tenth of the satisfaction percentage. The review keeps each release’s costs, active users and remaining risks. Maya checks five multiple-choice answers locally. Your written reflection is for self-review. Export JSON for full timelines or Markdown and print for a case study. Replay any assignment on a new branch and switch branches in Garage → Timeline.

![Simulated promotion review](viral-review.png)

Career progress is local to this browser. Use the Garage backup before clearing site storage. This is a fictional engineering exercise with synthetic customers, rule-based guidance and simulated infrastructure. No paid account, real payment or cloud deployment is involved.

[Model](../src/career/viral/model.ts) · [Regression examples](../tests/viral.test.mjs) · [Chrome journey](../tests/viral.mjs)

Continue from the promotion screen into [Chapter 04 · Growing Pains](growing-pains.md).
