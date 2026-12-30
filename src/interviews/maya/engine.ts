import { useSyncExternalStore } from 'react'
type Phase = 'off' | 'loading' | 'ready' | 'thinking' | 'error' | 'clearing'
type State = { phase: Phase; progress: number; note: string }
let state: State = { phase: 'off', progress: 0, note: '' }
const listeners = new Set<() => void>()
function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
export function useEngine() {
  return useSyncExternalStore(subscribe, () => state)
}
function update(phase: Phase, note = '', progress = 0) {
  state = { phase, progress, note }
  listeners.forEach((fn) => fn())
}
let worker: Worker | undefined, pending: ((s: string) => void) | undefined, timer: number
function settle(text = '') {
  window.clearTimeout(timer)
  const cb = pending
  pending = undefined
  cb?.(text)
}
export function disable(note = '', error = false) {
  worker?.terminate()
  worker = undefined
  settle()
  update(error ? 'error' : 'off', note)
}
const fail = () =>
  disable(
    state.phase === 'clearing'
      ? 'Could not clear the model. Try clearing this site’s storage.'
      : 'The local model stopped. Check memory and connection or keep practising with standard Maya.',
    true,
  )
export function startModel(clear = false) {
  disable()
  update(clear ? 'clearing' : 'loading')
  try {
    const w = new Worker(new URL('./model.worker.ts', import.meta.url), { type: 'module' })
    worker = w
    const watchdog = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(fail, 90000)
    }
    watchdog()
    w.onmessage = ({ data }) => {
      if (worker !== w) return
      switch (data.type) {
        case 'progress':
          watchdog()
          update('loading', '', Math.max(0, Math.min(99, Math.floor(data.progress * 100))))
          break
        case 'ready':
          settle()
          update('ready')
          break
        case 'cleared':
          disable('Model cache cleared.')
          break
        case 'answer':
          settle(data.text)
          update('ready')
          break
        default:
          fail()
      }
    }
    w.onerror = () => {
      if (worker === w) fail()
    }
    w.postMessage({ type: clear ? 'clear' : 'load' })
  } catch {
    fail()
  }
}
export function generate(
  context: string,
  type: 'ask' | 'pattern' | 'store' | 'orbit' | 'pulse' | 'dash' | 'drift' | 'ripple' = 'ask',
) {
  if (!worker || state.phase !== 'ready') return Promise.resolve('')
  const w = worker
  update('thinking')
  return new Promise<string>((resolve) => {
    pending = resolve
    timer = window.setTimeout(fail, 25000)
    try {
      w.postMessage({ type, context })
    } catch {
      fail()
    }
  })
}
export function stopQuestion() {
  if (state.phase === 'thinking')
    disable('Generation stopped. Reload the cached model to resume AI.')
}
