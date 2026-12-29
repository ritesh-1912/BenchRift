# Benchrift Architect · The Blank Canvas Challenge

A concert goes on sale tomorrow. A million fans will visit in ten seconds. The team has 600 steady credits, and two buyers must never leave with the same seat. Where would you put the money?

Open **Architect → Ticket Booking** from Benchrift. If you're running the development server on the default port, [start here](http://127.0.0.1:5173/#architect/tickets). The guided challenge and editor run on your device without an account, model download or paid API.

![Architect home with the guided sale, an empty canvas option and a box for a custom brief](architect.png)

## 1. Turn an idea into numbers

Choose **Start challenge**. Before you generate anything, estimate how many reads arrive each second. Each fan looks at the seat list once. Divide 1,000,000 fans by 10 seconds to get 100,000 reads per second. Add 5,000 attempts to write bookings. The API pool has to process 105,000 requests per second.

Check the requirements. P95 is the time by which 95% of successful reads finish. The target is 300 milliseconds. The service should recover within 15 seconds. Unpaid holds expire after five minutes. The 20,000 seats describe the sale. The simulator models the peak traffic and one contested seat, so the write count doesn't tell you how many tickets will sell.

Other starting points are available.

- **Describe your own ticket service** accepts a short ticket brief. Try “Build a concert booking app for 250k fans under 400 credits.” Maya asks about the arrival window and writes. Choose ten seconds and compare the result with the guided brief. The parser understands common numbers and units. Check every field before generating. Unsupported domains and conflicting amounts are flagged.
- **Start from scratch** opens the contract and then an empty drawing board. Add Client, API server, Database and Response. Connect each output to the next input, then preview the edits. The editor shows which connections are missing.

Numbers you change are confirmed. The form distinguishes assumed settings, missing inputs and calculated traffic. Changing the guided targets starts practice. For safe failover the standby needs eight seconds to catch up and four seconds to switch. A five-second deadline conflicts with those rules.

## 2. Watch a design take shape

Keep **Cached reads** for this walkthrough. Click **Generate architecture**. Pause by selecting a service, replay from the beginning or jump to the first complete proposal. The stage buttons work even while paused.

![Fifth checkpoint with the database selected and its steady cost and traffic visible](blank-canvas.png)

| Version | What Maya adds | Why it matters | Steady cost | Checks |
| --- | --- | --- | ---: | ---: |
| V1 | A single API and a database | Follow a request from the customer to the response | 40 | 1/10 |
| V2 | 75 copies of the API | Split work evenly across servers | 410 | 1/10 |
| V3 | Read cache and three storage partitions | Answer frequent reads from a fast copy | 525 | 4/10 |
| V4 | Exclusive claims and safe payment retries | Preserve the first valid booking and reuse its receipt | 525 | 6/10 |
| V5 | Verified standby and temporary scaling | Check that a backup is ready before switching | 655 | 7/10 |

The API pool starts at about 70% usage. One copy handles 2,000 requests each second, so 70% is 1,400. Divide 105,000 by 1,400 and you get 75 copies. The simulator treats the pool as one group. It assumes an even split and instant scaling.

Switch the map overlay to **Cost**, **Traffic** or **Risk**. Select the cache, then **Simulate removal**. Without that shortcut, many more reads reach storage. Removing a required component can leave missing connections. Benchrift blocks an incomplete proposal until you repair the graph in **Edit**. The diagram scrolls on narrow screens. **Focus canvas** hides the side panels.

## 3. Question a recommendation

The database is full at opening. At 90% hits, it receives 10,000 missed reads plus 5,000 writes. At the 85% stress ceiling it gets 15,000 missed reads and the same 5,000 writes. Three partitions serve only 15,000 operations per second. The excess is 5,000 operations per second.

1. Open **Verify design** at V5. Predict which service will drop work first. Try a regional failure, double reads or a 20% budget cut. Changed targets can be kept as a separate practice branch.
2. Open **Find alternatives**. The background search compares 854 combinations of server count, partition count and scaling. Five fit the original budget and pass the technical checks.
3. Choose **Preview 600 credits**. Select **Challenge Maya** to inspect both designs under the same workload. Compare a higher cache hit rate. The stress ceiling still applies.
4. Reject the change to partitions. The working proposal falls to 8/10. Reject the proposal, preview 600 again, write a reason for your decision and apply it.
5. Verify the new version. Use the comparison selector to test an earlier version against the same targets.

![The proposed change from 75 to 57 copies and from three to four partitions](architect-comparison.png)

Removing 18 API copies saves 90 credits. A fourth partition costs 35. The result costs **600 steady credits**, finishes 95% of successful opening reads within **175 ms** and passes **10/10 modeled checks**. A five-minute burst raises the modeled total to **742 credits**. The steady budget excludes temporary capacity. The figures are fictional, and a lower hit rate can still overload the fourth partition.

The cheaper 580-credit option also passes. It leaves about 0.9% spare capacity at the busiest opening service. The extra 20 credits in the balanced design bring that margin to 7.9%. Which would you choose?

## 4. Edit with words or a diagram

Try one change at a time in **Ask Architect**. These local commands cover a limited set of operations.

| Example | What to expect |
| --- | --- |
| Add another partition | Preview one more piece of database capacity |
| Set 57 servers | Set the size of the pool |
| Set cache hits to 84% | Change the opening hit rate |
| Remove cache | Reconnect reads to storage |
| Protect payments | Enable receipt reuse |
| Add a standby | Enable verified regional recovery |
| Double reads | Test a changed workload |
| Reduce cost by 20% | Lower the steady target and test a practice branch |
| Explain simply | Explain the selected component |
| Undo | Return to the parent version |

**Apply changes** and **Create fork** both preserve the parent. A fork labels an alternative in the journal. Pending edits and previews are temporary. Commit your change before leaving the editor. All committed versions remain available from the timeline and journal.

## 5. Prove one claim with a database

Open **Test** and choose **Run SQL check**. Two local DuckDB connections read the same available seat, H12. Asha tries to claim it first. Dev tries next. A unique rule rejects Dev's duplicate claim. After five simulated minutes, the unpaid hold expires.

Repeat on V3, before the protection was added. Compare the two claims with the protected result. Evidence belongs to the tested version. A new branch needs its own SQL run. This is a controlled database experiment. The million-fan workload, outages, latency and budgets remain simulations.

## 6. Defend the design and keep your work

After verifying all ten checks on a version, open **Defend**. Explain sizing, storage, seat ownership, retries, recovery, budget and monitoring. Use the evidence beside each question. A good explanation includes an unresolved risk, such as the database reaching full capacity at 85% hits.

The journal reports two separate scores. Design health uses the 95 points [Architecture Review](600-credit-challenge.md) can assess. Trace coverage remains unknown. The learning score awards up to 100 points for confirmed requirements, an estimate and prediction, a documented comparison, tested protections, failure handling, budget and defense coverage. Recorded explanations count at 12 characters. A human should judge the reasoning.

- **Journal** restores any version. The selected path shows how you reached it. Undo keeps alternatives.
- **Download journal** creates Markdown. **Export JSON** includes versions, settings, notes, answers, SQL evidence and results. **Print / PDF** creates a readable report. Architect reopens saved browser projects. The JSON export is a record, with no Architect import UI in this release.
- **Open Review** saves a full design copy and its targets in Review. **Open Studio** sends the graph to the editor under Studio's workload. Specialized incident policies stay outside Architect's model.
- Browser storage is local to the current site and browser profile. Export before clearing it. Avoid sensitive information in prompts and answers.

## Optional local AI

Standard Maya parses the supported commands and builds diagrams with local rules. Open Maya settings and opt into the model on a compatible device for **Suggest with AI** and defense follow-ups. The initial model download is about 300 MB. No paid API is involved.

The model can suggest one of two read paths. Benchrift builds and simulates both, checks the cost and keeps your selection when the recommendation is over budget. For the guided brief, direct reads cost 1,240 credits and pass nine checks. The initial cached route costs 655 and passes seven. Check the trade-off before accepting any suggestion. Generated questions can be wrong and never change a score.

## Follow the implementation

1. [The brief](../src/architect/Brief.tsx) collects inputs. [The planner](../src/architect/planner.ts) parses quantities, checks limits, sizes the fleet and creates connected graphs.
2. [The workspace](../src/architect/Architect.tsx) replays checkpoints. [Experiments](../src/architect/Experiments.tsx) connects Studio editing with the existing search worker and verification model.
3. [The journey](../src/architect/journey.ts) tracks parent versions and learning evidence. [The library](../src/architect/library.ts) validates local saves. [The journal](../src/architect/Journal.tsx) handles defense and export.
4. [Planner tests](../tests/architect.test.mjs) check the arithmetic and branch rules. [Browser tests](../tests/architect.mjs) exercise the complete challenge. The separate [local model test](../tests/maya-local.mjs) opts into the download.
