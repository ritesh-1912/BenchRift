import {
  official,
  starter,
  generate,
  keys,
  invalid,
  validDesign,
  destination,
  verify,
  type Brief,
  type Design,
} from './model.ts'
import type { Proof } from './sql'
export type Stamp = { design: Design; time: number; prediction: number; note: string }
export type Project = {
  id: string
  name: string
  brief: Brief
  design: Design
  opponent: Design
  mission: number
  time: number
  records: (Stamp | null)[]
  answers: string[]
  predictions: number[]
  notes: string[]
  links: string[]
  proof?: Proof
  changes: { name: string; design: Design }[]
}
export function create(brief: Brief = { ...official }, design: Design = { ...starter }): Project {
  return {
    id: crypto.randomUUID(),
    name: keys.every((k) => brief[k] === official[k])
      ? 'One-Billion-Link Challenge'
      : 'Custom link service',
    brief,
    design,
    opponent: generate(brief, false),
    mission: 0,
    time: Date.now(),
    records: Array(5).fill(null),
    answers: Array(5).fill(''),
    predictions: Array(5).fill(-1),
    notes: Array(5).fill(''),
    links: [],
    changes: [],
  }
}
export const isOfficial = (p: Project) => keys.every((k) => p.brief[k] === official[k])
export function valid(p: Project) {
  const list = (l: unknown[], check: (v: any) => boolean) =>
    Array.isArray(l) && l.length === 5 && l.every(check)
  const response = (v: unknown) => typeof v === 'string' && v.length <= 1500
  return (
    typeof p.id === 'string' &&
    /^[a-z0-9-]{1,60}$/i.test(p.id) &&
    response(p.name) &&
    !invalid(p.brief) &&
    Number.isFinite(p.time) &&
    Number.isInteger(p.mission) &&
    p.mission >= 0 &&
    p.mission < 5 &&
    validDesign(p.design) &&
    validDesign(p.opponent) &&
    list(
      p.records,
      (v) => v === null || (validDesign(v.design) && response(v.note) && Number.isFinite(v.time)),
    ) &&
    list(p.answers, response) &&
    list(p.notes, response) &&
    list(p.predictions, (v) => Number.isInteger(v) && v >= -1 && v < 4) &&
    Array.isArray(p.links) &&
    p.links.length <= 100 &&
    p.links.every((v) => typeof v === 'string' && destination(v) === v) &&
    Array.isArray(p.changes) &&
    p.changes.length <= 50 &&
    p.changes.every((c) => response(c.name) && validDesign(c.design)) &&
    (!p.proof ||
      (typeof p.proof.version === 'string' &&
        typeof p.proof.result === 'string' &&
        Array.isArray(p.proof.steps) &&
        p.proof.steps.every((t) =>
          [t.label, t.connection, t.sql, t.result].every((x) => typeof x === 'string'),
        )))
  )
}
const prefix = 'benchrift.links.1.'
export function save(p: Project) {
  try {
    localStorage.setItem(prefix + p.id, JSON.stringify({ ...p, time: Date.now() }))
    return true
  } catch {
    return false
  }
}
export function recent() {
  const out: Project[] = []
  try {
    for (const k of Object.keys(localStorage))
      if (k.startsWith(prefix)) {
        try {
          const p = JSON.parse(localStorage.getItem(k)!)
          if (k === prefix + p.id && valid(p)) out.push(p)
        } catch {
          /* Skip damaged saves. */
        }
      }
  } catch {
    /* Private storage can be disabled. */
  }
  return out.sort((a, b) => b.time - a.time)
}
export function erase(id: string) {
  localStorage.removeItem(prefix + id)
}
export function proved(p: Project) {
  return (
    !!p.proof &&
    p.proof.unique &&
    p.proof.retry &&
    p.proof.distinct === 2 &&
    p.design.unique &&
    p.design.retry
  )
}
export function gate(p: Project) {
  const i = p.mission
  if (p.predictions[i] < 0) return 'Make a prediction first. Wrong guesses are welcome.'
  if (!p.links.length) return 'Create your first short link in the product preview.'
  const checks = verify(p.brief, p.design)
  if (!checks[i].ok) return checks[i].reason
  if (i === 3 && !proved(p)) return 'Run the SQL race with uniqueness and retry enabled.'
  if (i === 4) {
    const missed = checks.findIndex((t) => !t.ok)
    if (missed >= 0)
      return 'Final design fails mission ' + (missed + 1) + '. ' + checks[missed].reason
    if (p.records.slice(0, 4).some((r) => !r))
      return 'Complete the earlier missions before the global launch.'
    if (!proved(p)) return 'Return to Duplicate code and rerun the SQL race for these settings.'
  }
  return ''
}
