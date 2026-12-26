# Flash Sale Replay · follow a single shopper

A store receives 100 searches for prices. What happens to shopper #87 if we add a cache, a place to remember frequently requested prices?

Open **Canvas** from the navigation bar. [Launch a local replay](http://127.0.0.1:5173/#canvas) if your development server uses port 5173. Everything runs locally with the existing React and SVG setup. This is a teaching simulation with assumed capacity. It sends no test traffic and makes no database calls.

![The running Flash Sale Replay page](flash-sale.png)

[Mobile view](flash-sale-mobile.png) · [Original design sketch](canvas-concept.svg)

## Your first replay

1. **Press Replay.** Both stores receive identical searches. A always uses the database. B checks its price cache first. The moving dots show active connections. Read the counts for exact totals.
2. **Follow #87.** The replay pauses after one second. On A, 80 shoppers have answers. Searches #81 through #86 are still in front of #87. B already knew the price and answered at 0.9 seconds.
3. **Step forward once.** At 1.1 seconds the next eight searches on A finish, including #87. **Finish queue** continues until the last shopper gets a reply at 1.3 seconds.
4. **Rewind.** Drag the timeline, use the arrow keys or select **Sale ends**. Click a component for its explanation. Select an orange mark, open the waiting list or choose a different shopper under **Follow a request**. The log below the diagram lists the reply times.
5. **Edit B.** Disable the cache and watch both lines match. Enable a second database reader for B. Now it can answer 16 searches every step, enough to handle the ten regular arrivals. On a phone use the A and B buttons above the diagram to inspect each path.
6. **Share moment.** Copy a URL containing the model version, both designs’ settings, the current step and the selected search. Reset restores the original store. A local link requires Benchrift running at the same address. Saved runs in the navigation bar are Playground snapshots.

## The same 100 searches can have very different outcomes

Reset before each example. Keep one database reader per route at 80 reads per second and keep the B cache at 65%. The final column gives the lowest whole percentage of cache hits that lets B finish by 1.0 seconds.

| Arrivals | A waiting | B waiting | Minimum hits on B |
| --- | ---: | ---: | ---: |
| Steady | 20 | 0 | 20% |
| Steady with 0.3 s outage | 44 | 0 | 59% |
| Late burst | 92 | 27 | 92% |

**Steady.** Ten shoppers arrive every tenth of a second. One database reader handles eight. If two skip the line each step, everyone finishes on time. The suggestion button tries exactly that threshold. Lower the hit rate by one percentage point to leave one shopper waiting.

**Outage.** All database readers pause from 0.4 to 0.7 seconds. Unused time before the outage cannot serve future shoppers. At 58% hits, 25 of the last 60 searches need the database, but only 24 slots remain after it comes back. At 59% hits, exactly 24 need it.

**Late burst.** All 100 arrive at 0.9 seconds. There is time for just eight database answers before the sale ends. If 65 skip the line, 35 need the database and 27 wait.

## How the code works

- [replay.ts](../src/canvas/replay.ts) builds two lists of snapshots. Frame zero is the empty store. During each 100 ms step, new searches arrive, hits take the shortcut, and readers serve the oldest remaining requests first. The end of the step records the answers and the outstanding line. After step ten, the model keeps draining the line without new arrivals.
- Cache hits are evenly distributed. The running total equals the whole number part of the search ID times the hit percentage divided by 100. At 65%, that total rises from 55 at #86 to 56 at #87. That makes #87 a hit on every replay.
- [Canvas.tsx](../src/canvas/Canvas.tsx) selects the snapshot to display. At quarter speed, one modeled 100 ms step takes about 400 ms to play. Changing speed never changes the answers. Editing a design recalculates the routes. The suggestion tests whole percentages in ascending order until nobody in B is waiting at the one-second mark.
- [Routes.tsx](../src/canvas/Routes.tsx) draws the paths and the selected request. [The styles](../src/canvas/canvas.css) adapt the layout for phones and turn off packet movement when reduced motion is enabled.
- [Simulation tests](../tests/replay.test.mjs) check that every arrival is accounted for, queues stay in order, shared settings are bounded and the proposed threshold really clears the line. [Browser tests](../tests/canvas.mjs) exercise the controls and replay links.

The model assumes unlimited waiting space, a fixed rate per reader, a cache with no maintenance cost and no network delay. Cache hits finish within one simulation step. Two readers double capacity by assumption. The real DuckDB test measures sequential local lookups and does not establish production throughput.
