import { Store } from './model'
self.onmessage = ({ data: { d, old, current } }) => {
  const arrival = 40 + d.late
  const store = new Store()
  let refused = 0,
    correct = 0,
    hits = 0
  const before = performance.now()
  for (let i = 0; i < 10000; i++) {
    const item = { version: old, time: 0, source: 'Read A' }
    store.put(i, item, false)
    store.invalidate(i, current)
    if (!store.put(i, { ...item, time: arrival }, true)) refused++
    if (!store.get(i, arrival, d.ttl)) {
      store.put(i, { version: current, time: arrival, source: 'Database' }, true)
    }
    const found = store.get(i, arrival + 1, d.ttl)
    if (found) hits++
    if (found?.version === 43 && !store.get(i, arrival + d.ttl, d.ttl)) correct++
  }
  const cacheMs = performance.now() - before

  self.postMessage({ cacheMs, hits, refused, correct })
}
