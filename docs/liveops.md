# Benchrift LiveOps · The Silent Outage

Open LiveOps from the main navigation or visit `#liveops` on a running copy of Benchrift. The shift takes place in a fictional company. No cloud account, API keys, installations on a server or live commands are required.

## Your first shift

1. Leave Guided and seed 1050 selected. Begin the shift. A seed is a number that lets the simulator reproduce the same shoppers on every replay. At 03:42:16 the clock pauses. Acknowledge the alert.
2. Compare checkout success with pod checks. A pod runs part of the application. It can answer a simple health check while a real checkout fails. Select a chart to pin more signals. Use Focus for extra space or Ctrl/Cmd + K to open the tool list.
3. Open Logs and search for BR-9216. Once you reach 03:43:00, expand the SQL lab to compare the first retry with the first full pool. DuckDB runs locally in a worker and reads only the replay through the selected second. Select the checkout entry. A trace shows where one representative request spent its time. Record the trace, then record the payment configuration change in Deploys.
4. Ask Arjun about the release and Zara about the database in Team. Send a short update covering impact, action and the next check. Record a working diagnosis. The channel is local and scripted.
5. Save a branch. Open Terminal and select an action to preview its command. Execute applies it at the beginning of the displayed second. Advance the clock to see the result. A rollback takes eight seconds. A healthy period must last 20 consecutive seconds to count.
6. Open Review to explain what happened. Compare projections at the end of the shift, export your replay and download the report. In Timeline, select an earlier decision or drag the clock back. Your first new action replaces decisions after that second. Save a branch before trying a different response.

![Checkout degradation at 03:43:00](live-ops.png)

## Reference experiment

The provider slows to 900 ms while checkout allows only 800 ms. Affected shoppers face an initial attempt plus three retries. Those extra requests hold database slots. By 03:43:00, even unrelated orders can be delayed.

Use the same seed for each run. Start from the original branch or a fresh shift. Pause and set the clock before issuing a command. Compare results at 03:48:00.

| Intervention | Failed orders | Recovery from alert |
| --- | ---: | ---: |
| Wait | 32,780 | Unresolved |
| Roll back at 03:43:00 | 3,029 | 63 s |
| Limit retries at 03:42:20 and roll back at 03:43:00 | 2,641 | 52 s |
| Raise timeout at 03:43:00 | 2,330 | 51 s |

The recovery time measures when the final healthy period began. Verification requires no errors, a closed breaker, available payment pods, no pending rollback and fewer than 85% of database slots in use. Shorter recovery and fewer lost orders earn more points. Acknowledgement, evidence, diagnosis, coordination and extra capacity also affect the review.

In Independent, the clock keeps running at the alert. Nightmare adds a slower provider. Test the 1,200 ms patch again. What evidence tells you to try a different fix?

## Model and privacy

The simulator evaluates seconds 0 through 360 locally, including both endpoints. It groups orders by second, models retry pressure and estimates checkout latency. Charts show the last 60 samples. Logs show up to 120 seconds of representative events. Platform requests and checkout orders are separate counts. Each lost order represents ₹250 in modeled sales. These assumptions are for learning.

The terminal accepts only listed simulator commands. Reload restores the paused timeline. The newest four branches persist in this browser. Changing seed or difficulty clears comparisons. Exported replays and decision logs include team updates. Use fictional details. The Markdown report includes a recovery checklist, performance breakdown and interview questions. The SVG diagram summarizes the original failure path.

See the [simulation](../src/liveops/engine.ts) and [repeatable checks](../tests/liveops.test.mjs).
