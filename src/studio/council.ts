export const step = 25,
  end = 30000
export const letter = (i: number) => 'ABCDEFGHI'[i] ?? '–'
export const times = (n: number) => Array.from({ length: n }, (_, i) => i)
export const lessons = [
  [
    'The Two Kings',
    'Dispatch one courier, preserve committed orders and reunite the cluster.',
    'A still leads in the west. Can it collect three acknowledgments?',
  ],
  [
    'The Silent King',
    'Replace the crashed leader within 750 ms and recover every committed order.',
    'Shorten the election timeout. Leave enough room for a heartbeat to arrive.',
  ],
  [
    'The Endless Election',
    'Break the voting tie and restore leadership within 1 second.',
    'All four followers vote for themselves at the same time. Spread their deadlines.',
  ],
  [
    'The Forgotten History',
    'Reject a candidate with a shorter log. Preserve every commit.',
    'B missed recent orders. Inspect its ballot before trusting a new leader.',
  ],
  [
    'Black Friday · The Kingdom Falls',
    'Reject stale commands and repeat deliveries. Restore one shared history.',
    'A delayed command and a retry can reach the courier service even after a safe election.',
  ],
] as const
export const actions = [
  'Split regions',
  'Heal network',
  'Cut link',
  'Block one way',
  'Restore link',
  'Isolate',
  'Crash',
  'Restart',
  'Freeze 1 s',
  'Delay heartbeats 1 s',
  'Start election',
  'Retry dispatch',
  'Delayed command',
] as const
export type Action = { at: number; kind: (typeof actions)[number]; a: number; b: number }
export const limits = {
  size: [3, 9, 1],
  heartbeat: [50, 500, 25],
  timeout: [100, 1500, 25],
  spread: [0, 750, 25],
  delay: [25, 250, 25],
  loss: [0, 80, 5],
  rate: [10, 500, 10],
}
export type Rules = Record<keyof typeof limits, number> & {
  majority: boolean
  fresh: boolean
  fence: boolean
  dedupe: boolean
}
export type Trial = {
  lesson: number
  p: Rules
  faults: Action[]
  custom?: { name: string; load: number[] }
  free?: boolean
  fork?: { at: number; before: Rules }
}
export function validRules(p: Rules) {
  return (
    !!p &&
    Object.entries(limits).every(([k, [lo, hi, s]]) => {
      const v = p[k as keyof typeof limits]
      return Number.isInteger(v) && v >= lo && v <= hi && v % s === 0
    }) &&
    [p.majority, p.fresh, p.fence, p.dedupe].every((v) => typeof v === 'boolean')
  )
}
export const presets = ['Original', 'Majority', 'Resilient']
export function trial(lesson = 0, level = 0): Trial {
  const event = (at: number, kind: Action['kind'], a = 0, b = 1): Action => ({ at, kind, a, b })
  const crash = event(3000, 'Crash'),
    restore = event(7500, 'Restart'),
    split = event(3000, 'Split regions'),
    heal = event(8500, 'Heal network')
  const faults = [
    [split, heal],
    [crash, restore],
    [crash, restore],
    [
      event(2800, 'Isolate', 1),
      crash,
      event(3000, 'Heal network'),
      event(3000, 'Start election', 1),
      restore,
    ],
    [
      split,
      event(5000, 'Delayed command'),
      event(5500, 'Retry dispatch'),
      event(6000, 'Crash', 2),
      event(7200, 'Restart', 2),
      heal,
      event(9100, 'Retry dispatch'),
    ],
  ][lesson]
  return {
    lesson,
    faults,
    p: {
      size: 5,
      heartbeat: 100,
      timeout: lesson === 1 && !level ? 1100 : 300,
      spread: lesson === 2 && !level ? 0 : 300,
      delay: 25,
      loss: 0,
      rate: 100,
      majority: !!level || [1, 2, 3].includes(lesson),
      fresh: lesson !== 3 || !!level,
      fence: level === 2,
      dedupe: level === 2,
    },
  }
}
