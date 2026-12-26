// Each tick is 100 ms. Frame zero is the empty store, just before arrivals.
export const saleEnd = 10
export const total = 100
export type Design = {
  burst: boolean
  capacity: number
  cache: boolean
  hits: number
  replica: boolean
  outage: boolean
}
export const original: Design = {
  burst: false,
  capacity: 80,
  cache: true,
  hits: 65,
  replica: false,
  outage: false,
}
export type Frame = {
  arrived: number
  reads: number
  hits: number
  waiting: number[]
  incoming: number
  served: number
  cached: number
  offline: boolean
}
export type Request = { id: number; arrival: number; hit: boolean; finish: number }
export type Route = { frames: Frame[]; requests: Request[]; readers: number }
export type Side = 'A' | 'B'

function simulate(design: Design, side: Side): Route {
  const readers = side === 'B' && design.replica ? 2 : 1
  const hitRate = side === 'B' && design.cache ? design.hits : 0
  const requests: Request[] = []
  const queue: number[] = []
  let reads = 0,
    hits = 0
  const frames: Frame[] = [
    { arrived: 0, reads, hits, waiting: [], incoming: 0, served: 0, cached: 0, offline: false },
  ]

  // Once the sale ends, keep processing the queue without adding shoppers.
  for (let tick = 1; tick <= saleEnd || queue.length; tick++) {
    const incoming = design.burst
      ? tick === saleEnd
        ? total
        : 0
      : tick <= saleEnd
        ? total / saleEnd
        : 0
    let cached = 0
    for (let n = 0; n < incoming; n++) {
      const id = requests.length + 1
      // Distribute hits evenly, using the same IDs on every replay.
      const hit = Math.floor((id * hitRate) / 100) > hits
      requests.push({ id, arrival: tick - 1, hit, finish: hit ? tick : 0 })
      if (hit) {
        hits++
        cached++
      } else queue.push(id)
    }
    // An optional 0.3s interruption affects both routes, including replicas.
    const offline = design.outage && tick >= 5 && tick <= 7
    const served = queue.splice(0, offline ? 0 : (readers * design.capacity) / 10)
    for (const id of served) requests[id - 1].finish = tick
    reads += served.length
    frames.push({
      arrived: requests.length,
      reads,
      hits,
      waiting: [...queue],
      incoming,
      served: served.length,
      cached,
      offline,
    })
  }
  return { frames, requests, readers }
}

export function replay(design: Design) {
  if (
    !Number.isInteger(design.hits) ||
    design.hits < 0 ||
    design.hits > 100 ||
    design.capacity < 20 ||
    design.capacity > 160 ||
    design.capacity % 10 !== 0
  )
    throw new Error('Invalid design')
  const A = simulate(design, 'A')
  const B = simulate(design, 'B')
  return { A, B, end: Math.max(A.frames.length, B.frames.length) - 1 }
}

// A shorter route remains finished while the other drains.
export function at(route: Route, tick: number): Frame {
  return route.frames[tick] ?? { ...route.frames.at(-1)!, incoming: 0, served: 0, cached: 0 }
}
export function trace(route: Route, id: number, tick: number) {
  const req = route.requests[id - 1]
  if (tick <= req.arrival)
    return {
      state: 'pending',
      label: 'Not yet in the store',
      detail: 'Arrives in the batch starting at ' + seconds(req.arrival) + '.',
    }
  if (tick < req.finish) {
    const ahead = at(route, tick).waiting.indexOf(id)
    return {
      state: 'waiting',
      label: 'Waiting',
      detail:
        ahead === 0
          ? 'First in line for the database.'
          : ahead + ' ' + (ahead === 1 ? 'search is' : 'searches are') + ' ahead in the queue.',
    }
  }
  return {
    state: 'done',
    label: 'Complete',
    detail: req.hit
      ? 'A cache hit skipped the database.'
      : 'Database replied after ' + (req.finish - req.arrival) * 100 + ' ms.',
  }
}
export function seconds(tick: number) {
  return (tick / 10).toFixed(1) + ' s'
}

// Versioned, bounded inputs keep shared moments deterministic.
export function link(design: Design, tick: number, id: number) {
  const params = new URLSearchParams({
    v: '1',
    db: String(design.capacity),
    hits: String(design.hits),
    cache: String(+design.cache),
    replica: String(+design.replica),
    burst: String(+design.burst),
    outage: String(+design.outage),
    t: String(tick),
    id: String(id),
  })
  return '#canvas?' + params
}
export function readLink(hash: string) {
  const fallback = { design: original, tick: saleEnd, id: 87 }
  if (!hash.startsWith('#canvas?')) return fallback
  const p = new URLSearchParams(hash.slice(8))
  const design = {
    capacity: Number(p.get('db')),
    hits: Number(p.get('hits')),
    cache: p.get('cache') === '1',
    replica: p.get('replica') === '1',
    burst: p.get('burst') === '1',
    outage: p.get('outage') === '1',
  }
  const tick = Number(p.get('t')),
    id = Number(p.get('id'))
  if (
    hash !== link(design, tick, id) ||
    !Number.isInteger(id) ||
    id < 1 ||
    id > total ||
    !Number.isInteger(tick) ||
    tick < 0
  )
    return fallback
  try {
    if (tick <= replay(design).end) return { design, tick, id }
  } catch {
    /* Unsupported settings fall back to the example. */
  }
  return fallback
}

// Try each possible whole-percent hit rate on B. Reuse the queue model so
// this suggestion also works for a last-moment burst or an interruption.
export function firstClear(design: Design) {
  for (let hits = 0; hits < 100; hits++) {
    const route = simulate({ ...design, cache: true, hits }, 'B')
    if (!route.frames[saleEnd].waiting.length) return hits
  }
  return 100
}
