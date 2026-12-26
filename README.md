# Benchrift

**Which search strategy fits today, and when will it stop meeting our goal?**

Benchrift is a browser-based engineering playground. Explore a simulated store, compare three ways to search it, and find the traffic level where the simplest acceptable choice changes.

[Product vision and complete user journey](docs/vision.md) · [Beginner’s guide to the code](docs/walkthrough.md) · [Mobile view](docs/mobile.png)

![Benchrift search playground with three latency curves and workload controls](docs/playground.png)

## Run locally

Use Node.js 22.18 or a newer LTS release and npm. From the repository folder, run these commands.

~~~sh
npm ci
npm run dev
~~~

Open the local URL printed by Vite. No accounts, keys or paid services are needed. All fonts and computation are local. To stop the server, press Control+C in its terminal.

## Your first experiment

1. Start with one million products, 700 searches per second and a 150 ms average latency target. Select **Indexed search** to see why caching can be faster but unnecessary.
2. Click **Try the limit at 848 req/s**. The index now takes about 150.3 ms. Caching is the only strategy still within target. Click **Back** to compare.
3. Take traffic to 1,100 and lower cache hits to zero. Each request now pays for a cache lookup and still needs the database. None of these strategies satisfies the goal.
4. Choose **Save run**, change an input and reopen the snapshot from **Saved runs**. These snapshots live only in local browser storage. **Share** copies a URL with the four inputs and a model version. A localhost URL requires a local copy running at that address.

## Check the work

| Command | Purpose |
| --- | --- |
| `npm test` | Exercise formulas, thresholds, storage and link parsing |
| `npm run build` | Check TypeScript and create the static site in `dist/` |
| `npm run preview` | Serve the built files locally |
| `npm run test:browser` | Build and run the journey with Playwright, installed Google Chrome and axe accessibility checks |

## What the results mean

Version 1 uses illustrative mathematical curves. It does not send traffic, query a database or execute a repository. Real decisions require representative data, correctness checks and repeated benchmarks. The next phase is to add measured experiments alongside these simulated ones. AI agents and hosted execution are future work.

The production output is a static site with relative asset paths. Repository pushes alone do not publish it. Deploy only the generated `dist/` folder to a static host when ready.
