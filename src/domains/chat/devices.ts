import { type Network, type Design } from './model.ts'
export const devices = ['Riya', 'Aarav', 'Riya · Laptop', 'Isha']
export const owner = [0, 1, 0, 3]
export const nodes = [
  'Devices',
  'Balancer',
  'Gateways',
  'Presence',
  'Router',
  'Broker',
  'Log',
  'Inbox',
  'Workers',
  'Delivery',
]
export type Step = { node: number; label: string; time: number }
export type Message = {
  id: number
  room: number
  seq: number
  from: number
  text: string
  created: number
  stored: boolean
  accepted: boolean
  ack: boolean
  lost: boolean
  attempts: number
  steps: Step[]
  copies: number[]
  read: boolean[]
  order: boolean
  waitSince: number[]
  waits: number[]
}
export type Chat = {
  online: boolean[]
  slow: boolean[]
  receipts: boolean
  room: number
  groups: string[]
  now: number
  seq: number[]
  messages: Message[]
  serial: number
  full: boolean
  historyReads: number
}
export const initial = (): Chat => ({
  online: [true, true, false, true],
  slow: [false, false, false, false],
  receipts: true,
  room: 0,
  groups: ['Midnight crew'],
  now: 0,
  seq: [0, 0],
  messages: [],
  serial: 0,
  full: false,
  historyReads: 0,
})
export type Command =
  | { type: 'send'; device: number; text: string }
  | { type: 'read' | 'connect' | 'restart' | 'slow'; device: number }
  | { type: 'retry'; id: number }
  | { type: 'room'; room: number }
  | { type: 'group'; text: string }
  | { type: 'crash' | 'sync' | 'receipts' | 'full' | 'tick' | 'clear' }
export const member = (room: number, i: number) => room > 0 || i !== 3
export function cursor(c: Chat, i: number, room: number) {
  let last = 0
  for (const m of c.messages
    .filter((m) => m.room === room && m.accepted)
    .sort((a, b) => a.seq - b.seq)) {
    if (!m.copies[i] || m.seq !== last + 1) break
    last = m.seq
  }
  return last
}
export function status(m: Message, i: number) {
  if (m.lost) return 'Lost'
  if (!m.accepted) return 'Pending'
  if (!m.ack) return 'No receipt'
  const targets = devices.map((_, j) => j).filter((j) => member(m.room, j) && owner[j] !== owner[i])
  const accounts = [...new Set(targets.map((j) => owner[j]))]
  if (accounts.every((a) => targets.some((j) => owner[j] === a && m.read[j]))) return 'Read'
  if (accounts.every((a) => targets.some((j) => owner[j] === a && m.copies[j]))) return 'Delivered'
  return 'Sent'
}
export function nextChat(old: Chat, cmd: Command, d: Design, n: Network): Chat {
  if (cmd.type === 'clear') return initial()
  const c = structuredClone(old)
  c.now += cmd.type === 'tick' ? 5000 : 100
  const trace = (m: Message, node: number, label: string, ms = 0) => {
    c.now += ms
    m.steps.push({ node, label, time: c.now - m.created })
    if (m.steps.length > 60) m.steps.splice(1, 1)
  }
  const blocked = n.gateway || (n.region && !d.replica)
  function deliver(m: Message, i: number, repeated = false) {
    if (
      !member(m.room, i) ||
      i === m.from ||
      !c.online[i] ||
      !m.accepted ||
      m.lost ||
      blocked ||
      n.broker
    )
      return
    if (m.copies[i] && (!repeated || d.dedup)) return
    const duplicates = !d.dedup && (m.id * 7) % 100 < n.duplicate ? 1 : 0
    if (m.waitSince[i] >= 0) {
      m.waits[i] += c.now - m.waitSince[i]
      m.waitSince[i] = -1
    }
    m.copies[i] += 1 + duplicates
    trace(
      m,
      9,
      'Delivered to ' + devices[i] + (m.copies[i] > 1 ? ' · duplicate' : ''),
      n.delay + (c.slow[i] ? 800 : 0),
    )
  }
  function send(m: Message) {
    if (!c.online[m.from] || blocked) {
      trace(m, 2, 'Waiting for a connection')
      return
    }
    if (m.lost || m.attempts >= 20) {
      return
    }
    m.attempts++
    trace(m, 2, 'Gateway attempt ' + m.attempts, n.delay + (c.slow[m.from] ? 800 : 0))
    if ((m.id * 13 + (m.attempts - 1) * 37) % 100 < n.loss) {
      trace(m, 2, 'Packet dropped · retry needed')
      return
    }
    if (d.durable && n.storage && !d.replica && !m.accepted) {
      trace(m, 6, 'Primary unavailable · no acknowledgment')
      return
    }
    const repeat = m.accepted
    if (!repeat) {
      m.accepted = true
      m.seq = ++c.seq[m.room]
      m.stored = d.durable
      m.order = d.ordered
      trace(m, 4, 'Assigned sequence ' + m.seq, 4)
      trace(
        m,
        6,
        m.stored ? 'Durable write complete' : 'Stored in gateway memory',
        m.stored ? 18 : 1,
      )
    } else trace(m, 4, d.dedup ? 'Stable ID recognized' : 'Processed retry as another copy', 4)
    m.ack = m.ack || !n.dropAck
    trace(m, 2, m.ack ? 'Sender acknowledged' : 'Acknowledgment dropped', n.delay)
    if (n.broker) {
      trace(m, 5, 'Broker paused · waiting')
      return
    }
    trace(m, 5, 'Routed to conversation ' + (m.room + 1), 10)
    for (let i = 0; i < devices.length; i++) {
      if (i === m.from || !member(m.room, i)) continue
      if (!c.online[i]) {
        if (m.waitSince[i] === -1 && !m.copies[i]) m.waitSince[i] = c.now
        trace(
          m,
          7,
          devices[i] + ' offline · ' + (d.inbox ? 'queued for sync' : 'no automatic sync'),
        )
      } else deliver(m, i, repeat)
    }
  }
  function sync(i: number) {
    if (!c.online[i] || blocked) return
    for (const m of c.messages) if (m.from === i && !m.accepted) send(m)
    if (!d.inbox || n.broker || (n.storage && !d.replica)) return
    const cursors = c.seq.map((_, room) => cursor(c, i, room))
    for (const m of c.messages) {
      if (!m.accepted || m.lost || !member(m.room, i) || (!c.full && m.seq <= cursors[m.room]))
        continue
      c.historyReads++
      if (!m.copies[i]) {
        trace(m, 7, 'Synchronizing ' + devices[i] + ' after #' + (c.full ? 0 : cursors[m.room]), 7)
        deliver(m, i)
      }
      if (c.receipts && m.read.some((seen, j) => seen && owner[j] === owner[i])) m.read[i] = true
    }
  }
  switch (cmd.type) {
    case 'room':
      c.room = cmd.room
      break
    case 'group': {
      const name = cmd.text.trim().slice(0, 32)
      if (!name || c.groups.includes(name) || c.groups.length >= 8) break
      c.room = c.groups.push(name)
      c.seq.push(0)
      break
    }
    case 'receipts':
      c.receipts = !c.receipts
      break
    case 'full':
      c.full = !c.full
      break
    case 'slow':
      c.slow[cmd.device] = !c.slow[cmd.device]
      break
    case 'connect':
      c.online[cmd.device] = !c.online[cmd.device]
      sync(cmd.device)
      break
    case 'restart':
      for (const m of c.messages) if (m.from !== cmd.device) m.copies[cmd.device] = 0
      sync(cmd.device)
      break
    case 'read':
      if (c.online[cmd.device] && c.receipts && !blocked)
        for (const m of c.messages) {
          if (m.room !== c.room || !m.copies[cmd.device] || m.read[cmd.device]) continue
          for (let j = 0; j < 4; j++)
            if (owner[j] === owner[cmd.device] && c.online[j]) m.read[j] = true
          trace(m, 9, 'Read on ' + devices[cmd.device], n.delay)
        }
      break
    case 'send': {
      if (!cmd.text.trim() || c.messages.length >= 100 || !member(c.room, cmd.device)) break
      const m: Message = {
        id: ++c.serial,
        seq: 0,
        room: c.room,
        from: cmd.device,
        text: cmd.text.slice(0, 350),
        created: c.now,
        accepted: false,
        stored: false,
        lost: false,
        ack: false,
        attempts: 0,
        steps: [],
        read: [false, false, false, false],
        copies: [0, 0, 0, 0],
        order: d.ordered,
        waitSince: [-1, -1, -1, -1],
        waits: [0, 0, 0, 0],
      }
      m.copies[m.from] = 1
      m.read[m.from] = true
      c.messages.push(m)
      trace(m, 0, 'Created on ' + devices[m.from])
      send(m)
      break
    }
    case 'retry': {
      const m = c.messages.find((m) => m.id === cmd.id)
      if (m) send(m)
      break
    }
    case 'crash':
      for (const m of c.messages) {
        if (!m.accepted || m.lost) continue
        if (!m.stored) {
          m.lost = true
          trace(m, 2, 'Gateway restarted · history lost')
        } else trace(m, 6, 'Restart survived · persisted')
      }
      break
    case 'sync':
      for (let i = 0; i < 4; i++) sync(i)
      break
  }
  return c
}
export function packets(order: number[], d: Design) {
  const arrivals = d.dedup ? [...new Set(order)] : [...order]
  if (!d.ordered) return arrivals
  const missing = [1, 2, 3].find((i) => !arrivals.includes(i)) ?? 4
  return arrivals.filter((n) => n < missing).sort((a, b) => a - b)
}
