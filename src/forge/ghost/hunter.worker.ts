import { experiment, type Run } from './batch'
let advance: ReturnType<typeof experiment> | undefined,
  timer: number | undefined,
  start = 0
function tick() {
  if (!advance) return
  const out = advance(4000)
  self.postMessage({ ...out, ms: performance.now() - start })
  if (out.done < out.run.total) timer = self.setTimeout(tick, 0)
  else advance = undefined
}
self.onmessage = (event: MessageEvent<Run | 'pause' | 'resume'>) => {
  clearTimeout(timer)
  if (event.data === 'pause') return
  if (event.data !== 'resume') {
    advance = experiment(event.data)
    start = performance.now()
  }
  tick()
}
