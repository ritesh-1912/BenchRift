# Phase 2 · Measure product lookups on your own device

Imagine a cashier scans a barcode and needs a price. Benchrift asks the same question three ways. Can an index save time? What happens if the store already remembers the price?

![A measured run with one million generated products](benchmark.png)

## Run it yourself

1. Run `npm ci` after pulling this change, then `npm run dev`. Open the URL that Vite prints and select **Benchmark**. If the server uses its default port, [open the benchmark directly](http://127.0.0.1:5173/#benchmark).
2. Use **1M products**, **65% cache hits** and **6 rounds**. The first two settings initially follow the playground, capped at a million products and rounded to steps of 5%. Reset copies those settings again.
3. Click **Run benchmark**. Keep the tab visible and the device idle. On a smaller device start at 100K. You can cancel during loading or execution.
4. Expand **Round timings**. Look at the spread between rounds before drawing a conclusion. A small difference in the middle values may just be noise.
5. Select **Export JSON** before changing settings, rerunning or reloading. The file includes the settings, engine version, timestamp, setup time, per-round averages, SQL, query plans and verification counts. Saved runs and share links in the playground still store simulation inputs only.
6. Move cache hits to **0%** and repeat. Does asking the cache first still help when it never knows the answer? Then try varying catalog size while keeping hit rate fixed.

## What happens after you click Run

### 1. Start a temporary database

WebAssembly lets your browser run compiled programs. A Web Worker is a separate workspace that runs the database while the page stays interactive. [The engine](../src/benchmark/engine.ts) starts a new worker for each run. Benchrift ships the engine and worker with its own site, using [DuckDB’s local bundle approach](https://duckdb.org/docs/api/wasm/instantiation). The browser only requests them after you run a benchmark.

The Wasm file is roughly 36 MB before compression. A future static host must accept that file size and serve WebAssembly. No account, remote database, paid API, external CDN or uploaded data is required. The browser supplies the memory and CPU. The worker is terminated on completion, cancellation, failure or a two-minute timeout.

### 2. Generate the same catalog twice

[The experiment definition](../src/benchmark/experiment.ts) uses SQL to create rows with two numbers, a product ID (SKU) and a price in cents. The IDs are scrambled to avoid storing them in sorted order. We copy the table and index the copy by SKU. Both tables hold identical data. Setup time is reported separately.

### 3. Check the actual search paths

For SKU 43 the expected price is 1,832 cents. Here is the lookup on each table.

~~~sql
EXPLAIN ANALYZE SELECT sku, cents FROM products WHERE sku = 43;
EXPLAIN ANALYZE SELECT sku, cents FROM indexed_products WHERE sku = 43;
~~~

Open **SQL and query plans**. Look for **Type** inside the table operator. A sequential scan reads through table data. An index scan uses a separate lookup structure. Creating an index alone does not guarantee that the engine chooses it. Benchrift checks this example on each table and discards the comparison if either expected plan is absent. Profiling stays outside the timer.

The third strategy checks a JavaScript Map, a small table of remembered answers. Hits skip the database. Misses use the indexed query. The map is prefilled and held fixed so the requested hit rate is exact. This experiment excludes cache updates, eviction, network calls and stale prices.

### 4. Time batches and check answers

Every strategy gets the same ordered list of 20 IDs in a round. At 65% hits, 13 familiar products repeat and seven new ones change each round. There is one untimed practice round. The first strategy rotates, so each goes first twice in six timed rounds.

Benchrift uses the browser clock to time each batch, including SQL processing, messaging with the worker and extracting the result. After timing, it independently checks the ID and the price in JavaScript. A wrong result stops the run. The default produces 360 verified timed lookups (20 × 3 × 6), including 78 hits in the 120 cache requests.

### 5. Read the result

Divide each batch time by 20 for its average lookup time. Sort those six averages and take the middle pair’s average to get the median. The chart shows this median and the smallest and largest round averages. The range describes variation between rounds. It cannot tell you the slowest individual request.

In [this example export](example-run.json), headless Chrome 159 on macOS arm64 with DuckDB v1.5.4 measured about 1.04 ms for the scan, 0.37 ms for the index and 0.22 ms for the cache. Use the included data to practice calculating a median. Different machines and runs will give different values. Values below 0.01 ms are displayed as a bound rather than claiming zero cost.

### 6. Compare with care

The [benchmark view](../src/benchmark/Benchmark.tsx) keeps the two kinds of evidence separate. **Compare with the simulator** applies the playground’s traffic setting to the benchmark’s size and hit rate. The model estimates average waits under traffic. The real test measures sequential, in-memory exact-ID lookups in this browser. It does not load-test an API, measure text search or validate the simulator’s traffic limits.
