# The Two Kings · Phase 3.15

Asha’s ₹4,999 order BR-1042 survived [The Overloaded Shard](overloaded-shard.md). Now two couriers are on their way to collect the same parcel. Can you stop the second dispatch while keeping the store open?

Open **Studio → The Two Kings** or go to **#studio/two-kings** on your local Benchrift site. The lab simulates the election, storage and courier service in a browser worker. No real orders leave the browser.

![The cluster at 3,975 ms. A and B are isolated from C, D and E. A still leads term 7 while C leads term 8.](two-kings.png)

## First investigation

1. Press **Start incident**. A is the leader. It sends a heartbeat every 100 ms to tell the other servers it is still there. A term is the number of an election round. The replay begins in term 7 with five voters.
2. At **3,000 ms**, a network partition cuts the links between A/B and C/D/E. Both sides keep running. It takes three of the five voters to form a **quorum**, the majority required here. Losing contact with three servers does not shrink that requirement.
3. Playback pauses at **3,975 ms**. Choose **Server A** under Viewpoint. A last heard from C before the split and still thinks it is a follower. Choose **Server C** and inspect A. A missed heartbeat alone cannot distinguish a crash from a broken link. The map uses the selected server’s last messages and fades reports older than 500 ms. Top counters always show the whole cluster.
4. Open **Election room**. C timed out at 3,225 ms and voted for itself. D and E replied, electing C at 3,275 ms. Expand a vote to read its reason. Each voter can grant one vote per term. A still claims leadership in an earlier term.
5. Choose **Next event**. At **4,000 ms**, A proposes Meera. In **Log**, select **Find assignment**. Its entry at position 34 has no majority. Yet the original policy allows the delivery service to dispatch on local approval.
6. Open **Customer**, then choose **Next event** again. At **4,200 ms**, C proposes Kabir and the store dispatches him too. Only Kabir’s assignment commits, at 4,325 ms. An election and a committed decision are separate steps.
7. Jump to **8,500 ms** on the incident timeline. Links return. A learns about term 8 and steps down at 8,550 ms. The old assignment disappears from A and B at 8,600 ms. **Customer** still shows two dispatches. Repairing a database cannot recall a courier.

## Can you change what happens?

Select **Majority → Run as B**. In this policy the courier service waits until an assignment is committed. A can reach only two voters. Kabir goes out once at 4,325 ms. The 125 ms wait after his proposal prevents a duplicate pickup.

Try **A · Original → Decision point → Resilient → Fork here into C**. A fork preserves the source run through the selected instant and changes the four protection switches on the next 25 ms step. Repeat at 4,000 ms. Meera has already left. The service blocks a second pickup, but the recovered database names Kabir. Compare **First courier** with **Agreed assignment** in the report. Use **Run as B** or **Run as C** to apply timing, cluster or fault changes from the start. Presets replace the draft. Switching branches changes the displayed evidence. **Use displayed settings** copies the displayed configuration to the draft.

Choose **Finish replay** to check the challenge. **Compare outcomes** uses the full 30 seconds of each branch, even when playback is paused. Print the comparison or export JSON with inputs, faults, votes, dispatch decisions, metrics and final logs. Save before leaving the lab.

## Five challenges

| Investigation | Initial result | Try this |
| --- | --- | --- |
| The Two Kings | Two couriers leave, even though the logs eventually agree. | Require a majority commit and dispatch once. |
| The Silent King | A crashes. The first replacement takes 1,075 ms. | Lower the minimum timeout to 300 ms with 300 ms of variation. Recovery takes 275 ms, within the 750 ms target. |
| The Endless Election | Identical deadlines cause repeated self-votes. Nobody wins. | Spread the deadlines over 300 ms. Elect a leader within one second. |
| The Forgotten History | B misses two batches and wins without a log check. All servers eventually agree, yet 20 committed orders disappear. | Reject outdated candidates. Revisit B’s ballot in term 8 and look for **Log behind**. |
| Black Friday · The Kingdom Falls | A partition, delayed command, crash and retries cause five dispatches. Majority approval alone still allows four. | **Resilient** admits one dispatch, blocks one stale command and suppresses two retries. |

A **fencing token** here is a leader’s term sent to the courier service. That service remembers the highest token it has seen and rejects older ones. A token cannot protect a service that never checks it or has yet to see a newer term. **Idempotency** means that repeating the same operation has the same effect as doing it once. The order ID lets the courier service recognize retries.

## Free play and Studio

- **Cluster** sets three to nine voters, heartbeat interval, one-way delay, loss and order rate. Try four voters split into two pairs. Neither side can commit new entries. Restore communication to continue.
- Drag voters to rearrange the map. A layout change never changes the model. Select a link to stage a cut or repair. The **Faults** panel provides a keyboard alternative and lets you block a single direction. Schedule up to 20 events at the playhead and run the draft. Healing restores links. Restart a crashed voter separately.
- Try an isolation, crash, one-second freeze, heartbeat delay, competing election, old command or retry. Workload and network edits start unscored free play. Select a preset to return to the guided scenario.
- In a valid Studio design, select **Database** or **Sharded database cluster** and open **Consensus Lab**. The simulator repeats one second of arrivals to that component for 25 seconds. **Save consensus policy** stores the voter count, timing and protections on the component. Normal Studio replay retains its aggregate capacity model. Branches, scheduled incidents and courier history stay in the lab.

## How to read the numbers

The default store offers 2,500 background orders in 100 ms batches over 25 seconds, followed by five seconds for recovery. The guided split commits 2,470. Thirty orders arrive during the interruption and never commit. **Lost orders** counts only previously committed orders missing from every surviving committed history. Neither safe nor unsafe dispatch in the first exercise loses any such orders. BR-1042 is tracked separately.

P95 is the time within which 95% of committed background orders completed. Check it alongside the number that committed. The interruption clock tracks time without a running leader connected both ways to a majority, before random drops. A replacement time starts at the scripted 3,000 ms incident. A dash means there was no subsequent winning ballot. Lag is the largest gap in committed positions, sampled every 100 ms.

## Engineering boundaries

The [worker model](../src/studio/consensus.ts) follows the election and commit principles in [Ongaro and Ousterhout’s Raft paper](https://raft.github.io/raft.pdf). A candidate must have a sufficiently recent log when the freshness check is enabled. A leader advances its commit point when a majority acknowledges an entry in its own term. Earlier entries in that prefix commit with it. The deliberately unsafe options demonstrate the consequences of skipping protection.

Each server retains its log, vote and term through a crash. The simulator uses deterministic timeout variation and packet loss, fixed membership per run and full log prefixes in place of incremental replication retries. It batches writes, routes background demand to the highest-term active leader and models the delivery service separately. Network pulses illustrate activity. The timeline, ballots and histories provide the evidence. This is a teaching model without production storage, disk benchmarks or real RPCs.

See the [scenario settings](../src/studio/council.ts), [model checks](../tests/kings.test.mjs) and [browser tests](../tests/kings.mjs).
