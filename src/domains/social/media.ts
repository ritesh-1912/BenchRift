import { initial, nextChat, status } from '../chat/devices'
import { generate, official as brief, network } from '../chat/model'
import { network as inspect, plan, official, practice } from '../stream/model'
export function orbit(id: number) {
  const c = nextChat(
    initial(),
    { type: 'send', device: 0, text: 'Ripple #' + id },
    generate(brief, 2),
    network,
  )
  return 'Orbit · ' + status(c.messages[0], 0)
}
export function pulse(cold: boolean) {
  const snapshot = inspect(official, plan(official, 2), 100, { ...practice, miss: cold })
  return { hit: snapshot.cache, origin: snapshot.origin }
}
