# Pulse · The Final Whistle

Riya sees Nova score at 90:30. She sends “What a goal!” to two friends. Both phones show 2–2 when her message arrives. Did chat run too fast, or did the video fall behind?

With the development server running, [open Pulse](http://127.0.0.1:5173/#architect/stream) or choose **Architect → Video Streaming**. Everything in this walkthrough runs locally for free. The animation is original. The match, credits and traffic are simulated.

![The Pulse brief and three starting designs](pulse.png)

## Start with the spoiler

1. Choose **Use Resilient → Friends**. Turn on **Simulate paused viewers**. This adds eight seconds of delay for Aarav and twenty for Isha.
2. Select **Jump to Riya’s goal**. Her scoreboard shows 3–2. Compare the clocks on the other two screens.
3. Enable **Orbit group chat**. Choose **Send as Riya → Advance 0.5 s**. The messaging model from [Orbit](midnight-storm.md) delivers the reaction while the slower viewers are still watching earlier footage.
4. Turn on **Align screens**. Now everyone waits for the slowest screen. Play forward and compare the time behind live. Would you accept that extra delay to avoid spoilers?

![The same goal, three different playback positions and an early message](pulse-friends.png)

The extra pauses and alignment are local viewing experiments. They leave the design score unchanged. Chat uses a temporary Orbit room in Pulse. Leaving Friends clears that conversation. Reactions stay out of the saved project and reports.

## Build the broadcast

Select **New broadcast → Start guided final**. Make a prediction before each mission. Adjust **Playback & capacity** in Control room, then select **Verify mission → Next mission**. Keep earlier changes as you go. This is one tested route.

| Mission | Changes to make | Why they help |
| --- | --- | --- |
| The First Frame | Set Hybrid, 2 s segments, 4 s of buffer and 8 workers. | A segment is a video file covering a short time. Starting with small files gets the first frame onto a slow screen sooner. |
| The Buffering Nightmare | Raise workers to 10, turn on Acceleration and select Multi-CDN. | A worker prepares video. Faster preparation and a second delivery provider protect the player when the network changes. |
| The Billion-Megabit Problem | Enable Singapore, Tokyo, Sydney and Origin shield. | An edge is a nearby server that keeps copies. The shield combines repeated requests for files missing from those copies. |
| The Spoiled Goal | Enable Catch-up. | A player with enough video ahead can briefly play at 1.08× speed to close the gap. |
| The Final Whistle | Set 18 Tb/s per edge and 3 Tb/s at the origin. Keep the resolution cap at 1080p. Select **SQL analytics → Run SQL analytics → Back to mission**, then verify. | The origin supplies missing files. Its capacity and the edge capacity serve different jobs. The query checks what each region actually experienced in the replay. |

A wrong prediction never locks you out. Verification replays the original brief with scheduled incidents. Practice faults affect the preview. Use **Restore network** to clear them. A different design needs fresh SQL evidence for final verification.

![Resilient playing the winning shot in the Pulse control room](final-whistle.png)

## Read the two clocks

The large timeline follows the stadium. Each scoreboard follows a viewer. **Ahead** shows downloaded video waiting to play. **Behind live** shows the gap from the stadium. **Time frozen** adds interruptions after playback starts. A viewer who never starts has no stalls, so the report measures waiting separately.

Try these moments on the timeline.

| Stadium time | Event | Experiment |
| --- | --- | --- |
| 87:00 to 88:00 | Demand grows from five million viewers to eight million. | Compare initial playback in London and Singapore. Some files come from just before 87:00 to let a viewer start with a buffer. |
| 88:30 | Mobile bandwidth drops to 22% for 30 seconds in Mumbai and Singapore. | Choose Aarav in **Strategies**. Fixed insists on the cap. Throughput estimates speed. Buffer checks downloaded time. Hybrid uses both. |
| 89:00 | Ten million fans are watching. | At 5 Mbps each that would be 50 Tb/s. Adaptive clients can request less. Caching lowers traffic reaching the source. |
| 89:20 | Mumbai fails. | Choose **CDN map → Watch Mumbai**. Advance a few seconds to see its backup. Geographic routing waits for the site. Latency, Capacity and Multi-CDN have different response times. |
| 89:40 | Encoding slows until 90:15. | Compare workers in **Architecture**. Check whether files are ready when the player asks for them. |
| 90:00 to 90:30 | Twelve million viewers watch a penalty and the winner. | Select **Segment X-Ray → Winning goal**. Delay the segment and inspect the first frame. A drop adds a two-second retry and a miss adds a 750 ms fetch. Clear the fault and compare. |
| 91:00 to 92:00 | Replay demand rises by 35%, then recedes. | Compare origin load with and without the shield. The stadium stops at 92:00. The last 16 seconds of the timeline let viewers finish buffered video. |

![Mumbai rerouting to Singapore in the regional simulation](pulse-cdn.png)

## Compare the designs

Open **Battle**. Both sides use the same network schedule, viewer and clock. The other presets change the demand or delivery assumptions over the same football animation. Use **Final** for this comparison.

| Plan | Credits | Startup P95 | Live delay P95 | Time stalled | Reroute | Checks |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Economy | 848 | 5.75 s | 16.50 s | 0.89% | 10 s | 0/5 |
| Low Latency | 2,135 | 0.75 s | 4.06 s | 1.09% | 5 s | 4/5 |
| Resilient | 2,579 | 1.25 s | 4.49 s | 0% | 1 s | 5/5 |
| Tested variant | 1,900 | 1.25 s | 5.44 s | 0.37% | 5 s | 5/5 |

P95 is the time that covers 95% of weighted samples. Startup uses six representative starts weighted by region. Live delay samples playing sessions once per second, including pauses. Stall time and waiting after two seconds are divided by all viewer-seconds over five minutes. The checks use unrounded values.

Select **Cap at 2,000 credits → Search cheaper variants**. The worker tests 16 combinations. Apply the tested variant, return to Battle and choose **My design** on one side. The 1,900-credit option uses 6 workers, 13 Tb/s per edge, Capacity routing and no shield. The remaining settings match Resilient. Both meet the goal deadline for all modeled viewers. Saving 679 credits costs four seconds of rerouting time and introduces some stalls. The search only covers the proposed combinations.

![Two architectures on a shared match clock](pulse-battle.png)

## Explain your result

Open **Journal**. DuckDB-Wasm executes real SQL on 1,800 generated samples, one per region per second. Each row describes one representative viewer. The query reports seconds for each viewer. The population report weights each region by audience, so its percentage will differ from an unweighted average.

After all five missions, use Maya’s questions to explain which choice you would defend. Download your answers and evidence as Markdown or JSON. Both files include your notes. JSON retains up to 50 earlier designs and uses null for measurements outside the replay. The browser library saves projects locally.

For a new challenge, enter “Video streaming for 7m viewers at 720p under 2,500 credits” in Architect. Check the interpreted values. Maya tests the three plans against this brief. The optional on-device model can recommend one after a separate download. The simulator checks the recommendation before showing it. Every mission works without AI.

## Model boundaries

Pulse calculates the network once per second and advances playback every quarter second. The canvas illustrates resolution changes. It does not encode video, fetch real media or measure a production CDN. Six cohorts represent London, Mumbai, Singapore, Virginia, Tokyo and Sydney at 18%, 34%, 16%, 14%, 10% and 8% of demand respectively. Cache hits, route distances, encoding delays and the shield’s 16% forwarding rate are teaching assumptions. A simulated peak is a design exercise, never a capacity guarantee.

See the [model](../src/domains/stream/model.ts), [player](../src/domains/stream/Pitch.tsx), [SQL](../src/domains/stream/sql.ts), [model tests](../tests/pulse.test.mjs) and [browser journey](../tests/pulse.mjs).
