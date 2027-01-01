# Forge · The Cache That Lied

Open **Forge → 03 · The Cache That Lied**, or visit `#forge/truth`. Anaya cancelled a ₹4,999 festival ticket. The database confirms the cancellation while the venue still admits her. The incident runs locally without an account, an external broker or a paid model.

![The Truth Map at the original scanner decision](truth-map.png)

## 1. The Ghost Ticket

The incident opens at 130 ms. In [Five screens](truth-screens.png), pick Mobile and follow its request. Compare it with Desktop, Support, Scanner and Booking. Use Final audit to include all five reads. Freshness distinguishes the three cache hits from the one fresh hit. Two old answers include one unsafe admission. The API and edge are different copies.

Inspect the API cache and move the event cursor. At 30 ms the authoritative database commits v43 and updates Redis. At 40 ms the original service merely reads the API entry. Replace `cache.get(id)` with `cache.delete(id)` and enable **Read your writes**. The simulation also records a separate minimum version when the copy is invalidated. The owner's next read verifies against the database. A TTL sets the maximum lifetime of a copy in this lab. It cannot guarantee immediate correctness.

## 2. The Race Against Time

[Read A](truth-race.png) began at 10 ms and captured v42. Its reply normally arrives at 80 ms. Select **Reject old fills from here** and **Fork here** on that reply. Compare the original and fork. Earlier events stay identical. A blocked write may leave the same customer outcome because owner verification already protects Anaya.

Choose **Check version** to apply the guarded write throughout the replay. This operation compares the incoming version with both the minimum and the current copy before writing. Move the reply slider. At 25 ms the answer is still current. At 40 ms the simulator processes invalidation first. The minimum survives deletion and expiry.

## 3. The Message That Never Arrived

Open the [event inbox](truth-delivery.png). Toggle one or more of seven faults. The original loses the cancellation. Try a publisher failure, then choose Final audit. Enable the five delivery controls.

- **Transactional outbox** records a pending notification alongside a successful update.
- **Acknowledgement** confirms processing. Repeated copies of the same event leave the value unchanged.
- **Retry** resends failed work. A successful retry can recover an isolated lost message.
- **Dead-letter queue** parks failed deliveries for replay when links recover at 500 ms.
- **Reconciliation** compares every layer with the database at 520 ms. It cannot erase an earlier unsafe decision.

Choose **Guarded update** and **Run local proof**. DuckDB-Wasm creates 10,000 synthetic tickets in a disposable worker and applies the version-checked cancellation twice. Exactly one row must change to v43. A second worker uses a real JavaScript Map to reject 10,000 stale fills, refresh the records and check expiry at the TTL boundary. It deliberately delivers the old values after invalidation. Each timing is one local sample, separate from the ticket replay. The drill allows only recognized repairs and never interprets editor text as a program.

## 4. Five Screens, Five Truths

Enable authoritative verification and an atomic claim. The latter permits only one successful admission for a valid ticket. Disconnect the venue edge. Try **Wait and recheck**, which defers the decision. **Manual verification** assumes independent access to current records and adequate staffing. Rejecting everyone strands legitimate fans. Trusting the cached ticket risks unsafe entry.

## 5. The Night of a Million Tickets

The [festival](truth-festival.png) models one million scans in minute groups from 17:00 to 20:00. Ticket fault switches affect the single-ticket investigation. The festival uses a fixed sequence so you can compare designs against the same pressure. Use 100% public traffic, set public TTL to 30 seconds and run the full festival. Scrubbing alone does not count as completion.

| Modeled outcome | Original | Wait and recheck, TTL 30 s |
| --- | ---: | ---: |
| Public cache hits | 98.36% | 96.77% |
| Invalid admissions | 29,995 | 0 |
| Duplicate admissions | 1,920 | 0 |
| Incorrect charges | 450 | 0 |
| Owner violations | 2,985 | 0 |
| Peak database reads/s | 27 | 1,133 |
| API P95 | 125 ms | 125 ms |

The repaired design admits all 970,005 valid fans. At 19:45, 814,800 are still queued. Caches converge in 10 simulated seconds, while the admission queue takes until 20:00 to drain. API P95 includes a fast reply asking a fan to wait. It does not measure time spent in line.

Public hit fraction is estimated as TTL divided by TTL plus one. The promotion affects 15% of cached public reads for up to the TTL, capped at 15 seconds with reconciliation. API latency uses modeled request classes. A minute above 1,200 database reads/s is classified as overloaded. Disabling public caching with the other protections unchanged raises peak demand to 1,908 reads/s. No actual ticket, price, refund, payment or entry is modified.

## Review and share

Use Maya's five local modes to diagnose a failed check, compare the reference design and prepare for the interview. Answer all five questions and write a self-reviewed explanation of at least 40 characters. Resolve the incident and [export the case study](truth-report.png) as Markdown, JSON or SVG, or print it to PDF. JSON contains the event history, fork and local evidence.

**Generate code** creates a CT1 scenario containing the design, including the editor contents, timing and faults. Share only synthetic inputs. Load it in [Free play](truth-light.png) to reproduce the simulation. Notes, measurements, fork history and completion stay out of the code. The campaign is local to this browser in IndexedDB. Free Play is temporary.

[Timeline engine](../src/forge/truth/model.ts) · [Festival assumptions](../src/forge/truth/festival.ts) · [Regression tests](../tests/truth.test.mjs) · [PRD, pages 86–87](../output/pdf/Benchrift-PRD.pdf)
