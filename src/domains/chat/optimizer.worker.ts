import { battle, cost, generate, type Brief, type Network, type Load, type Design } from './model'
self.onmessage = ({ data }: { data: { b: Brief; n: Network; load: Load } }) => {
  const { b, n, load } = data
  const base = generate(b, 2)
  let best: Design | undefined,
    tried = 0
  for (const gateways of new Set([base.gateways, Math.ceil(b.connections / base.capacity)]))
    for (const workers of new Set([base.workers, Math.max(1, Math.ceil((5 * b.peak) / 500000))]))
      for (const brokers of new Set([base.brokers, Math.max(1, base.brokers - 1)]))
        for (const mode of ['Hybrid', 'Read'] as const) {
          const d = { ...base, gateways, workers, brokers, mode }
          tried++
          if (!battle(b, [d], n, load).rows[0].fail && (!best || cost(d) < cost(best))) best = d
        }
  postMessage({ best, tried })
}
