// A binary min-heap. A new event can schedule more events without sorting the
// entire replay again. Equal time and phase preserve insertion order.
type Task = { time: number; phase: number; serial: number; fire: () => void }
const earlier = (a: Task, b: Task) =>
  a.time < b.time ||
  (a.time === b.time && (a.phase < b.phase || (a.phase === b.phase && a.serial < b.serial)))
export class EventQueue {
  private heap: Task[] = []
  private serial = 0
  now = 0
  at(time: number, phase: number, fire: () => void) {
    if (!Number.isSafeInteger(time) || time < this.now)
      throw Error('Events cannot change the past.')
    const task = { time, phase, serial: this.serial++, fire }
    let i = this.heap.length
    while (i) {
      const parent = (i - 1) >> 1
      if (!earlier(task, this.heap[parent])) break
      this.heap[i] = this.heap[parent]
      i = parent
    }
    this.heap[i] = task
  }
  run() {
    const h = this.heap
    while (h.length) {
      const task = h[0],
        tail = h.pop()!
      if (h.length) {
        let i = 0
        while (2 * i + 1 < h.length) {
          let j = 2 * i + 1
          if (j + 1 < h.length && earlier(h[j + 1], h[j])) j++
          if (!earlier(h[j], tail)) break
          h[i] = h[j]
          i = j
        }
        h[i] = tail
      }
      this.now = task.time
      task.fire()
    }
  }
}
