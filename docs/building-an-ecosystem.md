# Chapter 06 · Building an Ecosystem

Nexa already serves five million customers. Now other apps want to sell tickets too. As Staff Engineer, open the platform to eight partners and protect the people who book directly.

Open **Career → Continue to Chapter 06** from a promoted [Breaking Point](breaking-point.md) career. The last incident sets the inherited cost, fleet, shards, technical debt, payment breaker, retry spacing, durable queue and duplicate protection. **Quick Start · Chapter 06** creates an independent practice branch. Use **Resume Chapter 06** on the same branch to return.

![Platform Studio during the ticket drop](platform-studio.png)

## How to play

The 90 days are five fixed 18-day releases. Each successful launch adds one million registrations. The eight-minute load test inside a release is a separate clock.

- Use **Simulate**, **Rewind** or the slider to inspect any five-second interval. Every design change reruns the full test. A coral tick means a request failed inside Nexa. A gold tick means a plan blocked traffic.
- **Pin design** keeps a comparison until you leave the release. The current design stays editable. Use **Focus** for extra space or **Ctrl/⌘ K** to jump between tools.
- Maya's checks open the relevant panel. Guided adds feedback from your measurements. Professional keeps optional advice. Expert hides future bars and advice. The coaching runs on local rules.
- **Launch milestone** saves the design when all checks pass. The settings below are one route through the campaign.

## Day 18 · The Open Door

An API is the agreement between two apps about what one can ask the other to do. Visit **API Studio** and send a request before publishing. The simulated gateway returns 503. Publish the gateway and try again. Without an active key you get 401. A valid key without permission gets 403.

Issue Wanderly a demo key. Grant only `events:read` and `bookings:create`. Send the supplied POST for event 42 and seat H12. A 201 means the seat was reserved. A second identical POST gets 409 because the seat is already taken. Try an invalid seat for 400 or exceed the plan for 429. The seat resets when the panel closes. Use only the generated demo key.

![Local booking request](platform-api.png)

## Day 36 · The Noisy Neighbor

At 01:30 Ripple triples its demand. Under **Partners**, give Ripple a Custom plan with 160,000 requests per second and 45,000 monthly credits. In **Traffic**, enable fair scheduling and sharing. Keep 25% for direct login, then set capacity to 550,000/s for the later missions. Weights divide the remaining capacity. Sharing returns unused portions to busy partners.

Under **Tenants**, run DuckDB without filtering. The shared query counts 70,000 records belonging to other companies. Enable **Filter by tenant** and run it again. All three layouts must return 10,000 own rows and zero foreign rows. A tenant is a company using the shared platform.

![Three scoped DuckDB queries](platform-data.png)

The experiment uses real local SQL on 80,000 generated orders. It compares a shared table, a dedicated table and a table sorted by tenant. Single query timings include worker communication. This illustrates filtering and does not implement production access control.

## Day 54 · The Missing Notification

A webhook tells another app that something has changed. Nexa sends 100,000 receipts while the receiving service is offline for 90 seconds.

In **Webhooks**, enable the durable queue, sender verification, duplicate protection and ordering. With one retry after 20 seconds the batch enters the dead letter queue, where failed messages wait. Replay one receipt to inspect it, then replay the full batch at +120 seconds. Alternatively set three retries with a 20-second initial delay. Attempts at +20, +60 and +140 seconds recover automatically.

![Delivery attempts and recovery](platform-hooks.png)

The receipt model gives the batch a common retry schedule. The individual replay is a local inspection exercise. The campaign evaluates the full batch with the outage enabled. Pause and disconnect controls let you experiment independently.

## Day 72 · The Breaking Change

One API reports ₹2,499 as 2499 rupees. The next uses 249900 paise. Try a 5% rollout and test contracts. The test checks whether each partner can still interpret the response. Roll back if needed. Migrate the older clients one by one or enable **Translate legacy prices** for 4,000 credits a month. Set the rollout to 100% and run the tests again.

![Contract checks](platform-version.png)

## Day 90 · The Platform Launch

Select Pulse under **Partners** and give it the same Custom plan as Ripple. Keep the other six partners on Enterprise. Enable **Payment breaker**, **Spread retries** and **Rebalance shards** in Traffic. Inspect the 07:00 ticket drop. Follow Aarav through Ripple, Wanderly, Finora, Orbit, Drift and Dash. Each step uses the selected tick. Open the failing step to inspect its partner or receipt delivery.

### How much capacity should we buy?

With the practice company, full protections, price translation and the plans above, only capacity changes. The eight-minute test models 207,975,000 incoming requests. None exceed the chosen plan quotas.

| Capacity/s | Eligible failures | Peak P95 | Monthly infrastructure | Net credits |
| ---: | ---: | ---: | ---: | ---: |
| 400,000 | 23,850,000 | 505 ms | 144,095 | 113,705 |
| 500,000 | 0 | 177 ms | 154,095 | 126,705 |
| 550,000 | 0 | 167 ms | 159,095 | 121,705 |

The last two pass. Would you pay 5,000 credits for a 10 ms improvement and spare capacity? P95 estimates the time within which 95% of requests finish. The score uses the highest modeled P95 across the replay.

![Partner revenue and net earnings](platform-economics.png)

**Quota coverage** measures the share of traffic allowed by subscriptions. **Eligible success** measures how many allowed requests succeed. Require at least 99% coverage and 99.95% success. The launch also requires P95 under 250 ms, at least 90% satisfaction, positive net earnings, infrastructure within 200,000 credits and protected receipts. Net earnings deduct infrastructure, support and penalties from fictional monthly fees.

## Review and free play

Write at least 40 characters about your trade-off and answer five questions. The app grades the choices and checks writing length. You assess the argument yourself. Export the completed review as JSON, Markdown or an SVG cost chart. Print to save a PDF. For a restorable career file, use **Garage → Timeline → Back up careers**.

![Principal Engineer review](platform-review.png)

Sandbox starts from a copy of your design. Create up to four more apps in **Partners**, adjust customer counts and traffic patterns, then configure permissions and pricing. **Mystery** selects one of five repeatable regressions by case number. Find the issue and repair the design. Switching modes resets experiments. The saved campaign stays separate.

All partner apps are local simulations. No live credentials, external webhooks, paid AI or hosting are needed. The [model](../src/career/platform/engine.ts), [reference tests](../tests/platform.test.mjs) and [Chrome walkthrough](../tests/platform.mjs) show exactly how the results are calculated.

Continue to [Chapter 07 · Going Global](going-global.md) after promotion to Principal Engineer.
