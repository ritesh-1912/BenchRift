import { useState } from 'react'
import {
  clock,
  commands,
  end,
  eventName,
  forecast,
  gb,
  modes,
  num,
  review,
  simulate,
  sum,
  tier,
  year,
  type Plan,
  type Frame,
  type settings,
} from './model.ts'
import type { Ctx } from './Panels'
type Config = ReturnType<typeof settings>
export function Console({ c }: { c: Ctx }) {
  const { f, add } = c
  const [input, set] = useState(''),
    [output, write] = useState('')
  function run(line: string) {
    const id = commands.findIndex((x) => x[1] === line)
    if (id < 0) {
      write('Unknown command. Choose a simulated action below.')
      return
    }
    if (id === 7 || id === 8) {
      c.go(3)
      return
    }
    if (id === 6 && !confirm('Break the simulated recovery chain? You will need to rewind.')) return
    add(10 + id)
    write(
      id === 10
        ? gb(f.free) + ' free · ' + sum(f.growth).toFixed(2) + ' GB/min'
        : id === 11
          ? gb(f.sizes[4]) + ' WAL · ' + (f.sync ? 'replica healthy' : 'history pinned')
          : commands[id][0] + ' · check the decision log',
    )
  }
  return (
    <>
      <h2>Emergency controls</h2>
      <div className="ds-read">
        <b>{f.writable ? 'Disk accepts writes' : 'Writes blocked'}</b>
        <span>{['Direct checkout', 'Capture paused', 'Queue on failure'][f.route]}</span>
        <span>{num(f.queue)} / 12,000 queued</span>
      </div>
      <p>
        Direct checkout charges first. A failed write leaves a receipt without an order. Queue mode
        holds new requests before charging. Excess shoppers leave when the queue fills. Restore
        writes, drain the queue, reconcile receipts, then resume checkout.
      </p>
      <div className="ds-list">
        {[
          ['Paid', f.paid],
          ['Stored orders', f.stored],
          ['Unmatched', f.gaps],
          ['Repaired once', f.repaired],
          ['Turned away', f.turned],
        ].map(([k, v]) => (
          <div key={k}>
            <span>{k}</span>
            <b>{num(+v)}</b>
          </div>
        ))}
      </div>
      <div className="lo-row">
        {commands.slice(2, 6).map(([label], i) => (
          <button key={label} onClick={() => run(commands[i + 2][1])}>
            {label}
          </button>
        ))}
      </div>
      <h3>Simulated terminal</h3>
      <p>Choose a command to preview. All changes stay in this incident.</p>
      <select aria-label="Command examples" value={input} onChange={(e) => set(e.target.value)}>
        <option value="">Choose action</option>
        {commands.map(([label, line]) => (
          <option key={label} value={line}>
            {label}
          </option>
        ))}
      </select>
      <form
        className="lo-row"
        onSubmit={(e) => {
          e.preventDefault()
          run(input.trim())
        }}
      >
        <input aria-label="Storage command" value={input} onChange={(e) => set(e.target.value)} />
        <button className="lo-primary">Execute</button>
      </form>
      {output && <pre>{output}</pre>}
    </>
  )
}
export function Curve({ data }: { data: number[] }) {
  const d = data
    .map((v, i) => (i ? 'L' : 'M') + (i * 600) / (data.length - 1) + ' ' + (100 - Math.min(100, v)))
    .join(' ')
  return (
    <svg
      className="ds-curve"
      viewBox="0 -5 600 110"
      preserveAspectRatio="none"
      role="img"
      aria-label="Projected disk utilization. Top edge means full."
    >
      <path d="M0 0H600" stroke="var(--lo-hot)" strokeDasharray="6 5" />
      <path d={d + ' L600 100 H0 Z'} fill="var(--tint)" />
      <path d={d} fill="none" stroke="var(--purple)" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
export function Future({ c, x, set }: { c: Ctx; x: Config; set: (v: Config) => void }) {
  const { f } = c
  const result = forecast(f, x),
    last = result.points.at(-1)!
  return (
    <>
      <h2>Storage Time Machine</h2>
      <p>
        Project ordinary days after the emergency. The incident spike ends. Unresolved debug logs,
        replication and reports add 24, 32 and 8 GB per day respectively. Every seventh day has a
        festival spike.
      </p>
      <div className="lo-row">
        {[1, 7, 30, 365].map((days) => (
          <button key={days} aria-pressed={x.days === days} onClick={() => set({ ...x, days })}>
            {days}d
          </button>
        ))}
      </div>
      <Curve data={result.points.map((v) => (100 * v.used) / v.cap)} />
      <div className="ds-between">
        <small>Today</small>
        <small>
          Day {x.days} · {gb(last.used)} demand / {gb(last.cap)} capacity
        </small>
      </div>
      <div className="ds-read">
        <b>{result.first < 0 ? 'No breach predicted' : 'Capacity reached · day ' + result.first}</b>
        <span>
          {result.extensions} expansions · {result.extensions * 110} forecast credits
        </span>
      </div>
      {(
        [
          ['daily', 'Daily new GB', 1, 100],
          ['archive', 'Daily eligible GB', 0, 100],
          ['season', 'Weekly spike %', 0, 200],
          ['threshold', 'Auto-expand at %', 60, 95],
        ] as const
      ).map(([key, label, min, max]) => (
        <label key={key}>
          {label} · {x[key]}
          <input
            type="range"
            min={min}
            max={max}
            value={x[key]}
            onChange={(e) => set({ ...x, [key]: +e.target.value })}
          />
        </label>
      ))}
      <p>
        Enable the policy to archive up to one day's normal intake from eligible history and add 256
        GB at the threshold. This planning estimate assumes verified archives and immediate daily
        capacity changes. Forecast costs are separate from the incident budget.
      </p>
      <button className="lo-primary" disabled={f.policy} onClick={() => c.add(19)}>
        {f.policy ? 'Prevention enabled' : 'Enable prevention'}
      </button>
    </>
  )
}
function save(name: string, data: unknown) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([typeof data === 'string' ? data : JSON.stringify(data, null, 2)], {
      type: 'text/plain',
    }),
  )
  a.download = 'Nexa-1052-' + name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
export function Report({
  c,
  branches,
  restore,
  x,
}: {
  c: Ctx
  branches: Plan[]
  restore: (p: Plan) => void
  x: Config
}) {
  const { p, f } = c,
    r = review(p, f)
  const lines = r.events.map((e) => clock(e.at) + ' · ' + eventName(e))
  const report = [
    '# The Database Is Full',
    'Local simulation · ' + modes[p.mode] + ' · seed ' + p.seed + ' · ' + clock(f.t),
    r.done ? 'Verified' : 'Open',
    gb(f.free) + ' free · ' + f.cost + ' credits',
    f.paid + ' paid · ' + f.stored + ' orders · ' + f.gaps + ' gaps · ' + f.turned + ' turned away',
    ...r.checks.map(([k, v]) => k + ' · ' + (v ? 'Pass' : 'Pending')),
    '## Decisions',
    ...lines,
    '## Recovery runbook',
    'Stop debug growth. Queue before charging. Release disposable files, restore replication and verify archives. Reconcile outstanding receipts before reopening. Monitor growth and expansion thresholds.',
    '## Interview',
    'Why does vacuum leave the disk full? How do you prove an archive is safe?',
  ].join('\n')
  return (
    <>
      <h2>
        {r.done ? 'Recovery verified' : 'Recovery pending'} · {r.score}/1000
      </h2>
      <p>
        Every check must pass. Lost checkouts and failed writes reduce the score. Keep direct
        checkout healthy for six samples (one minute).
      </p>
      <div className="ds-list">
        {r.checks.map(([label, ok, n]) => (
          <div key={label}>
            <span>
              {ok ? '✓' : '○'} {label}
            </span>
            <b>
              {ok ? n : 0}/{n}
            </b>
          </div>
        ))}
      </div>
      <div className="lo-row">
        <button onClick={() => save('review.md', report)}>Postmortem + runbook</button>
        <button onClick={() => save('replay.json', p)}>Export replay</button>
        <button
          onClick={() =>
            save('audit.json', {
              frame: f,
              history: r.events,
              archive: f.verified
                ? {
                    year: year(f.archive),
                    tier: tier(f.archive),
                    restoredRows: year(f.archive) === 2022 ? 2200 : 2500,
                    differences: 0,
                  }
                : null,
              policy: x,
              forecast: forecast(f, x),
            })
          }
        >
          Storage audit + forecast
        </button>
      </div>
      <h3>Compare at 21:30</h3>
      <p>
        Save a branch before rewinding. New actions replace later decisions. The four newest
        branches stay in this browser.
      </p>
      {[p, ...branches].map((b, i) => {
        const last = simulate(b).frames[end]
        return (
          <div key={i} className="ds-read">
            <b>{i ? 'Branch ' + i : 'Current'}</b>
            <span>
              {gb(last.free)} free · {last.cost} credits · {last.gaps} gaps ·{' '}
              {review(b, last).done ? 'Pass' : 'Open'}
            </span>
            {i > 0 && <button onClick={() => restore(b)}>Restore {i}</button>}
          </div>
        )
      })}
      <details>
        <summary>Interview · Why can ordinary vacuum leave disk usage unchanged?</summary>
        <p>
          It makes old slots reusable inside the file. Returning that space to the volume can
          require a rewrite with enough temporary room and a lock.
        </p>
      </details>
      <details>
        <summary>Interview · How do you prove an archive is safe?</summary>
        <p>
          Restore a copy and compare keys, counts and full contents in both directions. Keep the
          original until verification and retention checks pass.
        </p>
      </details>
    </>
  )
}
export function Team({ f, mode }: { f: Frame; mode: number }) {
  const [who, set] = useState(0)
  const replies = [
    f.damage
      ? 'Recovery history was lost. Rewind before the unsafe action.'
      : f.log !== 1
        ? 'Keep error logging, then rotate expired files.'
        : f.report
          ? 'Cancel the report to stop disk spills.'
          : !f.sync
            ? 'Inspect WAL and start replica catch-up.'
            : !f.finished.includes(3) && !f.finished.includes(4)
              ? 'Vacuum once the old transaction ends.'
              : !f.released
                ? 'Copy a historical partition and verify the restore.'
                : !f.policy
                  ? 'Enable prevention in Time Machine.'
                  : 'Check each requirement in Review.',
    f.report
      ? 'The long report still needs old rows. End it before vacuum.'
      : f.reusable > 0
        ? 'Dead pages now accept inserts. The file stays allocated.'
        : 'Vacuum can reclaim slots inside the orders file.',
    f.firstFull >= 0
      ? 'Writes have hit the storage limit. Check outstanding receipts.'
      : 'Expansion takes time. Compare it with the current deadline.',
    f.gaps
      ? num(f.gaps) + ' shoppers have a receipt but no order.'
      : 'All charged purchases have orders so far.',
    f.log === 0
      ? 'We left debug logging enabled after the last deployment.'
      : 'Preserve error records for the next investigation.',
    f.verified
      ? 'Confirm the retention rule and compare final outcomes.'
      : 'Keep the original partition until the test restore succeeds.',
  ]
  return (
    <>
      <h2>Incident room</h2>
      <small># incident-1052</small>
      <div className="lo-row">
        {['Maya', 'Meera', 'Zara', 'Nina', 'Arjun', 'Kabir'].map((name, i) => (
          <button key={name} aria-pressed={who === i} onClick={() => set(i)}>
            {name}
          </button>
        ))}
      </div>
      <p>
        {who === 0 && mode !== 0
          ? 'Investigate growth first. Ask the team for evidence.'
          : replies[who]}
      </p>
    </>
  )
}
