# The 600-Credit Challenge

A million fans have ten seconds to browse 20,000 concert seats. Your system gets 100,000 reads and 5,000 write attempts each second. The team has cut the steady budget to 600 fictional credits. Can you protect reservations and still keep the website fast?

Start Benchrift with `npm run dev`, open **Review** or use the local [challenge link](http://localhost:5173/#review). Everything in the challenge runs in your browser. No subscription, account, API key or model download is required.

![The original design and Maya’s review of database pressure](600-credit-challenge.png)

## 1. Find the expensive mistake

Click **Opening**. The API servers have room to spare, yet the database is already full. The cache is a shortcut that answers common questions without asking the database. When 90% of reads take that shortcut, storage handles the remaining 10,000 reads and all 5,000 writes. Three partitions, or pieces of the database, each handle 5,000 operations per second.

Click **Stress · 85%**. Now 15,000 reads need storage. Add the same 5,000 writes and you have 20,000 operations competing for 15,000 slots. The simulator shares the shortage proportionally. It drops 3,750 reads and 1,250 writes per second.

Try **Fix it with me**. Adding more API servers would still send the work to the same overloaded database. Click a service to inspect it or switch the map to cost, traffic, time or risk. The slider previews a cache limit without changing your assessment. The map scrolls on small screens.

## 2. Move the budget

Click **Find alternatives**. A worker runs the search in the background so you can cancel. It keeps the original graph and cache settings, checks safety settings and varies server count, partitions and elastic scaling. The default search tries 61 server counts, seven partition counts and two scaling choices. That makes 854 candidates. Of these, 240 meet the technical requirements and five fit the budget.

![Search results for balanced, low-cost and over-budget designs](review-alternatives.png)

| Design | API copies | Partitions | Steady | With burst | Opening P95 | Opening reserve | Checks |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Original | 75 | 3 | 655 | 815 | 184 ms | 0% | 7/10 |
| Lowest tested cost | 53 | 4 | 580 | 716 | 186 ms | 0.9% | 10/10 |
| Balanced | 57 | 4 | 600 | 742 | 175 ms | 7.9% | 10/10 |
| Above budget | 80 | 5 | 750 | 943 | 133 ms | 34.4% | 9/10 |

**Why 57 servers?** Each handles 2,000 requests per second. The opening load of 105,000 takes up 105,000 of 114,000 slots. That leaves roughly 7.9% spare capacity at the busiest service. With 53 copies you have just 1,000 free slots. The extra 20 credits buy room for 8,000 more requests per second.

**Why four partitions?** Removing 18 API copies saves 90 credits. Adding one partition costs 35. The balanced design costs 285 for API servers, 140 for storage, 45 for the cache, 100 for a standby and 30 to enable scaling. That adds up to 600. At 85% cache hits, storage is exactly full again. Try 84% to see the remaining risk.

The burst total includes five minutes of fivefold API and database capacity in a modeled hour. For the balanced design that adds 142 credits. The 600-credit limit applies to steady cost only. These figures are simulated units. The model assumes instant scaling and evenly distributed work.

## 3. Test the advice

1. Choose **Preview 600 credits**. A preview replaces the working copy with a candidate based on the original. Save manual edits as a fork first if you want to keep them.
2. Reject the partition change. Two tests turn red. Preview the same option again and open **Compare tests**.
3. Expand a test to see both sets of numbers. P95 is the time within which 95% of successful reads finish. Check dropped requests too. A fast answer for some people can hide a failure for others.
4. Explore **Find my breaking point**. It checks 40 read levels with fixed writes, the opening cache and no extra servers. The balanced design passes 105,000 reads/s and misses at 110,000. The exact boundary may lie between samples.
5. Choose **Run SQL check**. Two real local DuckDB connections read H12 as open, then try to claim it in a fixed order. With a unique seat rule only one succeeds. Five simulated minutes later the unpaid claim expires. Turn off **Unique claims** and **Conditional update** in **Edit design** and repeat to see two claims. The SQL evidence follows your schema. It cannot establish how a production database would behave under load.

The ten checks cover half load, opening peak, an 85% cache ceiling, fivefold reads, a storage outage, exclusive expiring holds, payment retries, regional recovery, the steady budget and combined cache pressure with fivefold reads. The recovery target is 15 seconds and the read P95 limit is 300 ms. During a complete storage outage, refusing writes prevents false confirmations. That check alone cannot establish uptime.

## 4. Try a different question

Type **Reduce cost by 20%** and choose **Preview targets**. A local rule reads the request. It sets the ceiling to 524 credits, based on the original 655. Run the search. Nothing qualifies in the default range. The lowest tested cost is 580. Try **Keep server count**, a different objective or a different search depth. Quick, Balanced and Deep test 80, 854 and 5,152 combinations before locks. The search cannot prove a global minimum.

Open **Cost vs. latency** to inspect designs where spending more buys a faster result. **Reset targets** restores the official workload. Open **Edit design** to change the graph and settings yourself. The automatic search always starts from the baseline. To optimize an edited graph, save it and open the fork first.

## 5. Explain what you learned

Benchrift calculates 20 points for performance, 15 for scaling, 20 for reliability, 20 for correctness, 15 for cost and five for simplicity. It uses component count as a rough guide to simplicity. The other five points require evidence about tracing that this model lacks. The assessed maximum is 95. Passing requires all ten modeled checks at the original targets.

Maya links risks to the relevant service and offers a guided question. Optional [on-device AI](maya-intelligence.md) can ask a follow-up on supported devices after an explicit model download of about 300 MB. The calculations, text request parser and ranking use local rules. Generated text has no control over scoring or edits.

Select **Save as fork** to keep a snapshot in this browser. **History** can open it as a new baseline. **Report** supports print or PDF and JSON. JSON import restores the working design and targets and recalculates the review. Run SQL again for fresh evidence. Export the map as SVG using its download icon. Clear browser storage only after backing up anything you need.

To review your own work, choose **Review design** on a saved Studio graph or **Review architecture** after finishing **The Million Fan Rush**. Studio contributes the graph with challenge fleet and safety defaults. Incident-specific policies stay in Studio. The interview provides its design settings. Both use the concert workload, and both source designs stay intact.

**Interview takeaway** — “I moved 55 credits out of the steady budget while adding enough storage to handle a lower cache hit rate. I would monitor cache misses and storage pressure first, because a further drop below 85% can still overload the database.”

## Follow the code

- [Review model](../src/review/model.ts) prepares each workload and calculates checks, health points and findings using [Interview Room service rates](../src/interviews/design.ts).
- [Search](../src/review/search.ts) tests candidates and ranks qualifying results. [The worker](../src/review/search.worker.ts) keeps this work off the interface thread.
- [Workspace](../src/review/Review.tsx) connects the map, controls, SQL evidence and history. [Storage](../src/review/storage.ts) validates imports.
- [Model tests](../tests/review.test.mjs) and [browser checks](../tests/review.mjs) reproduce the main decisions.
