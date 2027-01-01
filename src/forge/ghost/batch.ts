import { replay, type Tape, type Patch } from './replay.js'
import { challenge, costs, generate, groups, type Settings } from './model.ts'
export type Run = { s: Settings; p: Patch; total: number; k: number }
export function experiment(run: Run) {
  const { s, p, total, k } = run
  const big = total === 1000000
  const failed = groups.map(() => 0),
    counts = groups.map(() => 0),
    hist = new Uint32Array(10000)
  const captures: { tape: Tape; signature: number; index: number }[] = []
  let done = 0,
    violations = 0,
    repeat = 0
  function advance(n: number) {
    for (const end = Math.min(done + n, total); done < end; done++) {
      const { group, tape } = big
        ? challenge(done, s)
        : { group: k, tape: generate((s.seed + done) >>> 0, s, k) }
      const out = replay(tape, p, false)
      counts[group]++
      hist[out.latency + (p.lock && tape.actions[0][0] === 4 ? 10 : 0)]++
      if (out.signature) {
        violations++
        failed[group]++
        if (
          captures.length < 12 &&
          (!captures.some((x) => x.signature === out.signature) || captures.length < 4)
        ) {
          captures.push({ tape, signature: out.signature, index: done + 1 })
          if (replay(tape, p).signature === out.signature) repeat++
        }
      }
    }
    let sum = 0,
      p95 = 0
    while (p95 < hist.length - 1 && (sum += hist[p95]) < done * 0.95) p95++
    const cost = costs(p)
    return {
      run,
      done,
      failed,
      counts,
      violations,
      captures,
      repeat,
      p95,
      cost,
      pass:
        big &&
        done === total &&
        !violations &&
        repeat === captures.length &&
        p95 < 250 &&
        cost <= 600,
    }
  }
  return advance
}
export type Result = ReturnType<ReturnType<typeof experiment>>
