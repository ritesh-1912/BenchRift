# NovaCart · The Black Friday Meltdown

Can you sell 10,000 phones without selling the last one twice? Five million visitors arrive for the sale. The bank loses replies, a database goes down and the delivery team stops receiving work.

Open **Architect → E-commerce → Start guided sale**. With the dev server running, [open NovaCart locally](http://127.0.0.1:5173/#architect/store). All transactions are fictional. You need no account, API key or payment details.

![NovaCart and three generated plans for the same sale](novacart.png)

## Start from the customer's side

For a quick experiment, choose **Use Budget** on the opening page, then **Double Payment**. The clock jumps to 01:03. Open **Storefront**, pick Graphite or Cobalt, add the phone to the cart and simulate payment. Both finishes use the same stock pool.

1. The bank takes the money, but its reply is lost. The receipt says **Uncertain**.
2. Choose **Retry payment**. Without a payment key the bank sees a second purchase. The customer has paid ₹59,998 for a single phone.
3. Choose **Request refund**. Both charges are returned. Repeat the purchase and choose **Reconcile** instead. The store looks up the first charge before deciding what to do.
4. Select a step in **Customer X-Ray** to inspect the matching service on the current design. Turn on **Payment key** and repeat the experiment with a new order. A retry can now reuse the original charge.

A receipt preserves the settings at the time of purchase. Changing the design cannot repair old charges. Each sample is an independent invited shopper. The sample total appears separately under **Business**, so experimenting never changes the crowd used to compare architectures.

![A reconciled checkout with its step-by-step customer trace](novacart-store.png)

## Build a passing design from scratch

Choose **New sale → Start guided sale**. Every mission asks for a prediction. A wrong guess is welcome. Change the controls under **Design** and choose **Verify mission**. This replays the entire mission at the original load, even if you paused or changed the clock. **Next mission** carries your design forward.

| Mission | Try this repair | What to look for |
| --- | --- | --- |
| Midnight Rush | Set API copies to 7. Enable CDN and Read cache. | Nearby copies serve 60% of 150,000 reads/s. A 95% cache hit rate leaves just 3,000 reads/s for the catalog. |
| Impossible Inventory | Run the SQL race, then enable Atomic stock and Reserve stock. Run the race again. | Two buyers each see one phone. The unsafe update leaves −1. One guarded update succeeds and the other finds no stock. |
| Double Payment | Enable Payment key, Reconcile payments and Circuit breaker. | A payment key identifies retries. Reconciliation looks up a missing reply. The breaker switches to a healthy payment route. |
| Checkout Collapse | Enable Async queue and Transactional outbox. Set Workers to 5. | A receipt can return before an email is sent. Saving the order and its event together lets the system publish the event later. |
| Black Friday Meltdown | Enable Fallback catalog and Database failover. | A read-only snapshot protects browsing from a cache outage. A synchronized copy takes over writes. Verify all five checks and defend the design. |

![Twelve interactive services during database failover](black-friday.png)

### What the SQL race proves

Two DuckDB-Wasm connections read the same one-row inventory table before either connection updates it. Both buyers initially see one unit. Expand a step to see its SQL and result. The protected update checks the available quantity in the same step.

~~~sql
UPDATE inventory SET units = units - 1 WHERE units > 0 RETURNING units
~~~

The second statement returns no rows. No row means no sale. The exercise runs an actual database in a fixed order, which makes the outcome repeatable. It illustrates a stale read. It does not benchmark simultaneous production transactions. Changing the stock policy clears earlier SQL evidence.

## Replay an incident

Select **Incidents** to jump to the full sale. Use Play, Pause, the speed selector or the timeline. At 00:45 the cache goes offline. At 01:00 the bank slows down. Stock claims overlap at 01:15, the primary fails at 01:30 and delivery stalls at 01:45. Workers recover at 02:05. Checkout closes at 02:30 and verification ends at 03:00.

Extra faults run from seconds 35 through 134. Load changes request rates from 50% to 200%. Editing a design recalculates the sale from the beginning. Try switching off the standby at 01:35 and inspect the change in confirmed orders.

**P95** is a time threshold by which 95% of requests finish. NovaCart estimates it with teaching formulas. The goals are a product page below 200 ms and a checkout below 2 seconds. A fast response alone cannot prove a valid purchase.

## Compare the three plans

Choose **Battle**. Keep scheduled faults and 100% load. Predict a winner and run the comparison. Replace any slot with your own design to test a cheaper repair.

| Plan | Credits | Confirmed orders | Worst checkout P95 | Result |
| --- | ---: | ---: | ---: | --- |
| Budget | 783 | 7,019 | 6,850 ms | 85 duplicate charges and 45 unresolved payments |
| Performance | 861 | 7,184 | 4,850 ms | 266 lost delivery jobs |
| Resilient | 1,114 | 10,000 | 980 ms | All jobs completed and no conflicting claims |

![Matched Black Friday architecture comparison](novacart-battle.png)

Resilient uses fewer checkout copies because a waiting room admits invited shoppers before the payment step. The other plans spend capacity on every checkout attempt. A passing plan must meet the budget, latency, correctness, delivery and success targets. Among passing plans, higher sales win, followed by lower cost and faster checkout. Increase load to 200% and try again. It is possible for every plan to fail.

## Read the business numbers

- **Demand** uses groups of shoppers. Peak traffic is 500,000 concurrent users, 150,000 product reads/s and 20,000 checkout attempts/s. The browser computes 181 snapshots from second 0 through 180. No real traffic is sent.
- **Stock** has one invitation per unit over 150 seconds. This spreads the opportunity to buy across the whole incident. Failed invitations leave unsold stock. Attempts without an invitation are excluded from technical failures. A conflicting claim is recorded separately and never inflates sales.
- **Payments** use ₹29,999 per phone. Gross payments include resolved charges that were refunded. Net sales subtract those refunds. Missing a valid invitation costs at most the value of one phone in the estimate. The reference winner earns ₹29,99,90,000 in simulated net sales.
- **Delivery** bundles email, invoice and shipping work into one job. Each worker processes 25 jobs/s. The outbox retains unpublished events. Retries can overcome intermittent publication errors. A dead-letter queue parks failed jobs for another attempt after recovery. Backpressure slows admission when the queue fills.
- **Costs** are fictional. Expand the cost guide in Design. Failover is immediate and the bank and queue faults use fixed rules. These results demonstrate trade-offs and cannot predict a real cloud bill, payment success rate or load test.

## Try a custom workload and keep your evidence

Paste this into Architect and choose **Read brief**.

> Build an online store for 10 million visitors, 500k concurrent users, 150k browsing requests/s, 50k checkout requests/s and 2,000 credits. Checkout below 2 seconds.

Confirm extracted and suggested values. **Build from requirements** starts a practice design when the numbers differ from the guided contract. **Generate** offers three alternatives. Standard planning runs locally. If you opt into on-device AI, Maya can suggest a plan or ask a follow-up. The calculator rejects a failing suggestion. Only you can apply a design.

**Journal** keeps five mission decisions and the last 50 versions. Use **Architect → Saved** to reopen a project. The last 30 sample receipts stay in the browser. Clearing site data removes local projects. Export Markdown for a portfolio discussion or JSON for the complete evidence, including sample receipts. Explanation coverage tracks answers of at least 12 characters. Have someone review the reasoning.

## Follow the implementation

- [Simulation and generation](../src/domains/store/model.ts) calculate capacity, customer outcomes, costs and winners.
- [Workspace](../src/domains/store/Lab.tsx) connects the clock to [the map and storefront](../src/domains/store/Store.tsx). [Project state](../src/domains/store/projects.ts) keeps receipt actions and saved designs.
- [SQL race](../src/domains/store/sql.ts) uses only fixed database fixtures. [Activities](../src/domains/store/Activities.tsx) handles mission verification, the business view, comparisons and reports.
- Run `node --test tests/store.test.mjs` for NovaCart, `npm test` for all model checks and `npm run test:browser` for the production Chrome suite. The [browser walkthrough](../tests/store.mjs) covers both SQL outcomes, refunds, a complete guided sale, mobile layouts, accessibility and export.
