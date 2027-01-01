# Forge 10 · The Deployment That Broke Everything

Open **Forge → 10** or append `#forge/release` to the running app. Choose Guided, seed 847291, Canary and UPI timeout. Stay with the default settings for the first run. The clock starts in the middle of the incident. The counters show what has happened so far. Review projects the whole 12-minute sale.

![The two checkout versions during the UPI incident](release-universe.png)

## 1. Find the affected customers

At 05:25, click the first candidate instance. Compare the share of errors on the new version with overall success. The stable version handles most orders, so an overall percentage can make a severe problem look small. The first affected group uses India's UPI payment system on Android. Rewind to 05:00 and play through the payment peak.

In the simulated terminal, enter `benchrift rollback checkout`. A rollback sends requests back to the previous version. It stops new exposure when the previous version still works. It cannot undo an order that already failed. Use **Reset decisions** before the next experiment.

## 2. Break the pipeline

In Pipeline, inject a failing test. Continuous integration (CI) checks a change before it ships. The next steps depend on those checks, so a failed test blocks the release. Make the fault transient and watch a retry succeed. Compare sequential and parallel execution. The preset takes 307 simulated seconds even though the stages add up to 417 seconds because some run together. Restore the pipeline.

## 3. Control who sees the change

In Deploy, compare replacing the whole fleet, replacing a batch at a time, switching between two fleets and trying a small group first. The small trial is called a canary. Draining gives requests already in progress time to finish.

In Canary, keep all five groups selected. Set **Starting exposure** to 5%, **Observe seconds** to 45 and **Minimum samples** to 2,000. Choose **Automatic rollback** and turn on **Auto promote** and **Hotfix after rollback**. Leave the other settings unchanged. A hotfix is a small repair to the new release.

| Plan | Failed requests out of 1 million | Longest unhealthy period | Simulated credits |
| --- | ---: | ---: | ---: |
| Original | 8,219 | 420 seconds | 367 |
| Guarded repair | 96 | 2 seconds | 463 |
| Maya’s plan | 0 | 0 seconds | 530 |

Save your branch in Review before loading Maya’s plan. She prepares the fix before launch. The model trades extra capacity for fewer failures. Try excluding one group and see why the automatic rollout waits.

## 4. Discover why a rollback can fail

In Recover, try the unsafe rollback. The old app asks for a full name, but the new database has removed that column. Start a safe migration and run each step.

1. **Expand** adds first and last name fields alongside the old field.
2. **Dual write** saves a new customer in both formats.
3. **Backfill** fills the new fields for existing customers.
4. **Verify readers** checks that both versions return matching names.
5. Retire the old readers and close the rollback window before **Contract** removes the old field.

Use the contracted snapshot in the replay, roll back, restore compatibility and retry. A real recovery would require a tested way to rebuild missing data. Here the simulator models that restoration. DuckDB-Wasm runs the actual reader checks on disposable sample rows in your browser.

## 5. Explain your decision

Review the seven release checks. Explain which customers were affected and how you limited the damage. Save up to four branches locally or export a BRD1 plan for a repeatable replay. The postmortem records decisions. The diagram summarizes traffic. The runbook is a recovery checklist.

The sale uses one-second groups of requests. Timings, costs, faults and terminal commands are simulations. There are no cloud credentials or live deployments. The CI download is a Node 24 template using [GitHub's Node setup examples](https://github.com/actions/setup-node#usage). It expects an npm lockfile and lint, typecheck, test, build, integration and contract scripts. Adapt the scripts to the target project before enabling it. Running exported workflows outside Benchrift is subject to the runner provider's usage limits.
