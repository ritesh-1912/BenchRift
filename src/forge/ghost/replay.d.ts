export type Action = [number, number, number, number, number, number]
export type Tape = { version: 'GH1'; seed: number; actions: Action[] }
export type Patch = {
  sequence: boolean
  cancel: boolean
  version: boolean
  atomic: boolean
  lock: boolean
  key: boolean
  session: boolean
}
export type Cell = {
  db: number
  ui: number
  want: number
  latest: number
  version: number
  shown: number
  pending: number
  write: number
  paint: number
}
export type Frame = {
  id: number
  k: number
  phase: number
  time: number
  before: Cell
  after: Cell
  note: string
  parent: number
  conflict: number
}
export function replay(
  tape: Tape,
  patch: Patch,
  record?: boolean,
): { frames: Frame[]; cells: Cell[]; signature: number; latency: number }
