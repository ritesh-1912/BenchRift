import { part, wire, type Graph, type Project } from './graph.ts'

export const templates = {
  sale: { title: 'Flash Sale Replay', description: 'Compare direct lookups with a price cache.' },
  split: { title: 'Split traffic', description: 'Distribute requests across two servers.' },
  jobs: { title: 'Order processing', description: 'Buffer a surge of work with a queue.' },
  blank: { title: 'Untitled project', description: 'Build a system from scratch.' },
}
export type Template = keyof typeof templates

function sale(cache: boolean): Graph {
  const client = part('client', 0, 0, 'Shoppers'),
    api = part('api', 230, 0, 'Search API'),
    db = part('db', 460, 190),
    reply = part('reply', 690, 0, 'Replies'),
    c = part('cache', 460, 0)
  api.rate = 1000
  if (!cache) {
    db.y = 0
    return {
      name: 'Direct lookup',
      parts: [client, api, db, reply],
      wires: [wire(client, api), wire(api, db), wire(db, reply)],
    }
  }
  return {
    name: 'Cached',
    parts: [client, api, c, db, reply],
    wires: [
      wire(client, api),
      wire(api, c),
      wire(c, reply, 'hit'),
      wire(c, db, 'miss'),
      wire(db, reply),
    ],
  }
}
function parallel(): Graph {
  const c = part('client', 0, 100),
    bal = part('balance', 230, 100),
    a = part('api', 470, 0, 'Server 1'),
    b = part('api', 470, 200, 'Server 2'),
    r = part('reply', 710, 100)
  a.rate = b.rate = 60
  return {
    name: 'Round robin',
    parts: [c, bal, a, b, r],
    wires: [wire(c, bal), wire(bal, a), wire(bal, b), wire(a, r), wire(b, r)],
  }
}
function jobs(): Graph {
  const c = part('client', 0, 0, 'Checkouts'),
    q = part('queue', 230, 0),
    worker = part('worker', 460, 0),
    r = part('reply', 690, 0, 'Orders')
  q.rate = 60
  return {
    name: 'Queued',
    parts: [c, q, worker, r],
    wires: [wire(c, q), wire(q, worker), wire(worker, r)],
  }
}
export function createProject(key: Template): Project {
  const graphs =
    key === 'sale'
      ? [sale(false), sale(true)]
      : key === 'split'
        ? [parallel()]
        : key === 'jobs'
          ? [jobs()]
          : [{ name: 'Design 1', parts: [], wires: [] }]
  return {
    version: 1,
    name: templates[key].title,
    load: { pattern: key === 'jobs' ? 'spike' : 'steady', count: 100 },
    graphs,
  }
}

// Three read replicas with different service rates. Every lookup has the same answer.
export function domino() {
  const client = part('client', 0, 148, 'Shoppers'),
    lb = part('balance', 224, 148, 'Load balancer'),
    reply = part('reply', 765, 148, 'Replies')
  const replicas = [60, 80, 40].map((rate, i) => ({
    ...part('db', 500, i * 148, 'Replica ' + String.fromCharCode(65 + i)),
    rate,
  }))
  const g: Graph = {
    name: 'The Domino Effect',
    parts: [client, lb, ...replicas, reply],
    wires: [wire(client, lb), ...replicas.flatMap((r) => [wire(lb, r), wire(r, reply)])],
  }
  return { g, load: { count: 120, pattern: 'steady' } as const }
}
