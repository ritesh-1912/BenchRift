import { defaults, fields, valid, type Inputs } from './model.ts'

export type Run = { time: number; input: Inputs }
export const storageKey = 'benchrift.runs.v1'
export function readRuns(data: string | null): Run[] {
  try {
    const saved = JSON.parse(data ?? '[]')
    if (!Array.isArray(saved)) return []
    return saved.filter(
      (run) =>
        Number.isSafeInteger(run?.time) &&
        Math.abs(run.time) < 8.64e15 &&
        fields.every((field) => valid(field, run.input?.[field])),
    )
  } catch {
    return []
  }
}

export function encode(input: Inputs) {
  const params = new URLSearchParams({ v: '1' })
  for (const field of fields) params.set(field, String(input[field]))
  return '?' + params.toString()
}

export function decode(search: string): Inputs | null {
  const params = new URLSearchParams(search)
  if (!search) return defaults
  if (params.get('v') !== '1') return null
  const input = { ...defaults }
  for (const field of fields) {
    const raw = params.get(field)
    if (!raw || !/^\d+$/.test(raw) || !valid(field, Number(raw))) return null
    input[field] = Number(raw)
  }
  return input
}
