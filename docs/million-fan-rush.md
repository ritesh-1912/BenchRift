# The Million Fan Rush

Asha and Dev both see **H12** as available. They tap Reserve at the same moment. Who gets the seat? What happens if the winner pays, sees a timeout and taps Pay again?

Open **Interviews → The Million Fan Rush → Guided practice → Start interview**. Try answering those questions before reading the example below. The exercise runs in your browser without an account, API key or paid service.

![Interview Room with a ticket for H12, five scenarios and three ways to practise](interviews.png)

For optional on-device follow-ups, prediction experiments and learning history, see [Maya Intelligence](maya-intelligence.md).

## Choose a format

| Format | How it works |
| --- | --- |
| Guided practice | Use suggested questions, an editable example and worked estimates. Pause when you need to. The optional countdown lasts 45 minutes. |
| Mock interview | Ask your own questions and work from the initial diagram. The clock runs for 45 minutes. |
| Challenge mode | Spend 25 minutes, two hints and up to ten verification runs. Save enough runs to check the final design. |

The two timed interview modes keep counting when you leave. Returning after the deadline opens your review. **Alt + 1** through **Alt + 7** move between stages. You can hide the conversation for more drawing space. Use Escape to leave the expanded view.

## 1. Ask Maya for the rules

Start with “How many fans are online?” Then try “How much traffic arrives at peak?” and “What happens if we lose a payment reply?” Maya recognizes topics locally and asks follow-up questions about components and test results. Short questions work best. Revealing the full brief locks the discovery points you earned so far.

The concert has 20,000 seats and a four-ticket limit per customer. An unpaid hold expires in five minutes. A confirmed seat must stay sold. In the scratchpad, explain how you'd enforce the limit if a fan opened two tabs.

## 2. Turn people into requests

A million fans each refresh once every ten seconds. That gives **100,000 reads per second**. Another **5,000 write attempts per second** change records. A write attempt might fail because someone already claimed a seat. Do not count all 5,000 as ticket sales.

Each API server can handle 2,000 requests per second in the example. Targeting 70% leaves room for unexpected work. One server then carries 1,400 requests per second.

- Reads alone need 100,000 ÷ 1,400 rounded up to **72 servers**.
- Reads and writes together need 105,000 ÷ 1,400 rounded up to **75 servers**.

Submit the estimates and choose **Apply reads + writes to fleet**. A fleet is the set of servers doing the work. The other estimates cover storage, network use, downtime, reads reaching storage and queue growth. For example, if 5,000 jobs arrive each second and workers finish 4,000, the queue grows by 1,000 per second.

## 3. Find the first bottleneck

Try **Verify → Opening load → Run verification** before changing the starter diagram. Read the load for each service. Then go to **Architecture**, change the server count and database partitions, and try the cached example. A partition holds one portion of the data.

| Model at opening | Reads served/s | Writes served/s |
| --- | ---: | ---: |
| 10 servers, 2 partitions, direct lookup | 9,523 | 476 |
| 75 servers, 3 partitions, direct lookup | 14,285 | 714 |
| 75 servers, 3 partitions, 90% read cache | 100,000 | 5,000 |

![Editable read cache and database paths with the interviewer asking about stale data](million-fan-rush.png)

A cache keeps a fast copy of frequently requested data. Here it serves 90,000 reads each second. That leaves 10,000 reads and 5,000 writes for storage, exactly the capacity of three example partitions. Even if the cache shows H12 as free, the database must decide who can reserve it. Try lowering the hit rate to 85% and predict the new bottleneck.

The board shows base rates. **Verify** applies the fleet sizes, rate multipliers and your connections. It models one second of traffic in groups. It does not send a million network requests. Successful read paths determine the estimated P95, the time within which 95% of those reads finish. Check dropped requests separately.

## 4. Make a payment retry safe

In **APIs**, send **Hold**, advance five minutes and send **Confirm**. Status 410 means the hold expired. Hold again and confirm twice. Without protection, the second confirmation repeats the payment effect.

Choose **Reset record**, enable **Reuse the first result for a repeated key**, then hold and confirm twice using the same key. The second attempt returns the first result with one payment effect. This is *idempotency*. A retry of the same operation leaves the same outcome.

Six editable routes let you list, inspect, hold, confirm, check status and release. They operate on a local example. Leaving the tab resets the sample record. No payment is sent.

## 5. Prevent two owners

In **Database**, select **Run SQL check**. Two DuckDB connections both read the available seat before either writes. The exercise orders their writes so you can repeat the race. Expand the steps to see the SQL and results.

1. Without protection, both inserts succeed and two active claims exist.
2. Enable **Allow only one active claim per resource**. A database rule rejects a second H12 row.
3. Alternatively, try the atomic update alone. It checks availability and claims the seat in one operation. The second attempt changes zero rows.
4. With expiry enabled, unpaid claims disappear after 300 simulated seconds.

These SQL operations execute in DuckDB-Wasm on your device. The tests check the small example, not the speed or reliability of a production database. The separate payment simulation still needs retry protection.

## 6. Put one design through six checks

For a worked example, use the 90% cache, 75 servers and three partitions. Enable elastic capacity, a remote standby and verification before promotion. Protect repeated API calls. Use unique claims, indexed customer lookups, a valid parent and hold expiry. Rerun SQL and any API tests after changing the schema.

| Check | What to look for |
| --- | --- |
| Opening load | The model serves both streams at 184 ms read P95 and 655 credits. |
| Traffic spike | Reads rise to 500,000/s. Temporary capacity brings the estimated cost to 815 credits. |
| Concurrent writes | Only one client can claim H12. |
| Lost reply | Repeating a confirmation with the same key produces one effect. |
| Regional outage | Singapore is eight seconds behind. Reopening immediately risks 40,000 writes. Four seconds to switch plus eight to catch up gives 12 seconds of recovery. |
| Budget cut | The budget falls from 1,000 to 600 credits. What can you change without removing a safety check? |

Try **60 servers**. Cost falls to 580 credits and read P95 rises to 203 ms. Both fit the new limits, but the API now has less spare capacity. The database is still at its limit. A small change in the cache hit rate could break this design.

Rerun all six checks on that configuration. Old results stay visible and no longer certify a changed design. The budget cut and traffic spike are separate experiments. Passing both individually does not prove the system can handle both at once.

## 7. Defend a trade-off and review the evidence

Select a component and explain your choice, its downside and a way to reduce the risk. Try writing one decision about the cache and another about the database. Then **Finish interview → Submit interview**.

The 100-point rubric covers requirements (10), estimates (10), architecture (20), API design (10), database (10), scalability (10), reliability (15), trade-offs (10) and decision clarity (5). Expand each score for its calculation. The starter design includes working pieces, so it can earn partial credit. Safety issues and the six checks have their own status.

Maya checks recorded actions and whether you documented a reason, risk and mitigation. Ask a person to review the quality of your reasoning. Monthly uptime, fairness across the whole venue and the four-ticket limit need separate design discussion.

Use **Decision replay** and **Practise from here** to copy an earlier design and its targets. The original review stays in **History**. The new attempt starts with fresh evidence. Try the suggested Studio lessons or tackle **The Infinite Link**, **The Last Mile**, **The Silent Message** or **The Global Premiere**. Each uses the same core tools with different traffic, conflicts and recovery constraints.

### Privacy and reproducibility

Sessions live in this browser's IndexedDB. Wait for **Saved locally** before closing. If storage is unavailable, keep the tab open and export before leaving. Clearing site data can erase history. Use fictional data. JSON includes the conversation and scratchpad. Review the file before sharing. Use **Print / PDF** for a printable review.

The session retains up to 150 recorded steps, 90 chat messages, 50 API results and 40 verification runs. The implementation lives in [cases](../src/interviews/cases.ts), [traffic and API rules](../src/interviews/design.ts), [SQL](../src/interviews/sql.ts) and [assessment](../src/interviews/session.ts). Check the [model tests](../tests/interviews.test.mjs) and [browser journey](../tests/interviews.mjs) for reproducible examples.
