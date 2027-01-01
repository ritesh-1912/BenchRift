import { calculate, validSettings } from './work'
export const settings = {
  size: 65536,
  workers: 2,
  kind: 0,
  rounds: 32,
  chunk: 8192,
  reuse: true,
  fail: false,
}
export type Settings = typeof settings
export type Trial = { name: string; ms: number; sum: number; jobs: number[]; detached: boolean }
export function createPool() {
  const pool: Worker[] = []
  const pending = new Set<(e: Error) => void>()
  function close() {
    pool.splice(0).forEach((w) => w?.terminate())
    pending.forEach((reject) => reject(Error('Cancelled')))
    pending.clear()
  }
  async function measure(c: Settings, signal: AbortSignal, progress: (s: string) => void) {
    if (!validSettings(c)) throw Error('Invalid benchmark settings')
    const input = Uint32Array.from({ length: c.size }, (_, i) => Math.imul(i + 1, 2654435761) >>> 0)
    const trials: Trial[] = []
    const check = () => signal.throwIfAborted()
    const pause = () => new Promise((resolve) => setTimeout(resolve, 0))
    signal.addEventListener('abort', close, { once: true })
    try {
      check()
      // Limit synchronous samples to 8K values. Compare equal full inputs in the worker trials.
      const sample = input.subarray(0, 8192)
      for (let i = 0; i < 3; i++) {
        await pause()
        check()
        const start = performance.now()
        let sum = 0
        if (i === 0) sum = calculate(sample, c.kind, c.rounds)
        else if (i === 1) sum = await (async () => calculate(sample, c.kind, c.rounds))()
        else
          for (let j = 0; j < sample.length; j += 2048) {
            sum = (sum + calculate(sample.subarray(j, j + 2048), c.kind, c.rounds)) >>> 0
            if (j + 2048 < sample.length) await pause()
            check()
          }
        trials.push({
          name: ['Sync', 'Async wrapper', 'Yielding'][i],
          ms: performance.now() - start,
          sum,
          jobs: [],
          detached: false,
        })
      }
      while (pool.length > c.workers) pool.pop()!.terminate()
      let lost = false
      for (const [count, transfer] of [
        [1, false],
        [c.workers, false],
        [c.workers, true],
      ] as const) {
        check()
        if (!c.reuse) close()
        const name =
          count + ' worker' + (count === 1 ? '' : 's') + (transfer ? ' · transfer' : ' · clone')
        progress(name)
        let next = 0,
          detached = false,
          total = 0
        const jobs = Array(count).fill(0) as number[],
          start = performance.now()
        function worker(i: number) {
          return (
            pool[i] ??
            (pool[i] = new Worker(new URL('./pool.worker.ts', import.meta.url), { type: 'module' }))
          )
        }
        async function consume(i: number) {
          while (next < input.length) {
            check()
            const from = next
            next += c.chunk
            const values = input.slice(from, from + c.chunk)
            const dispatch = (values: Uint32Array, interrupt: boolean) =>
              new Promise<number>((resolve, reject) => {
                const w = worker(i)
                pending.add(reject)
                w.onmessage = (e) => {
                  pending.delete(reject)
                  resolve(e.data)
                }
                w.onerror = () => {
                  pending.delete(reject)
                  reject(Error('Worker unavailable'))
                }
                w.postMessage(
                  { values, kind: c.kind, rounds: c.rounds },
                  transfer ? [values.buffer] : [],
                )
                if (transfer && values.byteLength === 0) detached = true
                if (interrupt) {
                  w.terminate()
                  delete pool[i]
                  pending.delete(reject)
                  lost = true
                  progress('Worker 1 interrupted · resubmitting chunk')
                  reject(interrupted)
                }
              })
            const interrupted = Error('Worker interrupted')
            const result = await dispatch(values, c.fail && !lost && transfer && i === 0).catch(
              (e) => {
                if (e !== interrupted) throw e
                check()
                return dispatch(input.slice(from, from + c.chunk), false)
              },
            )
            total = (total + result) >>> 0
            jobs[i]++
          }
        }
        await Promise.all(Array.from({ length: count }, (_, i) => consume(i)))
        trials.push({ name, ms: performance.now() - start, sum: total, jobs, detached })
      }
      const ok = trials.every((x, i) => x.sum === trials[i < 3 ? 0 : 3].sum) && trials[5].detached
      return { trials, ok, lost, config: c }
    } catch (e) {
      close()
      throw e
    } finally {
      signal.removeEventListener('abort', close)
      if (!c.reuse) close()
    }
  }
  return { measure, close }
}
export type Proof = Awaited<ReturnType<ReturnType<typeof createPool>['measure']>>
