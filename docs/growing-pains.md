# Growing Pains · Chapter 04

A festival discount broke refunds. A customer paid but cannot see a ticket. The founders want a national launch in 90 days. As Nexa’s senior backend engineer, decide what to separate and prove that the changes are safe.

Open [Career](http://127.0.0.1:5173/#career) after starting Benchrift with `npm run dev`. Continue from the [Going Viral](going-viral.md) promotion screen or start a separate practice branch. A promoted release carries its active customers, plan, base costs, servers, workers and open risks. Practice assumes 97,000 active customers out of 100,000 registrations, five servers, nine workers, one risk and 4,145 reserved credits.

![Engineering HQ and the two module boundaries](growing-pains.png)

## How to ship each assignment

1. Choose **Open assignment** or press Ctrl/⌘ K to jump to a workspace. **Focus** hides the side panels.
2. Visit **Team**. Assign tasks by dragging them to a team member, using a selector or choosing **Assign specialists**. Each specialist completes their matching task faster. Testing and backfill can overlap when different people own them.
3. Choose **Next completion** until the assignment is ready. The schedule recalculates from day zero when assignments or scope change. Days already spent remain on the clock.
4. Open **Pull request → Open PR → Run CI**. CI stands for continuous integration. Here it checks that changes still work together. Follow a repair link when something fails. Editing a plan clears the approval.
5. **Merge release** records the design, updates registrations and opens the next workspace. This is a local simulation. These actions do not send code to GitHub.

![Sprint planning, dependencies and parallel work](hq-team.png)

## 01 · The Spaghetti Code — 200,000

Select Offers in **Repository**. The impact count includes that module and anything that calls it directly or indirectly. When Bookings calls Offers, Offers calls Payments and Payments calls Bookings, a change can travel back to where it started. Choose **Isolate pricing** to remove the cycle.

Switch to Guided. Try `price + discount` and run the tests. The first example shows why a ₹100 discount on ₹1,500 must yield ₹1,400. Correct the operator and verify all three examples.

![Dependency inspection and the discount exercise](hq-repository.png)

## 02 · The Great Separation — 350,000

In **Pull request**, name a draft `feature/payments` and choose **Fork design**. In **Architecture**, drag Payments into Independent services or click it. A separate service can contain a slowdown but adds three specialist days, 1,420 credits and a network hop. A modular monolith keeps clear code boundaries inside one deployable app. Both are viable. Compare the alternatives before merging. Merging clears alternative drafts for that milestone.

Enable support for both API versions and test `charge(amount, idempotencyKey)`. A customer may click twice. The repeated key tells payments that both attempts belong to one purchase. Try using the amount as the key and see why two customers paying the same amount need different identifiers.

![An independent payments service](hq-services.png)

## 03 · The Database Divorce — 500,000

Choose **Private schemas** for the modular path or **Database per service** for the split path. Give Payments ownership of the payments table. Each table has a single writer.

Run the sample query in **Database**. A LEFT JOIN keeps payments even when their matching booking is missing. For every thousand payments, one booking is missing and another is pending. The local DuckDB worker repairs the generated records, runs the check again and verifies the price arithmetic. Start with 10,000 rows. Expect 20 exceptions followed by zero. The larger fixtures use more memory.

![Local reconciliation evidence and data ownership](hq-data.png)

Learn supplies the solution, Guided leaves blanks and Independent starts empty. Changing modes replaces the draft. The first two exercises interpret small expressions. SQL accepts the specific displayed query shape. Benchrift never executes arbitrary JavaScript. Verified evidence stays with the design.

## 04 · The Impossible Deployment — 750,000

Enable **Integration test suite**. Expand the schema, backfill prices and verify the migration. The original ₹1,500 price remains available alongside ₹1,200 base, ₹216 tax and ₹84 fee.

Choose **Shift traffic** twice with Canary. At 25%, the new version reports a ₹94 fee. The simulator stops the release. **Roll back**, fix the fee mapping and shift through 5%, 25%, 50% and 100%. Only then retire the old fields. Compare rolling, blue-green, shadow or direct deployment on a draft. The policy changes cost and exposure steps.

![The fee mismatch halts traffic](hq-deploy.png)

## 05 · The Million Customer Test — 1,000,000

Open **Time Machine**. Each bar represents 30 seconds of demand, with a final point at six minutes. Check the analytics scan, the payment slowdown, the queue and the sports final. Warm bars show errors or a slow response.

Try 11 app instances, 4 partitions, a read replica for analytics, a payment circuit breaker and queued side effects. At 03:30 the simulation creates 3,280 jobs per second. Nine workers can process only 2,520. Twelve can process 3,360. Compare the delay before and after adding workers. Rewind changes the selected instant. Changing a setting recalculates the entire run.

![Sports final at 50,000 requests per second](hq-launch.png)

### Reference results

Use the funded practice company, specialist assignments, Canary, default traffic and the settings above. Complete the same checks on both paths.

| Metric | Modular app, private schemas | Payments extracted, separate databases |
| --- | ---: | ---: |
| Finish day | 27 | 32 |
| Monthly credits | 17,695 | 19,835 |
| Debt points | 9 | 12 |
| Worst estimated P95 | 149 ms | 163 ms |
| Request failures | 0 | 0 |
| Satisfaction | 96% | 96% |

Both designs handle 10,680,000 simulated requests. The exercise asks what the additional isolation buys for the extra 2,140 monthly credits. **Finance** also offers a 16,500-credit bootstrapped case and an enterprise case that requires independent payments. P95 is the estimated response time within which 95 out of 100 requests finish.

## Tech Lead review

Answer five questions and explain your architecture in at least 50 characters. The choices are scored locally. Your reflection is for self-review. Download a Markdown case study, JSON snapshot or SVG diagram, or print to PDF. **Fork launch** creates another final assignment without replacing the completed portfolio.

![Tech Lead interview and architecture history](hq-review.png)

Only SQL query timings are measured on your device. Engineering days, releases, infrastructure, users, satisfaction and the promotion are fictional. Progress is stored in the current browser. Use **Garage → Timeline → Back up careers** before clearing site data.

[Simulation model](../src/career/growth/model.ts) · [Reference tests](../tests/growth.test.mjs) · [Chrome walkthrough](../tests/growth.mjs)

After promotion, continue to [Chapter 05 · The Breaking Point](breaking-point.md) with your current architecture.
