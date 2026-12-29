import {
  sale,
  plan,
  blank,
  goals,
  keys,
  type Brief,
  type Step,
  type Pattern,
  type Proposal,
} from './planner.ts'
import type { Session } from '../interviews/session.ts'
import type { Report } from '../review/model.ts'
import { cacheKind } from '../studio/graph.ts'

export type Mode = 'Guided' | 'Custom' | 'Manual'
export type Entry = Step & {
  note?: string
  fork?: boolean
  answers?: string[]
  sql?: Session['sql']
  tested?: boolean
  tried?: boolean
  searched?: number
  prediction?: boolean
}
export type Book = {
  id: string
  mode: Mode
  brief: Brief
  prompt: string
  pattern: Pattern
  steps: Entry[]
  at: number
  length: number
  estimate: number
  time: number
}
export function start(
  mode: Mode,
  brief: Brief,
  prompt: string,
  pattern: Pattern,
  estimate: number,
): Book {
  const steps =
    mode === 'Manual'
      ? [
          {
            name: 'Empty canvas',
            why: 'Add a client, an API, a database and a response. Connect them in order, then test the path.',
            parent: -1,
            d: blank(),
            g: goals(brief),
          },
        ]
      : plan(brief, pattern)
  return {
    id: crypto.randomUUID(),
    mode,
    brief,
    prompt,
    pattern,
    steps,
    at: 0,
    length: steps.length,
    estimate,
    time: Date.now(),
  }
}
export function append(b: Book, p: Proposal, fork: boolean, note: string): Book {
  const entry: Entry = { name: p.name, why: p.why, d: p.d, g: p.g, fork, note, parent: b.at }
  return { ...b, steps: [...b.steps, entry], at: b.steps.length }
}
export function official(b: Book) {
  const g = goals(sale),
    s = b.steps[b.at]
  return (
    b.mode === 'Guided' &&
    keys.every((k) => sale[k] === b.brief[k]) &&
    (Object.keys(g) as (keyof typeof g)[]).every((k) => g[k] === s.g[k])
  )
}
export function lineage(b: Book) {
  const path: number[] = []
  for (let i = b.at; i >= 0; i = b.steps[i].parent) path.unshift(i)
  return path
}
export function questions(s: Entry, r: Report) {
  const p = s.d.graph.parts.find((p) => cacheKind(p.kind))
  return [
    [
      'Traffic',
      'How did you size the API pool?',
      s.g.reads +
        ' reads plus ' +
        s.g.writes +
        ' writes reach the system each second. Explain what happens when you remove a copy.',
    ],
    [
      'Storage',
      p
        ? 'What happens if the cache misses more often?'
        : 'Why send all reads directly to storage?',
      r.list[2].evidence,
    ],
    ['Seat ownership', 'What stops two customers from buying H12?', r.list[5].evidence],
    ['Payment', 'How do you handle a lost payment reply?', r.list[6].evidence],
    ['Recovery', 'What would you check before switching regions?', r.list[7].evidence],
    [
      'Budget',
      'What did you trade away to fit the budget?',
      r.peak.cost + ' steady credits and ' + r.spike.cost + ' total with a burst.',
    ],
    ['Monitoring', 'Which warning would you watch first?', r.findings[0].detail],
  ]
}
export function learning(b: Book, r: Report) {
  const line = lineage(b).map((i) => b.steps[i]),
    s = b.steps[b.at]
  const decision = line.some((t) => t.note && t.note.trim().length >= 12)
  const tested = !!s.tested
  const answered = (s.answers ?? []).filter((v) => v.trim().length >= 12).length
  return [
    ['Requirements', 15, 15, 'Confirmed the workload and targets'],
    [
      'Capacity',
      15,
      Number(b.estimate === goals(b.brief).reads) * 10 + Number(line.some((t) => t.prediction)) * 5,
      '10 for estimating reads and 5 for predicting storage pressure',
    ],
    [
      'Design choices',
      20,
      Number(decision) * 10 + Number(line.some((t) => t.tried)) * 10,
      '10 for a recorded rationale and 10 for a comparison',
    ],
    [
      'Data correctness',
      15,
      Number(tested && r.safe) * 10 + Number(s.sql?.count === 1) * 5,
      '10 for modeled safety and 5 for one local claim',
    ],
    [
      'Failure handling',
      15,
      [4, 7, 9].filter((i) => tested && r.list[i].ok).length * 5,
      '5 each for outage, recovery and combined stress',
    ],
    ['Cost', 10, Number(tested && r.list[8].ok) * 10, 'Verify the steady budget'],
    [
      'Defense',
      10,
      Math.floor((Math.min(7, answered) * 10) / 7),
      'Coverage of seven recorded explanations. A person must judge quality.',
    ],
  ] as const
}
