# Drift · The Surge Hour

Two passengers want to get home after a match. The fastest car for the first passenger is the only good choice for the second. Can you help both people by waiting a few seconds before assigning either car?

[Open Drift locally](http://127.0.0.1:5173/#architect/ride) with the development server running or select **Architect → Ride Hailing**. All prices, demand, timing, geography and driver behavior are fictional. Drift needs no account, device location, paid maps, hosted service or AI download.

![Drift and three proposed fleets](drift.png)

## Try the first experiment

1. Select **Start guided shift** and open **Matching**. The left side shows two passengers. The right side shows two cars.
2. Select **First come**. Passenger 1 gets car A in two minutes. Passenger 2 waits twelve minutes for car B. They wait fourteen minutes in total.
3. Select **Batch**. Give passenger 1 car B and passenger 2 car A. Each waits three minutes. The saving is eight passenger-minutes before accounting for the batch window.
4. Change **Passenger 2 · B** from 12 to 1. Now both methods can achieve three minutes. Adding a delay to form a batch costs time here.
5. Select **Reset times**. In **SQL lab**, run **batch match**. The database tries every pairing that gives the passengers different cars. The fixed exercise returns B, A and six minutes.

![Animated connections between passengers and cars](drift-matching.png)

On the right, try Nearest and Fastest for a single stadium passenger. Aarav is only one block away, but the direct road takes nine minutes. His best detour takes three. A farther car can arrive in two. Pick a parked car or a row to inspect its route. Acceptance-aware includes a penalty for likely refusals. Smart also considers recent jobs. The exact pairing demonstration uses a small matrix. The city uses estimates for the effect of matching strategies on pickup time and acceptance.

## Finish the five missions

Choose a prediction for each question. Maya explains the answer even if you guess incorrectly. Keep your previous edits. Return to **City**, select **Verify mission**, then **Next mission**. The controls under **Design your fleet** mirror the relevant lab settings.

| Mission | One working solution | What to check |
| --- | --- | --- |
| The Wrong Driver | Choose Fastest and Dynamic routing. Run batch match in SQL lab. | Compare time with straight-line distance. |
| The ₹900 Ride | In Pricing choose Smoothed, set the ceiling to 1.5× and the cooldown to three minutes. | The green line shows your replay. The amber line uses instant demand on the reference shift. |
| One Car, Two Passengers | In Architecture enable Atomic reservation, Expire abandoned holds and Auto reassign. Run reservation race in SQL lab. | Both database connections read driver 482 as available. Only the first conditional write succeeds. Reassign the other passenger. |
| The Empty Neighborhood | In Fleet enable Predict demand. Move 50% of surplus, keep a 25% local reserve. | At 18:45 compare expected demand with the stadium at 19:00. Use Overtime in Architecture to delay the match ending by 30 minutes. |
| The Surge Hour | Open Plans and select Use Balanced, or tune the fleet yourself. Run coverage SQL and verify. | Check all nine targets, then choose Defend design. Changing the design requires fresh coverage evidence. |

A plan replaces your current settings and clears practice faults. Earlier mission records remain available. **Journal** holds the last 50 edits, interview answers, notes and Markdown and JSON downloads. Chat messages and the temporary sample trip stay out of the reports. Optional on-device Maya can propose a plan. Benchrift verifies the selection against the same five checks before recommending it.

## Change a price and follow the consequences

![A fare experiment at the stadium](drift-pricing.png)

At a ₹300 base fare, compare instant pricing with the first smoothed decision. A pressure reading of 2.435 means that six minutes of requests would need roughly 2.4 times the idle fleet. Instant demand quotes about ₹900. With a 1.5× ceiling the smoothed multiplier moves 32% of the way from 1 to 1.5, giving 1.16× or ₹348. Later updates depend on the cooldown.

- **Fixed** holds the base price. **Demand-based** changes immediately up to 4×. **Capped** applies your ceiling.
- **Smoothed** adjusts gradually. **Incentive-first** uses a platform bonus to reduce the multiplier. Compare contribution in Business.
- The **price sensitivity** slider models passengers leaving as fares rise. Priced-out passengers are already included in lost requests.
- **Fleet** moves spare drivers every five minutes. Drivers in transit are unavailable for eight minutes. The airport example uses a separate queue. If the first car declines, it moves to the back.
- **Pooling** checks six legal sequences for two passengers and 90 for three. Under dry conditions the default two-person route covers 4.95 km and saves 35.29% against separate journeys. Passenger B spends four extra minutes. Reduce the extra-time limit and inspect which routes fail.

## Follow one ride

Choose **Use Balanced** and open **Rides**. The passenger, driver and Ride X-Ray share the same trip. The trip clock advances with your actions. The selected city minute supplies the weather, local price and active faults.

![Passenger PIN, driver arrival and service trace](drift-ride.png)

1. Choose a pickup, destination and vehicle. **Book ride** locks the quote. Press **Competing claim** to inspect the reservation. Decline or wait for expiry to see another candidate.
2. **Accept offer → Go offline → +1 min**. Send an Orbit message and compare the last passenger location with the driver's actual position. Reconnect with **Go online**.
3. Choose **Arrive**. Enter an incorrect PIN, then the PIN displayed in the passenger panel. Select **Start trip**. The PIN is a simulated handoff.
4. In **Architecture** enable **Lost replies**. Return to **Rides → Arrive → End trip → Pay fare → Retry payment**. NovaCart reuses the charge with Stable payment ID enabled. Rate the trip. Select a Ride X-Ray event to inspect its service.
5. Try another ride with Stable payment ID disabled before paying. The same retry now creates an extra simulated charge. No bank is contacted.

## Replay the evening

![Stadium surge at 19:07](surge-hour.png)

Select a district or a car. Change the map layer, zoom, press Play or drag the clock. The city clock covers 18:00 to 22:00. Each second at 1× advances one simulated minute. The sample route repeats. Each illustrated car represents activity in the city.

| Time | Event |
| --- | --- |
| 18:00–18:59 | Offices close. Rain starts at 18:30. Predictive fleets can prepare for a stadium exit. |
| 19:00–19:59 | The match ends. A road closes at 19:20. More drivers respond to relocation offers from 19:40. |
| 20:00–20:59 | GPS capacity falls. Competing reservations begin at 20:20 and payment replies disappear at 20:40. |
| 21:00–22:00 | The weather and payments recover at 21:15. Intake ends at 21:30. All remaining trips finish by 22:00. |

Use **Free play** or **Architecture** to combine incidents. Turn off Backup writer and inject Writer down. Restore the backup, then observe how a Gateway outage affects bookings. Practice overrides apply to the whole replay. Mission verification, coverage SQL, Journal and Battle exclude manual faults.

For a different workload, choose **Custom brief** and try “Ride hailing for 75k rides, 12k drivers and 4000 credits”. Review the parsed values before starting. A demanding custom brief can be infeasible.

## Decide what the savings are worth

![Speed First, Balanced and a worker search](drift-battle.png)

Choose **Battle**. Both designs receive the same traffic. Use the default shift and compare these reference results.

| Design | Credits | Completed | Lost | Peak fare | Weakest district | Checks |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Economy | 1,825 | 71,299 | 28,701 | 1.00× | 51.81% | 1/5 |
| Speed First | 4,260 | 94,934 | 5,066 | 4.00× | 83.15% | 2/5 |
| Balanced | 3,890 | 97,709 | 2,291 | 1.48× | 90.15% | 5/5 |
| Tested variant | 2,910 | 97,390 | 2,610 | 1.47× | 90.02% | 5/5 |

Start with Balanced. Select **Cap at 3,200 credits → Search cheaper variants**. A background worker considers 36 configurations of API, GPS, matching and queue capacity on the original shift. The tested variant uses four API workers, three location workers, four matching workers and four queue partitions. It saves 980 credits and loses 319 additional bookings. Delayed GPS increases from zero to 25 minutes. Apply the variant and compare My design to Balanced. The search is bounded and does not guarantee a global optimum.

For an interview, explain why you would choose one of these options. Include the worst district, pickup delay and driver earnings. The 95th percentile is the pickup time at or below which 95% of matched passengers wait. It excludes lost requests, so always read it alongside completion.

## Evidence and limits

- [City model](../src/domains/ride/model.ts) groups requests by district and minute. Requests become active trips or lost bookings. Each car returns after a bounded trip or repositioning delay. The slowest of API, matching and queue capacity limits admissions. District earnings use starting fleet size as an estimate. The city uses the dry pooling test as a proxy for eligibility. The forecast uses a typical schedule, so it can be wrong.
- [Matching and pooling](../src/domains/ride/dispatch.ts) run actual algorithms on small inputs. The [trip state machine](../src/domains/ride/trip.ts) connects the three panels. Street experiments and the sample ride do not individually recalculate the city population.
- [DuckDB-Wasm](../src/domains/ride/sql.ts) executes real queries locally. The competing writes are staged in sequence after both reads. Coverage groups 1,260 district-minute rows and checks the totals against the finished shift.
- [Model tests](../tests/drift.test.mjs) verify scoring, prices, the driver lifecycle and cost comparisons. [Browser tests](../tests/drift.mjs) exercise the five missions, recovery, accessibility and exports.
