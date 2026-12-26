# Failure Lab · Database Down

A database can be back online while shoppers are still waiting. This experiment lets you measure both moments.

## Your first incident

1. Open **Studio → Database Down** or add `#studio/database-down` to the local site URL. This lesson uses the cached Flash Sale Replay design. It runs entirely in the browser.
2. Select **Run incident**. Ten requests arrive every 100 milliseconds. At 400 ms, the database stops processing work. The red dashed connection shows where traffic has stopped.
3. The guided run pauses at 600 ms. There have been 60 requests, 53 replies and seven shoppers waiting. Select **#41** and **#42**. They arrived at the same time. Shopper 41 needed a database lookup. Shopper 42 got a saved price from the cache in 100 ms.
4. Select **Restore now**. Studio keeps the original schedule as A and creates a second outcome, B. It replays the same arrivals and all the same decisions through the moment you chose. Only the recovery changes.
5. Open **Incident report** to compare the two outcomes against normal traffic. Use **Export report** to save the assumptions, event times and results as JSON. The report covers the full replay, even if you open it while paused.
6. Try **Challenge**. Keep peak waiting at seven or fewer and serve all 100 requests by one second. Switch back to **A · Original**, move the timeline to 600 ms and choose **Fork & restore at 2×**. This replaces B with your latest attempt.

![The guided incident paused at 600 ms while shopper 41 waits for a database lookup](database-down.png)

## What the numbers mean

| Case | Most shoppers waiting at once | Slower than normal | Database back | Queue clear |
| --- | ---: | ---: | ---: | ---: |
| Normal traffic | 0 | 0 | Always available | Always empty after each step |
| Scheduled repair | 11 | 16 | 700 ms | 1,000 ms |
| Early repair | 7 | 10 | 600 ms | 800 ms |
| Early repair with double capacity | 7 | 7 | 600 ms | 700 ms |

All four finish 100 requests by the end of the first second. The peak tells you how long the line got. The slower-than-normal count tells you how many individual shoppers had to wait longer than they did in the healthy run. P95 is the time within which 95% of successful requests finished, measured from each shopper’s arrival.

**Why does recovery take time?** The database can normally serve eight lookups per step. At 600 ms, seven are already waiting. More will arrive in the next step. An early repair starts work again immediately, but the line takes another two steps to clear. Doubling capacity lets the database handle sixteen lookups per step and clear that line in one step.

## Try your own design

Open any connected design in Studio and select **Failure Lab**. Choose a component on the canvas or use the component menu. The lab uses that design’s traffic pattern and count. It ignores the editor’s temporary outage checkboxes so the comparison isolates one failure. Returning to the editor leaves the design intact.

| Experiment | What changes |
| --- | --- |
| Take offline | A server, database, queue or worker stops processing. Work waits. A queue can still reject new arrivals when full. |
| Halve capacity | The component can process half its usual amount. Fractions carry over to the next step. |
| Bypass cache | All requests take the miss path during the fault. The database sees more work. |
| Shrink queue | The queue can hold only one job. Jobs already admitted keep their place. Extra arrivals are dropped. |

Choose **Start at** and **Restore after**, then run the incident. **Inject now** starts the fault at the current point before the scheduled failure. After recovery, **Restart & inject** starts a fresh run at zero. Choosing **Manual** holds the fault through the end of incoming traffic and pauses for your action. Restore after at least one affected step. Select any timeline event or drag the slider to revisit a moment.

The shaded band marks the failure. The solid line shows the waiting count across the replay and the dashed line shows the normal run. The moving marker shows the current time. On a small screen, use **Zoom to selected component** to inspect one part, then **Fit design** to see the whole route.

## How it works

- [The simulator](../src/studio/engine.ts) processes requests in 100 ms steps. An outage from 400 to 700 ms stops work during three intervals. At 700 ms the database is ready for the next interval. A manual hold ends playback after the last arrivals so the browser never tries to empty a permanently blocked queue.
- [Incident rules](../src/studio/incidents.ts) generate the normal run, recovery schedule, timeline events and report metrics. Identical request IDs let us compare each shopper with the same shopper in the normal run.
- [The lab](../src/studio/FailureLab.tsx) plays the snapshots, handles recovery choices and exports the comparison. [The diagram](../src/studio/Diagram.tsx) shows the affected paths using the same parts as the editor.
- [Model tests](../tests/failure.test.mjs) check the timing, recovery and request accounting. [Browser tests](../tests/failure.mjs) exercise the controls in Chrome and check accessibility and small screens.

This is a teaching simulation. Traffic arrives for one second and processing can continue afterward. Each run has one failure and one optional recovery fork. The 2× choice models immediate extra capacity without provisioning time or cost. No real infrastructure is changed. Lab experiments are temporary and changing the setup clears the fork. Export your report before leaving. The report is separate from a Studio project file.

## Next incident

In [Retry Storm](retry-storm.md), a cache outage sends more work to a healthy database. Follow a shopper who asks twice and see how changing the retry rules during the outage affects everyone in line.
