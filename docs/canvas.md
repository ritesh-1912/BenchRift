# Phase 3 proposal · Flash sale replay

**What happened to the same shopper in two different designs?**

This is a static design study. The controls below illustrate an idea for discussion. Phase 3 has no running simulator yet.

![Two routes for the same product searches, with search 87 highlighted](canvas-concept.png)

[Editable SVG sketch](canvas-concept.svg)

## The first 60 seconds

1. Open **Canvas** on a prepared store. Choose **Flash sale**. The database can answer 80 searches per second. In this example 100 shoppers arrive over one second.
2. **Play** at quarter speed and watch the direct route. Orange marks appear as requests start waiting. Pause anywhere. Select **Search #87** to follow one person.
3. Press **Try a cache**. Keep the original path visible above the alternative. Both replay exactly the same list of requests on one clock. A cache is a short list of remembered answers.
4. Drag the timeline back to 0.8 s. Highlight #87 in both paths. It waits in A. In B a cached price answers the request before it reaches the database.
5. Set hits to 0% and try again. Both queues now have 20 requests waiting at the one-second mark. Ask how many requests must skip the database to stop the line growing. Drag until it happens.
6. Use **Step** to see how long it takes to finish the outstanding requests after arrivals stop. Later, let visitors save a specific moment with a link that contains the settings, selected ID, time and model version.

## Why use paired paths?

A free-form editor is flexible but asks a beginner to know the architecture before they can explore it. A guided diagram is easy to start but makes it hard to see what changed. Start with one fixed reference path and an editable second path. Snap a cache into a marked slot or use a button to add it. Keep the two databases visually aligned. Save unrestricted drawing, extra servers and failures for later.

## A clock simple enough to check by hand

- Treat a second as ten steps of 100 ms. At the beginning of each step add ten searches. IDs 1–10 arrive at 0.0 seconds and 81–90 at 0.8 seconds.
- Each route has an independent database able to finish eight requests per step. Serve the longest-waiting requests first. Keep the unfinished ones in a line called a queue. The line has no size limit in this example.
- For B, mark a hit whenever the running total of expected hits crosses a whole number. At 65%, the total rises from 55.90 after 86 searches to 56.55 after 87. Search #87 therefore skips the database. The pattern is repeatable and evenly distributed.
- At the end of each step, count replies and record which requests are waiting. Assume the API and cache can answer within one step without taking any database capacity. We ignore network time, stale prices and cache maintenance here.
- At 1.0 s, freeze and compare. Then allow the clock to continue with no new searches. The last 20 in A drain in three more steps. Every request must be either waiting or complete at each step boundary.
- Keep the simulation clock separate from animation. Rewinding reads saved steps. Changing playback speed, pausing or using reduced motion must never change the counts.

| After 1 second | Database reads finished | Cache replies | Waiting | Total replies |
| --- | ---: | ---: | ---: | ---: |
| A · direct | 80 | 0 | 20 | 80 |
| B · 65% hits | 35 | 65 | 0 | 100 |
| B · 20% hits | 80 | 20 | 0 | 100 |
| B · 0% hits | 80 | 0 | 20 | 80 |

**The useful surprise** is that even 20% hits are enough for this evenly spaced example. Try delivering all 100 requests in the last step instead. Suddenly only eight database slots are available before the clock stops. The arrival pattern matters as much as the headline rate.

## Interaction and visual details

- Keep the grid quiet. Violet shows the incoming path, teal means answered and orange means waiting. Use labels and counts as well as color. Show only selected requests in detail. Represent large groups with counts.
- Select a component for a sentence explaining what it did, what it can handle and why a queue grew. A selected request stays pinned while the timeline moves.
- On phones, use a vertical path and a switch between A and B. Keep both waiting counts and the selected search visible. Offer keyboard controls, a plain-text event list and a still view for reduced motion.
- Use the existing React and SVG tools, local snapshots and a small TypeScript model. No hosted compute, external model, or paid canvas library is needed for this scope.
- Label the canvas **Simulated**. The 80 reads per second are a teaching assumption. The DuckDB benchmark measures single local lookups and cannot establish a production database’s capacity.

## What to decide before implementation

Try the guided comparison with one store first. If developers value tracing individual requests, expand the replay tools. If they mainly want to draw their own systems, prioritize an editor. The initial question for a visitor is whether they can explain why #87 waited and find the smallest useful hit rate without a tutorial.
