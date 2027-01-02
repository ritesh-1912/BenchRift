// Teaching model. All costs are rupees per 30 days, independent of display currency.
export const groups = ['Logging', 'Transfer', 'Workers', 'Compute', 'Storage', 'Database']
export const regions = ['Mumbai', 'Singapore', 'Frankfurt']
export const teams = ['Platform', 'Data', 'Backend', 'Infrastructure']
export const base = [30000, 20000, 25000, 60000, 20000, 45000]
export const excess = [1440000, 1080000, 864000, 576000, 360000, 280000]
export const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0)
export const currencies = ['INR', 'USD', 'EUR']
export function money(n: number, c = 0, precision = 0) {
  return (
    ['₹', '$', '€'][c] +
    (n / [1, 85, 92][c]).toLocaleString(c ? 'en-US' : 'en-IN', {
      minimumFractionDigits: precision,
      maximumFractionDigits: precision,
    })
  )
}
export const controls = [
  'Debug sample',
  'Retention',
  'Audit trail',
  'Analytics path',
  'Failed jobs',
  'Instance size',
  'Minimum fleet',
  'Maximum fleet',
  'CPU target',
  'Cooldown',
  'Purchase model',
  'Storage policy',
  'Database copies',
]
export const choices = [
  ['100%', '10%', '1%', 'Off'],
  ['90 days', '30 days', '7 days'],
  ['Preserve', 'Discard'],
  ['Remote reads', 'Compress', 'Batch + cache', 'Local aggregate', 'Move restricted data'],
  ['Immediate retry', 'Bounded retry', 'Retry + dead-letter queue', 'Drop failures'],
  ['2 vCPU · 4 GB', '4 vCPU · 8 GB', '8 vCPU · 16 GB', '16 vCPU · 32 GB'],
  ['2', '4', '8', '16'],
  ['4', '8', '12', '16', '32'],
  ['50%', '65%', '85%'],
  ['30s', '60s', '300s'],
  ['On-demand', 'Committed', 'Spot only', 'Mixed'],
  ['Retain all', 'Archive old files', 'Expire verified orphans', 'Delete all snapshots'],
  ['Four oversized', 'Two oversized', 'Two right-sized', 'Primary only'],
]
export const opening = [0, 0, 0, 0, 0, 3, 3, 4, 0, 1, 0, 0, 0]
export const balanced = [2, 1, 0, 3, 2, 2, 1, 2, 1, 1, 3, 2, 2]
export function price(p: number[], mode = 0, interrupt = false) {
  const [sample, retention, audit, path, job, size, min, max, target, cool, buy, storage, db] = p
  const cores = 2 ** (size + 1),
    floor = 2 ** (min + 1),
    limit = [4, 8, 12, 16, 32][max]
  const utilization = [0.5, 0.65, 0.85][target]
  const normal = Math.min(limit, Math.max(floor, Math.ceil(24 / (cores * utilization))))
  const peakDemand = [64, 68, 72][mode]
  const peak = Math.min(limit, Math.max(floor, Math.ceil(peakDemand / (cores * utilization))))
  const available =
    peak *
    cores *
    (interrupt ? (buy === 2 ? 0.2 : buy === 3 ? 0.95 : 1) : 1) *
    (cool === 2 ? 0.75 : 1)
  const headroom = 100 * (available / peakDemand - 1)
  const cpu = Math.min(100, (100 * 24) / (normal * cores))
  const compute = Math.round(
    (normal * cores * 2000 + limit * 2000 + Math.max(0, normal * cores - 56) * 300) *
      [1, 0.78, 0.48, 0.76][buy],
  )
  const parts = [
    base[0] +
      Math.round(excess[0] * [1, 0.1, 0.01, 0][sample] * [1, 0.7, 0.5][retention]) -
      (audit ? 20000 : 0),
    base[1] + [1080000, 540000, 108000, 10800, 0][path],
    base[2] + [864000, 144000, 8640, 0][job],
    compute,
    base[4] + [360000, 90000, 7200, -15000][storage],
    base[5] + [280000, 140000, 14000, -20000][db],
  ]
  const total = sum(parts)
  const latency = Math.round(
    122 + cpu * 0.68 + Math.max(0, 25 - headroom) * 4 + (cool === 2 ? 65 : 0),
  )
  const availability = Math.max(
    0,
    Math.min(
      100,
      100 - Math.max(0, 25 - headroom) * 0.015 - (db === 3 ? 1 : 0) - (buy === 2 ? 0.8 : 0),
    ),
  )
  const risks = [
    audit && 'Required audit records discarded',
    path === 4 && 'Restricted data moved',
    job === 3 && 'Customer events dropped',
    storage === 3 && 'Recovery snapshot lost',
    db === 3 && 'No standby replica',
    buy === 2 && 'Critical fleet can be interrupted',
    floor > limit && 'Minimum exceeds maximum',
    headroom < 25 && 'Peak reserve below 25%',
    latency > 250 && 'P95 above 250 ms',
    availability < 99.95 && 'Availability below 99.95%',
  ].filter(Boolean)
  return {
    parts,
    total,
    cpu,
    normal,
    peak,
    available,
    headroom,
    latency,
    availability,
    risks,
    safe: !risks.length,
    orders: Math.round((1000000 * availability) / 100),
  }
}
export const incidents = [
  'Idle development fleet',
  'Demand growth',
  'Remote replication',
  'Debug flood',
  'AI inference spike',
  'Database growth',
  'Spot interruption',
  'Unused commitments',
  'Function retry loop',
  'Festival surge',
  'Backup retention',
  'Combined anomalies',
]
export const rules = [
  'Hourly anomalies',
  'Transfer alerts',
  'Idle detection',
  'Logging alerts',
  'Worker alerts',
  'Stop idle development',
  'Cap background work',
  'Storage lifecycle',
  'Notify owners',
  'Shut down production',
]
export const guards = [1, 1, 1, 1, 1, 1, 1, 1, 1, 0]
export function annual(
  p: number[],
  rulesOn: number[],
  budget: number,
  thresholds: number[],
  mode = 0,
) {
  const cost = price(p, mode),
    days = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  const extra = [
    85000,
    46000,
    153000,
    310000,
    130000,
    96000,
    32000,
    p[10] === 1 ? 130000 : 42000,
    270000,
    82000,
    195000,
    650000,
  ]
  const rows = days.map((d, i) => {
    const detector = [2, 0, 1, 3, 4, 0, 0, 2, 4, 0, 0, 0][i],
      response = [5, 8, 6, 6, 6, 7, 8, 8, 6, 8, 7, 6][i]
    const detected = rulesOn[detector] && rulesOn[8]
    const factor = detected && rulesOn[response] ? (i === 11 ? 0.22 : 0.06) : detected ? 0.55 : 1
    const spend = Math.round((cost.total * d) / 30 + extra[i] * factor * (1 + mode * 0.08))
    const alerts = thresholds.filter((x) => spend >= (budget * x) / 100).length
    const downtime = !!(rulesOn[9] && alerts === 3) || (i === 6 && !price(p, mode, true).safe)
    return {
      name: incidents[i],
      days: d,
      spend,
      alerts,
      downtime,
      over: spend > budget,
      detected: !!detected,
    }
  })
  const violations = rows.filter((r) => r.over).length
  const maturity = Math.max(
    0,
    100 -
      violations * 5 -
      rulesOn.slice(0, 9).filter((x) => !x).length * 5 -
      10 * rows.filter((x) => x.downtime).length,
  )
  return {
    rows,
    total: sum(rows.map((r) => r.spend)),
    violations,
    maturity,
    pass:
      violations <= 1 &&
      rulesOn.slice(0, 9).every(Boolean) &&
      !rulesOn[9] &&
      !rows.some((x) => x.downtime) &&
      cost.safe &&
      budget <= 300000,
  }
}
export const resources = Array.from({ length: 248 }, (_, i) => {
  const group = i % 6
  return {
    i,
    group,
    id:
      ['log', 'link', 'worker', 'api', 'disk', 'db'][group] + '-' + String(i + 1).padStart(3, '0'),
    region: group === 1 ? 1 : Math.floor(i / 6) % 3,
    team: i % 6 === 0 ? -1 : [0, 1, 1, 2, 3, 2][group],
    prod: i % 5 !== 2,
    age: 30 + i,
    cpu: [21, 16, 92, 8, 0, 7][group] + (i % 4),
  }
})
export function allocations(parts: number[]) {
  const counts = [42, 42, 41, 41, 41, 41]
  return resources.map(
    ({ group: g, i }) =>
      Math.floor(parts[g] / counts[g]) + Number(Math.floor(i / 6) < parts[g] % counts[g]),
  )
}
