# The Midnight Drop

**When is it worth paying for servers that are still starting?** Run a ten-second sneaker launch twice. Both versions get the same shoppers, in the same order. You decide when the extra servers become available.

![The Midnight Drop as four servers start, one second before the launch](midnight-drop.png)

## Try the guided sale

1. [Start Benchrift locally](../README.md#run-locally) and open **Studio → The Midnight Drop**. Enable **Challenge** and press **Start drop**. The left side shows the current run. **Plan a change** holds the settings you can try next.
2. At midnight the replay pauses. Two servers handle 60 requests per second each. The sale brings 300 per second. The line is about to grow by 180 requests per second. Step forward with **Next 100 ms** to see the first 18 waiting.
3. Press **Rewind & pre-warm**. The original stays in A. B branches at 23:59:58 and orders four more servers. They cost credits as soon as you order them. They can take requests only after starting. Click Server C to check its ready time.
4. **Resume** through midnight. Watch the dashed capacity line jump from 120 to 360 requests per second. At the next pause, traffic has dropped to 80. Should you shut down four servers? One second later a second wave brings 240 requests per second.
5. **Resume** again. The schedule ends at 00:00:05. After 1.5 seconds of lower demand, four servers stop taking new work and finish their last calls. This is called *draining*. Click **Server history** to see when each server left.
6. Select **Compare outcomes**. The complete results include the last replies even if playback is paused. **First difference** jumps back to the earliest changed decision or result. **Export report** downloads both runs as JSON.

## Follow one shopper

Choose **A · Original → Shoppers → First miss**. Shopper #313 arrives at 00:00:00.2. A reply takes 200 ms once a server accepts the request. With a 500 ms deadline, that leaves at most 300 ms to wait. All available slots go to earlier shoppers. The simulator removes the request once a timely reply becomes impossible.

Switch to **B · Intervention** with the same shopper selected. Server A accepts #313 straight away and replies in 200 ms. The letter on the server identifies a machine. The letters on the tabs identify the runs.

## Compare the five policies

Select **A · Original**, move the clock to 23:59:58.0 and choose a policy. Click **Fork here**. Keep the default settings, with optional pre-warming off for the three reactive policies. You can also use **Apply from start** for these defaults.

| Policy | What makes it change | On time | Missed | Peak waiting | Credits |
| --- | --- | ---: | ---: | ---: | ---: |
| Fixed capacity | Keep two servers | 1,032 | 588 | 90 | 20.2 |
| Threshold | Add two above 80% demand, remove one below 30% | 1,272 | 348 | 90 | 44.1 |
| Target tracking | Aim for 85% utilization | 1,350 | 270 | 90 | 46.6 |
| Queue length | Add two when at least 24 are waiting | 1,248 | 372 | 90 | 41.4 |
| Scheduled | Order four extra two seconds before midnight | 1,620 | 0 | 0 | 54.6 |

**Why did we scale?** explains the decision at the selected moment. At the peak, target tracking allows 51 requests per second on each server, or 85% of 60. Dividing 300 by 51 and rounding up gives six servers. Two are ready, so the controller orders four. On the next step it counts all four pending orders. This avoids buying the same capacity twice.

## Read the bill

Each server costs one fictional credit per second. The scheduled run uses 8 credits for startup, 46.2 for ready time and 0.4 for draining. The 54.6 total includes time through the final reply. Two fixed servers cost 20.2 because the last batch arrives at 9.9 seconds and replies at 10.1 seconds. The difference buys **588 additional on-time replies for 34.4 credits**.

The challenge requires at least 98% on time within 500 ms, no more than 56 credits, at most eight servers, two ready at the finish and no requests lost during shutdown. Spending above the budget fails the challenge and lets the replay finish. The credits never incur a real charge.

## Change one thing at a time

- **Test a late order.** With Scheduled selected, fork at midnight instead of rewinding. Four extra servers arrive two seconds late. The first 270 misses cannot be undone. A fork keeps every earlier step and replaces later decisions in B.
- **Test a shorter cooldown.** Select Target tracking, open **Capacity & timing**, set **Scale-in cooldown** to zero and apply from the start. At three seconds, four servers begin draining. A fresh order during the second wave takes longer than the wave itself.
- **Combine rules.** Enable **Pre-warm for the drop** on a reactive policy. The scheduled count becomes a minimum during the launch window. The automatic rule can still request more capacity up to the maximum.
- **Control demand.** Set **Waiting room** to zero. The balancer refuses work that cannot start immediately. Compare refused requests and missed deadlines together. An empty waiting line can hide a poor customer outcome.
- **Intervene manually.** Use plus or minus during the sale. Manual changes create a branch immediately. A fixed group keeps its new size. Automatic control resumes on the next step.
- **Change the sale.** Under **Traffic & budget**, change the two waves, processing rate or budget. **Restart with settings** resets both runs so every comparison uses identical inputs. Export any previous report first.

## Save an Auto Scaling Group

Open **Studio → Split traffic**, select the load balancer and choose the replica to copy. Open **Auto Scaling Group**. A new group starts with the selected server’s rate and the number of connected destinations, capped at eight. If a policy was saved earlier, it opens with its own settings. Use **Restart with settings** to apply any workload changes before **Save policy to design**.

The saved policy belongs to this load balancer. You can undo the edit, reload the project or transfer it with Studio’s JSON export. Experiment histories are temporary. A report contains simulation evidence and is separate from a Studio design file.

## Model boundaries and code tour

The lab isolates one group of identical servers. It uses a shared first-in, first-out queue and distributes each batch across ready servers. Other graph components, failures, retries, real billing and network conditions are outside the scaling model. Try [The Domino Effect](domino-effect.md) for uneven replicas and failures.

- [Scaling engine](../src/studio/scaling.ts) advances the clock in 100 ms steps. At each boundary it finishes replies, removes drained servers, checks demand and chooses capacity. Requests and charges for the next interval appear in the following snapshot.
- [Scaling lab](../src/studio/ScalingLab.tsx) draws the fleet, explains decisions, follows shoppers and compares outcomes. It reads the snapshots, so changing playback speed never changes the result.
- [Studio graph](../src/studio/graph.ts) validates optional group settings on imported projects.
- [Model checks](../tests/scaling.test.mjs) and the [browser walkthrough](../tests/scaling.mjs) cover the reference numbers, safe shutdown, history, controls, accessibility and saved policies.
