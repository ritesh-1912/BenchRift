# The Phantom Refund

The customer sees **Refunded**. The store still has ₹4,999. Which record would you trust?

Open **Studio → The Phantom Refund**. All accounts, payments and failures are fictional. No payment provider, API key or paid service is involved.

![Order BR-1042 at 900 ms. Inventory is sold out and the refund service is offline.](phantom-refund.png)

## Start with the receipt

1. Click **Start incident**. Checkout saves order BR-1042 at 100 ms. Payment takes ₹4,999 at 300 ms. Inventory sells out at 500 ms. The order is cancelled at 650 ms.
2. At 800 ms checkout requests a refund and immediately tells the customer it succeeded. The refund service crashes at 900 ms before it records a credit. The replay pauses.
3. Switch to **Customer view**. The customer began with ₹10,000. Only ₹5,001 remains. Switch back to **Engineer view** and compare the receipt with the refund ledger. The ledger is the payment service’s list of recorded money movements.
4. Choose **Run reconciliation**. This compares the order, warehouse and payment records. Choose **Restart service** and **Recover eligible orders**. Recovery checks completed work and sends the missing refund. In **Money flow**, verify the customer has ₹10,000 again.
5. Open **Compare outcomes**. The report covers both full runs, even if playback is paused. The first difference jumps to the earliest changed service event. **Export report** preserves the interventions, configuration, event history and financial totals in JSON.

Now try **Protected replay** from the original run. The customer sees a pending refund at 800 ms. The first retry at 1,400 ms finds the service offline. The next retry waits twice as long. The service has restarted by 1,600 ms, so the second retry at 2,400 ms succeeds at 2,500 ms.

## What makes this a Saga?

A checkout can involve several services, each with its own records. Once Payment saves a charge, Inventory cannot erase it by cancelling its own work. A **Saga** coordinates a sequence of small transactions. A **compensating action** corrects an earlier step. Refunding a charge and releasing a stock reservation are examples. The original history stays visible.

- **Orchestration** uses a coordinator to send commands. A checkpoint saves what comes next. It must exist before a simulated coordinator crash.
- **Choreography** lets the next service react to an event. Watch **Saga X-Ray** for publication and receipt. Each handoff adds a modeled 50 ms. In this mode there is no central coordinator to crash.
- **Idempotency** means repeating the same request has the same effect as doing it once. With **Reuse operation keys**, the service remembers the result by order and operation. For example, BR-1042 / Refund refers to one logical credit.
- **Reconciliation** checks what actually committed. If a reply disappears, checking the ledger can be enough to recover. A second posted credit or charge requires review. A retry cannot erase it.
- **Transactional outbox** saves an outgoing event alongside the payment so a publisher crash cannot lose it. [Event Lab](missing-order.md) explores that handoff in detail.

## Try the five experiments

| Experiment | Try this | Evidence to look for |
| --- | --- | --- |
| The Phantom Refund | Compare the manual fix above with protected replay. | One ₹4,999 credit. Nothing owed. |
| The Double Refund | At the pause enable **Reuse operation keys**, choose **Fork here** and resume. | A posts ₹9,998. B receives the retry but returns the saved result. |
| The Forgotten Transaction | Enable **Save coordinator checkpoints** under **Retries & persistence**. Apply from start. Repeat in Choreography. | A loses the next step. Protected orchestration finishes at 1,400 ms. Choreography finishes at 850 ms. |
| The Broken Chain | At the failed stock release choose **Retry step**. Then try a protected replay and change the compensation order. | A cancelled order needs both a credit and a released reservation. |
| Black Friday: The Reckoning | Keep seed 42, run A, inspect unresolved orders, then use **Protected replay**. | A leaves 208 unresolved. B fulfils 344, cancels 156 and settles all 500 by 42,420 ms. |

The last scenario starts an order every 80 ms. A seed gives each order a repeatable incident, such as a delayed payment response, duplicate request, shortage, lost event, failed release or crash. Changing the policy preserves those assignments. The 60-second challenge requires a mix of fulfilled and cancelled orders, Shipping enabled and zero unresolved records.

## Design another workflow

Inside a Studio design, select an **API server** or **Worker** and open **Saga Lab**. Try reserving stock before charging. When the product is already sold out, the charge disappears entirely. That avoids the refund, while the guided challenge still requires you to practise returning an existing payment.

- **Edit workflow** changes service order, optional shipping, compensation order and which corrections are enabled. Select a service tile to open **Failures**. Arm the failure before its next request. A scenario’s built-in failure can occur before your injected response would arrive.
- **Load protected plan** fills in the recommended settings. **Protected replay** immediately starts that plan in the selected coordination mode. These shortcuts restore the reference workflow.
- **Fork here** preserves A and earlier decisions in the current run. It replaces later changes in B. **Apply from start** starts B at checkout. Changes on the right are drafts until applied.
- **Save workflow to design** stores the planned policy, experiment and seed. The ordinary Studio graph keeps its own traffic model. Design files can be reopened. Incident reports are evidence exports. The simulated checkpoint survives an incident crash, while browser reloads discard the in-progress replay.

## Read the implementation

[The model](../src/studio/saga.ts) schedules work in integer milliseconds, records each service change and invalidates old timers when a manual action replaces a pending operation. The [lab](../src/studio/SagaLab.tsx) rebuilds the state at the chosen time. [The views](../src/studio/SagaViews.tsx) use the same records for the customer receipt, service map, inspector and report. [The plan editor](../src/studio/SagaSettings.tsx) controls the next experiment.

Money is calculated in whole paise. Each charge or refund is 499,900 paise. A shortfall on one cancelled order cannot be hidden by an excess credit on another. The simulation allows up to five automatic retries per step and 100 interventions. Each order has its own modeled service state and failure schedule. There is no shared warehouse contention, bank settlement delay or real distributed network.

Run `npm test` for [model checks](../tests/saga.test.mjs) and `npm run test:browser` for the [browser journey](../tests/saga.mjs) and regression suite.
