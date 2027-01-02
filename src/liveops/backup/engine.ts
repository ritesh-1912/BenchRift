import { rescue } from './journal.ts'
import { defaults, options, quote, policy, annual, type Run } from './model.ts'
export const stages = [0, 1, 10, 30, 60, 100]
export const weights = [100, 125, 125, 150, 175, 150, 100, 75]
export const ranks = [
  'Engineer in Training',
  'Recovery Engineer',
  'Production Engineer',
  'Senior Reliability Engineer',
  'Disaster Recovery Architect',
]
export function simulate(run: Run) {
  const mode = run.mode,
    target = [1200, 600, 300][mode],
    bad = [-120, -137, -164][mode]
  const cfg = [...defaults],
    controls = Array<boolean>(6).fill(false),
    guards = Array<boolean>(5).fill(false)
  let id = 29,
    point = 0,
    started = -1,
    finish = -1,
    spent = 0,
    stage = 0,
    closed = -1,
    verified = false,
    drill = -1,
    year = false
  let damaged = 2400000,
    queue = 0,
    released = 0,
    rejected = 0,
    last = 0,
    diagnosed = false,
    inspected = false,
    ran = false
  let message = 'Nexa · 30 successful backup jobs. The last proven restore was 187 days ago.'
  const contained = () => controls[2] && controls[3] && controls[4]
  const ready = (t: number) => finish >= 0 && t >= finish
  const cleanPoint = () => point < bad
  let evidence = {
    missing: 18420,
    duplicates: 0,
    orphans: 0,
    refunds: 248,
    gaps: 0,
    corrupt: 0,
    payments: 16890,
  }
  function tick(t: number) {
    const dt = t - last
    if (closed < 0) {
      const incoming = dt * (40 + mode * 20)
      if (!controls[2] && !controls[0] && !controls[1]) damaged += incoming * (controls[4] ? 1 : 2)
      if (controls[3]) queue += incoming
      else if (controls[0] || controls[1] || controls[2]) rejected += incoming
    }
    last = t
  }
  function errors() {
    const { missing, duplicates, orphans, refunds, gaps, corrupt, payments } = evidence
    return [
      missing,
      duplicates,
      Math.abs((duplicates - payments) * 50000 + refunds * 10000),
      orphans,
      corrupt,
      refunds,
      missing + payments + refunds,
      gaps,
    ]
  }
  for (const { op, v, t } of run.actions) {
    if (t > run.t) break
    tick(t)
    const index = Math.floor(v / 10)
    const planning =
      op === 'year' || op === 'drill' || (op === 'setting' && (index >= 4 || closed >= 0))
    if (!planning && stage > 0 && op !== 'advance' && op !== 'abort') {
      message = 'Stop rollout before changing recovery evidence.'
      continue
    }
    if (closed >= 0 && !planning && op !== 'setting') {
      message = 'Service restored. Compare plans or rewind to explore another recovery.'
      continue
    }
    if (op === 'setting') {
      if (index < 4 && started >= 0 && !ready(t)) {
        message = 'Restore in progress. Wait or discard the sandbox.'
        continue
      }
      cfg[index] = options[index][v % 10]
      drill = -1
      year = false
      message = 'Capacity and estimates updated.'
      continue
    }
    if (op === 'contain') {
      if (v === 5) controls.fill(false)
      else controls[v] = !controls[v]
      if (!contained() && started >= 0) {
        verified = false
        ran = false
        started = finish = -1
        message = 'Containment lost. Discarded the sandbox to avoid a stale recovery.'
        continue
      }
      message = contained()
        ? 'Damage contained. New requests are queued outside production.'
        : 'Isolate production, queue incoming writes and stop replication.'
      continue
    }
    if (op === 'abort') {
      stage = 0
      verified = false
      started = finish = -1
      ran = false
      message = 'Traffic isolated. Sandbox discarded. Queued requests preserved.'
      continue
    }
    if (op === 'vault' || op === 'point') {
      if (started >= 0) {
        message = 'Discard the current sandbox before changing the source or time.'
        continue
      }
      if (op === 'vault') {
        id = v
        inspected = true
      } else point = -v
      const q = quote(cfg, id, mode, point)
      if (op === 'vault' && q.issue && q.path.some((x) => x.fault)) diagnosed = true
      message = q.issue || 'Source available. Check the selected timestamp before restoring.'
      continue
    }
    if (op === 'restore') {
      const q = quote(cfg, id, mode, point)
      if (!contained() || !inspected || started >= 0 || q.issue) {
        message =
          q.issue || 'Contain the incident and inspect a backup before starting one restore.'
        continue
      }
      if (t + q.seconds > 1800) {
        message = 'Restore exceeds the 30-minute shift. Increase capacity or rewind.'
        continue
      }
      started = t
      finish = t + q.seconds
      spent += q.cost
      evidence = {
        missing: 18420,
        duplicates: 0,
        orphans: 0,
        refunds: 248,
        gaps: mode * 3,
        corrupt: cleanPoint() ? 0 : 2400000,
        payments: 16890,
      }
      message = 'Isolated copy started. Production stays offline.'
      continue
    }
    if (op === 'guard') {
      guards[v] = !guards[v]
      verified = false
      ran = false
      message = 'Replay settings changed. Rebuild from the same sandbox baseline.'
      continue
    }
    if (['replay', 'verify', 'advance'].includes(op) && !ready(t)) {
      message = 'Finish the isolated restore first.'
      continue
    }
    if (op === 'replay') {
      evidence = rescue(mode, guards, !cleanPoint())
      ran = true
      verified = false
      message = evidence.corrupt
        ? 'Damage detected. Check the base and exclude every maintenance write.'
        : 'Replay rebuilt. Check payments and missing events before rollout.'
      continue
    }
    if (op === 'verify') {
      verified = ran && errors().every((x) => !x)
      message = verified
        ? 'Eight checks passed. Begin a staged rollout.'
        : 'Verification failed. Inspect the remaining differences.'
      continue
    }
    if (op === 'advance') {
      if (!verified || !contained()) {
        message = 'Rollout blocked. Contain the incident and verify the replay.'
        continue
      }
      stage++
      if (stages[stage] === 100) {
        closed = t
        released = queue
        queue = 0
        message = 'Service restored. Queued requests released once. Test your prevention strategy.'
      } else message = stages[stage] + '% of reads restored. Writes stay queued until full rollout.'
      continue
    }
    if (op === 'drill') {
      drill = v
      message = 'Isolated drill complete.'
    }
    if (op === 'year') {
      year = true
      message = '365 days simulated with 40 scheduled incidents.'
    }
  }
  tick(run.t)
  const restored = ready(run.t),
    passed = ran && errors().every((x) => !x)
  const plan = policy(cfg, target),
    report = year ? annual(cfg, target) : null
  const goals = [
    contained(),
    diagnosed && inspected && !quote(cfg, id, mode, point).issue,
    cleanPoint() && point === bad - 1,
    restored && cleanPoint(),
    passed,
    verified,
    closed >= 0 && closed <= target,
    drill === 10 && plan.tests.every((x) => x.pass) && !!report && report.passes === report.outages,
  ]
  const score = goals.reduce((n, g, i) => n + (g ? weights[i] : 0), 0)
  const rank =
    ranks[
      closed < 0 || !verified
        ? 0
        : score >= 950
          ? 4
          : score >= 850
            ? 3
            : score >= 700
              ? 2
              : score >= 500
                ? 1
                : 0
    ]
  return {
    mode,
    cfg,
    controls,
    guards,
    point,
    bad,
    id,
    target,
    damaged,
    queue,
    released,
    rejected,
    started,
    finish,
    restored,
    spent,
    traffic: stages[stage],
    closed,
    verified,
    drill,
    plan,
    report,
    goals,
    score,
    rank,
    message,
    errors: errors(),
    evidence,
    ran,
    diagnosed,
    inspected,
    contained: contained(),
    progress:
      started < 0 ? 0 : Math.min(100, Math.floor((100 * (run.t - started)) / (finish - started))),
  }
}
