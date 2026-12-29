import { parseProject } from '../studio/graph.ts'
import { read } from '../studio/projects'
import { historyList } from '../interviews/history'
import { limits, original, defaults, type Goals, type Setup } from './model.ts'

export type File = { source: string; d: Setup; g: Goals }
export type Snapshot = File & { id: string; at: number }
const prefix = 'benchrift.review.1.'
export const challenge = (): File => ({
  source: 'The 600-Credit Challenge',
  d: original(),
  g: { ...defaults },
})
export async function source(route: string): Promise<File> {
  const [, type, id, index] = route.split('/')
  if (!type) return challenge()
  if (type === 'architect') {
    const copy = snapshots().find((v) => v.id === id)
    if (copy) return copy
  }
  if (type === 'studio') {
    const project = read(id)?.project
    const graph = project?.graphs[+index]
    if (graph && project)
      return { source: project.name + ' · ' + graph.name, d: original(graph), g: { ...defaults } }
  }
  if (type === 'interview') {
    const x = (await historyList()).find((v) => v.id === id && v.caseId === 0 && v.finished)
    if (x) return { source: 'The Million Fan Rush', d: x.design, g: { ...defaults } }
  }
  throw Error(
    'This source is unavailable in this browser. Open it from Studio or Interview history.',
  )
}
export function validate(file: File) {
  const { source, d, g } = file
  if (!source || typeof source !== 'string' || source.length > 160) throw Error()
  const expected = original()
  for (const [obj, shape] of [
    [g, defaults],
    [d.fleet, expected.fleet],
    [d.schema, expected.schema],
  ]) {
    if (!obj || Array.isArray(obj) || Object.keys(obj).some((key) => !Object.hasOwn(shape, key)))
      throw Error()
  }
  parseProject(
    JSON.stringify({
      version: 1,
      name: 'Review',
      load: { count: 100, pattern: 'steady' },
      graphs: [d.graph],
    }),
  )
  for (const key of Object.keys(limits) as (keyof Goals)[]) {
    const [, lo, hi] = limits[key]
    if (!Number.isInteger(g[key]) || g[key] < lo || g[key] > hi) throw Error()
  }
  const { servers, shards, standby, guard, elastic } = d.fleet
  if (
    !Number.isInteger(servers) ||
    !Number.isInteger(shards) ||
    servers < 1 ||
    servers > 500 ||
    shards < 1 ||
    shards > 100
  )
    throw Error()
  if (
    ![
      standby,
      guard,
      elastic,
      d.dedupe,
      d.schema.atomic,
      d.schema.unique,
      d.schema.expiry,
      d.schema.foreign,
      d.schema.index,
    ].every((v) => typeof v === 'boolean')
  )
    throw Error()
  if (
    !Array.isArray(d.apis) ||
    d.apis.length !== 6 ||
    d.apis.some((e) => typeof e.method !== 'string' || typeof e.path !== 'string')
  )
    throw Error()
  return { source, d, g }
}
export function snapshots() {
  try {
    return Object.keys(localStorage)
      .filter((k) => k.startsWith(prefix))
      .flatMap((k) => {
        try {
          const s = JSON.parse(localStorage.getItem(k)!) as Snapshot
          return prefix + s.id === k && Number.isFinite(s.at)
            ? [{ ...validate(s), at: s.at, id: s.id }]
            : []
        } catch {
          return []
        }
      })
      .sort((a, b) => b.at - a.at)
  } catch {
    return []
  }
}
export function save(file: File) {
  const s = { ...validate(file), at: Date.now(), id: crypto.randomUUID() }
  localStorage.setItem(prefix + s.id, JSON.stringify(s))
  return s
}
export function erase(id: string) {
  localStorage.removeItem(prefix + id)
}
