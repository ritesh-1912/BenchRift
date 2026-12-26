# From a slider to a decision

Follow one action through the code. Open the playground, click **Reset** and imagine a store running a flash sale. Traffic climbs from 700 to 848 searches per second. Can we still keep the average wait below or equal to 150 milliseconds?

## 1. The browser opens the page

[The HTML file](../index.html) contains an empty element called `root`. [main.tsx](../src/main.tsx) asks React to draw the application inside it. React splits the page into components, such as a chart or a group of sliders. TypeScript checks that each component receives data in the shape it expects. Vite serves the files while developing and packages them for release.

## 2. One set of inputs drives every view

In [model.ts](../src/model.ts), `defaults` contains the starting values. In [Controls.tsx](../src/Controls.tsx), each slider reads one of them.

| Input | Starting value | Meaning |
| --- | ---: | --- |
| traffic | 700 | Incoming searches in one second |
| catalog | 1,000 | Thousands of products, so 1,000 means one million |
| hits | 65 | 65 of every 100 searches can reuse a saved answer |
| target | 150 | Longest acceptable average response in milliseconds |

When you drag a slider, `change` replaces just that setting and keeps the rest. React redraws the affected components. The graph, cards and recommendation all read this same set of values.

## 3. Estimate the cost of each strategy

Read `latency` in [model.ts](../src/model.ts). Let S be millions of products, r be requests per second and m be the fraction of cache misses. Our starting m is 0.35.

The pressure term P(r) = (r / 600)^2.6 makes waiting grow faster as requests compete for resources. We chose these constants to make the trade-offs easy to explore. They have no empirical calibration.

| Approach | Average milliseconds | Why it behaves this way |
| --- | --- | --- |
| Full scan | 8 + S × (28 + 146 × P(r)) | Looking through every product becomes expensive as the catalog grows. |
| Indexed search | I(r) = 8 + log₂(1 + S) × (12 + 53 × P(r)) | A lookup structure helps locate matching rows. In this model the work grows slowly with catalog size. |
| Cached search | 9 + 24 × P(0.6r) + m × I(m × r) | Everyone pays for a cache lookup. Only misses incur index time. At 700 searches per second about 245 reach the index. |

Two assumptions matter. All strategies are assumed to return equally correct results, and cache hits are set independently of traffic. Real caches can serve old data. A real database can also choose different plans for different queries. Validate those before applying any recommendation.

## 4. Decide and find the switch

At 700 searches per second, the times are roughly 254, 99 and 27 ms. `decide` checks the options from least to most operational effort. The scan fails. The index passes. A cache would need extra memory and a refresh policy, so it stays optional.

`firstMiss` answers a different question. At what traffic level does this approach first exceed the target? Because each curve only increases, we can test the midpoint and discard half the remaining range on each step. This is binary search. At 847 the index takes about 149.89 ms. At 848 it takes about 150.29 ms. We compare the full values before rounding.

The range ends at 1,200 searches per second. A null limit means we found no miss within that range. It says nothing about larger workloads. When every option fails, the app says so.

## 5. Plot the experiment

[Chart.tsx](../src/Chart.tsx) calculates the three times every ten requests per second and connects those samples using SVG, a drawing format that stays sharp when resized. The current markers and thresholds use the precise selected traffic. The chart cuts off at 500 ms so lower curves stay readable. A marker pointing upward means the value is outside the visible range. Mini charts on each card use their own scale to show shape. Compare absolute times on the main chart.

The chart itself doubles as a slider. Click, drag or use arrow keys. The limit button jumps to the first miss and lets you return. [Details.tsx](../src/Details.tsx) explains each strategy inside a dialog. [styles.css](../src/styles.css) defines the themes and puts the controls below the chart on narrow screens.

## 6. Save a run or share the inputs

[runs.ts](../src/runs.ts) turns the four inputs into a query string. Open this example after your local server starts on port 5173.

[Reproduce the 848 req/s switch](http://127.0.0.1:5173/?v=1&traffic=848&catalog=1000&hits=65&target=150)

The recipient's browser calculates the result again. Invalid or unsupported inputs fall back to the starting scenario with a notice. Local snapshots use the browser's built-in storage. Clearing site data deletes them. A future formula change should keep the old version available for replay or explicitly flag incompatible links.

## 7. Check our assumptions

[The model tests](../tests/model.test.mjs) compare the fast threshold search with checking every whole rate from 0 through 1,200 across 450 combinations of size, hit rate and target. [The browser tests](../tests/browser.mjs) simulate a visitor using the compiled site. They also screen for common accessibility issues. Neither test proves real server performance.

A useful next experiment is a controlled search benchmark. Generate a known dataset, verify that every strategy returns identical answers, then time repeated runs and show the variation. Keep that evidence separate from this model.
