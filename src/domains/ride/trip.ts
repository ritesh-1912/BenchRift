import { action, buy, type Receipt } from '../store/projects.ts'
import { generate, official as sale, replay } from '../store/model.ts'
import { initial, nextChat } from '../chat/devices.ts'
import { generate as chatPlan, official as orbit, network } from '../chat/model.ts'
import { point, route, zones, clear, type Road } from '../food/roads.ts'
import { rank } from './dispatch.ts'
import { money, type Design, type Result } from './model.ts'
const checkout = generate(sale, 2),
  snapshot = replay(sale, checkout)[25]
export const types = ['Mini', 'Sedan', 'Premium', 'Pool']
export const fresh = (from = 0, id = 4821) => ({
  id,
  from,
  to: (from + 3) % 6,
  kind: 0,
  online: true,
  phase: 'Quote',
  fare: 0,
  payout: 0,
  charges: null as Receipt | null,
  time: 0,
  last: 0,
  start: 0,
  arrive: 0,
  seconds: 0,
  car: 0,
  queue: [] as ReturnType<typeof rank>,
  path: [] as number[],
  road: clear as Road,
  log: [] as { i: number; time: number; text: string }[],
  messages: [] as string[],
  rating: 0,
})
export type Ride = ReturnType<typeof fresh>
export function quotes(o: Ride, d: Design, f: Result['end']) {
  return [1, 1.23, 1.55, 1 - d.discount / 100].map((x) =>
    Math.round(x * f.parts[o.from].surge * d.base),
  )
}
export const pin = (id: number) => String(1000 + (id % 9000))
export type Command =
  | 'Book ride'
  | 'Accept offer'
  | 'Reject offer'
  | 'Wait 5 s'
  | 'Competing claim'
  | 'Cancel ride'
  | 'Start trip'
  | 'Advance'
  | 'End trip'
  | 'Pay fare'
  | 'Retry payment'
  | 'Send'
  | 'Toggle network'
  | 'Rate'
  | 'Find another'
  | 'Reroute'
export function step(old: Ride, cmd: Command, d: Design, f: Result['end'], r: Road, value = '') {
  const o = structuredClone(old)
  const log = (i: number, text: string) => o.log.push({ i, time: o.time, text })
  const offer = () => {
    if (o.car >= o.queue.length) {
      o.phase = 'Cancelled'
      log(4, 'No more candidates. Hold released.')
      return
    }
    o.phase = 'Offer'
    o.seconds = d.timeout
    log(11, 'Offer to ' + o.queue[o.car].name + ' · expires in ' + o.seconds + ' seconds')
  }
  const move = (n: number, to: number) => {
    const leg = route(n, to, 'A*', r)
    o.path = leg.path
    o.start = o.time
    o.arrive = o.time + leg.time
    o.road = r
    log(9, 'A* · ' + leg.path.join(' → '))
  }
  const moving = ['Pickup', 'Riding'].includes(o.phase)
  if (cmd === 'Toggle network') {
    o.online = !o.online
    if (o.online) o.last = o.time
    log(1, o.online ? 'Connected. Latest GPS received.' : 'Offline. Location frozen.')
  } else if (cmd === 'Send' && value.trim()) {
    const chat = nextChat(initial(), { type: 'send', device: 0, text: value }, chatPlan(orbit, 2), {
      ...network,
      gateway: !o.online || f.f.gateway,
    })
    const m = chat.messages[0]
    if (m) o.messages.push(m.text + (m.copies[1] ? ' · Delivered' : ' · Offline'))
  } else if (cmd === 'Book ride' && o.phase === 'Quote' && o.from !== o.to) {
    log(0, 'Passenger requested ' + types[o.kind])
    if (f.f.down && !d.backup) {
      log(7, 'Writer unavailable. Enable backup or clear fault.')
      return o
    }
    if (o.kind === 3 && !d.pooling) {
      log(10, 'Enable pooling first.')
      return o
    }
    o.fare = quotes(o, d, f)[o.kind]
    o.payout = Math.round((o.fare * (100 - d.commission)) / 100) + d.bonus
    log(5, 'Quote locked at ' + money(o.fare) + ' including surge.')
    o.queue = rank(o.from, d, r, d.preference)
    log(4, 'Ranked ' + o.queue.length + ' candidates via ' + d.match)
    offer()
  } else if (cmd === 'Competing claim' && o.phase === 'Offer') {
    log(
      7,
      d.lock
        ? 'Second reservation blocked. Only this offer owns the hold.'
        : 'Two promises for one driver. Enable Atomic reservation.',
    )
  } else if (
    cmd === 'Accept offer' &&
    o.phase === 'Offer' &&
    o.online &&
    !f.f.gateway &&
    o.seconds > 0
  ) {
    o.phase = 'Pickup'
    log(7, 'Reserved driver #' + o.queue[o.car].id)
    move(o.queue[o.car].n, zones[o.from])
  } else if ((cmd === 'Wait 5 s' || cmd === 'Reject offer') && o.phase === 'Offer') {
    if (cmd === 'Wait 5 s') {
      o.seconds = Math.max(0, o.seconds - 5)
      o.time += 5 / 60
    }
    if (cmd === 'Reject offer' || !o.seconds) {
      if (cmd === 'Wait 5 s' && !d.lease) {
        log(7, 'Expired offer still holds the car. Enable expiry or cancel.')
        return o
      }
      log(7, cmd === 'Reject offer' ? 'Driver declined.' : 'Hold expired.')
      o.car++
      if (d.retry) offer()
      else o.phase = 'Declined'
    }
  } else if (cmd === 'Find another' && o.phase === 'Declined') offer()
  else if (cmd === 'Cancel ride' && ['Offer', 'Declined', 'Pickup'].includes(o.phase)) {
    o.phase = 'Cancelled'
    log(8, 'Hold released. No charge.')
  } else if (cmd === 'Advance' && moving) {
    o.time = Math.min(o.arrive, o.time + (value === 'stop' ? Infinity : 1))
    if (o.online && !f.f.gateway) o.last = o.time
    log(
      2,
      o.last === o.time ? 'Position received.' : 'Position delayed. Passenger sees the last fix.',
    )
  } else if (cmd === 'Reroute' && moving) {
    const [u, v] = point(o.path, o.time - o.start, o.road)
    move(Math.round(u) + 13 * Math.round(v), zones[o.phase === 'Pickup' ? o.from : o.to])
  } else if (cmd === 'Start trip' && o.phase === 'Pickup' && o.time >= o.arrive && o.online) {
    if (value !== pin(o.id)) {
      log(8, 'Incorrect PIN. Trip remains locked.')
      return o
    }
    log(8, 'PIN verified. Trip started.')
    o.phase = 'Riding'
    move(zones[o.from], zones[o.to])
  } else if (cmd === 'End trip' && o.phase === 'Riding' && o.time >= o.arrive && o.online) {
    o.phase = 'Due'
    log(8, 'Arrived. Ready for payment.')
  } else if (cmd === 'Pay fare' && o.phase === 'Due') {
    o.charges = buy(o.id, 'Drift', snapshot, { ...checkout, key: d.safe })
    if (f.f.lost) {
      o.charges.state = 'Uncertain'
      o.phase = 'Uncertain'
      log(12, 'Bank debited. Reply lost. Retry with the same ID.')
    } else {
      o.phase = 'Paid'
      log(12, 'Payment confirmed.')
    }
  } else if (cmd === 'Retry payment' && o.phase === 'Uncertain' && o.charges) {
    o.charges = action(o.charges, 'Retry payment')
    log(
      12,
      o.charges.charges === 1
        ? 'Existing charge reused.'
        : 'Duplicate charge created. Enable Stable payment ID.',
    )
    o.phase = 'Paid'
  } else if (cmd === 'Rate' && o.phase === 'Paid' && /^[1-5]$/.test(value)) {
    o.rating = +value
    o.phase = 'Complete'
    log(15, value + ' stars recorded.')
  }
  if (old.phase !== 'Paid' && o.phase === 'Paid')
    log(13, money(o.payout) + ' added once to driver wallet.')
  return o
}
