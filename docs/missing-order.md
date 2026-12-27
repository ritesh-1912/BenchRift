# The Missing Order

A customer has a receipt for **BR-1042**. The warehouse has no shipment. Can you find the last place the order was safe?

Open **Studio → The Missing Order**. Event Lab runs a small, repeatable store in your browser. All times are simulated. No account, cloud broker, payment or real shipment is involved.

## 1. Follow one order

An **event** is a fact that another part of the store might care about. Checkout records an order. A **publisher** sends the event `OrderConfirmed` to a **broker**, a service that holds messages in queues. A **worker** takes a message and does the work.

1. Choose **Start incident**. At 100 ms checkout saves BR-1042. A plans to publish 100 ms later.
2. At 150 ms the publisher crashes. The database still has the order. The only copy of the unsent message was in memory. There is nothing in the queue for Shipping to retry.
3. Select **Fork here**. B turns on the planned outbox for future orders. Resume to the end. The original message is still lost. A fork keeps what already happened.
4. Choose **Rewind & protect**. B now starts with a **transactional outbox**. Checkout saves the order and a reminder to send the event together. Either both are saved or neither is. After the crash the publisher can read that reminder.
5. At 450 ms the publisher restarts. A worker receives the message at 500 ms, ships at 550 ms and acknowledges the delivery at 650 ms. An **ACK** is a receipt the worker sends back to the broker.
6. Open **Compare outcomes** and select **First difference**. The two stories first differ at 100 ms when checkout decides what to save. Export the full histories as JSON to keep your evidence.

The plan on the right is a draft. The line above the diagram shows the active policy. **Apply from start** replaces B. **Fork here** keeps events through the current time and replaces later changes in B. The timeline shows future steps with dashed borders. Click one to jump there. The report always compares complete runs.

## 2. Try the opposite failure

![At 350 ms Shipping is offline while Email and Analytics still have their own deliveries](missing-order.png)

Choose **The Double Delivery** under **Experiment**. A single queue passes each attempt to one worker. **Publish/subscribe** gives Shipping, Email and Analytics their own copies of the same event. A failure in Shipping leaves the other workers free to finish.

At 300 ms the shipment exists. At 350 ms its worker crashes before sending the ACK. The broker waits until 550 ms, then delivers the same event again at 600 ms. In A the second attempt creates another shipment at 650 ms.

Select **Protect retry** at the pause. Now the warehouse checks its saved result for this order before acting. The retry still happens, but reuses the first shipment. Engineers call this **idempotency**. Compare the number of deliveries with the number of shipments. A real warehouse would need a durable, atomic way to record or reuse the result.

## 3. Experiment with recovery

| Experiment | Try this | Check the full report |
| --- | --- | --- |
| The Poison Message | Jump to the end. Open **Inspect dead letters**. Click 1042 and expand **Message payload**. The address is missing. Choose **Repair & redrive**. | Three failed attempts plus one successful attempt for EVT-1042. All six orders ship. |
| The Backlog | Watch the queue fill. Open **Workers & delivery**. Apply the suggested four workers, two deliveries each and backpressure from the start. | A drops 47 messages. B ships all 100 and finishes at 2,215 ms. |
| Black Friday Chaos | Apply the suggested policy from the start. Run to the end. On Shipping, choose **Repair all dead letters** and let the workers finish. | Each queue completes 500 actions. Two repeats are prevented. The last ACK arrives at 10,400 ms. |

A **dead-letter queue** parks messages after the retry limit. **Redrive** puts a parked message back on the queue with the same ID. Repair clears the simulated address error and resets the retry budget. Earlier attempts remain visible. **Backpressure** asks the publisher to wait when a queue fills. It cannot protect a reminder held only in memory from a publisher crash.

## 4. Make your own incident

- Select a queue name for **Queue X-Ray**. Select a numbered tile to inspect that order. Switch subscriptions to compare each worker’s history. Use the controls below the timeline to pause a queue, stop new orders, add a worker, crash the publisher or interrupt worker 1. Restart a manually crashed worker yourself.
- In **Traffic & failures**, use **Restart with settings** to replace the workload and clear both histories. Set Shipping’s crash to 260 ms, turn off the publisher crash and try one order. Apply an early ACK from the start. The broker thinks the job is done before the crash. Compare with a late ACK.
- Under **Retries & dead letters**, choose immediate, fixed or exponential waits. Exponential waits double each time. Jitter varies the wait by a repeatable amount so retries can spread out. A short timeout can interrupt healthy work. Late ACKs arrive 100 ms after processing.
- In **Studio → Order processing**, select **Message queue → Event Lab**. **Save broker to design** keeps the planned policy and active workload on that queue. The ordinary Studio traffic replay still uses its original buffer model. A design export preserves settings. A report export preserves the experiment.

## How the simulator works

[The model](../src/studio/messaging.ts) schedules events in time order. A new delivery gets an attempt number and a timer. An old timer cannot finish a newer attempt. [Event Lab](../src/studio/EventLab.tsx) selects the history up to the playhead. [The views](../src/studio/MessageViews.tsx) show the queue, order and report. [The settings](../src/studio/MessageSettings.tsx) edit the next experiment.

The model allows up to 500 orders, three subscriptions, ten workers per queue, twenty simultaneous messages per worker, five retries per cycle, 100 interventions and 30 simulated seconds. New publications need room in every destination queue. Accepted retries keep their place even when the waiting count exceeds the new publication limit. The simulated outbox holds unsent events until space returns. The simulator cancels timed-out work and assumes a reliable saved result when duplicate prevention is on. Real systems can have overlapping attempts, failed storage and additional network delays.

Run `npm test` for the [reference cases](../tests/messaging.test.mjs) and `npm run test:browser` for the [Chrome journey](../tests/messaging.mjs) and earlier labs.
