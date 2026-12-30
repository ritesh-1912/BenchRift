# Orbit · The Midnight Message Storm

Riya sends “Happy New Year!” just as a gateway restarts. Her phone shows a check mark. Aarav’s phone is offline. What does that check mark promise?

Open **Architect → Messaging → Start guided storm** or [open Orbit locally](http://127.0.0.1:5173/#architect/chat) with the development server running. You can finish every mission for free without an account, model download or API key.

![Orbit messaging brief and guided challenge](orbit.png)

## First, break one conversation

1. Open **Devices**. Select **Disconnect Aarav**, send a sample line from Riya and choose **Wait 5 seconds**. The demo clock advances without a real wait.
2. **Restart gateway** and **Reconnect Aarav**. The starter keeps messages in temporary memory. Select the bubble to inspect what survived.
3. Open **Generate → Use Resilient**. Repeat the experiment with a fresh line. This time the service saves the message before confirming it. Aarav can catch up from storage.
4. Select **Read on Aarav**. Watch Riya’s receipt change. **Show laptop** and reconnect it. Each device remembers its own place in the conversation.
5. Click the new bubble, then **Replay message**. The five seconds spent offline explain most of the delay. **Retry message** with the same ID and check whether a second bubble appears.

![Two sample phones and offline delivery controls](orbit-devices.png)

An **acknowledgment** means the service accepted the message. **Delivered** means it reached a device. **Read** means the recipient marked it as seen. These events can happen seconds or hours apart.

![Message X-Ray with elapsed time at each stop](orbit-xray.png)

**Open companion** puts Aarav in a second tab. Try typing and replying in both directions. The tabs exchange sample data through the browser’s BroadcastChannel on the same site and browser profile. Use **Stop sharing** when finished. This demonstrates a conversation locally. It does not connect two physical phones or start a public WebSocket server.

## Build your own design in five missions

Start a fresh guided storm for the starter settings. In each mission, make a prediction, edit the design, select **Verify mission**, then **Next mission**. Keep earlier protections enabled. The following is one working route.

| Mission | What to try | What it teaches |
| --- | --- | --- |
| Five Million Connections | Enable **Load balancing** and set **Gateways** to 50. | A gateway keeps connections open. Each holds 100,000 here. Without balancing, uneven placement wastes 20% of capacity. |
| The Missing Message | Enable **Durable log** and **Offline sync**. Select **Run SQL sync**. | The log survives a restart. A returning phone asks for messages after its last saved number. |
| Echoes in the Chat | Enable **Stable IDs** and **Ordered delivery**. Try **Drop #2**, **Recover #2** and **Deliver packets**. | An ID identifies a retry. A sequence number tells the receiver where to put the message. |
| Group Chat Explosion | Set **Delivery workers** to 12 and **Group fan-out** to Hybrid. Enable **Private lane**. | Workers distribute group posts. A separate lane keeps a busy group from delaying direct messages. |
| Midnight Storm | Enable **Storage replica**, **Backoff** and **Jitter**. Raise **Gateways** to 63 and **Broker partitions** to 7. | A replica keeps another copy. Backoff makes devices wait before retrying. Jitter spreads those retries out. Partitions let the broker handle more traffic in parallel. |

**Check the evidence.** The SQL exercise runs a real DuckDB-Wasm database on your device. One connection writes messages out of order and retries an existing ID. Another checks that the ID appears once and asks for this room’s messages after 42. It should return **43 · New, 44 · Year**. Message 45 belongs to another room. Only fixed sample rows enter this exercise.

**Try a different order.** Drag packets or use the arrow controls. With packets 3, 1, 2, 2, the receiver should display “Happy New Year!” once. Without packet 2 it should stop after “Happy” until the gap closes.

**Count the work.** At 500 posts per second in a group of 1,000, each post has 999 recipients. Writing everyone’s copy immediately takes 499,500 operations per second. With 40% active, shared history takes 500 writes plus 199,800 active deliveries. In this model Hybrid switches to shared history above 64 members. Inactive members still need to catch up later.

## Replay midnight

![Orbit showing reconnections after the gateway restart](midnight-storm.png)

The reference brief has 100 million registered users and five million open connections. At midnight the rate jumps to one million messages per second. The clock covers four minutes from 23:59 to 00:03. Scrub to a point, pause and inspect a service on the map.

| Time | What changes | What to watch |
| --- | --- | --- |
| 00:00:15 | Gateways restart. | A quarter of devices disconnect. Count attempts that cannot enter the system. |
| 00:00:30 | Reconnection begins. | Resilient spreads 1.25 million reconnects over ten seconds, 125,000 per second. |
| 00:00:45 | Broker capacity drops by 30%. | A growing queue means work arrives faster than it leaves. |
| 00:01:00 | Primary storage goes down. | Compare acceptance with and without a replica. |
| 00:01:15 | Some receipts disappear and packets arrive out of order. | Watch for duplicates and ordering errors. |
| 00:01:30 onward | Demand eases. Offline sync starts at 00:02:00. | Check the remaining queue and final totals. |

The crowd uses one-second calculations. The sample devices have their own clock. Scheduled incidents affect the population replay. Use **Network** to practice faults manually and **Restore network** to clear them before comparing results.

## Compare the cost of recovery

Open **Battle** and run the default Midnight workload. Each plan receives the same 112,550,000 attempts. Credits are teaching units. P95 estimates the delay that 95 out of 100 online deliveries finish within. The table shows the worst such estimate during the run.

| Plan | Credits | Checks | Blocked before acceptance | Peak online P95 | Reconnect time |
| --- | ---: | ---: | ---: | ---: | ---: |
| Lean | 885 | 2/5 | 49,125,000 | 490,754 ms | 39 s |
| Throughput | 1,340 | 4/5 | 49,125,000 | 1,209 ms | 39 s |
| Resilient | 1,759 | 5/5 | 4,875,000 | 151 ms | 10 s |

Resilient accepts 107,675,000 messages and loses zero acknowledged messages. The other 4,875,000 attempts were blocked before acceptance. A passing result still leaves users who could not send. For an interview, explain how a phone could keep an unsent message locally and reuse its ID after reconnecting.

![Orbit comparing designs under a tighter credit limit](orbit-battle.png)

Turn on **1,600-credit challenge** and select **Search cheaper variants**. A background worker tries a small set of designs. **Apply tested variant**, return to Battle, replace a slot with **My design** and rerun the tighter challenge. The reference variant uses 50 gateways, six broker partitions, ten workers, Read fan-out and the same protections as Resilient. It saves 236 credits and raises peak online P95 to 199 ms. Both designs stay below 300 ms. This is a tested option, with no guarantee that it is the cheapest possible.

## Defend the decision

Try a custom brief such as “Messaging for 3m connections and 400k messages/s under 1500 credits.” Review the interpreted values. Compare the generated plans against your new limits. Optional on-device AI can suggest a plan. The simulator checks it before recommending it and you decide whether to apply it.

Use **Defend design** to explain your choices to Maya. Keep your prediction, evidence and trade-off together in **Journal**. Designs and progress are saved in this browser. The Markdown and JSON exports omit device conversations. Anything you type into a brief, notes or defense answer may appear in the report, so use examples.

For the exact assumptions, see the [replay model](../src/domains/chat/model.ts), [device logic](../src/domains/chat/devices.ts), [SQL exercise](../src/domains/chat/sql.ts) and [acceptance tests](../tests/orbit.test.mjs). The large counts and delays are simulated estimates. They cannot establish production capacity.
