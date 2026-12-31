# Chapter 07 · Going Global

Ten million customers and eight partner apps already depend on Nexa. As Principal Engineer, prepare six markets for ONEWORLD 2027. Can each fan buy a ticket even when a region loses capacity?

Select **Career → Continue to Chapter 07** after promotion in [Building an Ecosystem](building-an-ecosystem.md). Atlas inherits monthly cost, technical debt, partner names and allowances, compatibility, receipt handling, payment retry protection and the backup payment setting derived from the breaker. **Quick Start · Chapter 07** opens a separate practice branch. Use **Resume Chapter 07** on the same branch to return.

![Nexa Atlas starts with one active region](nexa-atlas.png)

## Two clocks

- **180 days** is a planning budget. Each release takes eight days. Additional pools take three days each, opening a region adds four, and a replica adds three. Edges and standbys take two days each. Atlas reserves time for remaining required work.
- **12 minutes** is a repeatable traffic test. Each tick spans five seconds. A control change takes effect at the selected tick and replaces later changes. Rewind before making a preventive change. Earlier losses remain in the result. The final timestamp shows the end of the last interval.
- **Pin design** compares the same demand and events with two configurations. See how peak P95, failures and cost change. Use Focus for a wider view or Ctrl/⌘ K to switch panels.

Maya's advice uses local rules. Professional hides the initial hint. Expert hides future traffic bars, removes advice and offers an uninterrupted replay in the finale. The clock pauses when the tab is hidden.

## 1 · The Other Side of the World — 15 million

Choose **World → Latency**. Drag the gold marker or use its two sliders to compare approximate network round trips. Distance adds waiting time. This probe only estimates travel time. The replay adds regional load and database work.

Switch to the globe and rotate it, then select Frankfurt. In **Regions**, pin the design. Try **Deploy two pools per region**, **Replicate to all** and **Nearest healthy**. A replica is a nearby copy that can answer reads. Compare peak response times before launching. Use **Launch milestone** once the checks are complete.

![Rotating globe](atlas-globe.png)

![Regional capacity controls](atlas-regions.png)

## 2 · A Thousand Copies — 22 million

A content delivery network stores common files near customers. The risk is that an old copy can outlive a price change. In **Edge & CDN**, activate all six locations. Run DuckDB before repairing the stale price. Now enable background refresh, origin shielding and checkout verification. Repeat the query.

With the default 360-second lifetime and the protections enabled, expect 114,000 hits out of 120,000 generated reads and zero stale hits. The shield reduces the pressure on the original server when many copies expire together. Checkout verifies the price before charging. Changes to measured cache settings require a new query.

![DuckDB audit](atlas-sql.png)

## 3 · The Border Problem — 30 million

Open **Data passport**. Emma's fictional agreement covers seven data destinations. Keep personal copies in Frankfurt. Anonymous logs may travel. Set retention to 30 days or less and process deletion. The live copies are removed in the exercise while the protected backup waits for expiry. This is a teaching scenario with invented rules.

![Emma's data passport](atlas-passport.png)

## 4 · Two Continents, One Ticket — 40 million

In **Transactions**, cut the link and step through five operations with independent copies. Mei and Olivia can both see the same last seat. Try a synchronous pair. If both sites must agree and cannot communicate, both customers wait.

Choose **Majority quorum**, enable **Fence stale writers** and run the five steps again with the link cut. Singapore holds two of three votes in this exercise. It can commit the booking. Fencing prevents a former owner from accepting a conflicting write. Single ownership and regional inventory are alternative approaches.

![H12 transaction microscope](atlas-seat.png)

## 5 · The World Comes Online — 50 million

Open **Customer Lens** to compare two fans on different networks. Follow the eight partner steps and check the inherited allowances. At 02:15, the replay models extra work if Ripple's allowance is below 150,000 requests per second.

![Customer comparison](atlas-lens.png)

In **Payments**, compare market prices, toggle the original minor units for refunds and set the shared UTC launch. Recomputing the refund with a changed exchange rate can return a different amount. Storing the exact amount charged avoids this discrepancy. Enable language fallback, backup routing and payment keys.

In **Regions**, prepare all standbys and enable health probes and automatic failover. In **Incidents**, arm automatic rollback. Inspect the Mumbai incident at 07:00, the H12 race at 08:00 and the final ticket drop at 10:00. Rewind before applying a repair if the incident has already caused losses.

![Incident timeline](atlas-incidents.png)

### Why the faster result can be worse

Compare the Quick Start designs with the settings above. Keep the two API pools per region and a quorum writer. Only automatic failover changes.

| Failover | Peak modeled P95 | Failures | Recovery | Success |
| --- | ---: | ---: | ---: | ---: |
| Off | 119 ms | 7,380,000 | 240 s | 98.856% |
| On | 162 ms | 0 | 20 s | 100% |

The protected design spends 1,102,695 monthly credits. During promotion, 3.2 million requests wait. The standby drains all of them. Routing via Singapore takes longer, but customers keep their bookings. The replay covers 645 million requests and peaks at 2.5 million per second.

![Global launch replay](atlas-finale.png)

Atlas calculates a demand-weighted percentile of six representative regional response times for each interval. The dashboard shows the largest of those values. Waiting time during promotion is tracked separately through backlog and recovery. Pending requests at the end reduce success. These are simulated estimates. DuckDB measures a real query on synthetic records in your browser.

## Practice and review

Sandbox copies the career design. Under **Chaos Lab**, schedule up to 24 effects from 16 fault types. Generate an AX7 code to preserve the schedule for a different design. **Mystery** offers five repeatable fault families. The case number controls fault, region and start time. Changing modes resets experiments, leaving the saved campaign alone.

The executive review asks seven questions and a written trade-off. The app checks answer choices and a minimum 40-character response. You assess the reasoning. Export JSON, Markdown or a regional SVG map, or print the report to PDF. For a restorable backup use **Garage → Timeline → Back up careers**.

![Distinguished Engineer review](atlas-review.png)

The map uses rounded [Natural Earth 1:110m land outlines](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/) under its [public domain terms](https://www.naturalearthdata.com/about/terms-of-use/). The illustrative routes and timing assumptions belong to the [simulation model](../src/career/atlas/engine.ts). The [unit tests](../tests/atlas.test.mjs) and [browser walkthrough](../tests/atlas.mjs) cover the reference designs and campaign. No map account, hosted database or payment provider is required.

Continue to [Chapter 08 — The Hundred Million Club](hundred-million-club.md) after promotion.
