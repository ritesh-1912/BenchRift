import { valid, begin, type Career } from './model'
let db: Promise<IDBDatabase> | undefined
function open() {
  return (db ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('benchrift.career.v1', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('garage')
    req.onsuccess = () => resolve(req.result)
    req.onerror = req.onblocked = () => reject(Error('Storage unavailable'))
  }))
}
let memory: Career | undefined
export async function load() {
  if (memory) return memory
  const conn = await open()
  const value = await new Promise<Career>((resolve, reject) => {
    const req = conn.transaction('garage').objectStore('garage').get('career')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  if (value && !valid(value)) throw Error('Invalid save')
  return (memory ??= value || begin())
}
export async function persist(c: Career) {
  memory = c
  const conn = await open()
  await new Promise<void>((resolve, reject) => {
    const tx = conn.transaction('garage', 'readwrite')
    tx.objectStore('garage').put(c, 'career')
    tx.oncomplete = () => resolve()
    tx.onerror = tx.onabort = () => reject(tx.error)
  })
}
