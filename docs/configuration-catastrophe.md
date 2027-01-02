# The Configuration Catastrophe

**LiveOps 10 · INC-1059 · Phase 3.59**

Open **LiveOps → 10 · The Configuration Catastrophe** or visit `#liveops/config`. Start in Guided mode with playback paused. The top clock advances the incident. Making a decision after rewinding replaces later decisions.

![Five regions show checkout failures after v43 reached production](config-map.png)

## Why rollback can be misleading

The central service records which version servers should run. Each server also has a local copy. A server may be disconnected, may cache old settings or may apply a regional rule after reading the global one. You need to verify both the version and the settings that actually win.

## Reproduce the guided incident

1. **Blast radius.** Click Mumbai and select a server. The application has been unchanged for six hours. Configuration v43 arrived one minute before the alert. Out of 10 million modeled customers, 5.88 million could fail checkout.
2. **X-Ray.** Select the timeout change from 3,000 to 300 ms, the checkout switch and the jump from 1% to 100%. The last active layer wins. Test the three edits separately in the isolated preview.
3. **Journey.** Record a trace for customer 48291. Their payment takes 840 ms against a 300 ms deadline. The same ID keeps its rollout bucket on retries. Region filters can still change eligibility.
4. **Flags.** Choose **Reduce to 1%**. Estimated failures fall to 58,800. Try the edge kill switch on a separate run. Lift it before verification.
5. **Delivery.** Roll back to v42 and advance 30 seconds. Run the five DuckDB audits. Only 40 servers acknowledge v42. Mumbai still applies its local 300 ms value, so 80 servers differ from the clean baseline. Try verifying now in Journey. The simulator should block you even though the default customer's checkout works.
6. **Repair the fleet.** Clear Mumbai, refresh Singapore, repair and refresh London, then repair and refresh Virginia. Frankfurt already received the update. Check that the SQL version count is 100 on v42. Return to Journey and verify all regions.
7. **Release.** Start the employee canary. A canary is a small group that receives a change first. Turn on **Slow payments** and observe one window. Automatic rollback returns checkout to v42. Turn off slow payments and start again. Observe each group for 60 seconds before advancing through 1%, 5%, 10%, 25%, 50% and 100%. Observe the final group too. With the deliberate failure, the final time is T+510 seconds. Without it, the time is T+450.
8. **Game Day.** Enable all ten safeguards and run all drills with default release and push settings. In **Test a proposed configuration**, inspect the rejection reasons. Try the draft below and simulate approval. In Review expect 1,000 points. Save a comparison before changing the plan.

~~~json
{"timeoutMs":3000,"rollout":1,"environment":"production","paymentReady":true}
~~~

## Experiments

- Switch to polling before rolling back. Increase its interval to 60 seconds and compare the fleet after 30 seconds.
- Apply an emergency timeout in Mumbai. Notice how restoring customer service can leave a configuration difference.
- In Playground try 100 million customers and 2,000 servers. Pin a result, vary delay and delivery failures, then compare. The playground is independent of the scored replay and resets when you leave its tab.
- Independent uses eight regions and 500 servers. Nightmare uses twelve regions and 2,000 servers. Look for more local overrides and offline clients.

## Evidence and limits

DuckDB-Wasm queries temporary rows expanded from the simulated fleet. SQL snapshots are stamped with incident time. Rerun after repairs. SQL reports the server configuration baseline. The v44 canary uses a separate release switch over synchronized v42 servers.

Customer totals use aggregate estimates. Individual traces use repeatable ID buckets and a separate payment latency assignment. The affected estimate assumes 58.8% of exposed v43 requests exceed 300 ms. Value at risk assumes ₹5 per affected customer. The stable path has no incident failures in the fleet view. The release comparison separately gives illustrative background error rates. A repaired global release models 0.03% errors, within the default 1% limit.

Only new checkout influences incident outcomes. Other flags provide context. The ten drills evaluate safety rules against synthetic faults. Maya uses local hints. No live customers, configuration service or paid API are involved.

Run `npm test` for [engine tests](../tests/config-live.test.mjs). The [Chrome walkthrough](../tests/config-live.mjs) covers SQL, rollback, repair, canary failure, global release and replay.
