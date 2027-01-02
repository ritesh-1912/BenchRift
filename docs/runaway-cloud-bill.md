# The Runaway Cloud Bill · LiveOps 07

Open **LiveOps → 07 · The Runaway Cloud Bill** or visit `#liveops/finops`. FinOps means engineering and finance working together to understand what a service costs and what customers get for that spending. All prices, exchange rates and incidents here are fictional. No cloud account, external pricing feed or paid service is used.

![Cloud Cost Command Center](finops-overview.png)

## A guided recovery

1. Acknowledge the anomaly. Nexa has accrued ₹3,20,000. The 30-day forecast is ₹48,00,000 if current usage continues. A change can lower future spending without undoing money already spent. The ₹3 lakh target applies to the forward run rate.
2. Use **Detective** to attach all six findings. Logging adds ₹14.4 lakh, cross-region traffic ₹10.8 lakh, workers ₹8.64 lakh, compute ₹5.76 lakh, storage ₹3.6 lakh and databases ₹2.8 lakh. Together they add ₹46 lakh to the ₹2 lakh baseline. Sample debug output separately from required audit records.
3. In **Resources**, inspect a resource and fill missing tags from the directory. Guided starts with 42 unassigned resources. The opening SQL sample in **Console** stays fixed for comparison. Run **Audit totals** to verify 248 resources × 420 line items = 104,160 entries and ₹48 lakh. The worker generates data when you run a query.
4. In **Optimize**, load the balanced draft. Keep 1% of debug output for 30 days, aggregate analytics locally and move repeated failures to a dead-letter queue. That queue holds failed work for investigation. Archive verified waste while keeping recovery snapshots and a standby database.
5. Run both peak and spot interruption tests. Spot capacity can disappear, so the balanced fleet keeps a guaranteed core. Apply gradually and advance 30 seconds. The new cohort reaches 10%, 50% and 100% at ten-second intervals. Peak reserve is 50% in Guided. The live forecast reaches ₹2,69,760. The 30-day reduction is ₹45,30,240 or 94.38%.
6. Select a component in **Cost X-Ray**. Compare opening and live cost per successful order. At one million orders this falls from ₹4.80 to ₹0.26976. The transfer link contributes once to the total.
7. In **CFO Review**, defend tested capacity and recovery coverage. A standby can take over when the primary fails. Backups preserve historical data. The two solve different problems.
8. In **Autopilot**, load safe controls and run 365 days. Replay December and scrub past day 7. Combined anomalies leave ₹1,43,000 of extra cost alongside ₹2,78,752 in base usage. The guided year totals ₹35,11,540 and exceeds budget once. Open **Review** to save a comparison and export the incident.

## How to interpret the model

- Monthly compute pricing uses normal vCPU, maximum fleet capacity, an oversized-fleet surcharge and the purchase model. The load tests estimate peak vCPU, latency and service availability. They do not benchmark real infrastructure. The spot test removes 80% of spot-only capacity or 5% of mixed capacity.
- Costs are allocated evenly within each service, with remaining rupees distributed one at a time. The historical SQL sample uses the guided opening ownership map. Resource CSV reflects live assignments. Values are computed in INR. Display conversions use illustrative rates of ₹85 per USD and ₹92 per EUR.
- For each calendar month, the annual engine adds an incident charge on day 7. Detection and owner notification alone retain 55% of the anomaly. A matching response reduces it to 6%, or 22% for December. The annual projection differs from multiplying a 30-day run rate by twelve. With a balanced fleet and no controls, February costs ₹2,97,776 and eleven other months exceed budget.
- Independent and Nightmare raise peak demand and incident costs. Posted billing lags by 60 or 120 simulated seconds. Nightmare also adds ownership gaps. The shift spans 30 minutes, with a rewind slider and a 600-action replay limit. Acting after rewind replaces later decisions. Save a comparison or export JSON before switching difficulty.
- The missions award 75, 125, 100, 125, 150, 150, 125 and 150 points. Test both loads on the applied configuration, preserve 25% reserve, keep P95 at or below 250 ms and availability at or above 99.95%. Losing protected data blocks a perfect score even if a cheaper plan is later applied. Rewind before the destructive action to recover.
