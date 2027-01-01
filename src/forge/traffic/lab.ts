export const names = [
  'Fixed window',
  'Sliding log',
  'Sliding estimate',
  'Token bucket',
  'Leaky queue',
  'GCRA',
]
export const hints = [
  'Resets every second. A burst can straddle the reset.',
  'Keeps every allowed timestamp from the last second.',
  'Blends the previous second into this one. Uses less memory but estimates the count.',
  'Saves permits for bursts and earns more over time.',
  'Schedules work at a steady pace until the queue fills.',
  'Tracks the next ideal arrival time with a burst allowance.',
]
export const solutions = [
  ['now - last', 'Math.max(0, now - last)', '0'],
  ['tokens + elapsed * rate / 1000', 'Math.min(cap, tokens + elapsed * rate / 1000)', 'cap'],
  ['tokens', 'tokens - 1', '0'],
  ['"global"', 'clientId'],
]
export const correct = [1, 1, 1, 1]
export function source(c: number[]) {
  const [time, fill, spend, id] = c.map((n, i) => solutions[i][n])
  return `function allowRequest(clientId, now) {
  const key = ${id}
  const { last, balance } = store.get(key) ?? { last: now, balance: cap }
  let tokens = balance
  const elapsed = ${time}
  tokens = ${fill}
  if (tokens < 1) return false
  store.set(key, { last: Math.max(last, now), balance: ${spend} })
  return true
}`
}
export function limiter(mode: number, rate: number, cap: number, c = correct) {
  const states = new Map<
    number,
    {
      last: number
      balance: number
      count: number
      prev: number
      times: number[]
      head: number
      next: number
    }
  >()
  const gap = 1000 / rate
  let records = 0,
    peak = 0,
    queued = 0
  function allow(client: number, t: number) {
    const key = mode === 3 && !c[3] ? 0 : client
    let s = states.get(key)
    if (!s) {
      s = { last: t, balance: cap, count: 0, prev: 0, times: [], head: 0, next: t }
      states.set(key, s)
    }
    if (mode === 3) {
      const delta = t - s.last,
        elapsed = c[0] === 0 ? delta : c[0] === 1 ? Math.max(0, delta) : 0
      const refill = s.balance + (elapsed * rate) / 1000
      const tokens = c[1] === 0 ? refill : c[1] === 1 ? Math.min(cap, refill) : cap
      if (tokens < 1) return false
      s.balance = c[2] === 0 ? tokens : c[2] === 1 ? tokens - 1 : 0
      s.last = Math.max(s.last, t)
      return true
    }
    if (mode === 1) {
      while (s.head < s.times.length && s.times[s.head] <= t - 1000) {
        s.head++
        records--
      }
      if (s.head >= rate) {
        s.times = s.times.slice(s.head)
        s.head = 0
      }
      if (s.times.length - s.head >= rate) return false
      s.times.push(t)
      peak = Math.max(peak, ++records)
      return true
    }
    if (mode >= 4) {
      if (t + 1e-8 < s.next - (cap - 1) * gap) return false
      if (mode === 4 && s.next > t) queued++
      s.next = Math.max(t, s.next) + gap
      return true
    }
    const diff = Math.floor(t / 1000) - Math.floor(s.last / 1000)
    if (diff > 0) {
      s.prev = diff === 1 ? s.count : 0
      s.count = 0
      s.last = t
    }
    if (s.count + (mode === 2 ? s.prev * (1 - (t % 1000) / 1000) : 0) >= rate) return false
    s.count++
    return true
  }
  return { allow, stats: () => ({ peak, queued }) }
}
export function checks(c: number[]) {
  return [
    ['First request', [0], true],
    ['Spend one', [0, 0], true],
    ['Empty bucket', [0, 0, 0], false],
    ['Separate clients', [0, 0, -1], true],
    ['Half a permit', [0, 0, 250], false],
    ['Refill', [0, 0, 500], true],
    ['Long idle cap', [0, 5000, 5000, 5000], false],
    ['Clock reversal', [900, 0], true],
  ].map((row) => {
    const gate = limiter(3, 2, 2, c)
    let result = false
    for (const t of row[1] as number[]) result = gate.allow(t < 0 ? 1 : 0, Math.max(0, t))
    return { name: String(row[0]), pass: result === row[2] }
  })
}
export function benchmark(mode: number, rate: number, cap: number, c: number[]) {
  const gate = limiter(mode, rate, cap, c),
    served = Array(32).fill(0)
  let burst = 0,
    high = 0,
    accepted = 0
  const start = performance.now()
  for (let i = 0; i < 100000; i++) {
    const id = i % 32
    if (i % 1000 === 0) burst = 0
    if (gate.allow(id, Math.floor(i / 1000) * 100)) {
      served[id]++
      accepted++
      high = Math.max(high, ++burst)
    }
  }
  const ms = performance.now() - start
  return {
    name: names[mode],
    ms,
    accepted,
    high,
    ...gate.stats(),
    spread: Math.max(...served) - Math.min(...served),
  }
}
export type Result = ReturnType<typeof benchmark>
