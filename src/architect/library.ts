import { validate } from '../review/storage'
import { invalid } from './planner'
import type { Book } from './journey'
const key = 'benchrift.architect.1.'
export function persist(b: Book) {
  try {
    localStorage.setItem(key + b.id, JSON.stringify({ ...b, time: Date.now() }))
    return true
  } catch {
    return false
  }
}
export function erase(id: string) {
  localStorage.removeItem(key + id)
}
export function restore() {
  const out: Book[] = []
  try {
    for (const k of Object.keys(localStorage).filter((k) => k.startsWith(key))) {
      try {
        const b = JSON.parse(localStorage.getItem(k)!) as Book
        if (
          typeof b.id !== 'string' ||
          key + b.id !== k ||
          invalid(b.brief) ||
          !['Guided', 'Custom', 'Manual'].includes(b.mode) ||
          !Number.isFinite(b.time) ||
          typeof b.prompt !== 'string' ||
          !Array.isArray(b.steps) ||
          !b.steps[b.at] ||
          !Number.isInteger(b.at) ||
          ![1, 5].includes(b.length) ||
          b.length > b.steps.length
        )
          continue
        b.steps.forEach((s, i) => {
          validate({ source: s.name, g: s.g, d: s.d })
          if (
            typeof s.why !== 'string' ||
            (s.sql &&
              (typeof s.sql.label !== 'string' ||
                !Array.isArray(s.sql.steps) ||
                s.sql.steps.some(
                  (v) =>
                    ![v.sql, v.label, v.connection, v.result].every((x) => typeof x === 'string'),
                ))) ||
            (s.searched !== undefined && !Number.isInteger(s.searched)) ||
            (s.answers && s.answers.length !== 7) ||
            !Number.isInteger(s.parent) ||
            s.parent >= i ||
            s.parent < -1 ||
            (s.answers &&
              (!Array.isArray(s.answers) || s.answers.some((a) => typeof a !== 'string'))) ||
            (s.note !== undefined && typeof s.note !== 'string')
          )
            throw Error()
        })
        out.push(b)
      } catch {
        /* Skip damaged local entries independently. */
      }
    }
  } catch {
    /* Storage is optional. */
  }
  return out.sort((a, b) => b.time - a.time)
}
