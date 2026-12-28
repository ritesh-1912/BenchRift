import { useEffect, useMemo, useRef, useState } from 'react'
import { SlidersHorizontal, Download, Printer, X, Plus } from 'lucide-react'
import {
  bounds,
  ids,
  layout,
  lessons,
  methods,
  moved,
  preset,
  stable,
  type Plan,
} from './placement'
import type { Action, Input, Run } from './reshuffle'
import { Range } from './Parts'
import { fmt, ms, pct, sku, owner, color } from './ReshuffleViews'
import { downloadJSON } from './projects'

type Props = {
  run: Run
  input: Input
  set: (d: Input) => void
  server: number
  inspect: (n: number) => void
  busy: boolean
  launch: (n: number) => void
  save?: (p: Plan) => void
  lesson: (i: number) => void
}
const explanations = [
  'Divide the product number after hashing by the server count. The remainder selects a server.',
  'Walk clockwise to the next server position. More positions per server can even out the load.',
  'Each server scores the product independently. The highest score wins. More weight gives more chances.',
  'Each router gives servers a turn. A product can land on a different server every time.',
  'Each router gives heavier servers more turns per round.',
  'Choose the fewest outstanding requests relative to capacity, including database waits.',
  'Sample two destinations and choose the one with less work relative to its capacity.',
]
export function Settings({ run, input, set, server, inspect, busy, launch, save, lesson }: Props) {
  const { p, actions, design } = input
  const [panel, show] = useState('Policy')
  const [at, time] = useState(design ? 0 : 4000),
    [type, action] = useState<Action['type']>('Join')
  const [who, which] = useState(Math.min(5, design?.rates.length ?? 3))
  const edit = (patch: Partial<Plan>) => set({ ...input, p: { ...p, ...patch } })
  const flag = (key: 'push' | 'retry' | 'adaptive', label: string) => (
    <label className="hm-check">
      <input type="checkbox" checked={p[key]} onChange={(e) => edit({ [key]: e.target.checked })} />
      {label}
    </label>
  )
  const range = (key: keyof typeof bounds, label: string, unit = ' ms') => {
    const [min, max, step] = bounds[key]
    return (
      <Range
        label={label}
        min={min}
        max={max}
        step={step}
        value={p[key]}
        unit={unit}
        change={(v) => edit({ [key]: v })}
      />
    )
  }
  const nodes = Array.from({ length: 6 }, (_, n) => (
    <option key={n} value={n}>
      Server {owner(n)}
    </option>
  ))
  const point = (n: number, v: number) =>
    edit({ points: p.points.map((x, i) => (i === n ? v : x)) })
  const fixed = stable(p)
  const start = run.startMask
  const preview = useMemo(() => {
    let mask = start,
      total = 0
    let current = layout(p, mask)
    for (const a of actions) {
      const next = a.type === 'Join' ? mask | (1 << a.n) : mask & ~(1 << a.n)
      const after = layout(p, next)
      total += moved(current, after)
      mask = next
      current = after
    }
    return { mask, total, counts: current.counts }
  }, [start, p, actions])
  const [warning, warn] = useState('')
  function add() {
    const next = [...actions, { at, type, n: who }].sort((a, b) => a.at - b.at)
    let mask = start
    const last = Array(6).fill(-2000)
    for (const a of next) {
      if (!!(mask & (1 << a.n)) === (a.type === 'Join') || a.at - last[a.n] < 1000) {
        warn(
          'Choose an inactive server to join or an active one to stop. Leave one second between changes to a server.',
        )
        return
      }
      last[a.n] = a.at
      mask ^= 1 << a.n
    }
    warn('')
    set({ ...input, sandbox: true, actions: next })
  }
  const ring = p.method === 'Consistent hashing'
  return (
    <aside className="lp-controls">
      {!design ? (
        <label className="lp-field">
          Challenge
          <select
            aria-label="Challenge"
            value={input.lesson}
            onChange={(e) => lesson(+e.target.value)}
          >
            {lessons.map(([title], i) => (
              <option value={i} key={title}>
                {i + 1} · {title}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p>
          {input.design?.name} · {run.stats.total} arrivals from Studio. Rates follow connected
          destinations.
        </p>
      )}
      <h2>
        <SlidersHorizontal /> Plan a change
      </h2>
      <div className="lp-row lp-tabs">
        {['Policy', 'Discovery', 'Servers'].map((n) => (
          <button key={n} aria-pressed={panel === n} onClick={() => show(n)}>
            {n}
          </button>
        ))}
      </div>
      {panel === 'Policy' ? (
        <>
          <div className="lp-row">
            {['Original', 'Ring', 'Optimized'].map((n, i) => (
              <button
                className="btn"
                key={n}
                onClick={() => set({ ...input, p: preset(input.lesson, i) })}
              >
                {n}
              </button>
            ))}
          </div>
          <label className="lp-field">
            Routing strategy
            <select
              value={p.method}
              onChange={(e) => edit({ method: e.target.value as Plan['method'] })}
            >
              {methods.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <p>{explanations[methods.indexOf(p.method)]}</p>
          {ring && range('vnodes', 'Virtual nodes', '')}
          {fixed && (
            <>
              {range('ramp', 'Gradual admission')}
              {range('copies', 'SKU-1042 copies', '')}
              {p.copies > 1 && flag('adaptive', 'Choose least busy copy')}
              <p>
                During admission some keys stay on their old route. Extra copies fill on demand.
              </p>
            </>
          )}
          {(ring || p.method === 'Rendezvous' || p.method === 'Weighted round robin') && (
            <details>
              <summary>Server weights {ring ? 'and positions' : ''}</summary>
              <select
                aria-label="Edit server"
                value={server}
                onChange={(e) => inspect(+e.target.value)}
              >
                {nodes}
              </select>
              <Range
                label="Weight"
                min={1}
                max={4}
                value={p.weights[server]}
                change={(v) => edit({ weights: p.weights.map((x, i) => (i === server ? v : x)) })}
              />
              {ring && (
                <>
                  <Range
                    label="First position"
                    min={0}
                    max={99}
                    value={p.points[server]}
                    unit="%"
                    change={(v) => point(server, v)}
                  />
                  <svg
                    className="hm-drag"
                    viewBox="0 0 200 200"
                    role="img"
                    aria-label="Drag a server to set its first ring position or use the slider"
                    onPointerMove={(e) => {
                      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
                      const box = e.currentTarget.getBoundingClientRect()
                      point(
                        server,
                        Math.round(
                          (100 *
                            Math.atan2(
                              e.clientX - box.x - box.width / 2,
                              box.y + box.height / 2 - e.clientY,
                            )) /
                            (2 * Math.PI) +
                            100,
                        ) % 100,
                      )
                    }}
                  >
                    <circle
                      cx="100"
                      cy="100"
                      r="78"
                      fill="none"
                      stroke="var(--rail)"
                      strokeWidth="7"
                    />
                    {ids(preview.mask | start).map((n) => {
                      const a = (p.points[n] * Math.PI * 2) / 100
                      return (
                        <g
                          key={n}
                          transform={
                            'translate(' +
                            (100 + 78 * Math.sin(a)) +
                            ' ' +
                            (100 - 78 * Math.cos(a)) +
                            ')'
                          }
                          onPointerDown={(e) => {
                            inspect(n)
                            e.currentTarget.ownerSVGElement?.setPointerCapture(e.pointerId)
                          }}
                        >
                          <circle
                            r="15"
                            stroke={color(n)}
                            strokeWidth={n === server ? 3 : 1}
                            fill="var(--panel)"
                          />
                          <text fill={color(n)} y="5" fontSize="14" textAnchor="middle">
                            {owner(n)}
                          </text>
                        </g>
                      )
                    })}
                  </svg>
                  <p>
                    Drag a marker to move the first position. Extra virtual positions stay fixed.
                  </p>
                </>
              )}
            </details>
          )}
        </>
      ) : panel === 'Discovery' ? (
        <>
          {flag('push', 'Push registry updates')}
          {!p.push && range('poll', 'Polling interval')}
          {range('delay', 'Network delay')}
          {range('skew', 'Extra delay to West')}
          {range('heartbeat', 'Heartbeat interval')}
          {range('probe', 'Local health checks')}
          {flag('retry', 'Retry one stale route')}
          <p>
            Zero turns local checks off. The directory waits for two missed heartbeats. A push sends
            changes immediately, while polling waits for the next refresh.
          </p>
        </>
      ) : (
        <>
          <p>
            Change the event list to enter free play. Each join takes 400 ms to start and 100 ms to
            register. Draining finishes accepted work.
          </p>
          {actions.map((a, i) => (
            <div key={i} className="hm-between">
              <small>
                {ms(a.at)} · {a.type} {owner(a.n)}
              </small>
              <button
                className="btn"
                aria-label={'Remove event ' + (i + 1)}
                onClick={() => {
                  warn('')
                  set({
                    ...input,
                    sandbox: true,
                    actions: actions.filter((b, j) => j !== i && (j < i || b.n !== a.n)),
                  })
                }}
              >
                Remove
              </button>
            </div>
          ))}
          <div className="lp-row">
            <select
              aria-label="Server action"
              value={type}
              onChange={(e) => action(e.target.value as Action['type'])}
            >
              <option>Join</option>
              <option>Drain</option>
              <option>Crash</option>
            </select>
            <select aria-label="Event server" value={who} onChange={(e) => which(+e.target.value)}>
              {nodes}
            </select>
          </div>
          <Range
            label="Event time"
            min={0}
            max={9000}
            step={100}
            unit=" ms"
            value={at}
            change={time}
          />
          <button className="btn" onClick={add} disabled={actions.length >= 12}>
            <Plus />
            Schedule event
          </button>
          {warning && <p role="alert">{warning}</p>}
          {!input.sandbox && !design ? (
            <button className="btn" onClick={() => set({ ...input, sandbox: true, actions: [] })}>
              Start free play
            </button>
          ) : (
            <>
              {!design && range('rate', 'Request rate', '/s')}
              {range('db', 'DB capacity', '/s')}
            </>
          )}
        </>
      )}
      <div className="hm-preview">
        <div className="hm-between">
          <b>Draft preview</b>
          <small>{input.sandbox || design ? 'Free play' : 'Guided'}</small>
        </div>
        {fixed ? (
          <>
            <strong>{fmt(preview.total)} changes</strong>
            <div className="hm-dist">
              {preview.counts.map(
                (v, n) =>
                  v > 0 && <i key={n} style={{ background: color(n), width: v / 100 + '%' }} />,
              )}
            </div>
            <p>
              {ids(preview.mask)
                .map((n) => owner(n) + ' ' + pct(preview.counts[n] / 100))
                .join(' · ') || 'No servers'}
            </p>
          </>
        ) : (
          <p>No fixed product owners.</p>
        )}
        <small>Planned membership in event order. Runs replay from the start.</small>
      </div>
      <div className="lp-row">
        <button className="btn primary" disabled={busy} onClick={() => launch(1)}>
          Run as B
        </button>
        <button className="btn" disabled={busy} onClick={() => launch(2)}>
          Run as C
        </button>
      </div>
      <button
        className="btn"
        onClick={() => {
          set(run.input)
          warn('')
        }}
      >
        Discard draft
      </button>
      {save && (
        <button className="btn" onClick={() => save(p)}>
          Save routing to design
        </button>
      )}
    </aside>
  )
}

export function Report({ runs, k, close }: { runs: (Run | null)[]; k: number; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  const list = runs.flatMap((run, i) => (run ? [{ ...run, branch: 'ABC'[i] }] : []))
  const rows: [string, (r: Run) => string | number][] = [
    ['Requests', (r) => fmt(r.stats.total)],
    ['Key changes', (r) => (r.stats.changes === null ? '–' : fmt(r.stats.changes))],
    ['Imbalance', (r) => (r.stats.imbalance === null ? '–' : pct(r.stats.imbalance))],
    ['Cache hits', (r) => pct((100 * r.stats.hits) / r.stats.total)],
    ['Database reads', (r) => fmt(r.stats.queries)],
    ['Peak demand / s', (r) => fmt(r.stats.peak)],
    ['Peak queue', (r) => fmt(r.stats.largestQueue)],
    ['On time', (r) => pct(r.stats.onTime)],
    ['P95', (r) => ms(r.stats.p95)],
    ['Stale routes', (r) => fmt(r.stats.stale)],
    ['Failed', (r) => r.stats.failed],
    ['Convergence', (r) => ms(r.stats.converge)],
    ['Recovery', (r) => ms(r.stats.recovery)],
  ]
  return (
    <dialog
      className="lp-report tr-report hm-report"
      ref={ref}
      onCancel={close}
      aria-labelledby="hm-report-title"
    >
      <div className="lp-row">
        <h2 id="hm-report-title">Routing report</h2>
        <button aria-label="Close report" className="icon" onClick={close}>
          <X />
        </button>
      </div>
      <h3>{list[0].input.design?.name ?? lessons[list[0].input.lesson][0]}</h3>
      {list.map((r) => (
        <p key={r.branch}>
          <b>{r.branch}</b> · {r.input.p.method}{' '}
          {r.input.p.method === 'Consistent hashing' ? '· ' + r.input.p.vnodes + ' positions' : ''}{' '}
          ·{' '}
          {r.input.sandbox || r.input.design ? 'Custom replay' : r.stats.won ? 'Passed' : 'Review'}
        </p>
      ))}
      <table>
        <thead>
          <tr>
            <th>Full replay</th>
            {list.map((r) => (
              <th key={r.branch}>{r.branch}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, read]) => (
            <tr key={name}>
              <td>{name}</td>
              {list.map((r) => (
                <td key={r.branch}>{read(r)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Simulated. Key changes add up across membership events. Imbalance measures the largest
        deviation from an equal final share. Dynamic policies have no fixed owners. Recovery counts
        from 4 s until the last routing disagreement, database backlog or server queue above one
        step of work.
      </p>
      <p>
        Free play can change demand. Export includes settings, events and the {sku(k)} trace for
        each run.
      </p>
      <button
        className="btn primary"
        onClick={() =>
          downloadJSON(
            {
              model: 'benchrift-reshuffle-1',
              simulated: true,
              product: sku(k),
              runs: list.map(({ branch, input, events, stats, visits }) => ({
                branch,
                input,
                events,
                stats,
                visits: visits.filter((v) => v.k === k),
              })),
            },
            'benchrift-routing-report',
          )
        }
      >
        <Download />
        Export report
      </button>
      <button className="btn" onClick={() => window.print()}>
        <Printer />
        Print / PDF
      </button>
    </dialog>
  )
}
