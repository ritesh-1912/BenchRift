import { useState } from 'react'
import {
  ShieldCheck,
  Copy,
  Activity,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  Clock3,
} from 'lucide-react'
import { city, fmt, time, end, type RegionAction, remedies } from './regionPlan'
import { type Places, RegionDetail, status } from './RegionMap'
import type { RegionResult } from './regions'
export function explain(run: Pick<RegionResult, 'stats' | 'input'>) {
  const s = run.stats
  if (s.lost)
    return (
      'No copy survives for ' +
      fmt(s.lost) +
      ' confirmed purchases. Protect writes in another region and take independent backups.'
    )
  if (s.conflicts)
    return 'Two regions accepted the same booking. Fence the isolated writer before granting another site write permission.'
  if (s.maxMissing)
    return (
      'The new writer was missing ' +
      fmt(s.maxMissing) +
      ' confirmed orders at the worst switch. Check the Order passport and catch up before promotion.'
    )
  if (!s.recovered || s.stranded)
    return 'Service or records remain unavailable. Restore a healthy copy and verify write authority.'
  if (!s.failovers)
    return 'The store waited for Mumbai. Prepare a standby and switch when the health checks fail.'
  if (s.duplicates)
    return 'A retry repeated the original payment. Reuse its operation key across regions.'
  if (s.peakCredits > run.input.p.budget)
    return 'The fleet exceeds the credit budget. Try a smaller standby or fewer servers per zone.'
  if (s.longest > run.input.p.rto * 10)
    return 'Recovery exceeded the downtime target. Inspect health detection, DNS expiry and standby startup.'
  if (run.input.lesson === 3 && !s.failbacks)
    return 'The original region has not resumed writes. Sync it and run a verified failback.'
  if (run.input.lesson === 4 && !s.won)
    return 'Check browsing success, pending purchases and the second outage. Keep spare capacity in more than one region.'
  return 'The switch preserved confirmed orders. Compare the downtime, browsing success and cost before choosing a design.'
}
type Props = Places & {
  seek: (t: number) => void
  live: (kind: RegionAction['kind']) => void
  locked: boolean
  tab: (s: string) => void
}
export function Promotion(props: Props) {
  const { frame: f, site: i, run, live, locked } = props
  const r = f.sites[i]
  let recoverable = 0
  for (let k = 0; k < f.masks.length; k++) {
    if (f.masks[k] & (1 << i)) continue
    if (
      run.batches[k].first < f.backup ||
      f.sites.some((v, j) => j !== i && !v.down && !v.cut && !v.broken && !!(f.masks[k] & (1 << j)))
    )
      recoverable += run.batches[k].size
  }
  const missing = f.confirmed - r.records
  return (
    <div className="bk-draft">
      <div className="bk-between">
        <b>Promotion preview · {city(i)}</b>
        <span className={missing ? 'rg-gold' : 'lp-green'}>{fmt(missing)} missing</span>
      </div>
      <p>
        {fmt(recoverable)} recoverable from a connected site or backup ·{' '}
        {fmt(missing - recoverable)} currently unaccounted for.{' '}
        {r.down || r.cut
          ? 'Restore connectivity first.'
          : missing
            ? 'An immediate switch could hide confirmed orders.'
            : 'Confirm the old writer is fenced before switching.'}
      </p>
      <div className="lp-row">
        {(['Promote safely', 'Promote now', 'Sync missing records'] as const).map((k) => (
          <button
            key={k}
            disabled={locked || r.down || r.cut}
            className={'btn ' + (k === 'Promote safely' ? 'primary' : '')}
            onClick={() => live(k)}
          >
            {k}
          </button>
        ))}
      </div>
    </div>
  )
}
export function Passport({ frame: f, run, pick, seek, tab }: Props) {
  const [order, set] = useState(1042)
  const seq = order === 1042 ? run.asha : order - 2000
  const k = run.batches.findIndex((b) => seq >= b.first && seq < b.first + b.size)
  const batch = run.batches[k]
  const visible = batch && batch.at <= f.t
  const copies = run.frames.find((v) => v.masks[k])
  const history = run.frames.filter(
    (v, j) => v.masks[k] !== run.frames[j - 1]?.masks[k] && v.masks[k] !== undefined,
  )
  return (
    <div className="bk-pad">
      <div className="bk-between">
        <h2>
          <BookOpen />
          Order passport · BR-{order}
        </h2>
        <button className="btn" onClick={() => set(1042)}>
          Follow Asha
        </button>
      </div>
      <p>
        {order === 1042 ? 'Asha · H12 · ₹2,499. ' : ''}
        {visible
          ? 'Confirmed in ' + city(batch.origin) + ' at ' + time(batch.at) + '.'
          : batch
            ? 'Confirmation is upcoming.'
            : 'No confirmation during this run.'}{' '}
        {visible && !(f.masks[k] & (1 << f.writer))
          ? 'The current writer cannot see this order.'
          : ''}
      </p>
      <div className="lp-row">
        <label>
          Confirmed purchase{' '}
          <input
            aria-label="Confirmed purchase"
            type="range"
            min={1}
            max={Math.max(1, run.stats.confirmed)}
            value={Math.max(1, seq + 1)}
            onChange={(e) => set(+e.target.value - 1 === run.asha ? 1042 : 1999 + +e.target.value)}
          />
        </label>
        {copies && (
          <button className="btn" onClick={() => seek(copies.t)}>
            Go to confirmation
          </button>
        )}
      </div>
      {f.sites.map((s, i) => {
        const has = !!(f.masks[k] & (1 << i))
        const seen = run.frames.find((v) => v.t <= f.t && v.masks[k] & (1 << i))
        return (
          <button
            className="bk-op"
            key={i}
            onClick={() => {
              pick(i)
              tab('Replication')
            }}
          >
            {has ? <CheckCircle2 className="lp-green" /> : <AlertTriangle />}
            <b>{city(i)}</b>
            <span>
              {!visible
                ? 'Awaiting order'
                : has
                  ? s.down || s.cut
                    ? 'Stored · unreachable'
                    : 'Saved'
                  : s.broken
                    ? 'Corrupt'
                    : 'Missing'}
            </span>
            <small>{seen ? 'First copy · ' + time(seen.t) : 'No copy yet'}</small>
          </button>
        )
      })}
      <h2>
        <Clock3 />
        Replication time machine
      </h2>
      <p>
        Jump to a change in the set of copies. A saved but unreachable copy may still be recovered.
      </p>
      {history.map((v) => (
        <button key={v.t} className="bk-op" aria-pressed={v.t === f.t} onClick={() => seek(v.t)}>
          <small>{time(v.t)}</small>
          {v.sites.flatMap((_, i) => (v.masks[k] & (1 << i) ? [city(i)] : [])).join(' · ') ||
            'No live database copy'}
          {v.t > f.t ? ' · upcoming' : ''}
        </button>
      ))}
    </div>
  )
}
export function Replication(props: Props) {
  const { frame: f, pick, site, run, seek } = props
  return (
    <div className="bk-pad">
      <h2>
        <Copy />
        Replica history · {fmt(f.confirmed)} confirmations
      </h2>
      <p>
        Each stripe represents orders confirmed in one 100 ms interval. Gaps show missing batches.
        Move through time to see them fill.
      </p>
      {f.sites.map((s, i) => (
        <button key={i} className="rg-stripe" aria-pressed={i === site} onClick={() => pick(i)}>
          <div className="bk-between">
            <b>
              {city(i)} · {status(f, i)}
            </b>
            <small>
              {fmt(s.records)} saved · {fmt(f.confirmed - s.records)} missing
            </small>
          </div>
          <svg aria-hidden="true" viewBox="0 0 900 19" preserveAspectRatio="none">
            <path
              fill="none"
              stroke="var(--purple)"
              strokeWidth={1}
              d={Array.from(f.masks, (m, k) =>
                m & (1 << i) ? 'M' + (run.batches[k].at + 0.5) + ' 1v17' : '',
              ).join('')}
            />
          </svg>
        </button>
      ))}
      <label className="bk-between">
        Replication time · {time(f.t)}
        <input
          type="range"
          aria-label="Replication time"
          min={0}
          max={end}
          value={f.t}
          onChange={(e) => seek(+e.target.value)}
        />
      </label>
      <p>
        Latest backup covers {fmt(f.backup)} orders. {fmt(f.risk)} have fewer than two reachable
        copies and no backup. {fmt(f.stranded)} survive only on unreachable sites. {fmt(f.lost)}{' '}
        have no surviving copy.
      </p>
      <Promotion {...props} />
    </div>
  )
}
export function Recovery(props: Props) {
  const { frame: f, site, run, live, locked, seek } = props
  const m = f.sites[0],
    r = f.sites[site]
  const checks: [string, boolean][] = [
    ['Mumbai connected', !m.down && !m.cut],
    ['Database verified', !m.broken],
    ['All confirmed orders present', m.records === f.confirmed],
    ['One write authority', f.split < 0 && !f.sites[f.writer].fenced],
    ['No unresolved conflicts', !f.unresolved],
    ['All extra debits reconciled', f.duplicates === f.refunds],
  ]
  return (
    <div className="bk-pad">
      <RegionDetail {...props} />
      <Promotion {...props} />
      <h2>
        <ShieldCheck />
        Failback readiness · Mumbai
      </h2>
      <div className="rg-checks">
        {checks.map(([label, ok]) => (
          <span key={label}>
            {ok ? <CheckCircle2 className="lp-green" /> : <AlertTriangle className="rg-gold" />}
            {label} · {ok ? 'OK' : 'Check'}
          </span>
        ))}
      </div>
      <div className="lp-row">
        {remedies
          .filter((k) => !['Promote safely', 'Promote now', 'Sync missing records'].includes(k))
          .map((k) => (
            <button key={k} className="btn" disabled={locked} onClick={() => live(k)}>
              {k}
            </button>
          ))}
        <button className="btn" disabled={locked} onClick={() => live('Restore region')}>
          Restore region
        </button>
      </div>
      <p>
        Actions apply to {city(site)} in C on the next tick. Failback always targets Mumbai. A
        verified switch waits for a majority and complete records.{' '}
        {r.frozen
          ? 'Ordinary replication is paused here. A manual sync pulls available records.'
          : ''}
      </p>
      <h2>
        <Activity />
        Recovery timeline
      </h2>
      {run.events.map((e, j) => (
        <button key={j} className="bk-op" aria-pressed={e.at === f.t} onClick={() => seek(e.at)}>
          <small>{time(e.at)}</small>
          <b>{city(e.site)}</b>
          {e.label}
          {e.at > f.t ? ' · upcoming' : ''}
        </button>
      ))}
    </div>
  )
}
