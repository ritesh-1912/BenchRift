# The Million Request Challenge

Open **Forge → 04 · The Million Request Challenge** or visit `#forge/traffic`. Nexa releases 100,000 concert tickets at 20:00. A million requests arrive in ten seconds. One person can make many requests, so request counts and ticket inventory are different things.

![The original sale with a growing queue during a server outage](rush-universe.png)

## Try five experiments

1. **The flood.** Turn on Fixed window. Cross the boundary. The first 100 requests arrive at 990 ms and the second 100 at 1,010 ms. Each group belongs to a different second. Both pass despite the 100 per second limit. Compare global and per-customer limits. Record your observation.
2. **Algorithms.** A token is permission to do one thing. Give each customer a jar, refill it over time, stop at its cap and spend one token on success. Ignore negative time if the clock moves backwards. Pick expressions to pass eight checks. The preview shows equivalent JavaScript. Only built-in operations execute. Run the worker and compare six policies on 100,000 attempts from 32 clients in 100 batches. Timing includes local loop overhead and varies by device. The leaky queue schedules work for later. GCRA keeps a planned arrival time instead of a list.
3. **Quotas.** Try 100 requests on each server. Independent servers grant 300 permits against a target of 100. Sticky routing normally keeps one account on one server but can grant a second allowance on failover. A shared atomic counter checks and spends together. Leases reserve shares of 34, 33 and 33. Lower demand on C to see stranded permits. Select a shared, leased or hybrid design, choose an outage response that limits access, disconnect the store and make the last claim atomic.
4. **Traffic jam.** Give ten slots to six clients. Compare arrival order with weighted fair scheduling. The latter considers both work cost and priority. Watch the share each fan receives. Turn on automation blocking, reserve payment capacity and limit intake. A bounded queue has a ceiling. Adaptive intake also follows the current service rate and adds up to 100 slots back every 100 ms during recovery.
5. **Final sale.** Save a fork and run the sale. Compare your score with Maya’s on the same wave. Pause or scrub the replay, select a node, then open the request passport for the first arrival in any class. Answer five questions and describe the cost of your decision to unlock the case study.

## Reproduce the result

Open Free play and paste a code in **Load settings**. Settings reproduce the policy. Choose Balanced for the reference wave. Blind shifts each traffic peak forward three seconds modulo ten. Progress, notes and benchmark evidence stay with the original campaign. The campaign uses IndexedDB when available. Free play is temporary.

| Design | Scenario | Peak admitted | Payment p95 | Drain |
| --- | --- | ---: | ---: | ---: |
| Original | `MR1-0-0-0-0-0-100-20-5000-2-0-0` | 823,500 | 31,300 ms | 42.9 s |
| Bounded | `MR1-4-3-4-4-1-100-20-5000-1-1-1` | 5,000 | 500 ms | 35.1 s |
| Maya | `MR1-4-3-4-4-2-100-20-5000-1-1-1` | 2,500 | 100 ms | 35.5 s |

Both protected runs finish 800,000 legitimate requests and 4,690 automated ones. They block the other 195,310. Payment p95 measures how long 95% of completed payments took. Compare it with the stricter requirement that 49,950 of all 50,000 payments finish within 500 ms.

## What the model counts

- The [replay](../src/forge/traffic/model.ts) groups work into 100 ms batches. It sends 400k browsing, 100k sign-in, 100k seat, 50k payment, 100k suggestion, 50k partner and 200k automated requests. Each class has one double-weight second. The database slows at 3 s and an API server fails at 4 s. Capacity falls from 25k to 14k and then 10k per second. Both recover at 8 s. The shared quota store is offline from 6 to 9 s.
- The short labs isolate concepts. The sale uses a simplified quota model. With protection enabled, five simulated automation clients share an allowance per tick equal to the selected rate times the quota lab’s reference result divided by 200, rounded up, with the selected burst added once. The reference uses 11 on C. The sale orders classes once per tick, then admits ready batches in class order. Round robin uses cumulative service and weighted fair uses the fraction completed with extra cost for noncritical traffic. These are batch approximations.
- Originals equal completed plus blocked plus waiting outside plus queued inside. Queue peak is sampled before processing. A retry keeps its place and identity. A 429 asks a sender to slow down. Once retries run out, the waiting room handles admission. The simulation prevents duplicate completion by construction. It does not process real charges or create network load.
- Winning requires an empty system before 60 seconds, no queue overflow, at least 190k blocked automated requests, every legitimate completion, the payment target and at least 95% fairness. At 20 s, Jain’s index compares the three browsing completion fractions. Equal nonzero fractions score 100% even if small, so the final completion gate matters.
- Unsafe runs score zero. Speed rewards lower payment p95, Fairness rewards even browsing progress, Resilience rewards a smaller peak queue and Efficiency rewards fewer retries. Balanced and Blind average these with a drain-time score. See [scoring](../src/forge/traffic/state.ts).
- Maya uses local rules. The [worker](../src/forge/traffic/bench.worker.ts) measures JavaScript. Service times are simulated. No keys, servers or paid APIs are required. Use Markdown or print for a readable report, JSON for detailed evidence and SVG for the diagram.

Run `npm test` for [acceptance checks](../tests/traffic-forge.test.mjs) and `npm run test:browser` for the [interactive path](../tests/traffic-forge.mjs). See [product requirements](../output/pdf/Benchrift-PRD.pdf) pages 88–89.
