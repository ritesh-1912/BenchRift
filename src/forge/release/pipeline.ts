export const names = [
  'Checkout',
  'Install',
  'Lint',
  'Type check',
  'Unit tests',
  'Build',
  'Integration',
  'Contract',
  'Stage',
  'Smoke',
  'Load test',
  'Approval',
  'Deploy',
  'Health',
  'Rollback guard',
]
const durations = [5, 40, 30, 45, 90, 60, 40, 25, 25, 10, 30, 15, 15, 10, 5]
const standard = [
  [],
  [0],
  [1],
  [1],
  [1],
  [2, 3, 4],
  [5],
  [5],
  [6, 7],
  [8],
  [8],
  [9, 10],
  [11],
  [12],
  [13],
]
export function preset() {
  return {
    order: names.map((_, i) => i),
    deps: standard.map((x) => [...x]),
    cache: true,
    manual: true,
    approved: true,
    timeout: 120,
    retries: 1,
    fault: -1,
    transient: false,
  }
}
export type Pipe = ReturnType<typeof preset>
export function validPipe(p: Pipe) {
  const list = (a: number[]) =>
    Array.isArray(a) &&
    a.length <= names.length &&
    new Set(a).size === a.length &&
    a.every((x) => Number.isInteger(x) && x >= 0 && x < names.length)
  return (
    !!p &&
    list(p.order) &&
    Array.isArray(p.deps) &&
    p.deps.length === names.length &&
    p.deps.every(list) &&
    [p.cache, p.manual, p.approved, p.transient].every((x) => typeof x === 'boolean') &&
    Number.isInteger(p.fault) &&
    p.fault >= -1 &&
    p.fault < 15 &&
    Number.isInteger(p.timeout) &&
    p.timeout >= 10 &&
    p.timeout <= 180 &&
    Number.isInteger(p.retries) &&
    p.retries >= 0 &&
    p.retries <= 3
  )
}
export function pipeline(p: Pipe) {
  const rows = names.map((name, i) => ({ name, i, start: 0, end: 0, status: 'Omitted', tries: 0 }))
  const issues: string[] = []
  const ancestors = names.map(() => new Set<number>())
  for (const i of p.order) {
    const row = rows[i],
      deps = p.deps[i].filter((j) => p.order.includes(j))
    if (deps.some((j) => p.order.indexOf(j) >= p.order.indexOf(i))) {
      issues.push(names[i] + ' needs an earlier dependency. Move it after its inputs.')
      row.status = 'Invalid'
      continue
    }
    for (const j of deps) {
      ancestors[i].add(j)
      for (const k of ancestors[j]) ancestors[i].add(k)
    }
    if (deps.some((j) => rows[j].status !== 'Passed')) {
      row.status = 'Blocked'
      continue
    }
    row.start = Math.max(0, ...deps.map((j) => rows[j].end))
    const time = i === 1 && p.cache ? 12 : i === 11 && !p.manual ? 0 : durations[i]
    const failed = time > p.timeout || i === p.fault
    row.tries = failed
      ? p.transient && i === p.fault && time <= p.timeout
        ? Math.min(p.retries + 1, 2)
        : p.retries + 1
      : 1
    row.end = row.start + Math.min(time, p.timeout) * row.tries
    row.status =
      time > p.timeout
        ? 'Timeout'
        : failed && (!p.transient || !p.retries)
          ? 'Failed'
          : i === 11 && p.manual && !p.approved
            ? 'Waiting'
            : 'Passed'
  }
  const requirePath = (from: number, to: number) => {
    if (!ancestors[to].has(from)) issues.push('Gate ' + names[to] + ' on ' + names[from] + '.')
  }
  requirePath(0, 1)
  for (const i of [2, 3, 4]) {
    requirePath(1, i)
    requirePath(i, 5)
  }
  for (const i of [6, 7]) {
    requirePath(5, i)
    requirePath(i, 8)
  }
  for (const i of [9, 10]) {
    requirePath(8, i)
    requirePath(i, p.manual ? 11 : 12)
  }
  if (p.manual) requirePath(11, 12)
  requirePath(12, 13)
  requirePath(13, 14)
  const broken = rows.filter((r) => ['Timeout', 'Failed', 'Waiting'].includes(r.status))
  for (const r of broken)
    issues.push(r.name + ' · ' + r.status + '. Check approval, fault or timeout.')
  const duration = Math.max(...rows.map((x) => x.end)),
    compute = rows.reduce((sum, x) => sum + x.end - x.start, 0)
  return {
    rows,
    issues,
    duration,
    compute,
    quality: Math.max(0, 150 - issues.length * 25 - Math.ceil(Math.max(0, duration - 310) / 5)),
    ready: !issues.length && rows[14].status === 'Passed',
  }
}
// Emit only the Node CI portion. Commands come from this fixed list, never from an imported file.
export function workflow(p: Pipe) {
  const jobs = ['', '', 'lint', 'typecheck', 'test', 'build', 'integration', 'contract']
  const lines = [
    'name: Benchrift CI',
    "'on': [push, pull_request]",
    'permissions:',
    '  contents: read',
    'jobs:',
  ]
  for (const i of p.order.filter((i) => i >= 2 && i <= 7)) {
    const needs = p.deps[i].filter(
      (j) => jobs[j] && p.order.indexOf(j) >= 0 && p.order.indexOf(j) < p.order.indexOf(i),
    )
    lines.push(
      '  ' + jobs[i] + ':',
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: ' + Math.max(5, Math.ceil(p.timeout / 60) + 3),
    )
    if (needs.length) lines.push('    needs: [' + needs.map((j) => jobs[j]).join(', ') + ']')
    lines.push(
      '    steps:',
      '      - uses: actions/checkout@v7',
      '        with:',
      '          persist-credentials: false',
      '      - uses: actions/setup-node@v7',
      '        with:',
      "          node-version: '24'",
      p.cache ? '          cache: npm' : '          package-manager-cache: false',
      '      - run: npm ci',
    )
    if (i > 5) lines.push('      - run: npm run build')
    lines.push('      - run: ' + (i === 4 ? 'npm test' : 'npm run ' + jobs[i]))
  }
  return lines.join('\n') + '\n'
}
