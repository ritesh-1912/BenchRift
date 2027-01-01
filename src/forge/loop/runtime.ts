export const names = [
  'Log',
  'Timer',
  'Promise',
  'Microtask',
  'Await',
  'Nested then',
  'Function',
  'Catch',
  'Timer → Promise',
]
export const presets = [
  [0, 0, 0],
  [6, 0, 6],
  [1, 0, 1, 0],
  [0, 1, 2, 0],
  [5, 2, 3, 0],
  [4, 3, 0, 4],
  [7, 8, 5, 0, 1],
  [1, 5, 4, 7, 3, 0, 8],
]
export const letter = (i: number) => String.fromCharCode(65 + i)
export function line(k: number, i: number) {
  const log = "console.log('" + letter(i) + "')"
  return (
    [
      log,
      'setTimeout(() => ' + log + ', 0)',
      'Promise.resolve().then(() => ' + log + ')',
      'queueMicrotask(() => ' + log + ')',
      '(async () => { await 0; ' + log + ' })()',
      'Promise.resolve().then(() => queueMicrotask(() => ' + log + '))',
      '(function show(){ ' + log + ' })()',
      'Promise.reject().catch(() => ' + log + ')',
      'setTimeout(() => Promise.resolve().then(() => ' + log + '), 0)',
    ][k] + ';'
  )
}
export const source = (ops: number[]) => ops.map(line).join('\n')
export const encode = (ops: number[]) => 'EL1-' + ops.join('')
export const decode = (code: string) =>
  /^EL1-[0-8]{2,8}$/.test(code.trim()) ? code.trim().slice(4).split('').map(Number) : null
export function parse(text: string) {
  const rows = text.trim().split('\n')
  const norm = (s: string) =>
    s
      .replace(/([A-Za-z])\s+([A-Za-z])/g, '$1_$2')
      .replace(/\s/g, '')
      .replaceAll('"', "'")
      .replace(/;$/, '')
  const ops = rows.map((s, i) => names.findIndex((_, k) => norm(line(k, i)) === norm(s)))
  return ops.includes(-1) ? null : decode(encode(ops))
}
type Job = { id: number; kind: string; nested: boolean }
export type Frame = {
  stack: string[]
  tasks: string[]
  micro: string[]
  output: string[]
  note: string
  id: number
}
export function trace(ops: number[]) {
  const frames: Frame[] = [],
    tasks: Job[] = [],
    micro: Job[] = [],
    output: string[] = []
  const title = (x: Job) => letter(x.id) + ' · ' + x.kind
  function record(id: number, note: string, ...stack: string[]) {
    frames.push({
      stack,
      tasks: tasks.map(title),
      micro: micro.map(title),
      output: output.slice(),
      note,
      id,
    })
  }
  function log(id: number, ...stack: string[]) {
    output.push(letter(id))
    record(id, 'Print ' + letter(id), ...stack, 'console.log')
  }
  record(-1, 'Enter the script', 'script')
  ops.forEach((k, id) => {
    if (k === 0 || k === 6) {
      log(id, ...(k === 6 ? ['script', 'show()'] : ['script']))
      return
    }
    const job = { id, kind: names[k], nested: k === 5 || k === 8 }
    const timer = k === 1 || k === 8
    if (timer) tasks.push(job)
    else micro.push(job)
    record(id, (timer ? 'Register timer ' : 'Queue microtask ') + letter(id), 'script', job.kind)
  })
  record(-1, 'Script returns. Drain microtasks first.')
  while (micro.length || tasks.length) {
    const q = micro.length ? micro : tasks
    const job = q.shift()!
    record(job.id, 'Start ' + title(job), job.kind)
    if (job.nested) {
      micro.push({
        ...job,
        nested: false,
        kind: job.kind === 'Nested then' ? 'Microtask' : 'Promise',
      })
      record(job.id, 'Append another microtask', job.kind)
    } else log(job.id, job.kind)
    record(job.id, 'Return from callback')
  }
  record(-1, 'Queues drained')
  return frames
}
// Dispatch known operations only. User text never becomes executable code.
export function nativeOrder(ops: number[]) {
  return new Promise<{ output: string[]; times: number[] }>((resolve) => {
    const start = performance.now(),
      output: string[] = [],
      times: number[] = []
    ops.forEach((k, i) => {
      const log = () => {
        output.push(letter(i))
        times.push(performance.now() - start)
        if (output.length === ops.length) resolve({ output, times })
      }
      switch (k) {
        case 0:
          log()
          break
        case 1:
          setTimeout(log, 0)
          break
        case 2:
          Promise.resolve().then(log)
          break
        case 3:
          queueMicrotask(log)
          break
        case 4:
          void (async () => {
            await 0
            log()
          })()
          break
        case 5:
          Promise.resolve().then(() => queueMicrotask(log))
          break
        case 6:
          ;(function show() {
            log()
          })()
          break
        case 7:
          Promise.reject().catch(log)
          break
        case 8:
          setTimeout(() => Promise.resolve().then(log), 0)
          break
      }
    })
  })
}
export const strategies = [
  'Sequential',
  'Promise.all',
  'Promise.allSettled',
  'Promise.race',
  'Promise.any',
  'Bounded',
]
export const services = ['Customer', 'Products', 'Delivery', 'Discount']
export const defaultFlow = {
  strategy: 0,
  limit: 2,
  delay: [300, 500, 400, 600],
  fail: -1,
  depends: false,
  timeout: 1200,
  cancel: false,
}
export type Flow = typeof defaultFlow
export function schedule(f: Flow) {
  const width = f.strategy === 0 ? 1 : f.strategy === 5 ? f.limit : 4
  const slots = Array(width).fill(0) as number[]
  const jobs: { start: number; end: number; failed: boolean }[] = []
  f.delay.forEach((d, i) => {
    const slot = slots.indexOf(Math.min(...slots))
    const start = Math.max(slots[slot], i === 3 && f.depends ? jobs[1].end : 0)
    const failed = i === f.fail || d > f.timeout || !!(i === 3 && f.depends && jobs[1].failed)
    const end = start + (i === 3 && f.depends && jobs[1].failed ? 0 : Math.min(d, f.timeout))
    slots[slot] = end
    jobs.push({ start, end, failed })
  })
  const ends = jobs.map((x) => x.end),
    all = Math.max(...ends)
  const failed = jobs.filter((x) => x.failed),
    ok = jobs.filter((x) => !x.failed)
  const time = [
    Math.min(all, ...failed.map((x) => x.end)),
    Math.min(all, ...failed.map((x) => x.end)),
    all,
    Math.min(...ends),
    Math.min(all, ...ok.map((x) => x.end)),
    all,
  ][f.strategy]
  const complete =
    jobs.slice(0, 3).every((x) => !x.failed && x.end <= time) &&
    ![3, 4].includes(f.strategy) &&
    (!failed.length || [2, 5].includes(f.strategy))
  return {
    jobs,
    all,
    time,
    complete,
    remaining: f.strategy === 0 ? 0 : jobs.filter((x) => x.start <= time && x.end > time).length,
  }
}
export const repairs = [
  'Recursive microtask',
  'await Promise.resolve()',
  'Timer yield',
  'Chunked work',
  'Adaptive budget',
  'Background worker',
]
export function starvation(kind: number, budget: number) {
  // Model 250,000 units at 0.04 ms each. Only the first 10 seconds are inspected.
  const slice = [Infinity, Infinity, 1, 40, budget, 0][kind]
  const blocked = !Number.isFinite(slice)
  const started = blocked ? null : slice === 0 ? 100 : Math.ceil(100 / (slice + 1)) * (slice + 1)
  return {
    blocked,
    started,
    delay: started === null ? null : started - 100,
    missed: blocked ? 600 : Math.floor(slice / 16.67),
    input: blocked ? 10000 : slice,
    depth: blocked ? 1 : 0,
  }
}
