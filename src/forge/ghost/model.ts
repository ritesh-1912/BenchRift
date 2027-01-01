import { replay, type Tape, type Action, type Patch } from './replay.js'
export const names = [
  'Cart quantity',
  'Search results',
  'Removed product',
  'Like counter',
  'Last ticket',
  'Payment retry',
  'Expired session',
]
export const rules = [
  'The latest quantity wins on screen and in storage.',
  'Show results for the newest search. Numbers identify queries.',
  'A removed product must stay removed. Zero means absent.',
  'Each like adds one to the original 100.',
  'One seat can have one owner. Remaining stock cannot go negative.',
  'All attempts for one purchase must charge exactly once.',
  'A delayed profile must never restore a signed-out session.',
]
export const complaints = [
  'I selected five but my cart shows two.',
  'Results for my old search came back.',
  'I deleted the headphones but they reappeared.',
  'Two of us clicked Like but only one counted.',
  'Two people booked the same last seat.',
  'I retried checkout and received two charges.',
  'My profile returned after I signed out.',
]
export const original: Patch = {
  sequence: false,
  cancel: false,
  version: false,
  atomic: false,
  lock: false,
  key: false,
  session: false,
}
export const maya: Patch = {
  sequence: true,
  cancel: false,
  version: true,
  atomic: true,
  lock: true,
  key: true,
  session: true,
}
export const patches = [
  [
    'sequence',
    'Sequence responses',
    'if (id === latest) render(reply)',
    'Ignore older replies. The server can still accept their writes.',
  ],
  [
    'cancel',
    'Cancel delivery',
    'previous?.abort()',
    'Suppress outdated deliveries. Server work may already have happened.',
  ],
  [
    'version',
    'Version writes',
    'UPDATE item SET value = ?, rev = ? WHERE rev < ?',
    'Accept only a newer intent revision. The model assumes one shared ordered revision source.',
  ],
  [
    'atomic',
    'Atomic increment',
    'UPDATE posts SET likes = likes + 1',
    'Add in a single database operation, without saving a stale total.',
  ],
  [
    'lock',
    'Lock and recheck',
    'lock(seat); if (remaining > 0) reserve()',
    'Check availability again inside a protected section.',
  ],
  [
    'key',
    'Idempotency key',
    'chargeOnce(orderId)',
    'Keep one receipt for all retries of this order.',
  ],
  [
    'session',
    'Session generation',
    'if (epoch === activeEpoch) restore()',
    'Reject replies and writes from the old session after logout.',
  ],
] as const
export const fmt = (x: number) => x.toLocaleString('en-US')
export const letter = (i: number) => String.fromCharCode(65 + i)
export const opening: Tape = {
  version: 'GH1',
  seed: 847291,
  actions: [
    [0, 0, 800, 40, 2, 1],
    [0, 100, 80, 40, 5, 1],
  ],
}
export function sample(k: number, seed = 847291): Tape {
  const value = k === 6 ? 1 : k === 5 ? 1 : 2
  return {
    version: 'GH1',
    seed,
    actions: [
      [k, 0, 800, 40, value, 1],
      [k, 100, 80, 40, k === 2 || k === 6 ? 0 : k === 5 ? 1 : 5, 2],
    ],
  }
}
export const nightmare: Tape = {
  version: 'GH1',
  seed: 4830,
  actions: [
    ...sample(0).actions,
    ...sample(5).actions,
    ...sample(4).actions,
    ...sample(6).actions,
  ].sort((a, b) => a[1] - b[1]),
}
export const dna = (t: Tape) => 'GH1-' + t.seed + '-' + t.actions.map((a) => a.join('.')).join('_')
const integer = (n: number, lo: number, hi: number) => Number.isInteger(n) && n >= lo && n <= hi
export function valid(t: Tape) {
  return (
    t?.version === 'GH1' &&
    integer(t.seed, 0, 4294967295) &&
    Array.isArray(t.actions) &&
    integer(t.actions.length, 1, 24) &&
    t.actions.every(
      (a, i) =>
        Array.isArray(a) &&
        a.length === 6 &&
        a.every((v, j) => integer(v, [0, 0, 1, 1, 0, 1][j], [6, 60000, 5000, 5000, 99, 8][j])) &&
        (!i || t.actions[i - 1][1] <= a[1]),
    )
  )
}
export function decode(input: string): Tape | null {
  try {
    if (input.length > 12000) return null
    const text = input.trim()
    const [prefix, seed, rows] = text.split('-')
    const result: Tape = text.startsWith('{')
      ? JSON.parse(text)
      : {
          version: prefix,
          seed: +seed,
          actions: rows.split('_').map((x) => x.split('.').map(Number)),
        }
    if (!valid(result) || (!text.startsWith('{') && dna(result) !== text)) return null
    return { version: 'GH1', seed: result.seed, actions: result.actions }
  } catch {
    return null
  }
}
export function minimize(t: Tape, p: Patch) {
  const target = replay(t, p, false).signature
  let actions = t.actions,
    checks = 0
  if (target)
    for (let i = 0; i < actions.length && actions.length > 1;) {
      const next = actions.filter((_, j) => j !== i)
      checks++
      if (replay({ ...t, actions: next }, p, false).signature === target) {
        actions = next
        i = 0
      } else i++
    }
  return { tape: { ...t, actions }, checks, target }
}
export const settings = {
  seed: 847291,
  profile: 2,
  jitter: 150,
  users: 2,
  actions: 6,
  duplicate: false,
  loss: false,
  slow: false,
  interrupt: false,
  refresh: false,
  stale: false,
  expire: false,
  logging: false,
}
export type Settings = typeof settings
export const profiles = ['Localhost', 'Fast Wi-Fi', 'Mobile', 'Unstable', 'Congested', 'Custom']
export function generate(seed: number, s: Settings, k: number, size = s.actions): Tape {
  let state = seed >>> 0
  function rand(n: number) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return Math.floor((state / 4294967296) * n)
  }
  const actions: Action[] = []
  const spread = [2, 25, 120, 800, 300, s.jitter][s.profile]
  let at = 0
  for (let i = 0; i < size; i++) {
    const tab = 1 + (i % s.users)
    if (i) at += 10 + rand(110) + (s.logging ? 80 : 0)
    const work =
      10 +
      rand(spread) +
      (s.profile === 4 ? 250 : 0) +
      (s.slow ? 90 : 0) +
      (s.interrupt && i === 0 ? 450 : 0)
    const wire =
      6 +
      rand(Math.ceil(spread / 3)) +
      (s.loss && i === 0 ? 180 : 0) +
      (s.stale && i === 0 ? 350 : 0)
    const value =
      k === 6 ? (i === 0 ? 1 : 0) : k === 2 && i === size - 1 ? 0 : k === 5 ? 1 : 1 + rand(8)
    actions.push([k, at, work, wire, value, tab])
  }
  if (s.duplicate || s.loss) actions.push([5, at + 1, 30, 10, 1, 1], [5, at + 20, 30, 10, 1, 1])
  if (s.refresh || s.expire)
    actions.push([6, at + 21, 140, 15, 1, 1], [6, at + 40, 15, 10, s.expire ? 0 : 1, 2])
  return { version: 'GH1', seed: seed >>> 0, actions }
}
export const costs = (p: Patch) =>
  180 +
  Number(p.sequence) * 20 +
  Number(p.cancel) * 40 +
  Number(p.version) * 55 +
  Number(p.atomic) * 30 +
  Number(p.lock) * 100 +
  Number(p.key) * 60 +
  Number(p.session) * 35
export const groups = [
  'Rapid edits',
  'Browser tabs',
  'Response order',
  'Payment retries',
  'Inventory',
  'Logout',
  'Lost reply & retry',
]
export const quotas = [250000, 150000, 200000, 100000, 150000, 50000, 100000]
export function challenge(i: number, s: Settings) {
  const group =
    i < 250000
      ? 0
      : i < 400000
        ? 1
        : i < 600000
          ? 2
          : i < 700000
            ? 3
            : i < 850000
              ? 4
              : i < 900000
                ? 5
                : 6
  const k = [0, i % 2 ? 3 : 2, 1, 5, 4, 6, 5][group]
  const tape = generate((s.seed + i) >>> 0, s, k, 2)
  if (group === 1) tape.actions[1][5] = 2
  if (group === 2 && i % 2 === 0) tape.actions[0][3] += 110
  if (group === 6) tape.actions[0][3] += 120
  return { tape, group }
}
export function schedules(a = 3, b = 3, prefix = ''): string[] {
  if (!a && !b) return [prefix]
  return [
    ...(a ? schedules(a - 1, b, prefix + 'A') : []),
    ...(b ? schedules(a, b - 1, prefix + 'B') : []),
  ]
}
export function counter(order: string, atomic: boolean) {
  const users = [
    { step: 0, value: 0 },
    { step: 0, value: 0 },
  ]
  let likes = 100
  const events = order.split('').map((x) => {
    const u = users[x === 'A' ? 0 : 1]
    if (!u.step) u.value = likes
    else if (u.step === 1) u.value++
    else likes = atomic ? likes + 1 : u.value
    return x + ' · ' + ['Read ' + u.value, 'Calculate ' + u.value, 'Save ' + likes][u.step++]
  })
  return { events, likes, users }
}
export function issues(sig: number) {
  return names.flatMap((name, i) =>
    [1, 2]
      .filter((bit) => sig & (bit << (2 * i)))
      .map((bit) => name + (bit === 1 ? ' · stored' : ' · visible')),
  )
}
