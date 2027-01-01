export const workloads = [
  'Recommendation scores',
  'Sales totals',
  'Pixel transform',
  'Search ranking',
  'JSON parsing',
  'Sort blocks',
]
export function calculate(data: Uint32Array, kind: number, rounds: number) {
  let sum = 0
  if (kind === 5) {
    // Sort independent blocks of 256 products so chunk boundaries do not change the answer.
    for (let i = 0; i < data.length; i += 256) {
      const sorted = data.slice(i, i + 256).sort()
      for (let j = 0; j < sorted.length; j++) sum = (sum + Math.imul(sorted[j], j + 1)) >>> 0
    }
    return sum
  }
  if (kind === 4) data = Uint32Array.from(JSON.parse(JSON.stringify(Array.from(data))))
  for (const v of data) {
    let x = v
    if (kind === 0) for (let j = 0; j < rounds; j++) x = (Math.imul(x, 1664525) + 1013904223) >>> 0
    if (kind === 1) x = v % 5000
    if (kind === 2) x = 255 - (v & 255)
    if (kind === 3) x = (v % 29 === 0 ? 100 : 0) + (v % 7)
    sum = (sum + x) >>> 0
  }
  return sum
}

export function validSettings(c: import('./bench').Settings) {
  return (
    [32768, 65536, 262144, 524288].includes(c.size) &&
    [2048, 4096, 8192, 16384].includes(c.chunk) &&
    Number.isInteger(c.workers) &&
    c.workers >= 1 &&
    c.workers <= 8 &&
    Number.isInteger(c.kind) &&
    c.kind >= 0 &&
    c.kind < workloads.length &&
    Number.isInteger(c.rounds) &&
    c.rounds >= 8 &&
    c.rounds <= 96 &&
    typeof c.reuse === 'boolean' &&
    typeof c.fail === 'boolean'
  )
}
