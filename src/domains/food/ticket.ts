import { action, buy } from '../store/projects.ts'
import { official as sale, generate, replay } from '../store/model.ts'
import { initial, nextChat } from '../chat/devices.ts'
import { generate as chatPlan, official as orbit, network } from '../chat/model.ts'
import { route, candidates, point, names, zones, shops, type Road } from './roads.ts'
import { type Design, type Fault } from './model.ts'
const checkout = generate(sale, 2)
const snapshot = replay(sale, checkout)[25]
export const menu = ['Margherita', 'Masala dosa', 'Rice bowl', 'Biryani', 'Ramen', 'Chai combo']
export const ticket = (shop = 0, home = 58, id = 1042) => ({
  id,
  shop,
  home,
  phase: 'Cart',
  minutes: 0,
  ready: 12,
  online: true,
  last: 0,
  rider: -1,
  at: 0,
  planned: null as Road | null,
  path: [] as number[],
  start: 0,
  arrive: 0,
  offlineAt: 0,
  trail: [] as { t: number; node: number; text: string }[],
  messages: [] as string[],
  rating: 0,
  receipt: null as ReturnType<typeof buy> | null,
})
export type Ticket = ReturnType<typeof ticket>
export type Command =
  | 'Place order'
  | 'Accept order'
  | 'Reject order'
  | 'Accept delivery'
  | 'Ready now'
  | 'Collect food'
  | 'Deliver'
  | 'Cancel order'
  | 'Reconnect'
  | 'Disconnect'
  | 'Refund'
  | 'Retry payment'
  | 'Advance'
  | 'Send'
  | 'Replay old GPS'
  | 'Competing claim'
  | 'Reroute'
export function transition(
  old: Ticket,
  cmd: Command,
  d: Design,
  r: Road,
  faults: Fault[],
  manual = -1,
  value = '',
) {
  const o = structuredClone(old),
    shop = zones[o.shop]
  const add = (node: number, text: string) => o.trail.push({ t: o.minutes, node, text })
  const move = (to: number) => {
    const leg = route(o.at, to, d.route, r)
    if (!leg.path.length) {
      add(6, 'No open route. Clear a road and retry.')
      return false
    }
    o.planned = r
    o.path = leg.path
    o.start = o.minutes
    o.arrive = o.minutes + leg.time
    add(6, leg.path.join(' → ') + ' · ' + leg.time.toFixed(1) + ' min')
    return true
  }
  const cancel = () => {
    o.phase = 'Cancelled'
    add(2, 'Cancelled. Released rider and kitchen slot.')
    if (d.refund && o.receipt) {
      o.receipt = action(o.receipt, 'Cancel order')
      add(3, 'NovaCart returned all charges.')
    } else add(3, 'Refund pending')
  }
  if (cmd === 'Place order' && o.phase === 'Cart') {
    add(0, 'Order submitted for ' + menu[o.shop])
    if (faults.includes('Database down') && !d.reserve) {
      add(11, 'Writer unavailable. No charge.')
      return o
    }
    o.receipt = buy(o.id, shops[o.shop], snapshot, { ...checkout, key: d.safe })
    if (o.receipt.state !== 'Confirmed') {
      add(3, 'Checkout failed')
      return o
    }
    add(3, 'NovaCart confirmed one simulated payment')
    if (faults.includes('Payment retries')) {
      o.receipt.state = 'Uncertain'
      o.phase = 'Uncertain'
      add(3, 'Payment reply missing. Retry with the same ID.')
    } else o.phase = 'Placed'
  } else if (cmd === 'Retry payment' && o.phase === 'Uncertain' && o.receipt) {
    o.receipt = action(o.receipt, 'Retry payment')
    o.phase = 'Placed'
    add(3, o.receipt.charges > 1 ? 'Duplicate payment' : 'Payment ID reused')
  } else if (cmd === 'Cancel order' && !['Delivered', 'Cancelled', 'Cart'].includes(o.phase))
    cancel()
  else if (cmd === 'Refund' && o.phase === 'Cancelled' && o.receipt && !o.receipt.refunds) {
    o.receipt = action(o.receipt, 'Request refund')
    add(3, 'Refund reconciled')
  } else if (cmd === 'Reject order' && o.phase === 'Placed') cancel()
  else if (cmd === 'Accept order' && o.phase === 'Placed') {
    if (faults.includes('Restaurant down')) {
      add(1, 'Restaurant offline')
      cancel()
      return o
    }
    o.phase = 'Preparing'
    o.ready += o.minutes
    add(1, 'Kitchen accepted · ready at +' + o.ready + ' min')
  } else if (cmd === 'Ready now' && ['Preparing', 'Assigned'].includes(o.phase)) {
    o.ready = o.minutes
    add(1, 'Meal ready')
  } else if (cmd === 'Accept delivery' && o.phase === 'Preparing' && o.online) {
    const list = candidates(shop, r, d.route, d.match, Math.max(0, o.ready - o.minutes), d.weight)
    const chosen = manual < 0 ? list[0] : list.find((x) => x.id === manual)
    if (!chosen) {
      add(4, 'No reachable rider')
      return o
    }
    o.rider = chosen.id
    o.at = chosen.trip.path[0]
    add(4, names[o.rider] + ' assigned once')
    if (move(shop)) o.phase = 'Assigned'
  } else if (
    cmd === 'Collect food' &&
    o.phase === 'Assigned' &&
    o.minutes >= Math.max(o.ready, o.arrive) &&
    o.online
  ) {
    o.at = shop
    if (move(o.home)) {
      o.phase = 'On the way'
      add(1, 'Food collected')
    }
  } else if (cmd === 'Deliver' && o.phase === 'On the way' && o.minutes >= o.arrive && o.online) {
    o.phase = 'Delivered'
    o.at = o.home
    add(2, 'Delivered. Rider released.')
  } else if (cmd === 'Replay old GPS' && o.rider >= 0) {
    const oldStamp = Math.max(0, o.last - 2)
    if (d.heartbeat) add(5, 'Ignored old location at +' + oldStamp + ' min. Kept newest sample.')
    else {
      o.last = oldStamp
      add(5, 'Old update replaced the current position.')
    }
  } else if (cmd === 'Competing claim' && ['Assigned', 'On the way'].includes(o.phase)) {
    add(
      4,
      d.lock
        ? 'Second claim blocked. One rider owns the order.'
        : 'Duplicate offer issued. Enable Atomic claim and retry.',
    )
  } else if (cmd === 'Disconnect' && o.online) {
    o.online = false
    o.offlineAt = o.minutes
    add(5, 'GPS disconnected')
  } else if (cmd === 'Reconnect' && !o.online) {
    o.online = true
    o.last = o.minutes
    add(5, 'Newest location restored. Older events ignored.')
  } else if (
    cmd === 'Advance' &&
    o.phase !== 'Cart' &&
    !['Cancelled', 'Delivered'].includes(o.phase)
  ) {
    o.minutes += Number(value) || 1
    if (o.online && !faults.includes('GPS backlog') && !faults.includes('Tracking outage'))
      o.last = o.minutes
    if (!o.online)
      add(
        5,
        d.heartbeat
          ? 'Heartbeat missed. Rider unavailable.'
          : 'Location is stale. Rider still appears available.',
      )
  } else if (cmd === 'Send' && value.trim()) {
    const room = nextChat(initial(), { type: 'send', device: 0, text: value }, chatPlan(orbit, 2), {
      ...network,
      gateway: !o.online || faults.includes('Tracking outage'),
    })
    const msg = room.messages[0]
    if (msg) o.messages.push(msg.text + (msg.copies[1] ? ' · Delivered' : ' · Offline'))
  } else if (cmd === 'Reroute' && ['Assigned', 'On the way'].includes(o.phase)) {
    const [u, v] = point(o.path, o.minutes - o.start, o.planned ?? r)
    o.at = Math.round(u) + 13 * Math.round(v)
    move(o.phase === 'Assigned' ? shop : o.home)
  }
  return o
}
