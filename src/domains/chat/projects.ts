import { initial, type Chat } from './devices.ts'
import {
  official,
  starter,
  valid,
  invalid,
  guided,
  verify,
  network,
  validNet,
  type Brief,
  type Design,
  type Network,
} from './model.ts'
import type { Proof } from './sql'
export const title = 'The Midnight Message Storm'
export type Project = {
  id: string
  name: string
  time: number
  brief: Brief
  design: Design
  net: Network
  mission: number
  picks: number[]
  records: (Design | null)[]
  history: { name: string; design: Design }[]
  notes: string[]
  answers: string[]
  chat: Chat
  proof?: Proof
  packetProof: boolean
}
export function create(brief = official, design = starter): Project {
  return {
    id: crypto.randomUUID(),
    name: guided(brief) ? title : 'Orbit · ' + brief.peak + ' messages/s',
    time: Date.now(),
    brief,
    design,
    net: network,
    mission: 0,
    picks: Array(5).fill(-1),
    records: Array(5).fill(null),
    notes: Array(5).fill(''),
    answers: Array(5).fill(''),
    history: [],
    chat: initial(),
    packetProof: false,
  }
}
export type Props = { p: Project; update: (v: Partial<Project>) => void }
export const replace = <T>(l: T[], i: number, v: T) => l.map((x, j) => (j === i ? v : x))
export const evidence = (p: Project) =>
  p.proof?.count === '1' && p.proof.rows === '43 · New, 44 · Year'
export function gate(p: Project) {
  const i = p.mission
  if (p.picks[i] < 0) return 'Predict the result first. Either answer is welcome.'
  const checks = verify(p.brief, p.design)
  if (!checks[i].ok) return checks[i].reason + '.'
  if ((i === 1 || i === 4) && !evidence(p)) return 'Run the SQL sync in The Missing Message.'
  if ((i === 2 || i === 4) && !p.packetProof)
    return 'Deliver the shuffled retry in Echoes in the Chat.'
  if (i === 4 && (p.records.slice(0, 4).some((x) => !x) || checks.some((x) => !x.ok)))
    return 'Record and pass the four earlier missions.'
  return ''
}
const prefix = 'benchrift.orbit.1.'
const text = (v: unknown) => typeof v === 'string' && v.length <= 2000
function list<T>(v: T[], length: number, test: (x: T) => boolean) {
  return Array.isArray(v) && v.length === length && v.every(test)
}
function clean(p: Project) {
  const c = p.chat
  return (
    text(p.id) &&
    /^[a-z0-9-]+$/i.test(p.id) &&
    text(p.name) &&
    Number.isFinite(p.time) &&
    !invalid(p.brief) &&
    valid(p.design) &&
    validNet(p.net) &&
    Number.isInteger(p.mission) &&
    p.mission >= 0 &&
    p.mission < 5 &&
    list(p.picks, 5, (x) => [-1, 0, 1].includes(x)) &&
    list(p.records, 5, (x) => x === null || valid(x)) &&
    list(p.notes, 5, text) &&
    list(p.answers, 5, text) &&
    Array.isArray(p.history) &&
    p.history.length <= 50 &&
    p.history.every((h) => text(h.name) && valid(h.design)) &&
    typeof p.packetProof === 'boolean' &&
    (!p.proof ||
      (evidence(p) &&
        text(p.proof.version) &&
        Array.isArray(p.proof.steps) &&
        p.proof.steps.every((s) => [s.sql, s.result, s.label, s.connection].every(text)))) &&
    list(c.online, 4, (v) => typeof v === 'boolean') &&
    list(c.slow, 4, (v) => typeof v === 'boolean') &&
    Array.isArray(c.groups) &&
    c.groups.length <= 8 &&
    c.groups.every(text) &&
    list(c.seq, c.groups.length + 1, Number.isSafeInteger) &&
    Number.isInteger(c.room) &&
    c.room >= 0 &&
    c.room < c.seq.length &&
    Number.isSafeInteger(c.now) &&
    Number.isSafeInteger(c.serial) &&
    Array.isArray(c.messages) &&
    c.messages.length <= 100 &&
    c.messages.every(
      (m) =>
        text(m.text) &&
        list(m.waits, 4, Number.isFinite) &&
        list(m.waitSince, 4, Number.isFinite) &&
        Number.isSafeInteger(m.id) &&
        [0, 1, 2, 3].includes(m.from) &&
        list(m.read, 4, (v) => typeof v === 'boolean') &&
        list(m.copies, 4, (x) => Number.isInteger(x) && x >= 0 && x <= 50) &&
        Array.isArray(m.steps) &&
        m.steps.length <= 60 &&
        m.steps.every((s) => text(s.label) && Number.isFinite(s.time) && Number.isInteger(s.node)),
    )
  )
}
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
          if (k === prefix + p.id && clean(p)) out.push(p)
        } catch {
          /* Skip unreadable local saves. */
        }
      }
  } catch {
    /* Work without storage. */
  }
  return out.sort((a, b) => b.time - a.time)
}
export function erase(id: string) {
  localStorage.removeItem(prefix + id)
}
