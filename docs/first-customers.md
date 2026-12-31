# Chapter 02 — First Customers

Isha searched for a show in Mumbai. Her screen kept spinning. As Nexa’s engineer, find where she waited and make the next release safe for 10,000 registered customers.

Open [Career locally](http://127.0.0.1:5173/#career) after starting Benchrift with `npm run dev`. Choose **Continue to Chapter 02** after your [Garage promotion](garage.md), or **Quick Start · Chapter 02** to create a practice branch. The original stays in Garage → Timeline. A real career carries forward server count, plan, team costs, search upgrades, completed safety work and launch demand. Practice starts with 100 customers and two servers.

![First Customers workspace with a search trace and Maya’s task](customers.png)

The five milestones count registrations. **Growth** tracks active customers separately. Slow responses and errors drive visitors away and make some existing customers inactive. Each new campaign reaches another audience of the same size until you cross the milestone. Run another campaign to fill the gap, or change the design first. Fork a wave to try another route without overwriting your history. A fork starts just after the selected campaign.

## 1 · The Growing Crowd — 500

In Monitor, enable tracing and select **GET /events/search**. A trace is a receipt for time spent on each step. Click Database lookup. Compare the time spent finding data with the time spent drawing it on screen. The largest number for another request may have nothing to do with Isha’s complaint.

## 2 · The Slowest Query — 2,000

Try Learn, fill the blanks in Guided, then write your own in Independent. Find the 20 cheapest Bengaluru events from January 1, 2027 onwards. Break price ties with the unique event ID.

<details><summary>Compare your query</summary>

```sql
SELECT event_id, title, price
FROM events
WHERE city = 'Bengaluru' AND event_date >= DATE '2027-01-01'
ORDER BY price, event_id
LIMIT 20
```

</details>

![SQL editor and verified DuckDB results](customers-sql.png)

SQL Studio runs DuckDB-Wasm in your browser. Use one simple SELECT with LIMIT 1–100. Filters support AND. The exercise checks the column names, explicit price and ID ordering and matching results on two catalogs. An index works like a book’s index. Deploy the ID index after verification. Its separate speed test alternates the lookup order, discards a warm-up pair and shows the middle timing of six runs per table. An index may be slower on your machine. Check the plan to see what DuckDB chose. This test measures finding one ID, whereas the exercise sorts by price.

## 3 · The Endless Scroll — 5,000

Try Offset with 20 events per page. Run **Test catalog changes**. Inserting an event at the front repeats #20 on page two. Removing the first skips #21. Cursor remembers the last key, so the next page still starts at #21. Retest Cursor with at most 30 items. Try a slow mobile connection and inspect the sample response and next cursor. The app preview uses a separate synthetic catalog.

![Event preview and API response](customers-api.png)

## 4 · The Connection Crisis — 8,000

A database connection is like a checkout counter. A leak leaves a counter marked busy after a customer leaves. Play the simulation and scrub through ten seconds. Choose **Release on error**, then try shorter queries. With two servers and 12 connections each, 180 requests per second gives these results for 1,800 requests.

| Query | Leaks | Finished | Running | Waiting | Rejected |
| --- | --- | ---: | ---: | ---: | ---: |
| 150 ms | Yes | 415 | 0 | 90 | 1,295 |
| 150 ms | No | 1,578 | 24 | 81 | 117 |
| 50 ms | No | 1,791 | 9 | 0 | 0 |

Each row sums to 1,800. Leaked slots cannot serve requests. The final nine requests are still running when the clock stops. Keep the combined pool inside the database limit, at most 85% busy, with at most 1% rejected and nobody waiting.

![Connection pool during playback](customers-pool.png)

## 5 · The Ten Thousand Test — 10,000

A canary sends a small share of traffic to new code. Enable Event cache with TTL only and release 5%. Ten of 200 price checks return the old price. Pause and roll back. Choose Invalidate to clear old copies when the price changes. Enable unique booking keys so retries refer to the same purchase. Release through 100%. Keep the slowest endpoint’s estimated P95 within 200 ms and spend at most 1,200 fictional monthly credits. P95 describes the time within which 95 out of 100 requests would finish.

![A paused canary with stale prices](customers-deploy.png)

Answer Maya’s review questions and describe a trade-off in your own words. Export Markdown, JSON or print your report. The promotion is fictional. Keep a career backup in Garage → Timeline before clearing site data. SQL drafts and the current preview are temporary. Verified evidence and campaign history stay with your local branch.

![Promotion and portfolio](customers-review.png)

Traffic, retention, latency, prices, capacity and release outcomes are teaching models. Only SQL measurements run against a real database. No hosted database, account, paid AI or real orders are involved. See the [simulation](../src/career/first/model.ts), [model tests](../tests/first.test.mjs) and [browser journey](../tests/first.mjs).

Continue from the promotion screen into [Chapter 03 · Going Viral](going-viral.md).
