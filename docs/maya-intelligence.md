# Maya Intelligence

Open **Interviews → The Million Fan Rush → Guided practice → Start interview**. You can do every experiment below with standard Maya. Local AI adds a question based on your design and explanation.

## Your first two minutes

1. Open **Database** and tell Maya, “My system can never double book H12.”
2. Read **The race for H12**. Predict **Yes** if you think exactly one reservation will survive. Choose **Run SQL experiment**.
3. Look for **2 active claims**. Asha and Dev both saw an open seat before either saved a reservation. Checking availability alone left a gap between reading and writing.
4. Enable **Allow only one active claim per resource**. This adds a unique constraint, a database rule that rejects a second row for H12.
5. Tell Maya “Test it”, predict again and run the experiment. Now one claim survives. Expand the statements under Database to inspect what DuckDB executed.
6. Open **Interview memory** beside Maya’s name. Compare your prediction with both outcomes. A result labeled **Earlier design** belongs to settings you changed.

![A candidate predicts whether one H12 claim survives before running the local DuckDB check](maya-intelligence.png)

Try explaining why this protects the seat but still leaves a customer vulnerable to a repeated charge. Next, tell Maya “I will retry the payment.”

## Try an estimate in conversation

Ask “How many users are online?” before asking about peak traffic. Maya gives you the number of fans and their refresh interval. One million fans divided by ten seconds gives 100,000 reads per second. Try answering “100k”. You still need to submit the sheet under **Estimates** to earn estimation points.

## What Maya can test

**Challenge my design** selects a check using the architecture, protections and previous results. You can also ask for a specific experiment. Read the proposed change and predict the outcome before you run it. The model cannot launch an experiment.

| Try saying | What the experiment checks | Source |
| --- | --- | --- |
| “We can never double book H12.” | Can two customers claim one seat? | Two real DuckDB connections using a repeatable order of operations |
| “I will retry the payment.” | Does a repeated confirmation key cause a second effect? | Simulated API with a fictional payment |
| “What if the cache hit rate drops to 70%?” | Does the first cache leave enough capacity for all reads and writes? | A modified copy of your design |
| “What if traffic doubles?” | Can the opening fleet serve twice the read peak at unchanged write demand? | One simulated second |
| “What if Mumbai fails?” | Can Singapore take over within the recovery target without risking recent writes? | Modeled recovery and replication delay |

The preview describes the exact test. Arbitrary incidents, custom failure durations and other assumptions may fall outside these five checks. For more detailed failures try [Chaos Lab](perfect-storm.md). Benchrift never sends real traffic, confirms a real booking or charges a card.

### Why dropping from 90% to 70% matters

In **Architecture**, choose **Cached example**, 75 API copies and three database partitions. Each partition can serve 5,000 requests per second at the example rate. Together they handle 15,000.

At a 90% hit rate the cache answers 90,000 reads. That leaves 10,000 reads and 5,000 writes for storage. The database is exactly full. Ask Maya to test 70%.

Now 30,000 reads and 5,000 writes need storage. The simulator shares available capacity in proportion to demand, so each stream gets 15,000 ÷ 35,000 of its requests through. Including cache hits and rounding down, that gives **82,857 reads and 2,142 writes**. Check the canvas again. The original cache still says 90%.

## Enabling on-device AI

Select **Set up local AI** in the lobby or the status next to Maya’s name. Check the device and storage estimates before choosing **Enable local AI**. Setting up before a timed interview avoids spending interview time on the download.

- The first load needs roughly 300 MB of network transfer and an estimated 1.1 GB of graphics memory. WebGPU lets the browser use the graphics processor. Availability alone cannot guarantee enough memory or speed.
- [WebLLM](https://webllm.mlc.ai/docs/user/basic_usage.html) runs the [Qwen 2.5 0.5B model](https://huggingface.co/mlc-ai/Qwen2.5-0.5B-Instruct-q4f32_1-MLC) in a separate browser worker so the canvas remains available. Model files come from Hugging Face and the runtime library from GitHub. Those hosts receive ordinary download requests. Interview text stays in the browser.
- **On-device AI** means the worker is ready. Explain a decision, run a prediction or press **AI follow-up**. A generated question is labeled **Maya · AI**. Standard questions and checks remain available if setup fails. Stop generation to unload the worker, or turn off AI from settings. **Clear model cache** is available when the worker is off.
- Restarting the page restores standard Maya. Enable AI again to reuse cached files if the browser kept them. Browser storage limits, private browsing or clearing site data can remove the cache. There is no account, API key or per-message inference charge.

### What the model sees

The worker receives a compact description of the current interview, including the latest candidate message, connections, fleet settings, claim protections, focus and relevant evidence. The private scratchpad and other interviews stay out of the prompt. Benchrift checks for a short question about the selected topic and rejects duplicates, unexpected numbers and unsafe instructions. If a reply arrives after the design or conversation changes, Benchrift discards it.

These checks cannot guarantee that a question makes sense. The model generates follow-ups only. Local rules handle requirement discovery and the engineering score. The score cannot assess the quality of your writing. Ask a human reviewer to read your reasoning.

## Practising and reviewing

- **Guided practice** offers **Explain simply**. Mock and challenge modes ask you to reason first. In challenge mode, prediction experiments and Verify share ten runs. Keep six runs available if you plan to complete all six formal checks. A prediction cannot certify a Verify round. A real seat check can supply current SQL evidence.
- **Defend** offers three questions. Explain a choice, its downside and a mitigation. Save your decisions in the form so the rubric can count them. Review your coaching notes, predictions and engineering score separately.
- **History → Learning profile** lets you opt into averages over completed Million Fan Rush interviews on this browser. Export or reset the averages, or choose **Forget profile** to turn them off. This leaves the interviews intact. Delete individual sessions from History to remove them.
- The conversation retains up to 90 messages. Maya also keeps up to 12 recent statements and 20 prediction outcomes per session. An exported JSON review includes these records, decisions, notes and results. Use fictional data and check the file before sharing.
- Local English read-aloud and US English dictation buttons appear when the browser reports support. Dictation requires an installed local speech pack and microphone permission. Review the text and select **Ask** to submit. No automatic cloud speech fallback is used.

## For developers

The [coach](../src/interviews/maya/coach.ts) chooses among fixed experiments. The [panel](../src/interviews/maya/Panel.tsx) asks for a prediction. The [engine](../src/interviews/maya/engine.ts) handles progress, cancellation and timeouts. The [worker](../src/interviews/maya/model.worker.ts) runs the optional model. Model output has no execution or scoring privileges.

Run `npm test` for the deterministic checks and `npm run test:browser` for the local browser suite. It includes simulated unsupported GPU, failed worker and dictation cases. The separate opt-in check `npm run build && node tests/maya-local.mjs` downloads the model in a temporary Chrome profile, tests generated follow-ups and clears the cache. Run it only on a compatible device with adequate bandwidth.

See the [full interview walkthrough](million-fan-rush.md) for the original seven stages and rubric.
