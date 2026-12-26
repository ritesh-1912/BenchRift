import { parseProject, type Project } from './graph'
const prefix = 'benchrift.studio.v1.'
type Draft = { project: Project; modified: number }
const unsaved = new Map<string, Draft>()
export function save(id: string, project: Project) {
  const draft = { project, modified: Date.now() }
  try {
    localStorage.setItem(prefix + id, JSON.stringify(draft))
    unsaved.delete(id)
    return true
  } catch {
    unsaved.set(id, draft)
    return false
  }
}
export function read(id: string) {
  if (unsaved.has(id)) return unsaved.get(id)
  try {
    const value = JSON.parse(localStorage.getItem(prefix + id) ?? 'null')
    if (value && Number.isFinite(value.modified))
      return {
        project: parseProject(JSON.stringify(value.project)),
        modified: Number(value.modified),
      }
  } catch {
    /* An unreadable file should not block access to other projects. */
  }
}
export function recent() {
  const ids = new Set(unsaved.keys())
  try {
    for (const key of Object.keys(localStorage))
      if (key.startsWith(prefix)) ids.add(key.slice(prefix.length))
  } catch {
    /* session only */
  }
  return [...ids]
    .flatMap((id) => {
      const draft = read(id)
      return draft ? [{ ...draft, id, saved: !unsaved.has(id) }] : []
    })
    .sort((a, b) => b.modified - a.modified)
}
export function remove(id: string) {
  try {
    localStorage.removeItem(prefix + id)
  } catch {
    if (!unsaved.has(id)) return false
  }
  unsaved.delete(id)
  return true
}
export function download(project: Project) {
  downloadJSON(project, project.name)
}
export function downloadJSON(data: unknown, name: string) {
  const a = document.createElement('a')
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  )
  a.href = url
  a.download = name + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
