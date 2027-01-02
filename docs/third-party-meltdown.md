# The Third-Party Meltdown · LiveOps 06

Open **LiveOps → 06 · The Third-Party Meltdown** or visit `#liveops/meltdown`. The shift starts paused at 20:00:12, twelve seconds into a fifteen-minute sale. The providers, transactions, faults and commands are fictional. No financial service is contacted. The optional local DuckDB query joins 12,840 synthetic order and provider records.

![Control Tower showing the degraded primary provider](meltdown-tower.png)

## A guided recovery

1. In **Control Tower**, attach the complaint. Of 4,000 checkout attempts per second, 3,200 go to PayNova. It loses or delays 71.5% of responses. Nexa can confirm only 1,712 orders per second.
2. Select **PayNova**, trace it and switch to Blast radius. The opening policy generates 6,864 retries per second. In **Console**, run SQL. The historical batch contains 12,835 matching pairs and five exceptions.
3. In **Payments**, query each case. Confirm the lost response, reverse the extra capture, confirm the late webhook and phantom failure, then track the missing refund. Reconcile the opening batch. A tracked refund remains pending until settlement. A timeout alone never authorizes a new charge. Try the unsafe retry in a separate branch, then undo it.
4. In **Resilience**, compare immediate retries with spaced retries. Apply guardrails. Backoff spaces attempts, jitter spreads their timing and the budget caps the volume. A dedicated pool keeps slow payments away from other work.
5. Advance 30 seconds. The circuit breaker no longer admits normal PayNova traffic. It allows a limited set of recovery probes after each cooldown. With the original manual allocation, only 800 payments per second still go to backups.
6. In **Routing**, preview Adaptive. Shift over 30 seconds and advance 30 seconds. SwiftPay takes 2,400 new requests per second and LedgerPay takes 1,600. Wallets stay off LedgerPay. The modeled fee is 2.10% and P95 is 320 ms. Both backups are full. There is no spare capacity.
7. In **Fallbacks**, hold uncertain payments, select secondary fraud assessment and choose an alternative for every other service. Inspect Customer view. Inject a ShipGrid failure in Control Tower, compare the effect with and without a shipping fallback, then clear the extra fault.
8. In **Game Day**, run all ten and replay the worst minute. Black Friday offers 20,000 checkouts per second. A safe run holds 16,000 per second. Passing the exercise means protecting capacity and payment integrity even when demand exceeds throughput.

## Model and limits

- The impact meter uses ₹300 per order. Values show confirmed and at-risk volume per second, not realized losses. The five investigation cases are a separate historical batch. The simulation uses aggregate rates and a latency estimate based on provider P95 values and configured deadlines.
- Retries consume capacity in the pool pressure model. They never count as new purchases. The queue is capped at the selected depth. Backoff and jitter use deterministic multipliers. Each Game Day replay represents a minute at a fixed stress level. The comparison uses the opening policy under the same fault.
- The eight missions award 75, 100, 150, 125, 125, 175, 150 and 100 points. The live routing target requires at least 98% checkout success, P95 below two seconds, average fee at most 2.2%, a completed rollout and no overload or unsupported payments. The mixed test requires safe retry limits, dedicated capacity, adaptive routing, all fallback paths and at least 98% of available backup throughput per scenario. A duplicate exposure blocks full credit.
- Independent adds a shipping outage, delayed callbacks and periodic demand spikes. Nightmare also loses fraud and email services and includes false primary recovery between T+150 and T+190. These timings and weights are teaching assumptions.
- **Review** saves one local comparison and exports JSON, Markdown or SVG. Replay imports are limited to 600 ordered actions. Acting after rewind replaces future decisions. Changing difficulty resets the current shift. Save a comparison or export JSON first.
