# The Invisible Bottleneck

A customer spends eight seconds at checkout. Their request succeeds. Every health check passes. Where did the time go?

Open **Studio → The Invisible Bottleneck**. This is a deterministic simulation. You can study the same request again with different monitoring or a different repair. No server, account, hosted tracing service or paid API is required.

![Trace Lab showing BR-1042 and the long wait for a connection](invisible-bottleneck.png)

## Investigate your first request

1. Choose **Start incident**. Guided playback stops at 6,000 ms. The selected checkout, BR-1042, began at 2,000 ms, so the customer has been waiting for four seconds. The top row describes the full replay. The moving line marks the current moment.
2. Open **Waterfall**. A trace follows one request. Each bar, called a span, represents one operation. Select **Inventory**. Turn on **Database queries** in **Lens**. The database needs only 200 ms. Inventory takes 7,700 ms. The other 7,500 ms are unexplained.
3. Enable **Connection tracing**. The striped bar shows how long the request waited to borrow a connection. Like a table at a busy restaurant, a connection can stay occupied even when nobody is using it for useful work.
4. Select **All signals**, then **Connections**. At 6,000 ms all ten slots are busy. Select #1. The export worker finished reading data at 2,100 ms and kept the connection during its file upload. Select **Pin owner**. If you moved the playhead, return to the wait by clicking its span in the waterfall.
5. In **Board** select **Export workers retain connections**, then **Test hypothesis**. Add prevention notes and choose **Save investigation** to keep the pins, hypotheses and notes locally. A pin records its run, request and timestamp. B and C experiments are temporary.
6. Open **Repair**, choose **Release before upload** under Export policy and select **Run as B**. The same checkout completes in 900 ms. Try **Limit to two exports** and **Run as C**. Both repairs help checkout, but one keeps export work running much longer.
7. Open **Compare outcomes**. Review the matched timelines, errors, cost and export finish time. Export a JSON postmortem or use **Print / PDF**. Disabling Guided removes the hints and automatic pause.

## Account for all eight seconds

These times are relative to BR-1042. Logs and the main playhead use the incident clock, which is 2,000 ms ahead for this request.

| Operation | Start | End | Duration |
| --- | ---: | ---: | ---: |
| Gateway | 0 | 100 | 100 ms |
| Payment | 100 | 700 | 600 ms |
| Inventory | 100 | 7,800 | 7,700 ms |
| Inventory → Wait for a connection | 100 | 7,600 | 7,500 ms |
| Inventory → Stock query | 7,600 | 7,800 | 200 ms |
| Confirmation | 7,800 | 8,000 | 200 ms |

Payment and Inventory overlap. Checkout waits for the slower one. The **critical path** is the work that controls the finish time. In A, add 100 + 7,700 + 200. In B, Payment becomes the longer branch. Add 100 + 600 + 200. The connection wait fell by 7,500 ms and checkout improved by 7,100 ms.

With early release both the original ten connections and the export completion time of 9,600 ms stay unchanged. Raising database CPU speed changes the query duration to 150 ms but leaves the wait. More API replicas have no benefit in this particular workload. Cancelling the export or timing out waiting customers cannot pass this challenge.

## Four more investigations

| Experiment | What to examine | A repair to test |
| --- | --- | --- |
| The Slowest 1% | In **Requests**, open a slow checkout. Ten of 1,000 take 5,900 ms even though P99 is 900 ms. Pin **Pricing lookup**. | Cache pricing lookups. Verify the maximum falls to 900 ms. |
| The Missing Span | Enable database queries, then **Propagate trace context**. The downstream service needs the parent request ID to appear in this trace. Pin the recovered 4,200 ms lookup. | Cache pricing lookups. The missing time becomes visible before the repair actually removes the delay. |
| The Butterfly Effect | In BR-1042 inspect **Retry 1**. Pin it. Check **Metrics** for a growing wait behind the slow scans. | Index slow stock scans. This brings P95 down from 8,986 ms to 980 ms. |
| Black Friday: Blindspot | Use all signals and **Head · at entry** at 15%. BR-1042 is captured. Pin an export owner during the wait, a retry and a pricing lookup. Verify all three causes. | Release before upload, index slow scans and cache pricing. At this sample rate A costs 82 credits and B costs 71. B serves 5,000 checkouts with P95 and P99 at 220 ms. |

The final challenge requires P95 below 500 ms, P99 below 1 s, fewer than 1% errors, completed background work and at most 100 monitoring credits per run. Remaining repeated queries and uncached slow lookups also fail the check. Keep the evidence in the original sample when testing a diagnosis.

## Read the tools

- **Metrics** show measurements across customers. P95 is the duration at the 95th percentile using the nearest rank. The distribution uses all requests. The charts sample 49 times, showing completions and latency for the preceding second, plus current queue and pool counts. Hover, use the arrow keys or move the slider to synchronize the replay.
- **Logs** show events for the retained traces. Search by request ID, text, service, severity or incident time. Click an entry to open its span. Log timestamps for waits mark the start of the wait.
- **Sampling** decides which traces to retain. Head sampling uses a stable request-ID draw at entry. Random uses an independent repeatable draw. Tail sampling also keeps every failure and request taking at least a second. Error-only and slow-only filters keep just those groups. The request list still includes aggregate request records, even for skipped traces.
- **Cost** uses learning units. Allow 240 bytes per recorded span and 160 bytes per retained trace with logs. Round storage up to one credit per 20,000 bytes. Add three credits for metrics, four for ownership and three for background workers. These estimates illustrate trade-offs and do not represent a vendor bill.

## Instrument your own architecture

Select any component in a connected Studio design and open **Trace Lab**. Under **Design**, toggle metrics, logs, tracing, context propagation and the component sampling rate. Save monitoring to the design to include these settings in project JSON. The global lens still applies.

Choose a database, API server, queue or worker. Inject an outage or slowdown in B. A queue also supports overflow. Try C with doubled processing capacity after the fault ends. The custom replay uses Studio’s existing routes, load, 100 ms ticks and incident rules. Multiple components can finish in one tick. A zero-length span means no additional tick was needed. The export pool and guided mystery scoring belong to the five learning experiments.

## How the code fits together

[The model](../src/studio/tracing.ts) allocates the earliest free connection, computes parallel work and derives metrics, observations and pass criteria. [Trace Lab](../src/studio/TraceLab.tsx) keeps the playhead, request and experiments synchronized. [Views](../src/studio/TraceViews.tsx) draw spans, charts, logs and resource ownership. [Controls](../src/studio/TraceControls.tsx) manage monitoring, evidence and repairs. [The report](../src/studio/TraceReport.tsx) combines the findings.

Run `npm test` for the [model tests](../tests/tracing.test.mjs). Run `npm run test:browser` with Chrome installed for the [investigation walkthrough](../tests/tracing.mjs) and regression suite.
