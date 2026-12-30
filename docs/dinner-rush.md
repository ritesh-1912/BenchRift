# Dash · The Dinner Rush

Aarav is one block from Ember Pizza. Kabir is two blocks away. Which rider can reach the kitchen first?

With the development server running, [open Dash](http://127.0.0.1:5173/#architect/food) or choose **Architect → Food Delivery**. The street layout, restaurants, riders and financial assumptions are fictional. The six neighborhood names give the map a familiar setting. No coordinates from your device, paid maps, account or AI download are required.

![Dash brief and three delivery networks](dash.png)

## Try the nearest rider trap

1. Choose **Start guided rush**. Rewind the city clock to 18:00. On **Routes** the start is intersection 27 and the destination is 28.
2. Try **BFS**. It finds a path with the fewest blocks. One block is 450 meters, but this road takes nine minutes.
3. Select **Dijkstra**, then **A***. Both choose 27 → 14 → 15 → 28 in three minutes. Dijkstra checks the cheapest known trip first. A* adds a lower bound on how long the remaining trip could take. Choose **Restart search** and **Next intersection** to see which roads they explore.
4. Choose **Close road** and select 27 → 28. Try one-way streets too. **Reset street edits** clears your changes. The scheduled closure still applies between 19:15 and 20:30.
5. Open **Dispatch**. Keep A* and switch between Nearest and Fastest. Aarav takes three minutes by the detour. Kabir takes two. Use the radius to narrow the list or select a candidate to override the assignment. **Auto assign** hands it back to the algorithm.

A short trip and a short wait are different goals. Raise the prep time and try Prep-aware. A rider who arrives while dinner is still cooking has to wait. Balanced also considers prior jobs. Smart blends travel and lateness with waiting, load and distance. Move the speed weight to see the ranking change. Lower scores win.

![Rider rankings, searched GPS samples and delivery sequences](dash-dispatch.png)

## Play all five missions

Start a fresh guided rush if you edited the plan. In **City**, predict the outcome, scroll to **Design your network** and change the settings. Keep previous changes. Select **Verify mission → Next mission**. If you visit **SQL lab**, select **Back to mission** after running the exercise.

| Mission | One working route | Evidence to inspect |
| --- | --- | --- |
| Find Me a Rider | Choose Hex as the spatial index. Run **rider search** in SQL lab. | Of 2,400 location samples, 1,800 are available. All four search methods find rider #645 at Ember Pizza. The square grid checks 229 candidates, Geohash checks 490 and the local hex grid checks 54. |
| The Nearest Rider Trap | Choose A*, Fastest and Dynamic routing. | Compare the same two endpoints in Routes. The longer path wins because the short road is congested. |
| Two Orders, One Rider | Set **Orders per rider** to 2. Keep six extra minutes, two kilometers of detour and 22 minutes of freshness. | In Dispatch, one trip to intersections 58 and 59 saves 2.7 km compared with separate trips from Ember Pizza. Try three stops to see all six sequences. |
| The Vanishing Rider | Set **GPS workers** to 3 and **GPS seconds** to 4. Enable Adaptive GPS, Heartbeat, Atomic claim, Stable payment ID and Refund recovery. Run **assignment race** in SQL lab. | Two database connections see an open order. The guarded update lets only the first claim succeed. |
| The Dinner Rush | Use **Generate → Use Balanced**. Keep your prediction and earlier records. Run **zone analytics** in SQL lab, return and verify. | Inspect all requests, including rejected orders. Select **Defend design** to record your reasoning. |

A prediction can be wrong. Learners can test a correction. Verification always uses the original brief and scheduled incidents. Selecting a generated plan replaces the editable design and clears practice faults. It keeps earlier mission records. Changing a design requires fresh zone evidence.

## Follow one order

Choose **Use Balanced** on the opening screen, or apply it in **Generate**. Select **Orders**. The customer, restaurant and rider share one sample order. This clock advances only when you ask it to, independently of the grouped city replay.

1. Choose a restaurant and drop point. **Place order** uses the NovaCart checkout model. The meal, charges and refunds are simulated.
2. Set the kitchen preparation time, **Accept order**, then **Accept delivery** as the rider. **Competing claim** tests the second-offer warning. The SQL exercise performs the actual guarded database update.
3. Select **Advance to stop → Collect food → Disconnect → +5 min**. The amber scooter moves while the blue location ring stays behind. Send a temporary Orbit message to see the offline state.
4. Select **Reconnect → Replay old GPS**. With Heartbeat enabled, the old sample is ignored. **Advance to stop → Deliver** completes the order. Rate it and select any **Order X-Ray** event to inspect its service.
5. Start a **New sample order**. In **Architecture**, turn on Payment retries, then return to Orders. Place an order, retry payment and cancel. With Stable payment ID and Refund recovery enabled, the receipt shows one charge and one refund. Try it again with protections disabled. **Refund** reconciles a pending return.

![One order shown across the customer, kitchen, rider, tracking map and trace](dash-order.png)

Street edits affect route experiments. Select **Reroute** to replace the rider’s current agreed path from the nearest intersection. The sample order and chat are temporary. They stay out of your saved design and reports.

## Replay the city

![The illustrated city at 19:31 with the rider shortage active](dinner-rush.png)

The default shift covers 50,000 requests, 8,000 riders, 500 kitchens, a 35-minute promise and 4,000 infrastructure credits. The clock advances one simulated minute per second at 1×. At 21:00 intake stops. The remaining hour lets open orders finish.

| Time | Change | What to inspect |
| --- | --- | --- |
| 18:00–18:45 | Office hours end, rain begins and a promotion launches. | Compare the Demand and Traffic layers. Rain multiplies street travel time by 1.35. |
| 19:00–19:30 | Dinner demand rises, the bridge closes and rider availability falls. | Demand peaks at 800 requests in one minute. Try changing incentives and the share of riders moved to busy areas. |
| 19:45 | GPS ingestion slows. | With 8,000 riders sending every two seconds the starting update volume is 4,000 per second. Adaptive GPS models fewer updates for idle riders. |
| 20:00–20:15 | A restaurant outage hits Koramangala and payment replies go missing. | Compare cancellations, extra charges and outstanding refunds. |
| 20:30–21:00 | Services recover and the rain clears. | Follow the difference between active and completed orders. Check the final report after reconciliation. |

In **Architecture**, inspect 15 services and combine practice faults. For example, disable Standby database and force Database down. Watch admission stop. Clear the fault to restore the scheduled replay. Use a second experiment to compare GPS backlog with a rider shortage. More server capacity cannot create available riders.

## Compare cost and service

Open **Battle**. Both cities use the same order counts, scenario and minute. Try **Dinner rush** first. These are the reference outcomes.

| Plan | Credits | Delivered | Late | Cancelled | Rejected | On time / all requests |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Economy | 1,306 | 32,961 | 32,961 | 16,689 | 350 | 0% |
| Speed First | 3,896 | 43,502 | 0 | 6,498 | 0 | 87.00% |
| Balanced | 3,287 | 49,730 | 0 | 270 | 0 | 99.46% |
| Tested variant | 2,641 | 49,530 | 0 | 270 | 200 | 99.06% |

Speed First meets the deadline for every delivered meal. It still cancels 6,498 requests. The score divides deliveries on time by **all requests**. Late orders are included in delivered totals.

![Side-by-side dinner rush with the same sample order](dash-battle.png)

Enable **Cap at 2,800 credits → Search cheaper variants**. A browser worker checks 16 combinations against the dinner rush. **Apply tested variant**, return to Battle and choose **My design**. With four API workers, three GPS workers, four broker partitions and four dispatch workers, the variant saves 646 credits. It rejects 200 orders. The search tests a limited set of configurations.

In **Business**, inspect the ₹500 teaching example. A commission of 18% and a ₹40 fee give ₹130 income. Subtract ₹65 solo rider pay, ₹10 processing, ₹5 operations and a ₹20 promotion for ₹30 before cancellation and shift costs. Shared trips reduce modeled pay per order. A rush bonus increases it. The shift deducts ₹20 per cancellation and ₹1 per infrastructure credit. Contribution excludes fixed company expenses. These values are fictional.

## What is measured

- **Street experiments** run real search algorithms on a 13 by 9 grid. Candidate search expands cells until their bounding boxes cannot contain a closer rider. The planar hex grid is a teaching example. The SQL search uses a fixed neighborhood around Ember Pizza and compares its answer to a full scan. Timing includes browser overhead.
- **City totals** group demand by zone and minute. Capacity comes from the minimum of gateway, broker and matching limits. The model counts kitchen waits, rider occupancy, shared trips, cancellations and completions. Zone travel times use estimates. The scooters illustrate activity. Moving one marker or closing an individual street does not recompute 50,000 individual journeys. The aggregate model uses the scheduled and manual incidents instead.
- **Database evidence** comes from real DuckDB-Wasm queries using local generated data. Zone analytics weights each of the 1,080 records by its delivered count. No commercial delivery, GPS or bank service is contacted.
- **Maya** checks all three plans locally. Optional on-device AI can suggest a plan. If it fails verification, a tested alternative is shown. Interview answers are for human review. Journal stores up to 50 design edits and exports your notes and evidence as Markdown and JSON.

Try a custom brief such as “Food delivery for 30k orders, 5k riders and 3500 credits.” Review the interpreted defaults. See the [street algorithms](../src/domains/food/roads.ts), [population model](../src/domains/food/model.ts), [sample order](../src/domains/food/ticket.ts), [SQL](../src/domains/food/sql.ts) and [acceptance tests](../tests/dash.test.mjs).
