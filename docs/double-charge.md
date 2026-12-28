# The Double Charge

**Phase 3.17 · Idempotency, exactly-once processing and duplicate prevention**

Open **Studio → The Double Charge** or append `#studio/double-charge` to your local URL. Asha has reserved H12 in [The Double Booking](double-booking.md). Can she pay for it just once if the confirmation disappears?

![Checkout at 500 ms shows a timeout while the simulated wallet shows a debit](double-charge.png)

## Follow the money

1. Press **Start incident** or **Pay ₹2,499**. Playback pauses at 500 ms. Read checkout and Asha’s wallet together. The provider took ₹2,499 at 250 ms. Its answer was lost at 300 ms. The wallet fell from ₹10,000 to ₹7,501.
2. Choose **Finish replay** on A. Checkout tried again at 700 ms. A second debit at 950 ms left ₹5,002. The application issued just one receipt at 1,000 ms.
3. Select the second bank entry. **Request DNA** opens at the debit. REQ-001 and REQ-002 identify two attempts. Both belong to order BR-1042 and carry payment key PAY-1042. The original strategy ignores that key.
4. Choose **Provider keys** in **Strategy**, then **Run as B** and **Finish replay**. The provider remembers the key. The second attempt returns the first payment result. Try **New key on every retry** to break that protection.
5. Choose **Protected → Run as C**. Inspect **Key registry**. The operation goes from Processing to Unknown when the reply disappears. At 600 ms the application checks the provider, finds the original payment and supplies the missing receipt. No second charge is needed.
6. Open **Compare outcomes**. The report uses complete runs. The counters above the replay use the current time. Export JSON for the inputs, totals and selected trace, or use **Print / PDF**. The checkout receipt is a separate simulated JSON download.

**Idempotency** means the same intended operation can be retried without repeating its effect. An order ID identifies a purchase. A payment key identifies a particular action on that purchase. A request ID identifies one attempt within that order. Two different orders can have exactly the same price.

## Prevent a mistake or correct it

Return to **A · Original**. Choose **Decision point → Fork here into C**. The fork preserves the displayed history through 500 ms, then checks the provider before taking further action. Compare it with a fork after 950 ms. Earlier debits survive both forks.

Now finish A, open **Money ledger** and choose **Run reconciliation**. This checks the selected provider history against the application’s records. If the first payment was never confirmed, the lab can recover the receipt. If extra charges exist, choose **Refund extra charges**. The wallet returns to ₹7,501. The two original debits remain visible alongside the credit. Repeating the refund cannot issue another credit for the same debit. A corrected balance does not earn a prevention pass.

**Live actions write to C** using the currently displayed branch. Further live actions on C build on one another. Save a report before replacing C or changing challenges. **Run as B/C** starts the draft from zero and keeps the clock at the same position for comparison. Presets reset the draft. **Schedule** adds an action to the draft. **Inject now** adds one on the next 10 ms tick in C. Actions that change the workload start free play.

## Five investigations

| Challenge | Experiment | Check |
| --- | --- | --- |
| The Double Charge | Lose the reply after a debit. Then drop the outgoing request instead. | The same timeout can mean money moved or nothing arrived. Complete one purchase with one receipt. |
| The Identical Twins | Two clicks arrive together. Compare one server, two independent servers and a shared atomic claim. | Only one provider call should occur. A provider can prevent a second debit even when the API still calls twice. |
| The Forgotten Payment | Crash the worker at 270 ms. Try a durable application claim without recovery. | Find the original debit and recover the missing result. A saved claim can otherwise remain uncertain. |
| The Ghost Retry | Compare a 30-second key with a retry at 45 seconds. Inspect BR-1043, a separate purchase at the same price. | Complete both orders once. Changing the key lifetime alone protects only the tested window. |
| Black Friday · The ₹25 Million Rush | Follow one of 10,000 orders through losses, repeated requests, delayed writes and duplicate queue deliveries. | At least 99% complete, zero duplicate debits or unresolved financial discrepancies, and one receipt per completed order. |

A legitimate purchase without a receipt counts as missing. A debit without a receipt, a wrong first amount, extra receipts or unrefunded extra debits count as unresolved. The default protected sale completes every purchase.

## Seven strategies

| Strategy | Boundary |
| --- | --- |
| No protection | Every delivery can charge again. |
| Disable Pay | Blocks additional button taps. A network retry can still happen. |
| In-memory registry | A server knows its own temporary keys. Restarting the API clears them. |
| Shared cache | Servers share temporary claims. Expiry, eviction or an outage can remove protection. This model bypasses the cache during an outage. |
| Database uniqueness | The application saves one durable claim. A duplicate queue delivery after the claim can still reach the provider. |
| Provider keys | The payment provider remembers the first result for the key lifetime. Different keys can cause separate debits. |
| End-to-end | The application retains an order claim and a pending message together. The worker skips repeat deliveries. The provider reuses payment keys and supports lookup by order. Recovery checks uncertain payments. |

An **atomic claim** checks and reserves a key in one step. **Join pending operation** makes a competing request wait for the order’s existing outcome. Turn it off to allow competing work. **Check uncertain payments** enables recovery after a lost reply or a worker crash following a debit. A conflicting amount is rejected by the protected strategies.

**Exactly once** here describes a business result under the model’s assumptions. A message may arrive twice. A worker may run twice. One intended purchase must still produce one debit and one receipt. In **Architecture**, compare those counters instead of relying on the number of messages. The simulated provider has reliable, immediate transaction history. The outbox represents a saved instruction to send the payment message. The lab assumes that saved instruction can be delivered and does not model a separate broker outage or banking settlement delays.

## Free play

- **Request DNA** compares two attempts. Select an event to seek to it. Send 1, 10, 100 or 1,000 retries at once in C. Use a point early enough for the requests to finish.
- **Key registry** shows the selected order’s latest application and provider entries. Try a changed amount, restart, expiry or late replay. Temporary keys have a countdown. An order claim can outlive a provider key.
- **Faults** allows up to 24 actions and 2,024 total requested action repetitions. Drop the request near API arrival or the reply near provider confirmation. Crash a worker during execution or a delayed write. Inject a duplicate message after enqueue, a duplicate webhook after debit, or a cache outage for one second. A fault outside its relevant processing window can have no effect.
- **Load** controls servers, request timeout, retry delay and retry limit. The sale also exposes buyer count, duplicate attempts and reply loss. Synthetic orders each have a separate ₹10,000 test wallet. Stress tests can take the balance below zero because the model does not simulate insufficient funds.
- In **Studio**, select a connected API server or worker and open **Idempotency Lab**. The first visit of each request contributes to a one-second arrival pattern, repeated for 20 seconds. Save the payment policy on that component. Normal Studio routing stays intact. Temporary incidents and reports are separate from project JSON.

## Reference sale

The default workload has five servers and 10,000 purchases at ₹2,499 each. Over 35 seconds, 20% get an early repeat and 10% lose the first payment reply. Fixed order IDs also trigger late replays, worker crashes, delayed writes and repeated deliveries. Every strategy sees the same assigned faults. Retries depend on what the application observes.

| Full replay | Original | Local | Protected |
| --- | ---: | ---: | ---: |
| API attempts | 13,237 | 13,237 | 12,415 |
| Queue deliveries | 14,007 | 14,007 | 10,770 |
| Worker executions | 14,007 | 14,007 | 10,000 |
| Actual debits | 14,007 | 14,007 | 10,000 |
| Duplicate debits | 4,007 | 4,007 | 0 |
| Receipts | 12,851 | 12,851 | 10,000 |
| Excess debit | ₹1,00,13,493 | ₹1,00,13,493 | ₹0 |
| P95 confirmation | 1,000 ms | 1,000 ms | 600 ms |

The repeated attempts rotate to different servers, so local memory alone makes no difference in this workload. The protected run skips 770 repeated deliveries and recovers 1,071 uncertain payments. P95 measures time from arrival to first receipt for completed orders. All times in the incident use simulated 10 ms steps over 10 seconds for the first three challenges or 60 seconds for the other workloads. These figures are reproducible examples, not estimates of real payment performance.

## Verify with real SQL

In **SQL Lab**, choose a retry amount and run the local checks. Two real DuckDB-Wasm connections first observe the same empty table. Unprotected inserts then create two debits. A second table has a primary key on the operation. Its claim uses the following pattern.

```sql
INSERT INTO payments VALUES ('PAY-1042', 2499, 'CH-01')
ON CONFLICT DO NOTHING RETURNING op;
```

The competing insert changes zero rows. The application reads the saved receipt only when the amount matches. The lab also checks a conflicting update, rollback and the final total. Measurements include the browser worker round trip. A unique local row cannot undo an external debit.

The [plan](../src/studio/chargePlan.ts) defines the controls. The [simulation](../src/studio/charge.ts) produces one repeatable history in a [worker](../src/studio/charge.worker.ts). The [views](../src/studio/ChargeViews.tsx) and [comparison](../src/studio/ChargeReport.tsx) read that history. See the [SQL checks](../src/studio/chargeSQL.ts), [model tests](../tests/charge.test.mjs) and [browser walkthrough](../tests/charge.mjs).
