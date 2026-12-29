import { expired, finish, type Session } from './session'
const memory = new Map<string, Session>()
let connection: Promise<IDBDatabase> | undefined
function database() {
  return (connection ??= new Promise((resolve, reject) => {
    const db = indexedDB.open('benchrift.interviews.v1', 1)
    db.onupgradeneeded = () => db.result.createObjectStore('sessions', { keyPath: 'id' })
    db.onsuccess = () => resolve(db.result)
    db.onerror = db.onblocked = () => reject(Error('Storage unavailable'))
  }))
}
export async function save(x: Session) {
  memory.set(x.id, x)
  try {
    const db = await database()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('sessions', 'readwrite')
      tx.objectStore('sessions').put(x)
      tx.oncomplete = () => resolve()
      tx.onabort = tx.onerror = () => reject()
    })
    return true
  } catch {
    return false
  }
}
export async function historyList() {
  try {
    const db = await database()
    const list = await new Promise<Session[]>((resolve, reject) => {
      const req = db.transaction('sessions').objectStore('sessions').getAll()
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject()
    })
    for (const x of list) if ((memory.get(x.id)?.modified ?? 0) < x.modified) memory.set(x.id, x)
  } catch {
    /* Use the in-memory sessions while this tab remains open. */
  }
  for (const x of memory.values()) if (!x.finished && expired(x)) void save(finish(x))
  return [...memory.values()].sort((a, b) => b.modified - a.modified)
}
export async function remove(id: string) {
  try {
    const db = await database()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('sessions', 'readwrite')
      tx.objectStore('sessions').delete(id)
      tx.oncomplete = () => resolve()
      tx.onabort = tx.onerror = () => reject()
    })
  } catch {
    if (connection && (await connection.catch(() => null))) return false
  }
  memory.delete(id)
  return true
}
