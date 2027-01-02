# The Day Time Broke · LiveOps 05

Open **LiveOps → 05 · The Day Time Broke** or visit `#liveops/time`. The clock starts paused at 23:47:30 UTC, 30 seconds into a 13-minute shift. All dates, customers, servers and commands are simulated. The optional DuckDB audit runs real SQL on six fictional rows. No system clock, external time source or production service is accessed.

![Time Observatory with twelve servers](time-observatory.png)

## A guided recovery

1. In **Customers**, attach the login case. The validator thinks a 20-second-old token is about 472 seconds old. Preview a synchronized clock and try the other five journeys. These sliders never change the fleet.
2. In **Events**, compare wall time with corrected time. Payments is 252 seconds behind at opening. Subtracting the sampled error puts the capture at T+14, after the order at T+8. The Console SQL audit performs the same subtraction.
3. In **Observatory**, select and measure Auth, Orders, Payments, Cart, Sale and Leases. Clock lanes show how far each clock is from the reference. A difference at an instant is skew. The change in that difference over time is drift.
4. In **Events**, use arrows or drag rows. Try IDs 1, 2, 3, 6, 4, 5 and check the order. Moving cart clearing after the receipt also works. Its only prerequisite is order creation. A Lamport counter respects dependencies. Vector counters also show when neither event depends on the other. The replay uses known opening offsets. Real measurements have uncertainty.
5. Run **chronyc sources** in **Console**. The primary is unreachable. The secondary disagrees with three independent peers. In **Recovery**, choose **Lost time source** and **Independent peers**.
6. Choose **Drain and restore**. Execute for Auth and Orders, then advance 30 seconds. Repeat for Payments and Cart, then Sale and Leases. At T+120 the fleet should be aligned. A direct step while serving jumps the clock and costs safety points. Slewing gradually changes the offset. The code experiment shows why an elapsed timer keeps working when a wall clock moves backwards.
7. In **Customers**, run all six verification checks. Independent and Nightmare require verification before midnight. Nightmare adds an incorrect Ledger clock. Guided permits late verification.
8. In **Time Machine**, load the resilient policy and run mixed faults. Select a bar and move the replay slider. Compare the single-source baseline with your policy. Open **Review** to save a comparison or export JSON, Markdown or SVG.

## What the numbers mean

- The simulation adds 0.002 seconds of error per simulated second to each drifting node. Slew removes roughly 0.5 seconds per second. These exaggerated rates make movement visible. Isolated repair takes 30 seconds and consumes one of two spare slots.
- Login loses 38.6 percentage points while Auth is out of sync. Each other affected clock costs checkout 5.04 points. These are illustrative weights. The opening guided run has 61.4% login and 74.8% checkout success.
- The annual experiment schedules 33 faults starting on day 7, eleven days apart. Three diverse sources shield four fault types. Exposed offsets above two seconds cost four rejected sessions per second until isolation or recovery. The worst day maximizes rejected sessions plus 20 per duplicate job plus ordering errors. The resilient preset still rejects 2,040 sessions during detection. The baseline rejects 57,600.
- The eight missions award 75, 100, 125, 150, 125, 200, 125 and 100 points respectively. A passing annual test requires the mixed scenario, three or more diverse sources, polling at most every 30 seconds, threshold at most two seconds, alerts, isolation, adaptive correction, logical or combined ordering and monotonic duration measurement. These are teaching thresholds.
- The browser stores the current run and one comparison. A replay contains difficulty, simulated second and up to 600 actions. Acting after rewind replaces later actions. Changing difficulty resets the run. Save a comparison or export JSON first.
