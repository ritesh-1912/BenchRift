# The Viral Post

Aarav uploads a stadium photo at 20:00. Five minutes later Kabir reposts it to ten million followers. At 20:40 Aarav changes the audience to followers only. At 20:45 he deletes it. **Can an old repost still show the photo?**

Open **Architect → Social Media → Start guided replay**. Ripple starts with an overloaded design. Pick a prediction, change one setting and check what happened. Use **Plans → Use Intelligent Hybrid** at any point to examine a working design.

![Ripple with a custom brief option, six communities and three plans](ripple.png)

## Read the network

Press **Play**, drag the time slider or choose an event. Pick a community to see when it first encountered the post. Try the **Delivery lag** layer at the celebrity repost. A queued reference is a small pointer to a post that a worker still has to put into a feed. Workers can process many pointers in one batch.

![The network at 20:15, with match fans selected](viral-post.png)

The clock covers one hour in five-second intervals. Dots represent groups. The model estimates traffic for 50 million registered accounts, 10 million active readers and 100,000 background posts. It adds the original photo and celebrity repost as special delivery events. The graph uses illustrative audience shares and arrival times. The timeline and counters are estimates. Only the SQL lab runs real database queries.

## Solve the five missions

A prediction gives you a starting point. You can change your mind after seeing the result. Run the matching experiment in **SQL lab**, choose **Back to mission**, then **Verify mission**. The score shows which goals a design meets. The recorded count tracks which investigations you have completed.

| Mission | Experiment | Evidence |
| --- | --- | --- |
| The Celebrity Problem | In **Distribution**, compare Push, Pull and Hybrid. Push prepares a feed ahead of time. Pull assembles it when someone reads. Hybrid switches to pull for large accounts. | **Run feed** joins follows to posts. Account 101 sees #482 before #481. |
| The Millionth Like | In **Counters**, retry the same like. Split a busy counter into eight smaller ones and keep an event until it has been processed. | **Run reaction** submits the same pair of account and post IDs twice. A unique database key leaves one stored row. |
| The Invisible Creator | In **Ranking**, compare Popularity with Hybrid. Rotate creators and open the score breakdown. | **Run trending** weighs likes by post age. A newer post can beat one with more likes. |
| The Post That Wouldn’t Disappear | In **Privacy**, compare database-only deletion with Guard + purge. Probe at zero seconds and again after cleanup. | **Run privacy** leaves #482 in a cached list. Checking the current post first returns no content after revocation. |
| The Viral Post | Check all nine targets, compare designs in **Battle** and defend the cost in **Journal**. | Record the first four missions with verified SQL, then verify the final design on the original hour. |

**Why the cutoff matters.** With the starter settings, pushing every update creates 260,002,400 feed writes. The reference hybrid pushes to active readers for smaller accounts and fetches celebrity posts on read. It creates 50,000,480 writes. The saving comes from both changes. Turn off **Active followers only** to isolate the cutoff and watch the count rise to 250,002,400.

## Try the feed yourself

In **Feed**, write a caption, attach a local PNG, JPEG or WebP up to 4 MB and publish. Switch accounts, reply, bookmark, repost or send a reference through the Orbit preview. Select a step in **Post X-Ray** to inspect the service behind the action. Try changing the original post to **Only me**, then return to the other account and check its bookmarks.

![Practice feed with account switcher and Post X-Ray](ripple-feed.png)

**Graph** follows connections in two ways. Breadth-first search visits everyone one step away before going farther. Depth-first search follows one path until it runs out. Both remember who they visited so a loop cannot trap them. Try blocking someone, then run the search again.

**Ranking** separates likes, age, relationships, interests and topic variety. The first five slots on Riya’s original feed must cover at least four creators, three topics and two posts from accounts under 10,000 followers. This is a small test of exposure. It cannot establish fairness for every user.

![Ranking Studio breaks each post score into contributions](ripple-ranking.png)

**Privacy** separates two questions. May this reader see the photo right now? How long does clearing old references take? With six cleanup workers, the reference design denies unauthorized requests immediately and finishes clearing six locations in 33 simulated seconds. A screenshot saved outside Ripple is beyond this model.

![Six locations retain old pointers while reads are blocked](ripple-privacy.png)

## Break it, recover and compare

Open **Architecture**. Combine **Cache failure** with **Alert outage**. At 20:15, check the current feed delay and the alert queue. Choose **Clear faults** and compare. Practice failures leave the scored replay unchanged. **Creator** shows how many people the post reached and how reactions changed over time.

In **Battle**, compare two networks under the same workload. Try a sports final, a regional outage and mass deletion. Return to **Viral post** before using the table below. **P95** is the time within which 95 out of 100 requests finish. Lower is better.

| Design | Credits | Feed P95 | Publish P95 | Cleanup | Missions passed |
| --- | ---: | ---: | ---: | ---: | ---: |
| Economy | 1,259 | 4,687 ms | 717 ms | 300 s | 2/5 |
| Performance | 5,950 | 111 ms | 1,622 ms | 49 s | 0/5 |
| Intelligent Hybrid | 4,792 | 201 ms | 119 ms | 33 s | 5/5 |
| Tested variant | 3,806 | 280 ms | 171 ms | 49 s | 5/5 |

Start from Intelligent Hybrid and select **Search cheaper variants**. A background worker checks up to 36 combinations on the reference hour. The cheaper design saves 986 simulated credits. It has only 20 ms of room before crossing the 300 ms feed target. Would you still choose it for a sports final? Apply the variant and test **My design**.

![Battle compares two plans and shows the cheaper tested variant](ripple-battle.png)

Finish with **Defend design**. Use the five interview questions to explain your choices and export Markdown or JSON. The browser saves the design, recent edits, SQL evidence and notes. Practice feed changes, photos and sample conversations reset when you leave or reload the project. Anything you type into the journal itself is part of your report.

## How it stays fast and free

- The [replay engine](../src/domains/social/model.ts) computes 721 time samples for a design. Scrubbing reads a sample directly. It never creates millions of browser objects.
- The [feed](../src/domains/social/feed.ts) runs on fictional accounts. Its practice actions stay separate from the repeatable reference experiment. The [SQL exercises](../src/domains/social/sql.ts) use small fixed tables in DuckDB-Wasm.
- The [screen loader](../src/screen.tsx) fetches a view on demand. The gallery reads only the save formats present on this device. Rapid design changes are saved together, with a final save on navigation.
- Standard Maya, simulations, SQL and reports run locally without a key or subscription. The optional on-device language model requires a separate download and a compatible browser. Benchrift tests any suggested plan before recommending it.

To reproduce the app measurements run `npm run build` and then `node tests/performance.mjs --social` with Chrome installed. [Logic tests](../tests/ripple.test.mjs) check the replay and privacy rules. [Browser tests](../tests/ripple.mjs) cover the full guided journey.
