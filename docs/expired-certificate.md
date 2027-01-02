# The Expired Certificate · LiveOps 04

Open **LiveOps → 04 · The Expired Certificate** or visit `#liveops/tls`. Everything happens locally. The terminal returns simulated results for five exact commands. The optional DuckDB query runs real SQL over six fictional endpoint records.

![Connection Journey showing the failure before HTTP](tls-journey.png)

## Walk through a recovery

1. Open **Journey**. Rewind to **Before expiry** and advance 30 seconds. Compare a fresh connection with a reused one. A socket established before midnight already completed its handshake. Return to a fresh Mumbai connection with an accurate clock and click **Validation**. No HTTP request reaches checkout on that failed path.
2. In **Vault**, inspect the served certificate. A certificate connects a name to a public key. A browser checks the name, the time and a chain of issuers it trusts. Try shop.nexa.example and a.shop.nexa.example. A single wildcard covers one label.
3. In **DNS**, compare the worker and public records. The public zone is the live address book. The renewal worker still writes to the retired one. The old certificate reaches midnight without a replacement.
4. In **Renewal**, confirm the diagnosis, choose **Current zone**, publish the proof and advance 30 seconds. Issue the certificate. Nightmare needs 60 seconds. HTTP-01 offers a second path using a separate public file handler after five seconds.
5. In **Vault**, stage and activate a renewed bundle on Mumbai A. Check that its status changes and success rises by 20 percentage points. Repeat for Mumbai B and both Singapore endpoints. Frankfurt already works. A wrong key blocks activation. A missing intermediate can go live and break trust.
6. Probe all three regions after the last change. Advance 30 seconds. New deployments and route changes reset verification. Finish before T+900 or rewind to give yourself more time.
7. In **Time Machine**, set daily checks and a batch of one, enable verification, monitoring and paging, keep the default retry settings and run a DNS outage. Compare the result with a seven-day lead and a failed rollout. This separate annual model assumes a working renewal configuration and a 90-day lifetime. Its thresholds are teaching assumptions.
8. In **Review**, post a simulated update and export the report. Save a comparison before changing course. Acting after a rewind discards later actions. Difficulty changes reset the active run. Replay files contain mode, second and up to 500 actions.

## Try a misleading recovery

At T+140 send Mumbai to Frankfurt. Resolver A refreshes at 180 and B at 240. Both together send 716 requests per second to a region that can handle 450. TLS reaches 71.6% but only 45% complete checkout. Lowering the DNS lifetime affects the next answer. Restore local routes and wait for both caches to refresh before verification.

## Review rubric

Journey 100, DNS 100, certificate inspection 150, diagnosis 100, secure fleet 200, regional observation 100, validated renewal and annual fault test 150, monitoring and communication 100. A perfect run requires all eight missions. No bypass or real external service is available.
