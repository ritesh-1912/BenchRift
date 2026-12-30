export const official = { viewers: 12000000, quality: 1080, delay: 6, budget: 3000 }
export type Brief = typeof official
export const qualities = [144, 360, 480, 720, 1080, 1440, 2160]
export const rates = [0.2, 0.7, 1.2, 2.5, 5, 10, 20]
export const fields = {
  viewers: ['Peak viewers', 1, 100000000],
  quality: ['Top resolution', 144, 2160],
  delay: ['Delay limit (s)', 1, 60],
  budget: ['Credits', 1, 100000],
} as const
export const keys = Object.keys(fields) as (keyof Brief)[]
export function invalid(b: Brief) {
  if (!b) return 'Missing requirements.'
  for (const k of keys) {
    const [name, min, max] = fields[k]
    if (!Number.isSafeInteger(b[k]) || b[k] < min || b[k] > max)
      return name + ' must be a whole number from ' + min + ' to ' + max + '.'
  }
  return qualities.includes(b.quality) ? '' : 'Choose a supported resolution.'
}
export function parse(input: string) {
  const found: Partial<Brief> = {}
  const patterns = {
    viewers: '(?:peak |concurrent |live )*(?:viewers?|users?|fans?)',
    quality: 'p',
    delay: '(?:seconds?|secs?|s)',
    budget: 'credits?',
  }
  const s = input
    .toLowerCase()
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/\b4k\b/g, '2160p')
    .replace(/\bsix\b/g, '6')
  let issue = ''
  for (const key of keys)
    for (const [, value, unit] of s.matchAll(
      new RegExp(
        '(?:^|[^\\w.])(-?\\d+(?:\\.\\d+)?)\\s*(million|thousand|[mk])?\\s*' + patterns[key] + '\\b',
        'g',
      ),
    )) {
      const n = +value * (!unit ? 1 : unit[0] === 'm' ? 1e6 : 1000)
      if (found[key] !== undefined && found[key] !== n)
        issue = 'Choose a single value for ' + fields[key][0] + '.'
      found[key] = n
    }
  return { found, issue }
}
export const regions = ['London', 'Mumbai', 'Singapore', 'Virginia', 'Tokyo', 'Sydney']
export const fans = ['Riya', 'Aarav', 'Isha', 'Leo', 'Ren', 'Sam']
export const shares = [0.18, 0.34, 0.16, 0.14, 0.1, 0.08]
const links = [24, 9, 4, 15, 12, 6]
export const algorithms = ['Fixed', 'Throughput', 'Buffer', 'Hybrid'] as const
export const routes = ['Geographic', 'Latency', 'Capacity', 'Multi-CDN'] as const
export const loads = [
  'Final',
  'Premiere',
  'Library',
  'Lecture',
  'Gaming',
  'Unstable mobile',
] as const
export type Load = (typeof loads)[number]
export const starters = ['Economy', 'Low Latency', 'Resilient']
export const events = [
  [0, 'Kickoff replay'],
  [30, 'Equalizer'],
  [60, 'Crowd grows'],
  [90, 'Mobile dip'],
  [120, 'Traffic climbs'],
  [140, 'Mumbai down'],
  [160, 'Slow encoders'],
  [180, 'Penalty'],
  [210, 'Winning goal'],
  [240, 'Replay rush'],
  [270, 'Recovery'],
  [300, 'Final whistle'],
] as const
export const clock = (t: number) => {
  const n = Math.max(0, Math.floor(t + 5220))
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0')
}
export const fmt = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 })
export const starter = {
  segment: 4,
  buffer: 8,
  abr: 'Fixed' as (typeof algorithms)[number],
  quality: 1080,
  workers: 3,
  edge: 6,
  origin: 2,
  route: 'Latency' as (typeof routes)[number],
  shield: false,
  catchup: false,
  gpu: false,
  sites: [true, true, false, true, false, false],
}
export type Design = typeof starter
export const bounds = {
  buffer: [1, 15],
  workers: [1, 30],
  edge: [1, 120],
  origin: [1, 80],
} as const
export const valid = (d: Design) =>
  !!d &&
  [1, 2, 4].includes(d.segment) &&
  qualities.includes(d.quality) &&
  algorithms.includes(d.abr) &&
  routes.includes(d.route) &&
  Object.entries(bounds).every(([k, [a, b]]) => {
    const n = d[k as keyof typeof bounds]
    return Number.isInteger(n) && n >= a && n <= b
  }) &&
  [d.shield, d.catchup, d.gpu].every((x) => typeof x === 'boolean') &&
  Array.isArray(d.sites) &&
  d.sites.length === 6 &&
  d.sites.every((x) => typeof x === 'boolean')
export const practice = {
  speed: 100,
  outage: -1,
  slow: false,
  miss: false,
  cut: 210,
  fault: 'None' as 'None' | 'Drop' | 'Delay' | 'Miss',
}
export type Practice = typeof practice
export const cost = (d: Design) =>
  d.workers * 46 +
  d.origin * 70 +
  d.sites.filter(Boolean).length * (75 + d.edge * 8) +
  (d.shield ? 160 : 0) +
  (d.catchup ? 60 : 0) +
  (d.gpu ? 125 : 0) +
  [0, 55, 95, 190][routes.indexOf(d.route)] +
  (4 / d.segment) * 30
export function plan(b: Brief, i: number): Design {
  const peak = (b.viewers / 1e6) * rates[qualities.indexOf(b.quality)]
  return {
    ...starter,
    quality: b.quality,
    segment: i === 0 ? 4 : i === 1 ? 1 : 2,
    buffer: [8, 1, 4][i],
    abr: i === 0 ? 'Throughput' : 'Hybrid',
    route: routes[[1, 2, 3][i]],
    edge: Math.min(120, Math.max(3, Math.ceil(peak * [0.1, 0.22, 0.3][i]))),
    workers: [4, 8, 10][i],
    origin: Math.min(80, Math.max(2, Math.ceil(peak * 0.05))),
    sites: regions.map((_, j) => i > 0 || j < 3),
    catchup: i > 0,
    shield: i > 0,
    gpu: i === 2,
  }
}
// Each region is a cohort. Edge and origin capacity are measured in Tb/s.
export function audience(b: Brief, t: number, load: Load) {
  const scale =
    load === 'Library'
      ? 0.48
      : load === 'Lecture'
        ? 0.25
        : load === 'Premiere'
          ? t < 120
            ? 1
            : 0.75
          : t < 30
            ? 5 / 12
            : t < 60
              ? 6 / 12
              : t < 120
                ? 8 / 12
                : t < 180
                  ? 10 / 12
                  : t < 270
                    ? 1
                    : 0.8
  return Math.round(b.viewers * scale)
}
const miles = [
  [0, 7, 10, 6, 10, 15],
  [7, 0, 4, 13, 7, 10],
  [10, 4, 0, 15, 5, 6],
  [6, 13, 15, 0, 11, 15],
  [10, 7, 5, 11, 0, 8],
  [15, 10, 6, 15, 8, 0],
]
export function network(b: Brief, d: Design, t: number, p = practice, load: Load = 'Final') {
  const live = load !== 'Library' && load !== 'Premiere'
  const outage = live && t >= 140 && t < 210
  const viewers = audience(b, t, load)
  const up = d.sites.map((on, j) => on && p.outage !== j && !(outage && j === 1))
  const traffic = regions.map(() => 0)
  const cap = Math.min(qualities.indexOf(b.quality), qualities.indexOf(d.quality))
  const rate = rates[cap]
  const requests = shares.map((s, i) => {
    const mobile = i === 1 || i === 2 || load === 'Unstable mobile'
    const weak =
      mobile && ((live && t >= 90 && t < 120) || (load === 'Unstable mobile' && t % 35 < 12))
    const speed = ((links[i] * p.speed) / 100) * (weak ? 0.22 : 1)
    const demand =
      (viewers / 1e6) *
      s *
      (d.abr === 'Fixed' ? rate : Math.min(rate, speed * 0.8)) *
      (live && t >= 240 && t < 270 ? 1.35 : 1)
    return { speed, demand }
  })
  const dest = requests.map(({ demand }, i) => {
    if (up[i]) return i
    const wait = d.route === 'Multi-CDN' ? 1 : d.route === 'Capacity' ? 5 : 10
    if (d.route === 'Geographic' || (i === 1 && outage && t < 140 + wait)) return -1
    const score = (j: number) =>
      miles[i][j] + (d.route === 'Latency' ? 0 : ((traffic[j] + requests[j].demand) / d.edge) * 12)
    const j =
      regions
        .map((_, k) => k)
        .filter((k) => up[k])
        .sort((a, b) => score(a) - score(b))[0] ?? -1
    if (j >= 0) traffic[j] += demand
    return j
  })
  dest.forEach((j, i) => {
    if (i === j) traffic[j] += requests[i].demand
  })
  const cache = p.miss
    ? 0
    : Math.min(0.998, 0.89 + 0.014 * up.filter(Boolean).length + (live ? 0 : 0.023))
  const shield = d.shield ? 0.16 : 1
  const origin = traffic.reduce((a, v) => a + v, 0) * (1 - cache) * shield
  const pressure = Math.min(1, d.origin / Math.max(0.001, origin))
  const slow = p.slow || (live && t >= 160 && t < 195)
  const work = (cap + 1) * (slow ? 2.6 : 1) * (load === 'Gaming' ? 1.4 : 1)
  const encode = live ? 0.18 + Math.max(0, work / (d.workers * (d.gpu ? 1.7 : 1)) - 1) * 3 : 0.04
  const clients = requests.map(({ speed, demand }, i) => {
    const j = dest[i]
    const fraction = j < 0 ? 0 : Math.min(1, d.edge / Math.max(0.001, traffic[j])) * pressure
    return {
      j,
      demand,
      speed: Math.min(speed, rate * 2.8 * fraction) * Number(j >= 0),
      rtt: j < 0 ? 0 : 0.035 + miles[i][j] * 0.015 + (p.miss ? 0.42 : 0),
      hit: j < 0 ? 0 : cache,
    }
  })
  return { viewers, up, traffic, origin, encode, clients, cache, slow, cap }
}
export type Net = ReturnType<typeof network>
export function choose(
  mode: Design['abr'],
  speed: number,
  buffer: number,
  d: Design,
  cap: number,
  first: boolean,
) {
  if (mode === 'Fixed') return cap
  const bySpeed = Math.max(0, rates.filter((r) => r <= speed * 0.76).length - 1)
  const byBuffer = Math.floor(Math.min(1, buffer / d.buffer) * cap)
  return Math.min(
    cap,
    mode === 'Throughput'
      ? bySpeed
      : mode === 'Buffer'
        ? byBuffer
        : first
          ? 1
          : Math.min(bySpeed, byBuffer + 2),
  )
}
export type Segment = {
  id: number
  start: number
  end: number
  encode: number
  ready: number
  request: number
  download: number
  play: number
  q: number
  site: number
  fault: string
  mb: number
}
export type Frame = {
  position: number
  buffer: number
  q: number
  stall: boolean
  delay: number
  started: boolean
  stalls: number
  segment: number
}
export const tick = 0.25
const ceil = (n: number) => Math.ceil(n / tick) * tick
// A segment can play only after its last byte arrives. Negative media time is pre-roll.
function player(i: number, d: Design, p: Practice, nets: Net[]) {
  const length = d.segment,
    first = -Math.ceil(d.buffer / length) * length
  let position = first,
    head = first,
    started = false,
    startup = Infinity,
    goal = Infinity,
    stalls = 0
  let pending: Segment | undefined,
    remaining = 0,
    transfer = 0,
    current = 0,
    lastSpeed = 0
  const frames: Frame[] = [],
    segments: Segment[] = []
  let qualityTime = 0,
    watch = 0
  for (let k = 0; k <= 316 / tick; k++) {
    const t = k * tick,
      net = nets[Math.floor(t)],
      c = net.clients[i]
    if (!pending && head - position < Math.max(d.buffer, length) + length && head < 300) {
      const end = Math.min(300, head + length),
        encode = end + nets[Math.max(0, end)].encode,
        ready = ceil(encode + 0.1)
      if (ready <= t && c.speed > 0) {
        const q = choose(
          d.abr,
          Math.min(c.speed, lastSpeed || c.speed),
          head - position,
          d,
          net.cap,
          !started,
        )
        const mb = (end - head) * rates[q]
        const fault = head <= p.cut && p.cut < end ? p.fault : 'None'
        transfer = t + c.rtt + { None: 0, Delay: 4, Drop: 2, Miss: 0.75 }[fault]
        remaining = mb
        pending = {
          id: segments.length + 1,
          start: head,
          end,
          encode,
          ready,
          request: t,
          download: Infinity,
          play: Infinity,
          q,
          site: c.j,
          fault,
          mb,
        }
        segments.push(pending)
      }
    }
    if (pending && c.speed > 0 && t >= transfer) {
      remaining -= c.speed * Math.min(tick, t - transfer)
      if (remaining <= 1e-8) {
        pending.download = t
        lastSpeed = pending.mb / Math.max(tick, t - pending.request)
        head = pending.end
        pending = undefined
      }
    }
    if (!started && head - first >= d.buffer) {
      started = true
      startup = t
    }
    while (current + 1 < segments.length && segments[current].end <= position + 1e-8) current++
    const seg = segments[current]
    const stall = started && head <= position + 1e-8 && position < 300
    if (started && !stall && seg && !isFinite(seg.play)) seg.play = t
    if (position >= 210 && !stall && goal === Infinity) goal = t - 210
    frames.push({
      position: stall ? position - 0.001 : position,
      buffer: head - position,
      q: seg?.q ?? 0,
      stall,
      delay: t - position,
      started,
      stalls,
      segment: current,
    })
    if (started && position < 300) {
      if (stall) stalls += tick
      else {
        const amount =
          d.catchup && t - position > d.buffer + 0.5 && head - position > length ? 1.08 : 1
        qualityTime += qualities[seg.q] * tick
        watch += tick
        position = Math.min(head, position + tick * amount)
      }
    }
  }
  return {
    frames,
    segments,
    goal,
    startup,
    stalls,
    average: Math.round(qualityTime / (watch || 1)),
  }
}
function percentile(data: [number, number][]) {
  const total = data.reduce((a, x) => a + x[1], 0)
  if (!total) return Infinity
  let n = 0
  for (const [v, w] of data.sort((a, b) => a[0] - b[0])) if ((n += w) >= 0.95 * total) return v
  return Infinity
}
export function run(b: Brief, d: Design, p = practice, load: Load = 'Final') {
  const nets = Array.from({ length: 317 }, (_, t) => network(b, d, t, p, load))
  const viewers = regions.map((_, i) => player(i, d, p, nets))
  const delays: [number, number][] = []
  let weight = 0,
    stall = 0,
    hits = 0,
    unserved = 0,
    peak = 0
  for (let t = 0; t < 300; t++) {
    const net = nets[t]
    peak = Math.max(peak, net.origin)
    for (const [i, v] of viewers.entries()) {
      const w = shares[i] * net.viewers
      const f = v.frames[t / tick]
      weight += w
      if (f.started) delays.push([f.delay, w])
      if (!f.started && t >= 2) unserved += w
      stall += w * (v.frames[(t + 1) / tick].stalls - f.stalls)
      hits += net.clients[i].hit * w
    }
  }
  const sum = (fn: (v: (typeof viewers)[number]) => number) =>
    viewers.reduce((a, v, i) => a + shares[i] * fn(v), 0)
  const goals = viewers.slice(0, 3).map((v) => v.goal)
  const recovery = nets.slice(140).findIndex((net) => net.clients.every((c) => c.speed > 0))
  const stats = {
    startup: percentile(viewers.map((v, i) => [v.startup, shares[i]])),
    delay: percentile(delays),
    stall: (100 * stall) / weight,
    cache: (100 * hits) / weight,
    unserved: (100 * unserved) / weight,
    goal: 100 * sum((v) => Number(v.goal <= 8)),
    spread: goals.every(isFinite) ? Math.max(...goals) - Math.min(...goals) : Infinity,
    recovery: recovery < 0 ? Infinity : recovery,
    peak,
    quality: Math.round(sum((v) => v.average)),
    credits: cost(d),
  }
  return { nets, viewers, stats }
}
export type Run = ReturnType<typeof run>
export type Stats = Run['stats']
export function checks(b: Brief, s: Stats) {
  const reasons = [
    s.startup > 2
      ? 'Fill the starting buffer within 2 s. Try shorter segments or a lower first quality.'
      : '',
    s.stall >= 1 || s.unserved > 0
      ? 'Keep stalls below 1% and start every region. Try Hybrid and add spare workers.'
      : '',
    s.cache < 95 ? 'Reach 95% edge hits. Bring more locations online.' : '',
    s.spread > 2 || s.delay > b.delay
      ? 'Keep the three friends within 2 s and P95 within ' +
        b.delay +
        ' s. Try catch-up and less buffer.'
      : '',
    s.goal < 99 || s.recovery > 15
      ? 'Reach 99% within 8 s of the goal and restore routing within 15 s. Try Multi-CDN.'
      : '',
  ]
  if (s.credits > b.budget) reasons.fill('Exceeds the ' + fmt(b.budget) + ' credit budget.')
  return reasons
}
export function report(b: Brief, d: Design, load: Load = 'Final') {
  const { stats } = run(b, d, practice, load)
  const why = checks(b, stats)
  if (stats.peak > d.origin && !why[2]) why[2] = 'Add origin bandwidth or enable the shield.'
  return { d, stats, why, pass: why.filter((x) => !x).length }
}
export function optimize(b: Brief) {
  const base = plan(b, 2)
  const tested = []
  for (const edge of [base.edge, Math.max(1, Math.ceil(base.edge * 0.72))])
    for (const workers of [6, 10])
      for (const shield of [false, true])
        for (const route of ['Capacity', 'Multi-CDN'] as const) {
          const d = { ...base, edge, workers, shield, route }
          const r = report(b, d)
          if (r.pass === 5) tested.push(r)
        }
  return tested.sort(
    (a, b) => a.stats.credits - b.stats.credits || a.stats.stall - b.stats.stall,
  )[0]
}
