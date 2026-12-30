# Benchrift Universe · The Night Everything Connected

A cricket highlight goes viral. Minutes later, someone ordering dinner gets stuck waiting for a confirmation. Why would a video affect a meal?

Open **Universe** from Benchrift's top navigation. With the development server running you can [open Nexa locally](http://127.0.0.1:5173/#universe). No signup, API key or download of an AI model is needed.

![Nexa city at the highlight rush](nexa-city.png)

## Your first three minutes

1. Select **Highlights**. At 20:20 Ripple receives 336,500 requests per minute. Select its building to see shares, plays and clicks. Each white path connects the selected product to another product. An orange spoke means some requests missed the one-minute deadline.
2. Open **Architecture**. The **event broker** is a waiting room for messages. When the room fills with post updates and notifications, payment confirmations have to wait too. Each slider buys more capacity. A priority rule lets orders go first. A separate lane reserves space for them.
3. Select **Flash sale** and **Customer**. Try Aarav’s payment twice. The first charge went through even though its reply got lost. Without a unique key the retry creates a second charge. Return to **Architecture**, enable **Unique payment key**, then retry from the same customer preview. The store can now find the first receipt.
4. Compare **Lean** with **Economy** in **Report**. The dotted line is the original night. The solid line is your current design. For a different question, choose **Fork here** before changing the plan. The earlier minutes keep the old design and the queue carries over. **Apply to whole night** removes that boundary.

![Aarav's lost receipt and the services behind his request](nexa-customer.png)

## Complete the missions

Select a numbered mission in **Universe**. Make a prediction, change the design and choose **Verify with SQL**. DuckDB runs locally against 271 samples of your current replay. Each query checks one part of the evidence. The simulator checks the other requirements. Records retain the answer, settings and query result from that attempt.

| Mission | What to try | What SQL checks |
| --- | --- | --- |
| The First Connection | Raise Ripple → Short Links from 2% to 10%. At 20:20 the click count rises from 6,730 to 33,650. Restore 2% for the reference night. | Direct clicks at minute 140 |
| The Shared Bottleneck | Keep checkout and food orders on time from 20:30 through 20:59. Watch how reserved capacity affects the queue. | Late store requests in the sale |
| The Domino Chain | Protect rides during the outage and clear the broker by 22:20. Try two payment units and a separate order lane. | Peak broker queue across the night |
| The Customer Who Paid Twice | Enable the stable payment key at or before 20:30. A repair after that time cannot undo the second charge. | Extra charges |
| The Night Everything Connected | Record the first four investigations. Meet every check on one design. Keep at least the original conversion rates, 99% on time, no final backlog and a maximum of 10,000 credits. | Total late requests |

Maya’s Mentor explains the next step, Commander summarizes current trouble and Interviewer asks you to defend the choice. These are built-in rules. Free play hides the mission prompts. The four fictional customers follow scripted actions. When a product is delayed the phone illustrates an affected request, so one customer does not represent everyone's odds.

![Capacity controls, protected order lane and route conversion rates](nexa-design.png)

## Try an experiment the cheaper design loses

Both Lean and Protected serve the standard night on time. Open **Incidents**, select **Gateway** and compare both plans again. The gateway is the shared entrance to every product. It now operates at 40% of its normal capacity during the practice fault.

| Design | Credits | Late on standard night | Late with gateway cut |
| --- | ---: | ---: | ---: |
| Economy | 5,640 | 9,037,103 | 12,077,894 |
| Lean | 7,010 | 0 | 9,266,040 |
| Protected | 8,630 | 0 | 8,106,572 |

Protected costs 1,620 extra credits and prevents 1,159,468 delays during the gateway cut. Both miss the 99% target under stress. Would you buy more gateway capacity or reduce retries first? Test that change. Use **Clear practice faults** to return to the scheduled night.

![Incident console with dependency queues](nexa-incident.png)

## What is simulated

- Universe uses one compact model of all eight products. It shares the product identities and links to the full labs. Each standalone lab keeps its own detailed settings and saves.
- The clock includes each minute from 18:00 through 22:30. The standard night has 40,807,782 product requests. A person can generate many requests. Population counts and business impact are fictional.
- Each minute starts with incoming demand. Eleven routes pass a percentage to another product in order. Confirmation messages arrive after sharing so they cannot generate another purchase. Each service receives the offered requests even if an upstream service is busy.
- The slowest dependency determines the fraction delivered on time. Late work occupies up to one more minute. Orbit retries can add at most 150,000 tasks the next minute. The lost payment reply always has one retry. The phone button reveals the modeled outcome.
- Practice cuts run from 20:15 through 22:18 on both sides of a fork. The scheduled broker outage leaves 10% shared capacity from 22:05 through 22:13. The protected order lane remains separate. The higher plan cost applies to a fork.
- Order value at risk uses ₹900 per late store request, ₹350 for food and ₹220 for rides. Someone who waits may still complete a purchase. The estimate cannot measure actual revenue loss.

![Report comparing delays and costs](nexa-report.png)

## Keep your evidence

**Share design** copies settings, the fork and any faults into a URL. Shared links open a temporary sandbox. The usual **Universe** tab keeps one local browser session. **Report** exports your predictions and notes, so review them before sharing a file.

Start with the [minute model](../src/universe/model.ts), [worker](../src/universe/worker.ts), [city](../src/universe/Map.tsx) and [SQL checks](../src/universe/sql.ts). Run `npm test` for model checks or `npm run test:browser` for the full Chrome journey. Run `npm run build` followed by `node tests/universe-speed.mjs` to measure the time from a button click to the next frame with updated values.
