# Forge · The Memory Monster

Open **Forge → 02 · The Memory Monster** or visit `#forge/memory`. At 07:05 Nexa has 50,000 active sessions, just as it did at midnight. Why has memory grown from 504 MB to 3,743 MB?

![Memory City before repairs](memory-monster.png)

## 1. Find the leaking sessions

Save a **Snapshot** at 07:05. Choose **Rewind**, save midnight and open [Snapshots](memory-diff.png). Set A to 00:00 and B to 07:05. You can compare any two of the six most recent captures. A snapshot keeps the settings that produced it, even after you change the code.

At 07:05 there are 152,320 old IDs still in the map. In [Heap](memory-heap.png), choose Expired sessions. Select a group and a representative profile. Follow the arrows from the service to the map and on to the profile. Memory City groups objects for display. The table shows the counts and the share of the 4,096 MB budget.

Try **Collect** at 07:05 on the original design. It releases 29 MB of temporary buffers, leaving 3,714 MB. The map still has a path to each expired profile. **Restart** clears that state but the next wave of logouts starts the leak again. Restore the reference workload to remove manual actions.

Inside logout, replace the read with `sessions.delete(user.id);`. The service no longer holds the ID after logout. The constrained editor recognizes only the two displayed methods with their original arguments. Unrecognized lines use the broken behavior and cannot pass. Nothing you type is executed as a program.

## 2. Compare data structures

Run [Benchmark collections](memory-arena.png). The question is whether an ID exists. A background worker builds five structures for the same dense, shuffled numeric IDs at 1,000, 10,000 and 100,000 entries. Each timed lookup batch has 96 matches and 32 misses. Every answer must be correct. Cancel terminates the worker. One warm-up and three timed runs give separate median build and lookup times.

| Structure | What to look for |
| --- | --- |
| Array | Simple to build. Linear search may touch every item. |
| Map | Keeps a value for each key. Useful if you also need associated data. |
| Set | Stores unique IDs. A natural choice for membership alone. |
| Sorted array | Sort once and discard half the search space per comparison. |
| Typed array | One flag per possible ID. Works best with a compact numeric range. |

Choose **Set** for the worked example. Timings run on your device. Very short times may fall below the browser timer resolution. The service model uses fixed index costs independent of browser speed.

## 3. Bound the product cache

Try [LRU](memory-cache.png) at 256 MB. A cache hit saves a database read. A miss loads a 2 MB product bundle. This design holds 128 bundles and evicts the least recently used one first. Compare it with FIFO (oldest), LFU (fewest hits, oldest breaks ties), TTL (expiry only), Hybrid (LRU and expiry) and Unlimited. The cache resets during the catalog refresh and on restart.

The simulator samples keys deterministically. Repeated keys draw from a pool of 80 products. A repeat can still miss after an eviction. At least 80% of sampled reads must hit with a bounded policy. Ask Maya in Challenger mode about her smaller hybrid cache.

## 4. Break the invisible reference

Every dashboard creates its own resize handler. Its closure remembers the dashboard data. Close the dashboard using `window.removeEventListener("resize", render);` with the same function reference and capture setting used for registration. Inspect Old dashboards to verify the path has disappeared. The simulated cost is 4 MB per forgotten dashboard.

## 5. Survive the full day

Play, scrub or jump to events. Each five-minute interval processes the workload that began at its left edge. The clock shows the resulting state. A jump to 20:00 shows the start of the sale. Step forward to see its effect. Memory collection runs every four steps. An out-of-memory event records a crash and automatically restarts the next step. The chart keeps the peak allocation, even if it exceeded the budget.

Edits recompute the day from midnight. Manual collection and restart affect the chosen step. Use **Restore reference workload** before certification. [Free play](memory-light.png) copies the design into an unsaved sandbox. Returning restores the campaign. Progress and captures stay in IndexedDB on this browser when available.

| Modeled day | Peak MB | Crashes | Worst interval P95 | Hit rate |
| --- | ---: | ---: | ---: | ---: |
| Original | 4,204 | 5 | 1,220 ms | 88.80% |
| Set + 256 MB LRU | 970 | 0 | 139 ms | 89.66% |
| Maya · Set + 192 MB Hybrid, 120 min | 906 | 0 | 137 ms | 84.62% |

Both repairs serve the full modeled 280,080,000 requests. Maya saves 64 MB at peak. The larger cache avoids 2,350 more sampled database reads. Traffic, object counts, pauses, latency, memory sizes and service success are educational estimates. The lab never allocates four gigabytes to create an incident.

Finish at 24:00 without manual interventions. Keep peak memory below 4,096 MB, worst P95 below 200 ms and success at or above 99.99%. Avoid crashes, restarts and remaining expired sessions or dashboard references. Answer all five questions and write a self-reviewed trade-off and monitoring plan of at least 40 characters.

The [case study](memory-report.png) includes code, captured evidence, measured timings, modeled outcomes and interview feedback. Export Markdown for reading, JSON for structured evidence, SVG for the diagrams or print to PDF. Export before clearing browser data.

[Simulation](../src/forge/memory/model.ts) · [Benchmark](../src/forge/memory/arena.ts) · [Tests](../tests/memory.test.mjs) · [PRD, pages 84–85](../output/pdf/Benchrift-PRD.pdf)
