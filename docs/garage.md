# From Zero to One Hundred Million · The Garage

Nexa wants to sell its first hundred tickets. You’re the first engineer. How much would you spend to keep launch day boring?

Open **Career** in Benchrift or [start in the garage locally](http://127.0.0.1:5173/#career). No account, paid plan or AI download is required. The Garage is the playable first chapter. Continue into [First Customers](first-customers.md) after promotion or try it on a separate practice branch.

![The first day at Nexa, with shortcuts to the inbox, desk and server rack](garage.png)

## 1. Agree on a launch

Select **Meet the founders**. Arjun wants a campaign by day 21. Negotiate a pilot to get 30 days and a gentler rush. The same 100 people are trying to register. Refreshes and searches can cause many requests per person.

| Difficulty | Pilot requests per second | Campaign requests per second |
| --- | ---: | ---: |
| Apprentice | 100 | 130 |
| Engineer | 140 | 170 |
| Founder | 180 | 210 |

Change difficulty before launch with the selector in the header. Apprentice shows Maya’s hints automatically. Maya uses the current career and a set of local rules.

## 2. Build an architecture

A **monolith** runs registration, search and booking together. A second **instance** is another copy of the same application. Both copies use the same database.

Try **Simple monolith** and move the app instances slider. One copy can handle 90 requests per second. Two can handle 180, but if the database can only answer 55, the entire service stops at 55. That’s a bottleneck. Adding a third copy does nothing for that limit.

A more complicated design can be a poor fit. Microservices would consume 850 of your 500 credits. Select **Scalable monolith** with one instance for the staffed reference path.

![Architecture editor with a preview and budget check](garage-design.png)

## 3. Investigate slow search

Predict which lookup will win, then select **Run DuckDB**. The browser uses a real, temporary database with 100,000 sample catalog rows. After warm-up it runs three rounds of 20 lookups per strategy, checking all 180 answers. Each displayed time is the median of the three per-round averages. Device load can change the order.

| Strategy | How it works | Added monthly credits | Work days | Modeled capacity |
| --- | --- | ---: | ---: | ---: |
| Table scan | Search the rows for a match. | 0 | 1 | 55 requests/s |
| Index | Keep a separate map to the matching rows. Writes must update it. | 35 | 3 | 145 requests/s |
| Cache + index | Reuse popular results in memory. Keep them fresh when data changes. | 110 | 5 | 300 requests/s |

The test sets the cache hit rate to 65%. The real benchmark teaches how to measure a lookup. The capacity and delay used in the game are independent estimates so the same decisions produce the same launch on different machines.

![Measured scan, index and cache results alongside simulated costs](garage-search.png)

## 4. Prepare for launch

Select **Deploy Index**, then **Plan team tasks**. A ticket only changes the outcome when you finish it. Scheduling alone reserves no time. You can defer scheduled work. Hiring a specialist takes one day and uses monthly credits.

- **Kabir** costs 85 credits and reduces retry protection from three days to one.
- **Meera** costs 100 credits and saves one day each on monitoring and rollback testing.
- **Solo** keeps your monthly costs down. You can still complete every task yourself if time permits.

![Hiring Meera and completing the three reliability tickets](garage-team.png)

Use **Engineering desk** to rehearse. Each square represents one customer. Two waves reserve three days instead of one and reduce peak traffic by 35%, rounded up to a whole request per second. Try both on a single simple app with an index. Compare first attempts before committing.

![Launch rehearsal with 100 customer outcomes and deployment choices](garage-launch.png)

The modeled launch admits up to 100 people in proportion to capacity divided by demand. A stalled release interrupts 9% of admitted registrations, or 3% with monitoring, rounded up. Without a stable booking key, one in ten admitted customers repeats a reservation, also rounded up. The same key lets a retry find the original reservation.

## 5. Reach 100 and defend your work

**Launch Nexa**, inspect the stalled release and run **Recover and reconcile**. Recovery takes four days for rollback, two to diagnose the issue and two to reconcile duplicates. A rehearsal reduces rollback to one day. Monitoring removes the diagnosis delay. Retry protection removes the reconciliation delay. Recovery can extend beyond the launch deadline. It clears this incident while leaving unfinished engineering work visible.

For Maya’s promotion interview, answer three questions and write at least 30 characters about a trade-off. Only the technical answers are scored. Your explanation goes into your portfolio. The promotion is a fictional achievement.

![Simulation portfolio with evidence, a decision history and career roadmap](garage-portfolio.png)

## Compare decisions

Use **Timeline** to fork the checkpoint just before a choice. Keep difficulty and deadline fixed for a fair comparison. These three paths all use the Apprentice pilot and one launch wave.

| Design | Monthly credits | Launch | First successful registrations | Repeats | All 100 registered |
| --- | ---: | ---: | ---: | ---: | ---: |
| One simple app, scan, solo, no tasks | 120 | Day 6 | 50 | 6 | Day 14 |
| Two simple apps, index, solo, no tasks | 225 | Day 9 | 91 | 10 | Day 17 |
| One scalable app, index, Meera, all tasks | 415 | Day 21 | 97 | 0 | Day 22 |

Why does the second plan have more repeats? More customers get through, and the team still has no protection against a second booking.

**Finance** uses a fictional 1,500-credit reserve. Each registered user contributes three credits in monthly revenue. Runway counts the full months the reserve could cover a shortfall. The chapter covers one launch and its recovery.

## Keep your work

The browser stores committed decisions in IndexedDB. Before moving browsers or clearing storage, use **Timeline → Back up careers**. Restoring a backup adds branches alongside your current career. Portfolio JSON is a single case study. Use the separate backup for a complete restore.

**Portfolio** offers Markdown, JSON and the browser’s Print / Save PDF dialog. These exports include your reflection. Label the work as a simulation when sharing it.

## Explore the code

- [Career model](../src/career/model.ts) calculates deadlines, capacity, costs, recovery and promotion.
- [Career screen](../src/career/Career.tsx) turns decisions into checkpoints. [Storage](../src/career/storage.ts) keeps career branches on this device.
- [Benchmark engine](../src/benchmark/engine.ts) loads DuckDB-Wasm only when requested and runs the database in a worker.
- [Model tests](../tests/career.test.mjs) verify the examples and constraints. [Chrome tests](../tests/career.mjs) play the chapter through promotion and restore.
