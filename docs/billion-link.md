# Architecture Playground · The One-Billion-Link Challenge

A marketing team wants a short address for a summer sale. It must work when a video goes viral, stop working when the sale ends and leave room for tomorrow’s campaigns. A billion other short addresses already exist.

Open **Architect → URL Shortener → Start guided missions**. With the development server running, [open the challenge locally](http://127.0.0.1:5173/#architect/links). The simulation and SQL exercise run in your browser for free. Use example URLs. The preview stays on this page, and saved projects and JSON downloads include the destinations you type.

![Architecture Playground showing seven live domains and one upcoming profile](architecture-playground.png)

## Start with a question

Select **Compare**. URL Shortener is heavy on reads because many people can follow a single link. Ticket Booking needs agreement about who owns the last seat. The six bars show teaching priorities on a scale of one to five. They are illustrative. [E-commerce](black-friday.md), [Messaging](midnight-storm.md), [Video Streaming](final-whistle.md), [Food Delivery](dinner-rush.md) and [Ride Hailing](surge-hour.md) are also playable. Social Media currently has a comparison profile only.

For a custom project, paste this into the gallery and select **Read brief**.

> Shorten URLs for 1 billion existing links, 1 million new links per day, 100 million redirects per day, 50k redirects/s and 500 writes/s under 400 credits with P95 below 100 ms.

Check each number. **Read from brief** means a local rule recognized the phrase. **Suggested** means Benchrift filled in a default. Adjust a number to see **Edited**. Daily visits and new links describe the business. The two per-second peaks drive the replay. A peak below its daily average is impossible. Custom numbers create a practice project. **Start guided missions** always uses the original numbers.

At 500 bytes per mapping, a billion mappings take about 500 GB before indexes and copies. A million more each day adds 182.5 GB in a year. The simulator works with totals. Your browser only stores the sample links you create.

## Play the five missions

Predict the result in Maya's panel. A wrong guess is useful. Try the change under **Design**, watch the product preview and choose **Verify mission**. A successful check records your design. Choose **Next mission** to keep building on it.

1. **First link.** Try **Create short link**. A short code uses digits, lowercase and uppercase letters, giving 62 choices in each position. Five positions give 916,132,832 possible codes. Six give 56,800,235,584. Set **Code length** to 6, create the link and select **Open link**. A simulated HTTP 302 tells a browser to go to the destination. Changing the width re-encodes demo IDs.
2. **Viral link.** One link attracts 40,000 of the 50,000 visits each second. Add 500 creates and the database has 50,500 operations to handle. It has room for 10,000. Switch on **Read cache**. At 90% hits across all links, 45,000 visits find a saved answer. Only 5,500 operations reach storage. Select the cache in the diagram to see its job and cost.
3. **Expired campaign.** Drag the clock from second 7 to 8. The sale ends, yet the 30-second cached answer still works. Enable **Check deadline** and watch 302 change to 410, meaning the destination is gone. The cache lifetime, or TTL, controls how long the copy stays around. The campaign deadline controls whether it may be used.
4. **Duplicate code.** Run **Run SQL race**. Two DuckDB connections both find `abc123` free. Without a rule against duplicates, both writers claim it. Enable **Unique codes** and rerun. Storage now turns the second writer away. Enable **Retry conflicts** and rerun once more. The second writer uses `abc124`. Expand each query for the evidence. Changing either protection clears that evidence.
5. **Global launch.** The primary region goes offline. Cache hits can still serve some visitors, but new links need a writer. Enable **Regional standby** to take over and **Edge routing** to shorten the network trip. Verify again. All five checks must pass on the current design before you defend it.

![A 90 percent cache hit rate leaves 5,500 operations per second for storage](billion-link.png)

## Test what could change your mind

Open **Generate**. Both designs come from the same traffic peaks. One buys a cache and deadline checks. The other adds reading capacity. Standard Maya uses local rules. You can explicitly enable an optional on-device model to suggest a path or ask a follow-up. Its suggestion cannot apply changes, waive a failed check or alter the budget. No API key is required.

| Guided design | Steady credits | Peak viral P95 | Global outage P95 | Dropped per second with cache down at peak |
| --- | ---: | ---: | ---: | ---: |
| Cache first | 305 | 52 ms | 66 ms | 40,500 |
| Replica first | 397 | 65 ms | 79 ms | 0 |

Apply **Use cache design**. Select **Global launch**, open **Battle** and predict A at second 10. Run the comparison. Then choose **Cache down** as the extra fault and predict again. B uses five extra readers by default. The 92 extra credits now protect 40,500 operations each second. A passing design wins first, then lower cost, then lower latency. If both fail, neither wins.

In **Free play**, pause the replay, change growth and drag through seconds 0–19. Extra faults act from 5 through 14 inclusive. Orange bars flag failed checks. Select **Reset load** to restore the default clock. Verification always uses 100% growth and the mission's own incident at second 10, except expiry at second 8. Turning traffic down cannot earn a pass.

## What the numbers mean

- Each API server admits 12,000 operations per second. Creates go first. A writer accepts up to 2,000 creates per second. The primary and each extra reader contribute 10,000 operations per second to a simplified pool. Writes reserve space before cache misses.
- P95 is the time by which 95% of completed reads finish. If cache hits account for at least 95% of completed reads, the hit time sets P95. Otherwise the storage time does. Always read the dropped count too. A fast answer for a few visitors can hide a large outage.
- The model assumes a fixed hit percentage, a synchronized standby with instant takeover and two latency classes. A viral link changes the load. Its share does not determine the cache hit rate. The preview shows a representative lookup, while the counters describe everyone.
- API copies cost 18 credits each. Primary storage costs 55, extra readers 27 each, cache 35, deadline checks 8, uniqueness 8, retry 4, edge routing 40 and standby 65. These are fictional teaching values. Only the two-connection SQL exercise executes a real database workload. Its order is fixed so you can reproduce the race.

## Keep your reasoning

**Save version** preserves a design in **Journal**. Restore a version, add a decision note for each incident, answer Maya's questions and download Markdown or JSON. The journal separates historical mission records from current checks. Response coverage counts answers of at least 12 characters. Ask a person to judge the explanation. **Architect → Saved** reopens projects in this browser. Clearing site data removes them. Keep a download for your portfolio.

## Follow the code

1. [Domain profiles](../src/domains/catalog.ts) recognize one clear topic. [Playground](../src/domains/Playground.tsx) handles filters, comparison and saved work.
2. [The model](../src/domains/links/model.ts) converts a brief into designs and computes one simulated second. [The lab](../src/domains/links/Lab.tsx) feeds the same results to the timeline and [product preview](../src/domains/links/Map.tsx).
3. [The SQL exercise](../src/domains/links/sql.ts) uses fixed inputs. [Projects](../src/domains/links/projects.ts) checks saved data and progress. [Activities](../src/domains/links/Activities.tsx) runs missions, comparisons and the defense.
4. Run `node --test tests/links.test.mjs` to check the formulas, `npm test` for the whole model suite and `npm run test:browser` for the Chrome walkthrough. The [browser checks](../tests/links.mjs) include the real SQL exercise, mobile layout, accessibility and exported results.
