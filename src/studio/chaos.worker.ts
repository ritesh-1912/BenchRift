import { simulateChaos } from './chaos'
import { chaosPlan, type Plan } from './chaosPlan'
self.onmessage = ({ data }: { data: { input: Plan; slot: number; at: number } }) => {
  try {
    const { input, slot, at } = data
    const run = simulateChaos(input)
    const trials = [{ seed: input.seed, stats: run.stats }]
    if (input.lesson === 4 && run.stats.guided) {
      for (let i = 1; i <= 2; i++) {
        const seed = ((input.seed - 1 + i) % 999999) + 1
        const { stats } = simulateChaos({ ...input, seed, faults: chaosPlan(4, seed).faults })
        trials.push({ seed, stats })
      }
    }
    self.postMessage({ slot, at, run: { ...run, trials } })
  } catch (e) {
    self.postMessage({ error: String(e) })
  }
}
