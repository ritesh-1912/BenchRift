import { strategies, type Strategy } from '../model.ts'

export const sizes = Array.from({ length: 10 }, (_, i) => (i + 1) * 100000)
export const repetitions = [3, 6, 9]
export const batchSize = 20
export type Config = { rows: number; hits: number; rounds: number }
export type Samples = Record<Strategy, number[]>
export type Progress = { label: string; completed: number }
export type Report = {
  config: Config
  samples: Samples
  plans: { scan: string; index: string }
  engine: string
  created: string
  prefillMs: number
  setupMs: number
  cacheHits: number
  checked: number
}

export function validate(config: Config) {
  const { rows, hits, rounds } = config
  if (
    !sizes.includes(rows) ||
    !repetitions.includes(rounds) ||
    !Number.isInteger(hits) ||
    hits < 0 ||
    hits > 100 ||
    hits % 5 !== 0
  )
    throw new Error('Unsupported benchmark settings.')
}

// The multiplier is coprime to all supported sizes, so each SKU occurs once.
// Scrambling prevents sorted row groups from giving a scan a shortcut.
export function catalogSQL(rows: number) {
  if (!sizes.includes(rows)) throw new Error('Unsupported catalog size.')
  return `CREATE TABLE products AS
SELECT sku, ((sku * 31 + 499) % 50000)::INTEGER AS cents
FROM (SELECT ((i * 65537) % ${rows})::INTEGER AS sku
      FROM range(${rows}) AS t(i));
CREATE TABLE indexed_products AS SELECT * FROM products;
CREATE INDEX sku_idx ON indexed_products(sku);`
}
export function lookupSQL(indexed: boolean, sku: number) {
  return (
    'SELECT sku, cents FROM ' + (indexed ? 'indexed_products' : 'products') + ' WHERE sku = ' + sku
  )
}

// Each pass repeats the hot keys and gets a fresh set of cold keys.
// Round zero is the untimed warm-up. A fixed workload makes reruns reproducible.
export function workload(config: Config, round: number) {
  const hotCount = config.hits / 5
  return Array.from({ length: batchSize }, (_, i) => {
    const slot = (i * 7) % batchSize
    const hot = slot < hotCount
    const offset = hot ? slot : slot + (round + 1) * batchSize
    return { sku: (offset * 7919 + 43) % config.rows, hot }
  })
}
export function order(round: number) {
  return strategies.map((_, i) => strategies[(i + round) % strategies.length])
}
export function checkResult(wanted: number, sku: number, cents: number) {
  if (sku !== wanted || cents !== (wanted * 31 + 499) % 50000)
    throw new Error('Product verification failed. This timing was discarded.')
}
export function summarize(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return {
    min: sorted[0],
    max: sorted.at(-1)!,
    median: (sorted[mid] + sorted[Math.ceil(sorted.length / 2) - 1]) / 2,
  }
}
