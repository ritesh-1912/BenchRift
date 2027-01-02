export const cities = ['Mumbai', 'Singapore', 'Frankfurt']
export const services = [
  'Gateway',
  'Auth',
  'Orders',
  'Payments',
  'Cart',
  'Sale',
  'Leases',
  'Jobs',
  'Mail',
  'Search',
  'Ledger',
  'Inventory',
]
export const offsets = [0, 452, -15, -252, 198, 64, 32, 0, 0, 0, 0, 0]
export const modes = ['Guided', 'Independent', 'Nightmare']
export const journeys = ['Login', 'Cart', 'Payment', 'Flash sale', 'Lease', 'Scheduler']
export const clock = (second: number) =>
  new Date((85620 + Math.floor(second)) * 1000).toISOString().slice(11, 19)
export const signed = (n: number) => (n > 0 ? '+' : '') + Number(n.toFixed(2)) + 's'
export const events = [
  { label: 'Product added', server: 0, at: 2, parents: [], vector: [1, 0, 0, 0] },
  { label: 'Order created', server: 2, at: 8, parents: [0], vector: [1, 1, 0, 0] },
  { label: 'Payment requested', server: 2, at: 11, parents: [1], vector: [1, 2, 0, 0] },
  { label: 'Payment captured', server: 3, at: 14, parents: [2], vector: [1, 2, 1, 0] },
  { label: 'Receipt sent', server: 8, at: 22, parents: [3], vector: [1, 2, 1, 1] },
  { label: 'Cart cleared', server: 0, at: 13, parents: [1], vector: [2, 1, 0, 0] },
]
export const recorded = (i: number) => events[i].at + offsets[events[i].server]
export const wallOrder = events.map((_, i) => i).sort((i, j) => recorded(i) - recorded(j))
export const causal = (order: number[]) =>
  order.length === events.length &&
  new Set(order).size === events.length &&
  order.every((i, k) => events[i]?.parents.every((p) => order.slice(0, k).includes(p)))
export const hazards = [
  'Mixed faults',
  'Primary outage',
  'False time',
  'Region isolated',
  'Suspended VM',
  'Restart',
  'Rapid drift',
  'Network delay',
  'Backward jump',
  'Leap second',
  'Combined faults',
]
export const controls = [
  'Sources',
  'Poll seconds',
  'Skew limit (s)',
  'Alert',
  'Auto-isolate',
  'Correction',
  'Ordering',
  'Duration',
  'Multi-region',
]
export const choices = [
  ['1', '2', '3', '4', '5', '6', '7'],
  ['10', '30', '60', '300'],
  ['1', '2', '5', '30'],
  ['Off', 'On'],
  ['Off', 'On'],
  ['Step', 'Slew', 'Adaptive'],
  ['Physical', 'Logical', 'Combined'],
  ['Wall', 'Monotonic'],
  ['Local', 'Diverse'],
]
export const baseline = [0, 3, 3, 0, 0, 0, 0, 0, 0]
export const resilient = [2, 1, 0, 1, 1, 2, 2, 1, 1]
export function year(p: number[], fault: number) {
  const [sources, poll, threshold, alert, isolate, fix, logical, mono, diverse] = p
  const wait = Number(choices[1][poll]),
    limit = Number(choices[2][threshold])
  const protectedSource = sources >= 2 && diverse
  const days = []
  let lost = 0,
    jobs = 0,
    errors = 0,
    worst = 0
  for (let day = 7; day <= 365; day += 11) {
    const f = fault || 1 + ((day * 7) % 10)
    const raw = [0, 18, 240, 90, 452, 198, 24, 9, 60, 1, 510][f]
    const skew = protectedSource && [1, 2, 3, 7].includes(f) ? 0 : raw
    const detected = skew > limit
    const seconds = skew ? wait + (detected && alert ? 10 : 180) + (fix === 1 ? skew * 2 : 0) : 0
    const exposed = detected && isolate ? Math.min(wait, seconds) : seconds
    const failed = skew > 2 ? exposed * 4 : 0
    const duplicate = skew && (!mono || (!isolate && fix === 0)) ? 1 : 0
    const inversions = logical ? 0 : Math.ceil(exposed / 3)
    const impact = failed + duplicate * 20 + inversions
    lost += failed
    jobs += duplicate
    errors += inversions
    days.push({ day, f, skew, seconds, exposed, failed, duplicate, inversions, impact })
    if (impact > days[worst].impact) worst = days.length - 1
  }
  return {
    days,
    lost,
    jobs,
    errors,
    worst,
    pass: !!(
      fault === 0 &&
      protectedSource &&
      wait <= 30 &&
      limit <= 2 &&
      alert &&
      isolate &&
      fix === 2 &&
      logical &&
      mono &&
      !jobs &&
      !errors
    ),
  }
}
const max = {
  complaint: 5,
  compare: 0,
  measure: 11,
  source: 2,
  diagnose: 2,
  order: 555555,
  repair: 35,
  probe: 5,
  policy: 89,
  test: 10,
}
export type Op = keyof typeof max
export type Action = { t: number; op: Op; v: number }
export type Run = { t: number; mode: number; actions: Action[] }
export const initial: Run = { t: 30, mode: 0, actions: [] }
export const unpack = (v: number) => String(v).padStart(6, '0').split('').map(Number)
export function parse(raw: string): Run {
  if (raw.length > 60000) throw Error()
  const { t, mode, actions } = JSON.parse(raw)
  const inRange = (x: number, n: number) => Number.isInteger(x) && x >= 0 && x <= n
  if (!inRange(t, 780) || !inRange(mode, 2) || !Array.isArray(actions) || actions.length > 600)
    throw Error()
  let last = 0
  return {
    t,
    mode,
    actions: actions.map(({ op, t, v }: Action) => {
      if (
        !Object.hasOwn(max, op) ||
        typeof op !== 'string' ||
        !inRange(t, 780) ||
        last > t ||
        !inRange(v, max[op]) ||
        (op === 'policy' && v % 10 >= choices[Math.floor(v / 10)].length)
      )
        throw Error()
      last = t
      return { op, t, v }
    }),
  }
}
export function simulate(run: Run) {
  const nodes = offsets.map((offset, i) => ({
    offset: run.mode === 2 && i === 10 ? -95 : offset,
    seen: false,
    until: 0,
    start: 0,
    amount: 0,
    kind: -1,
  }))
  const policy = [...baseline],
    verified = new Set<number>()
  let complaint = false,
    compare = false,
    order = false,
    diagnosed = false,
    source = -1,
    tested = -1,
    damage = 0,
    now = 0,
    finished = -1
  let message = 'Support · Sessions expire immediately. Payments appear out of sequence.'
  function advance(t: number) {
    for (const n of nodes) {
      if (n.kind === -1 && n.offset) n.offset += Math.sign(n.offset) * (t - now) * 0.002
      if (n.kind >= 0)
        n.offset =
          t >= n.until ? 0 : n.amount * (n.kind === 1 ? (n.until - t) / (n.until - n.start) : 1)
    }
    now = t
  }
  for (const a of run.actions) {
    if (a.t > run.t) break
    advance(a.t)
    const { op, v } = a
    message = 'Recorded · ' + op
    switch (op) {
      case 'complaint':
        complaint = true
        message = journeys[v] + ' case attached to incident'
        break
      case 'compare':
        message = 'Timestamps compared with the opening sample.'
        compare = true
        break
      case 'measure':
        nodes[v].seen = true
        message = services[v] + ' offset ' + signed(nodes[v].offset)
        break
      case 'order':
        order = causal(unpack(v))
        message = order
          ? 'Causal order verified. Independent events can trade places.'
          : 'A child appears before its parent. Follow the event IDs.'
        break
      case 'source':
        source = v
        message = [
          'Primary offline',
          'Secondary disagrees with independent peers',
          'Independent peers agree · source restored',
        ][v]
        break
      case 'diagnose':
        diagnosed = v === 1
        message = diagnosed
          ? 'Confirmed · time source access lost after configuration change.'
          : 'Check reachability and last sync in Console.'
        break
      case 'repair': {
        const n = nodes[v % 12],
          kind = Math.floor(v / 12)
        if (source !== 2 || !diagnosed) {
          message = 'Confirm the cause and select independent peers first.'
          break
        }
        if (!n.offset || n.until > now) {
          message = 'Healthy or already correcting.'
          break
        }
        const busy = nodes.filter((x) => x.kind === 2 && x.until > now).length
        if (kind === 2 && busy >= 2) {
          message = 'Reserve exhausted. Wait for a server to return.'
          break
        }
        if (kind === 0 && Math.abs(n.offset) > 2) damage++
        n.kind = kind
        n.start = now
        n.amount = n.offset
        n.until = now + [0, Math.ceil(Math.abs(n.offset) * 2), 30][kind]
        verified.clear()
        finished = -1
        message =
          kind === 0
            ? 'Live step · unsafe clock jump recorded'
            : services[v % 12] + ' returns at T+' + n.until
        break
      }
      case 'probe':
        if (nodes.some((x) => x.offset !== 0) || source !== 2) {
          message = 'Restore every clock before verification.'
          break
        }
        verified.add(v)
        if (verified.size === 6 && finished < 0) finished = now
        message = journeys[v] + ' passed in all regions'
        break
      case 'policy':
        message = 'Policy changed. Run the year to check its impact.'
        policy[Math.floor(v / 10)] = v % 10
        tested = -1
        break
      case 'test':
        message = 'Year complete · ' + hazards[v]
        tested = v
        break
    }
  }
  advance(run.t)
  const affected = nodes.filter((n) => n.offset !== 0),
    missing = affected.filter((n) => !n.seen)
  const annual = tested < 0 ? null : year(policy, tested)
  const healthy = !affected.length && source === 2 && diagnosed
  const goals = [
    complaint,
    compare,
    !missing.length &&
      nodes.every((n, i) => n.seen || (!offsets[i] && !(run.mode === 2 && i === 10))),
    order,
    diagnosed && source === 2,
    healthy && !damage,
    healthy && verified.size === 6 && (run.mode === 0 || finished < 780),
    !!annual?.pass,
  ]
  const score = goals.reduce(
    (sum, g, i) => sum + (g ? [75, 100, 125, 150, 125, 200, 125, 100][i] : 0),
    0,
  )
  const busy = nodes.filter((n) => n.kind === 2 && n.until > now).length
  const login = 100 - (nodes[1].offset ? 38.6 : 0),
    checkout = 100 - affected.filter((n) => n !== nodes[1]).length * 5.04
  return {
    nodes,
    affected,
    verified,
    policy,
    annual,
    tested,
    message,
    score,
    goals,
    source,
    damage,
    busy,
    login,
    checkout,
    finished,
  }
}
