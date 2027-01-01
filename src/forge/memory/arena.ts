import { sizes, type Measurement } from './model.ts'
export function benchmark(progress: (size: number) => void) {
  const results: Measurement[] = []
  const median = (xs: number[]) => xs.sort((a, b) => a - b)[1]
  for (const size of sizes) {
    progress(size)
    // Every multiple of four is a miss. All implementations answer the same membership question.
    const data = Array.from({ length: size }, (_, i) => (i * 7919) % size)
    const keys = Array.from({ length: 128 }, (_, i) => (i % 4 ? (i * 3571) % size : size + i))
    for (let structure = 0; structure < 5; structure++) {
      const builds: number[] = [],
        lookups: number[] = []
      let found = 0
      for (let run = 0; run < 4; run++) {
        const start = performance.now()
        let has: (id: number) => boolean
        switch (structure) {
          case 0: {
            const arr = data.slice()
            has = (k) => arr.includes(k)
            break
          }
          case 1: {
            const map = new Map<number, boolean>()
            for (const id of data) map.set(id, true)
            has = (k) => map.has(k)
            break
          }
          case 2: {
            const set = new Set(data)
            has = (k) => set.has(k)
            break
          }
          case 3: {
            const sorted = data.slice().sort((a, b) => a - b)
            has = (k) => {
              let lo = 0,
                hi = size - 1
              while (lo <= hi) {
                const mid = (lo + hi) >>> 1
                if (sorted[mid] === k) return true
                if (sorted[mid] < k) lo = mid + 1
                else hi = mid - 1
              }
              return false
            }
            break
          }
          default: {
            const flags = new Uint8Array(size)
            for (const id of data) flags[id] = 1
            has = (k) => flags[k] === 1
          }
        }
        const built = performance.now()
        const answers = keys.map(has)
        const end = performance.now()
        if (answers.some((answer, i) => answer !== (i % 4 !== 0)))
          throw Error('Incorrect lookup result')
        found = answers.filter(Boolean).length
        if (run) {
          builds.push(built - start)
          lookups.push(end - built)
        }
      }
      results.push({ size, structure, build: median(builds), lookup: median(lookups), found })
    }
  }
  return results
}
